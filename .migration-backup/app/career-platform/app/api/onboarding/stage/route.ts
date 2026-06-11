import { NextRequest, NextResponse } from "next/server";
import { getSession, createSession } from "@/lib/session";
import { db } from "@/lib/db";
import { isValidSection, isJobSection, JOB_SECTION_TO_STAGE, getParentSection } from "@/lib/sections";

export const runtime = "nodejs";

const VALID_STAGES = ["below_10th", "10th_passed", "12th_passed", "graduation"];
const VALID_STREAMS = ["Science", "Commerce", "Arts"];

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const { stage, stream, subjects, graduationDegree, section: rawSection } = body as {
      stage: string;
      stream?: string;
      subjects?: string[];
      graduationDegree?: string;
      section?: string;
    };

    // Default section to JOBS_BELOW_10TH if not provided or invalid
    const section = isValidSection(rawSection) ? rawSection : "JOBS_BELOW_10TH";

    // ── Validate stage ────────────────────────────────────────────────────────
    if (!stage || !VALID_STAGES.includes(stage)) {
      return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
    }

    // ── Stage-section compatibility check ─────────────────────────────────────
    // A JOBS_10TH code should only be paired with a 10th_passed stage selection.
    // Reject if the chosen stage doesn't match what the code was issued for.
    if (isJobSection(section)) {
      const requiredStage = JOB_SECTION_TO_STAGE[section];
      if (stage !== requiredStage) {
        const stageLabels: Record<string, string> = {
          below_10th: "Below 10th",
          "10th_passed": "10th Passed",
          "12th_passed": "12th Passed",
          graduation: "Graduation",
        };
        return NextResponse.json(
          {
            error: `Your access code is for "${stageLabels[requiredStage] ?? requiredStage}" students. Please select that stage to continue.`,
          },
          { status: 400 }
        );
      }
    }

    // ── Validate 12th fields ──────────────────────────────────────────────────
    if (stage === "12th_passed") {
      if (!stream || !VALID_STREAMS.includes(stream)) {
        return NextResponse.json({ error: "Stream is required for 12th passed" }, { status: 400 });
      }
      if (!subjects || subjects.length === 0) {
        return NextResponse.json({ error: "Select at least one subject" }, { status: 400 });
      }
    }

    // ── Validate graduation fields ────────────────────────────────────────────
    if (stage === "graduation") {
      if (!graduationDegree || graduationDegree.trim().length < 2) {
        return NextResponse.json({ error: "Please enter your degree" }, { status: 400 });
      }
    }

    // ── Look up user ──────────────────────────────────────────────────────────
    const user = await db.user.findUnique({ where: { id: session.uid } });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // ── Upsert stage profile ──────────────────────────────────────────────────
    const stageProfile = await db.stageProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        stage,
        stream: stage === "12th_passed" ? stream ?? null : null,
        subjects: stage === "12th_passed" ? (subjects ?? []) : [],
        graduationDegree: stage === "graduation" ? (graduationDegree?.trim() ?? null) : null,
      },
      update: {
        stage,
        stream: stage === "12th_passed" ? stream ?? null : null,
        subjects: stage === "12th_passed" ? (subjects ?? []) : [],
        graduationDegree: stage === "graduation" ? (graduationDegree?.trim() ?? null) : null,
      },
    });

    // ── Create interview session tagged with the PARENT section ───────────────
    // InterviewSession.section stays as JOBS/STREAMS/DEGREES for AI compatibility
    const parentSection = getParentSection(section);
    const interviewSession = await db.interviewSession.create({
      data: {
        userId: user.id,
        stageProfileId: stageProfile.id,
        section: parentSection,
        status: "IN_PROGRESS",
      },
    });

    // ── Refresh JWT with hasSelectedStage = true ──────────────────────────────
    await createSession({
      ...session,
      hasSelectedStage: true,
    });

    return NextResponse.json({ sessionId: interviewSession.id });
  } catch (err) {
    console.error("Stage onboarding error:", err);
    return NextResponse.json({ error: "Failed to save your profile. Please try again." }, { status: 500 });
  }
}
