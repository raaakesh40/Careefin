import { db } from "./db";
import {
  generateRecommendationMode,
  generateGovtFillCards,
  generateStreamsRecommendation,
  generateDegreesRecommendation,
  isGovernmentCategory,
  MIN_CARDS,
  type ProfileForRec,
  type RecModeData,
  type InteractionContext,
} from "./gemini";

const MODE_TITLES: Record<number, string> = {
  1: "Best for you",
  2: "2nd best for you",
  3: "3rd best for you",
};

const GOVERNMENT_CATEGORY_NAME = "Government Career Options";

function clampRating(n: number): number {
  if (typeof n !== "number" || Number.isNaN(n)) return 4;
  return Math.max(1, Math.min(7, Math.round(n)));
}

function normalizeName(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Deterministically clean generated modes before persistence:
 * - normalise government category names to the canonical label
 * - drop duplicate careers across modes (and within a mode), while always
 *   preserving at least one card per category so no category (incl. government)
 *   silently disappears.
 */
function dedupeAndNormalize(modes: { rank: number; data: RecModeData }[]): {
  rank: number;
  data: RecModeData;
}[] {
  const seen = new Set<string>();

  for (const { data } of modes) {
    for (const cat of data.categories) {
      if (isGovernmentCategory(cat.name)) cat.name = GOVERNMENT_CATEGORY_NAME;

      const kept: typeof cat.cards = [];
      for (const card of cat.cards) {
        const key = normalizeName(card.careerName);
        if (!seen.has(key)) kept.push(card);
      }
      // Preserve the category even if every card was a duplicate.
      if (kept.length === 0 && cat.cards.length > 0) kept.push(cat.cards[0]);

      for (const card of kept) seen.add(normalizeName(card.careerName));
      cat.cards = kept;
    }
  }

  return modes;
}

// ── STREAMS: save stream + subject pattern recommendations ────────────────────

async function generateAndSaveStreamsRecs(
  resultId: string,
  profileForRec: ProfileForRec,
  context?: InteractionContext,
): Promise<void> {
  const data = await generateStreamsRecommendation(profileForRec, context);

  await db.$transaction(
    async (tx) => {
      const section = await tx.recommendationSection.create({
        data: {
          resultId,
          rank: 1,
          title: "Recommended streams for you",
          summary: null,
        },
      });

      let catOrder = 0;
      for (const stream of data.streams) {
        const category = await tx.recommendationCategory.create({
          data: {
            sectionId: section.id,
            name: stream.name,
            description: stream.whyRecommended || null,
            displayOrder: catOrder++,
          },
        });

        let cardOrder = 0;
        for (const card of stream.jobCards) {
          await tx.careerCard.create({
            data: {
              categoryId: category.id,
              careerName: card.careerName || "",
              salaryRange: card.salaryRange || "",
              shortIntro: card.shortIntro || "",
              recommendationRating: 5,
              displayOrder: cardOrder++,
            },
          });
        }
      }

      await tx.recommendationResult.update({
        where: { id: resultId },
        data: { status: "READY", generatedAt: new Date() },
      });
    },
    { timeout: 30000 },
  );

  console.log(`[streamsGen] Streams recommendations ready: ${resultId}`);
}

// ── DEGREES: save degree recommendations ──────────────────────────────────────

async function generateAndSaveDegreesRecs(
  resultId: string,
  profileForRec: ProfileForRec,
  context?: InteractionContext,
): Promise<void> {
  const data = await generateDegreesRecommendation(profileForRec, context);

  await db.$transaction(
    async (tx) => {
      const section = await tx.recommendationSection.create({
        data: {
          resultId,
          rank: 1,
          title: "Recommended degrees for you",
          summary: null,
        },
      });

      let catOrder = 0;
      for (const degree of data.degrees) {
        const category = await tx.recommendationCategory.create({
          data: {
            sectionId: section.id,
            name: degree.name,
            description: degree.whyRecommended || null,
            displayOrder: catOrder++,
          },
        });

        let cardOrder = 0;
        for (const card of degree.careerCards) {
          await tx.careerCard.create({
            data: {
              categoryId: category.id,
              careerName: card.careerName || "",
              salaryRange: card.salaryRange || "",
              shortIntro: card.shortIntro || "",
              recommendationRating: 5,
              displayOrder: cardOrder++,
            },
          });
        }
      }

      await tx.recommendationResult.update({
        where: { id: resultId },
        data: { status: "READY", generatedAt: new Date() },
      });
    },
    { timeout: 30000 },
  );

  console.log(`[degreesGen] Degrees recommendations ready: ${resultId}`);
}

/**
 * Fire-and-forget: reads a READY StudentProfile, generates 3 ranked recommendation
 * modes via Gemini (eligibility-first), saves sections → categories → cards, and
 * flips the RecommendationResult to READY only on full success.
 *
 * Minimum card counts enforced per rank:
 *   Rank 1 (Best)        → 10 cards
 *   Rank 2 (2nd best)    → 15 cards
 *   Rank 3 (3rd best)    → 25 cards
 * If Gemini returns fewer than the minimum, government exam-route fill cards are
 * appended to the "Government Career Options" category.
 */
export async function generateAndSaveRecommendations(resultId: string): Promise<void> {
  // Atomically claim the job so concurrent triggers (page loads, retries) can't
  // double-run. Only one runner can move PENDING|FAILED -> GENERATING.
  const claim = await db.recommendationResult.updateMany({
    where: { id: resultId, status: { in: ["PENDING", "FAILED"] } },
    data: { status: "GENERATING" },
  });
  if (claim.count === 0) return; // already claimed, generating, or ready

  const result = await db.recommendationResult.findUnique({
    where: { id: resultId },
    include: { profile: true },
  });

  if (!result) {
    console.error(`[recGen] Result not found: ${resultId}`);
    return;
  }

  const p = result.profile;
  if (p.status !== "READY") {
    console.error(`[recGen] Profile not ready for result ${resultId}`);
    await db.recommendationResult
      .update({ where: { id: resultId }, data: { status: "FAILED" } })
      .catch(() => {});
    return;
  }

  // A previous FAILED attempt rolls back its transaction, but clear any stray
  // sections defensively before regenerating.
  const existing = await db.recommendationSection.findMany({
    where: { resultId },
    include: { categories: { include: { cards: true } } },
  });
  if (existing.length > 0) {
    await db.$transaction([
      db.careerCard.deleteMany({
        where: { category: { section: { resultId } } },
      }),
      db.recommendationCategory.deleteMany({ where: { section: { resultId } } }),
      db.recommendationSection.deleteMany({ where: { resultId } }),
    ]);
  }

  const profileForRec: ProfileForRec = {
    stage: p.stage,
    stream: p.stream,
    subjects: p.subjects,
    graduationDegree: p.graduationDegree,
    narrativeSummary: p.narrativeSummary,
    interests: p.interests,
    strengths: p.strengths,
    dislikes: p.dislikes,
    learningStyle: p.learningStyle,
    workingStyle: p.workingStyle,
    peopleVsSystems: p.peopleVsSystems,
    creativityVsLogic: p.creativityVsLogic,
    stabilityVsFreedom: p.stabilityVsFreedom,
    financialMindset: p.financialMindset,
    studyPatience: p.studyPatience,
    pressureHandling: p.pressureHandling,
    motivations: p.motivations,
    futureGoals: p.futureGoals,
    constraints: p.constraints,
    personalityNotes: p.personalityNotes,
    careerAvoidance: p.careerAvoidance,
  };

  // ── Section-aware dispatch ──────────────────────────────────────────────────
  // STREAMS and DEGREES have their own generation functions.
  const interviewSession = await db.interviewSession.findUnique({
    where: { id: p.sessionId },
    select: { section: true },
  });
  const sessionSection = interviewSession?.section ?? "JOBS";

  if (sessionSection === "STREAMS") {
    try {
      await generateAndSaveStreamsRecs(resultId, profileForRec);
    } catch (err) {
      console.error(`[recGen] Streams generation failed for ${resultId}:`, err);
      await db.recommendationResult
        .update({ where: { id: resultId }, data: { status: "FAILED" } })
        .catch(() => {});
    }
    return;
  }

  if (sessionSection === "DEGREES") {
    try {
      await generateAndSaveDegreesRecs(resultId, profileForRec);
    } catch (err) {
      console.error(`[recGen] Degrees generation failed for ${resultId}:`, err);
      await db.recommendationResult
        .update({ where: { id: resultId }, data: { status: "FAILED" } })
        .catch(() => {});
    }
    return;
  }

  // ── JOBS: generate 3 ranked recommendation modes ───────────────────────────
  try {
    // Generate all 3 modes sequentially so each excludes careers already used.
    const usedCareers: string[] = [];
    const modes: { rank: number; data: RecModeData }[] = [];

    for (const rank of [1, 2, 3]) {
      const data = await generateRecommendationMode({
        profile: profileForRec,
        rank,
        excludeCareers: usedCareers,
      });

      // ── Minimum-size enforcement ───────────────────────────────
      const totalCards = data.categories.reduce((sum, c) => sum + c.cards.length, 0);
      const minRequired = MIN_CARDS[rank] ?? 10;

      if (totalCards < minRequired) {
        const needed = minRequired - totalCards;
        const allNamesInThisMode = data.categories.flatMap((c) =>
          c.cards.map((card) => card.careerName),
        );
        console.log(
          `[recGen] Rank ${rank}: ${totalCards} cards generated, need ${needed} more (govt fill)`,
        );

        try {
          const fillCards = await generateGovtFillCards({
            profile: profileForRec,
            needed,
            excludeCareers: [...usedCareers, ...allNamesInThisMode],
          });

          if (fillCards.length > 0) {
            const govtCat = data.categories.find((c) => isGovernmentCategory(c.name));
            if (govtCat) {
              govtCat.cards.push(...fillCards);
            } else {
              data.categories.push({
                name: GOVERNMENT_CATEGORY_NAME,
                description: "Government and public sector exam routes",
                cards: fillCards,
              });
            }
            console.log(`[recGen] Rank ${rank}: added ${fillCards.length} govt fill card(s)`);
          }
        } catch (fillErr) {
          // Non-fatal: log and continue with however many cards we have.
          console.error(`[recGen] Govt fill failed for rank ${rank}:`, fillErr);
        }
      }

      modes.push({ rank, data });
      for (const cat of data.categories) {
        for (const card of cat.cards) usedCareers.push(card.careerName);
      }
    }

    // Deterministic cleanup: canonical government label + cross-mode de-dup.
    dedupeAndNormalize(modes);

    // Persist everything atomically. Gemini calls are done above (outside the tx).
    await db.$transaction(
      async (tx) => {
        for (const { rank, data } of modes) {
          const section = await tx.recommendationSection.create({
            data: {
              resultId,
              rank,
              title: MODE_TITLES[rank] ?? `Group ${rank}`,
              summary: data.summary || null,
            },
          });

          let catOrder = 0;
          for (const cat of data.categories) {
            const category = await tx.recommendationCategory.create({
              data: {
                sectionId: section.id,
                name: cat.name,
                description: cat.description || null,
                displayOrder: catOrder++,
              },
            });

            let cardOrder = 0;
            for (const card of cat.cards) {
              await tx.careerCard.create({
                data: {
                  categoryId: category.id,
                  careerName: card.careerName,
                  qualification: card.qualification || "",
                  kya: card.kya || "",
                  kahan: card.kahan || "",
                  salaryRange: card.salaryRange || "",
                  pathToAchieve: card.pathToAchieve || "",
                  competitionLevel: card.competitionLevel || "",
                  requiredSkills: Array.isArray(card.requiredSkills) ? card.requiredSkills : [],
                  growthScope: card.growthScope || "",
                  workLifeBalance: card.workLifeBalance || "",
                  jobSecurity: card.jobSecurity || "",
                  preparationCost: card.preparationCost || "",
                  timeInvestment: card.timeInvestment || "",
                  workEnvironment: card.workEnvironment || "",
                  aiAutomationImpact: card.aiAutomationImpact || "",
                  backupOptions: Array.isArray(card.backupOptions) ? card.backupOptions : [],
                  isExamRoute: card.isExamRoute ?? false,
                  jobsViaExam: Array.isArray(card.jobsViaExam) ? card.jobsViaExam : [],
                  examMonths: Array.isArray(card.examMonths) ? card.examMonths : [],
                  requirements: Array.isArray(card.requirements) ? card.requirements : [],
                  recommendationRating: clampRating(card.recommendationRating),
                  displayOrder: cardOrder++,
                },
              });
            }
          }
        }

        await tx.recommendationResult.update({
          where: { id: resultId },
          data: { status: "READY", generatedAt: new Date() },
        });
      },
      { timeout: 30000 },
    );

    console.log(`[recGen] Recommendations ready: ${resultId}`);
  } catch (err) {
    console.error(`[recGen] Generation failed for ${resultId}:`, err);
    await db.recommendationResult
      .update({ where: { id: resultId }, data: { status: "FAILED" } })
      .catch(() => {});
  }
}

// ── REFINED: regenerate using interview profile + interaction context ──────────

export async function generateAndSaveRefinedRecommendations(
  resultId: string,
  section: string,
  context: InteractionContext,
): Promise<void> {
  // 1. Mark as GENERATING
  await db.recommendationResult.update({
    where: { id: resultId },
    data: { status: "GENERATING" },
  });

  // 2. Clear existing sections
  const existingCount = await db.recommendationSection.count({ where: { resultId } });
  if (existingCount > 0) {
    await db.$transaction([
      db.careerCard.deleteMany({ where: { category: { section: { resultId } } } }),
      db.recommendationCategory.deleteMany({ where: { section: { resultId } } }),
      db.recommendationSection.deleteMany({ where: { resultId } }),
    ]);
  }

  // 3. Load profile
  const result = await db.recommendationResult.findUnique({
    where: { id: resultId },
    include: { profile: true },
  });
  if (!result) throw new Error(`[refinedGen] Result not found: ${resultId}`);

  const p = result.profile;
  const profileForRec: ProfileForRec = {
    stage: p.stage,
    stream: p.stream,
    subjects: p.subjects,
    graduationDegree: p.graduationDegree,
    narrativeSummary: p.narrativeSummary,
    interests: p.interests,
    strengths: p.strengths,
    dislikes: p.dislikes,
    learningStyle: p.learningStyle,
    workingStyle: p.workingStyle,
    peopleVsSystems: p.peopleVsSystems,
    creativityVsLogic: p.creativityVsLogic,
    stabilityVsFreedom: p.stabilityVsFreedom,
    financialMindset: p.financialMindset,
    studyPatience: p.studyPatience,
    pressureHandling: p.pressureHandling,
    motivations: p.motivations,
    futureGoals: p.futureGoals,
    constraints: p.constraints,
    personalityNotes: p.personalityNotes,
    careerAvoidance: p.careerAvoidance,
  };

  // 4. Generate with interaction context as primary signal
  if (section === "STREAMS") {
    await generateAndSaveStreamsRecs(resultId, profileForRec, context);
  } else if (section === "DEGREES") {
    await generateAndSaveDegreesRecs(resultId, profileForRec, context);
  } else {
    throw new Error(`[refinedGen] Unsupported section: ${section}`);
  }

  console.log(
    `[refinedGen] Refined recommendations ready: ${resultId} (${section}, ${context.ratedCount} ratings used)`,
  );
}
