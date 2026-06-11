import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body?.idToken) {
      return NextResponse.json({ error: "idToken is required" }, { status: 400 });
    }

    const { idToken } = body;

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch (verifyErr) {
      console.error("Firebase token verification failed:", verifyErr);
      return NextResponse.json(
        { error: "Could not verify Google account. Please try again." },
        { status: 401 }
      );
    }

    // Upsert user in DB
    let user = await db.user.findFirst({
      where: {
        OR: [
          { firebaseUid: decoded.uid },
          ...(decoded.email ? [{ email: decoded.email }] : []),
        ],
      },
      include: { sectionUnlocks: true, stageProfile: true },
    });

    if (!user) {
      user = await db.user.create({
        data: {
          firebaseUid: decoded.uid,
          email: decoded.email ?? `${decoded.uid}@unknown.com`,
          name: decoded.name ?? null,
          photoUrl: decoded.picture ?? null,
        },
        include: { sectionUnlocks: true, stageProfile: true },
      });
    } else if (!user.firebaseUid || !user.name) {
      user = await db.user.update({
        where: { id: user.id },
        data: {
          firebaseUid: decoded.uid,
          name: user.name ?? decoded.name ?? null,
          photoUrl: user.photoUrl ?? decoded.picture ?? null,
        },
        include: { sectionUnlocks: true, stageProfile: true },
      });
    }

    const unlockedSections = user.sectionUnlocks.map((u) => u.section);
    const hasUnlocked = unlockedSections.length > 0;
    const hasSelectedStage = !!user.stageProfile;

    await createSession({
      uid: user.id,
      email: user.email,
      name: user.name ?? undefined,
      photoUrl: user.photoUrl ?? undefined,
      hasUnlocked,
      hasSelectedStage,
      deviceId: user.deviceId ?? undefined,
      unlockedSections,
    });

    return NextResponse.json({ hasUnlocked, hasSelectedStage, unlockedSections });
  } catch (err) {
    console.error("Session route error:", err);
    return NextResponse.json({ error: "Sign-in failed. Please try again." }, { status: 500 });
  }
}

export async function DELETE() {
  await deleteSession();
  return NextResponse.json({ success: true });
}
