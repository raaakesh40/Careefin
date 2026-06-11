import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { generateDiscoveryDeck, type ProfileForRec } from "@/lib/gemini";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.hasUnlocked) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { section?: string } | null;
  const section = body?.section ?? "";
  if (!["STREAMS", "DEGREES"].includes(section)) {
    return NextResponse.json({ error: "invalid_section" }, { status: 400 });
  }

  const user = await db.user.findUnique({ where: { firebaseUid: session.uid } });
  if (!user) return NextResponse.json({ error: "no_user" }, { status: 404 });

  // Find completed profile for this section
  const completedSession = await db.interviewSession.findFirst({
    where: { userId: user.id, section, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    include: { studentProfile: true },
  });

  const profile = completedSession?.studentProfile;
  if (!profile) {
    return NextResponse.json({ error: "no_profile", message: "Complete the interview first." }, { status: 404 });
  }

  // Check for an existing ACTIVE session with unrated cards
  const existing = await db.cardRatingSession.findFirst({
    where: { userId: user.id, section, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    include: { ratings: { orderBy: { displayOrder: "asc" } } },
  });

  const hasUnrated = existing?.ratings.some((r) => !r.rating) ?? false;
  if (existing && hasUnrated) {
    const ratedCount = existing.ratings.filter((r) => r.rating && r.rating !== "SKIPPED").length;
    const likedCount = existing.ratings.filter((r) => r.rating === "LIKED").length;
    return NextResponse.json({
      sessionId: existing.id,
      section,
      cards: existing.ratings,
      ratedCount,
      likedCount,
      resumed: true,
    });
  }

  // Generate a fresh deck via AI
  const profileForRec: ProfileForRec = {
    stage: profile.stage,
    stream: profile.stream,
    subjects: profile.subjects,
    graduationDegree: profile.graduationDegree,
    narrativeSummary: profile.narrativeSummary,
    interests: profile.interests,
    strengths: profile.strengths,
    dislikes: profile.dislikes,
    learningStyle: profile.learningStyle,
    workingStyle: profile.workingStyle,
    peopleVsSystems: profile.peopleVsSystems,
    creativityVsLogic: profile.creativityVsLogic,
    stabilityVsFreedom: profile.stabilityVsFreedom,
    financialMindset: profile.financialMindset,
    studyPatience: profile.studyPatience,
    pressureHandling: profile.pressureHandling,
    motivations: profile.motivations,
    futureGoals: profile.futureGoals,
    constraints: profile.constraints,
    personalityNotes: profile.personalityNotes,
    careerAvoidance: profile.careerAvoidance,
  };

  const deck = await generateDiscoveryDeck(profileForRec, section as "STREAMS" | "DEGREES");

  const newSession = await db.cardRatingSession.create({
    data: {
      userId: user.id,
      profileId: profile.id,
      section,
      ratings: {
        create: deck.cards.map((card, i) => ({
          careerName: card.careerName,
          tagline: card.tagline,
          industry: card.industry,
          subjectArea: card.subjectArea,
          environment: card.environment,
          workStyle: card.workStyle,
          displayOrder: i,
        })),
      },
    },
    include: { ratings: { orderBy: { displayOrder: "asc" } } },
  });

  return NextResponse.json({
    sessionId: newSession.id,
    section,
    cards: newSession.ratings,
    ratedCount: 0,
    likedCount: 0,
    resumed: false,
  });
}
