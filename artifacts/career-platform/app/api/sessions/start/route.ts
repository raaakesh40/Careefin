import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { isValidSection } from "@/lib/sections";

export const runtime = "nodejs";

/**
 * POST /api/sessions/start
 * Creates a new InterviewSession for a section the user has already unlocked.
 * Used when a user has an unlocked section but no active session for it.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.hasUnlocked || !session.hasSelectedStage) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const { section: rawSection } = body as { section?: string };

    if (!isValidSection(rawSection)) {
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    }
    const section = rawSection!;

    const user = await db.user.findUnique({
      where: { firebaseUid: session.uid },
      include: {
        sectionUnlocks: true,
        stageProfile: true,
        sessions: { where: { section, status: "IN_PROGRESS" } },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (!user.stageProfile) {
      return NextResponse.json({ error: "Stage profile not found" }, { status: 400 });
    }

    // Check section is unlocked
    const isUnlocked = user.sectionUnlocks.some((u) => u.section === section);
    if (!isUnlocked) {
      return NextResponse.json(
        { error: "This section is not unlocked for your account" },
        { status: 403 }
      );
    }

    // Return existing in-progress session if one exists
    if (user.sessions.length > 0) {
      return NextResponse.json({ sessionId: user.sessions[0].id });
    }

    // Create new session
    const interviewSession = await db.interviewSession.create({
      data: {
        userId: user.id,
        stageProfileId: user.stageProfile.id,
        section,
        status: "IN_PROGRESS",
      },
    });

    return NextResponse.json({ sessionId: interviewSession.id });
  } catch (err) {
    console.error("Session start error:", err);
    return NextResponse.json({ error: "Failed to start session. Please try again." }, { status: 500 });
  }
}
