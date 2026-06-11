import { NextRequest, NextResponse } from "next/server";
import { getSession, createSession } from "@/lib/session";
import { db } from "@/lib/db";
import { isValidSection } from "@/lib/sections";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { auditLog } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // ── Rate limit: 10 attempts per 15 min per IP ──────────────────────────
    const ip = getClientIp(request);
    const rl = checkRateLimit(`code-verify:${ip}`, { windowMs: 15 * 60 * 1000, max: 10 });
    if (rl.limited) {
      auditLog({ event: "CODE_REDEEM_RATE_LIMITED", uid: session.uid, ip });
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
      auditLog({ event: "CODE_REDEEM_FAILED", uid: session.uid, ip, detail: { reason: "not_found" } });
      return NextResponse.json({ error: "Invalid access code" }, { status: 400 });
    }

    // ── Status checks ─────────────────────────────────────────────────────────
    if (accessCode.status === "REVOKED") {
      auditLog({ event: "CODE_REDEEM_FAILED", uid: session.uid, ip, detail: { reason: "revoked", codeId: accessCode.id } });
      return NextResponse.json(
        { error: "This access code has been revoked and cannot be used" },
        { status: 400 }
      );
    }
    if (accessCode.status === "USER_USED") {
      auditLog({ event: "CODE_REDEEM_FAILED", uid: session.uid, ip, detail: { reason: "already_used", codeId: accessCode.id } });
      return NextResponse.json(
        { error: "This access code has already been used" },
        { status: 400 }
      );
    }

    // ── Section match check ───────────────────────────────────────────────────
    const codeSection = accessCode.section;
    if (requestedSection && codeSection !== requestedSection) {
      auditLog({ event: "CODE_REDEEM_FAILED", uid: session.uid, ip, detail: { reason: "section_mismatch", codeSection, requestedSection } });
      return NextResponse.json(
        {
          error: `This code is for the "${codeSection}" section, not "${requestedSection}". Please use the correct code.`,
        },
        { status: 400 }
      );
    }

    // ── User state check ──────────────────────────────────────────────────────
    const currentUser = await db.user.findUnique({
      where: { firebaseUid: session.uid },
      include: { sectionUnlocks: true, stageProfile: true },
    });

    if (!currentUser) {
      return NextResponse.json({ error: "User record not found" }, { status: 404 });
    }

    // Check if user already has this section unlocked
    const alreadyUnlocked = currentUser.sectionUnlocks.some(
      (u) => u.section === codeSection
    );
    if (alreadyUnlocked) {
      auditLog({ event: "SECTION_UNLOCK_DUPLICATE", uid: session.uid, ip, detail: { section: codeSection } });
      return NextResponse.json(
        { error: `You have already unlocked the "${codeSection}" section.` },
        { status: 400 }
      );
    }

    // ── Atomic write: mark code used + create UserSectionUnlock ───────────────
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
      uid: session.uid,
      ip,
      detail: { codeId: accessCode.id, section: codeSection },
    });

    // ── Build new session ─────────────────────────────────────────────────────
    const newUnlockedSections = [
      ...currentUser.sectionUnlocks.map((u) => u.section),
      codeSection,
    ];

    // ── If user already has a stage profile, create interview session directly ─
    let newSessionId: string | null = null;
    const hasStageProfile = !!currentUser.stageProfile;

    if (hasStageProfile) {
      const interviewSession = await db.interviewSession.create({
        data: {
          userId: currentUser.id,
          stageProfileId: currentUser.stageProfile!.id,
          section: codeSection,
          status: "IN_PROGRESS",
        },
      });
      newSessionId = interviewSession.id;
    }

    // ── Refresh JWT ───────────────────────────────────────────────────────────
    await createSession({
      ...session,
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
