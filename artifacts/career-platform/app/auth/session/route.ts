import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { idToken } = await request.json();

    if (!idToken) {
      return NextResponse.json({ error: "ID token required" }, { status: 400 });
    }

    const decoded = await adminAuth.verifyIdToken(idToken);

    let user = await db.user.findUnique({
      where: { firebaseUid: decoded.uid },
      include: { sectionUnlocks: true, stageProfile: true },
    });

    if (!user) {
      user = await db.user.create({
        data: {
          firebaseUid: decoded.uid,
          email: decoded.email ?? "",
          name: decoded.name ?? null,
          photoUrl: decoded.picture ?? null,
        },
        include: { sectionUnlocks: true, stageProfile: true },
      });
    }

    const unlockedSections = user.sectionUnlocks.map((u) => u.section);
    const hasUnlocked = unlockedSections.length > 0;

    await createSession({
      uid: decoded.uid,
      email: user.email,
      name: user.name ?? undefined,
      photoUrl: user.photoUrl ?? undefined,
      hasUnlocked,
      hasSelectedStage: !!user.stageProfile,
      deviceId: user.deviceId ?? undefined,
      unlockedSections,
    });

    return NextResponse.json({
      hasUnlocked,
      hasSelectedStage: !!user.stageProfile,
      unlockedSections,
    });
  } catch (err) {
    console.error("Session error:", err);
    return NextResponse.json({ error: "Authentication failed" }, { status: 401 });
  }
}

export async function DELETE() {
  await deleteSession();
  return NextResponse.json({ success: true });
}
