import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { generateAndSaveRefinedRecommendations } from "@/lib/recommendationGeneration";
import type { InteractionContext } from "@/lib/gemini";

function uniq(arr: string[]): string[] {
  return [...new Set(arr)];
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.hasUnlocked) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { sessionId?: string } | null;
  const { sessionId } = body ?? {};
  if (!sessionId) return NextResponse.json({ error: "missing_sessionId" }, { status: 400 });

  // Load the discovery session with all ratings
  const ratingSession = await db.cardRatingSession.findUnique({
    where: { id: sessionId },
    include: { ratings: true },
  });

  if (!ratingSession) {
    return NextResponse.json({ error: "session_not_found" }, { status: 404 });
  }

  // Build interaction context from liked/disliked ratings
  const liked = ratingSession.ratings.filter((r) => r.rating === "LIKED");
  const disliked = ratingSession.ratings.filter((r) => r.rating === "DISLIKED");

  const context: InteractionContext = {
    ratedCount: liked.length + disliked.length,
    likedCareers: liked.map((r) => r.careerName),
    dislikedCareers: disliked.map((r) => r.careerName),
    likedIndustries: uniq(liked.map((r) => r.industry)),
    dislikedIndustries: uniq(disliked.map((r) => r.industry)),
    likedSubjectAreas: uniq(liked.map((r) => r.subjectArea)),
    dislikedSubjectAreas: uniq(disliked.map((r) => r.subjectArea)),
    likedEnvironments: uniq(liked.map((r) => r.environment)),
    dislikedEnvironments: uniq(disliked.map((r) => r.environment)),
    likedWorkStyles: uniq(liked.map((r) => r.workStyle)),
    dislikedWorkStyles: uniq(disliked.map((r) => r.workStyle)),
  };

  // Find the recommendation result linked to this profile
  const result = await db.recommendationResult.findUnique({
    where: { profileId: ratingSession.profileId },
  });

  if (!result) {
    return NextResponse.json({ error: "no_recommendation" }, { status: 404 });
  }

  // Mark session as COMPLETE
  await db.cardRatingSession.update({
    where: { id: sessionId },
    data: { status: "COMPLETE" },
  });

  // Fire off background refined generation (returns immediately)
  void generateAndSaveRefinedRecommendations(result.id, ratingSession.section, context).catch(
    (err) => {
      console.error("[refine/route] Refined generation failed:", err);
      // Revert session status so user can retry
      void db.cardRatingSession.update({ where: { id: sessionId }, data: { status: "ACTIVE" } });
    },
  );

  return NextResponse.json({ ok: true });
}
