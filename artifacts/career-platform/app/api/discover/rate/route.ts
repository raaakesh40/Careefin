import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.hasUnlocked) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    sessionId?: string;
    cardId?: string;
    rating?: string;
  } | null;

  const { sessionId, cardId, rating } = body ?? {};

  if (
    typeof sessionId !== "string" ||
    typeof cardId !== "string" ||
    !["LIKED", "DISLIKED", "SKIPPED"].includes(rating ?? "")
  ) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  // Update the card rating
  await db.cardRating.update({
    where: { id: cardId },
    data: { rating: rating!, ratedAt: new Date() },
  });

  // Return updated counts
  const ratingSession = await db.cardRatingSession.findUnique({
    where: { id: sessionId },
    include: { ratings: { select: { rating: true } } },
  });

  const ratedCount =
    ratingSession?.ratings.filter((r) => r.rating && r.rating !== "SKIPPED").length ?? 0;
  const likedCount = ratingSession?.ratings.filter((r) => r.rating === "LIKED").length ?? 0;

  return NextResponse.json({
    ok: true,
    ratedCount,
    likedCount,
    totalCards: ratingSession?.ratings.length ?? 0,
  });
}
