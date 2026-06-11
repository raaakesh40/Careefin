import { NextRequest, NextResponse } from "next/server";
import { getSession, createSession } from "@/lib/session";
import { db } from "@/lib/db";
import {
  isValidSection,
  isJobSection,
  JOB_SECTION_TO_STAGE,
  getParentSection,
} from "@/lib/sections";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { auditLog } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);

    const rl = checkRateLimit(`code-verify:${ip}`, { windowMs: 15 * 60 * 1000, max: 10 });
    if (rl.limited) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait 15 minutes before trying again." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const rawCode: string = (body.code ?? "").trim().toLowerCase();
    const deviceId: string = (body.deviceId ?? "").trim();
    const requestedSection: string | null = body.section ?? null;

    if (!rawCode || !deviceId) {
      return NextResponse.json(
        { error: "Access code and device ID are required" },
        { status: 400 }
      );
    }

    if (requestedSection && !isValidSection(requestedSection)) {
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    }

    // ── Code lookup ───────────────────────────────────────────────────────────
    const accessCode = await db.accessCode.findUnique({ where: { code: rawCode } });

    if (!accessCode) {
      return NextResponse.json({ error: "Invalid access code" }, { status: 400 });
    }

    if (accessCode.status === "REVOKED") {
      return NextResponse.json(
        { error: "This access code has been revoked and cannot be used" },
        { status: 400 }
      );
    }
    if (accessCode.status === "USER_USED") {
      // Allow same-device re-entry: if this device already used the code,
      // recreate the session (handles case where server processed but client lost response)
      const existingUnlock = await db.userSectionUnlock.findFirst({
        where: { accessCodeId: accessCode.id, deviceId },
        include: {
          user: { include: { sectionUnlocks: true, stageProfile: true } },
        },
      });

      if (existingUnlock) {
        const user = existingUnlock.user;
        const unlockedSections = user.sectionUnlocks.map((u) => u.section);
        await createSession({
          uid: user.id,
          email: user.email,
          name: user.name ?? undefined,
          photoUrl: user.photoUrl ?? undefined,
          hasUnlocked: true,
          hasSelectedStage: !!user.stageProfile,
          deviceId,
          unlockedSections,
        });

        let sessionId: string | null = null;
        if (user.stageProfile) {
          const existing = await db.interviewSession.findFirst({
            where: { userId: user.id, status: "IN_PROGRESS" },
            orderBy: { createdAt: "desc" },
          });
          sessionId = existing?.id ?? null;
        }

        return NextResponse.json({
          success: true,
          section: accessCode.section,
          needsStageSetup: !user.stageProfile,
          sessionId,
        });
      }

      return NextResponse.json(
        { error: "This access code has already been used" },
        { status: 400 }
      );
    }

    const codeSection = accessCode.section;

    if (requestedSection && codeSection !== requestedSection) {
      return NextResponse.json(
        {
          error: `This code unlocks "${codeSection.replace(/_/g, " ")}", not the requested section.`,
        },
        { status: 400 }
      );
    }

    // ── Find or create user (no login required) ───────────────────────────────
    // 1. Try existing session
    const existingSession = await getSession();
    let currentUser = existingSession
      ? await db.user.findUnique({
          where: { id: existingSession.uid },
          include: { sectionUnlocks: true, stageProfile: true },
        })
      : null;

    // 2. Try to find by deviceId (returning user, same device)
    if (!currentUser) {
      currentUser = await db.user.findFirst({
        where: { deviceId },
        include: { sectionUnlocks: true, stageProfile: true },
      });
    }

    // 3. Create a new anonymous user
    if (!currentUser) {
      currentUser = await db.user.create({
        data: {
          email: `anon_${deviceId.slice(0, 16)}@careefin.local`,
          deviceId,
        },
        include: { sectionUnlocks: true, stageProfile: true },
      });
    }

    auditLog({ event: "CODE_REDEEM_ATTEMPT", uid: currentUser.id, ip });

    // ── Stage compatibility check ─────────────────────────────────────────────
    if (isJobSection(codeSection) && currentUser.stageProfile) {
      const requiredStage = JOB_SECTION_TO_STAGE[codeSection];
      if (currentUser.stageProfile.stage !== requiredStage) {
        return NextResponse.json(
          {
            error: `This code is for "${requiredStage}" students. Your current stage is "${currentUser.stageProfile.stage}".`,
          },
          { status: 400 }
        );
      }
    }

    // ── Duplicate unlock check ────────────────────────────────────────────────
    const alreadyUnlocked = currentUser.sectionUnlocks.some(
      (u) => u.section === codeSection
    );
    if (alreadyUnlocked) {
      return NextResponse.json(
        { error: "You have already unlocked this section." },
        { status: 400 }
      );
    }

    // ── Atomic write ──────────────────────────────────────────────────────────
    await db.$transaction([
      db.accessCode.update({
        where: { id: accessCode.id },
        data: { status: "USER_USED", usedAt: new Date() },
      }),
      db.userSectionUnlock.create({
        data: {
          userId: currentUser.id,
          section: codeSection,
          accessCodeId: accessCode.id,
          deviceId,
        },
      }),
      db.user.update({
        where: { id: currentUser.id },
        data: { deviceId },
      }),
    ]);

    auditLog({
      event: "CODE_REDEEMED",
      uid: currentUser.id,
      ip,
      detail: { section: codeSection },
    });

    const newUnlockedSections = [
      ...currentUser.sectionUnlocks.map((u) => u.section),
      codeSection,
    ];

    const hasStageProfile = !!currentUser.stageProfile;
    const parentSection = getParentSection(codeSection);

    let newSessionId: string | null = null;
    if (hasStageProfile) {
      const interviewSession = await db.interviewSession.create({
        data: {
          userId: currentUser.id,
          stageProfileId: currentUser.stageProfile!.id,
          section: parentSection,
          status: "IN_PROGRESS",
        },
      });
      newSessionId = interviewSession.id;
    }

    // ── Create / refresh session ──────────────────────────────────────────────
    await createSession({
      uid: currentUser.id,
      email: currentUser.email,
      name: currentUser.name ?? undefined,
      photoUrl: currentUser.photoUrl ?? undefined,
      hasUnlocked: true,
      hasSelectedStage: hasStageProfile,
      deviceId,
      unlockedSections: newUnlockedSections,
    });

    return NextResponse.json({
      success: true,
      section: codeSection,
      needsStageSetup: !hasStageProfile,
      sessionId: newSessionId,
    });
  } catch (err) {
    console.error("Access code verify error:", err);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}
