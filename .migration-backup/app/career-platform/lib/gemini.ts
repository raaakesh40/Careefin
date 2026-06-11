export const TOTAL_QUESTIONS = 15;

export type InterviewLanguage = "english" | "hindi" | "hinglish";

// Profile areas to cover across the interview.
// Each area is a direct, simple thing to ask about.
const PROFILE_AREAS = [
  "what subjects or activities the student genuinely enjoys or finds interesting",
  "what the student dislikes or finds boring — in school or everyday life",
  "whether the student prefers working alone or with other people",
  "how the student likes to learn — by reading, watching, doing, experimenting, or being taught",
  "what kind of problems the student enjoys solving — hands-on, creative, analytical, or people-related",
  "how the student handles pressure or stressful situations",
  "what truly motivates the student — recognition, impact, learning something new, helping others, or something else",
  "the student's natural strengths — things they pick up quickly or do better than most people",
  "how important financial security is versus doing work they find meaningful",
  "whether the student prefers a stable routine or variety and change in daily work",
  "what the student wants their life to look like 5-10 years from now",
  "any real constraints the student faces — family expectations, financial pressure, location, or responsibilities",
  "careers or fields that have caught the student's attention, even briefly",
  "the kind of environment the student feels most comfortable in — indoors, outdoors, fast-paced, calm, structured, flexible",
  "whether the student cares about making a visible social impact through their career",
];

export interface QAPair {
  question: string;
  answer: string;
}

export interface InterviewContext {
  stage: string;
  stream?: string | null;
  subjects?: string[];
  graduationDegree?: string | null;
  history: QAPair[];
  questionNo: number;
  language: InterviewLanguage;
}

function stageLabel(stage: string): string {
  const map: Record<string, string> = {
    below_10th: "currently studying below Class 10",
    "10th_passed": "has completed Class 10 (SSC / Secondary School)",
    "12th_passed": "has completed Class 12 (HSC / Higher Secondary)",
    graduation: "is at the graduation level",
  };
  return map[stage] ?? stage;
}

function languageInstruction(language: InterviewLanguage): string {
  switch (language) {
    case "hindi":
      return `LANGUAGE RULE (sabse zaroori rule):
सभी प्रश्न सरल, रोज़मर्रा की हिंदी में पूछें — जैसे कोई दोस्त बात करता हो।
हमेशा "आप" का उपयोग करें — "तू", "तेरा", "तुम" कभी नहीं।
मुश्किल शब्द न इस्तेमाल करें। प्रश्न छोटे और सीधे रखें।`;

    case "hinglish":
      return `LANGUAGE RULE (most important rule):
Ask in natural Hinglish — exactly how young Indians speak to each other in real life.
Always use "aap" — never "tu", "teri", "tujhe", "tera".
Keep it casual, short, and easy — like a friendly chat, not a formal interview.
Examples of the right tone:
- "Aapko kaunse subjects genuinely interesting lagte hain?"
- "Akele kaam karna pasand hai ya team ke saath?"
- "Pressure mein aap generally kaisa feel karte hain?"
The student may answer in any language — that is completely fine.`;

    default:
      return `LANGUAGE RULE: Ask in clear, simple, everyday English — like a friendly conversation. The student may answer in any language — that is fine.`;
  }
}

function buildPrompt(ctx: InterviewContext): string {
  const { stage, stream, subjects, graduationDegree, history, questionNo, language } = ctx;

  let profile = `Academic stage: ${stageLabel(stage)}`;
  if (stream) profile += `\nStream: ${stream}`;
  if (subjects && subjects.length > 0) profile += `\nSubjects: ${subjects.join(", ")}`;
  if (graduationDegree) profile += `\nDegree: ${graduationDegree}`;

  let historyBlock = "";
  if (history.length > 0) {
    historyBlock = "\n\nCONVERSATION SO FAR:\n";
    history.forEach((qa, i) => {
      historyBlock += `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}\n\n`;
    });
  }

  const areaIndex = (questionNo - 1) % PROFILE_AREAS.length;
  const suggestedArea = PROFILE_AREAS[areaIndex];

  let taskInstruction: string;
  if (questionNo === 1) {
    taskInstruction = `This is the opening question. Make it warm and simple — something that immediately makes the student feel comfortable talking. Tie it naturally to their academic background. Do NOT use "tell me about yourself."`;
  } else if (questionNo === TOTAL_QUESTIONS) {
    taskInstruction = `This is the last question. Ask something simple and forward-looking — what does the student hope their life will look like in the future? Keep it short and easy to answer.`;
  } else {
    taskInstruction = `Ask about: "${suggestedArea}".
Check the conversation history — if this area was already clearly covered, pick the nearest uncovered area from the profile list.
Ask the simplest, most direct version of the question. No need to be indirect or clever.`;
  }

  return `You are having a casual, friendly chat with an Indian student to understand them better for career guidance.

Your job is NOT to test the student. Your job is to understand them — their interests, personality, strengths, and goals — so that good career options can be suggested to them later.

STUDENT PROFILE:
${profile}
${historyBlock}
${languageInstruction(language)}

YOUR STYLE:
- Sound like a friendly, curious person — not a counsellor or examiner
- Ask short, simple, direct questions
- Use everyday words only — no jargon, no complex phrasing
- One question at a time — never combine two questions
- Do NOT begin with "That's great", "Interesting", "Wonderful", "Bahut achha", or any filler affirmation
- Do NOT repeat or rephrase a question already asked
- Do NOT make the student feel like they are being tested or evaluated

WHAT TO ASK NOW:
${taskInstruction}

OUTPUT RULES:
- Return ONLY the question — nothing else
- Maximum 2 sentences — shorter is better
- Must be a complete sentence — do not cut off mid-way
- No numbering, no label, no prefix`;
}

// ── aicredits.in OpenAI-compatible endpoint ───────────────────
const MODEL = "google/gemini-2.5-flash";
const BASE_URL = "https://api.aicredits.in/v1";

interface LLMCallError extends Error {
  status: number;
}

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY || process.env.GENINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY environment variable is not set");
  return key;
}

async function callAI(
  prompt: string,
  opts: { json?: boolean; maxTokens: number },
): Promise<string> {
  const body: Record<string, unknown> = {
    model: MODEL,
    messages: [{ role: "user", content: prompt }],
    max_tokens: opts.maxTokens,
  };
  if (opts.json) body.response_format = { type: "json_object" };

  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const err = new Error(
      `AI request failed (${res.status}): ${text.slice(0, 300)}`,
    ) as LLMCallError;
    err.status = res.status;
    throw err;
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new Error("AI returned an empty response");
  }
  return content.trim();
}

function isQuotaError(err: unknown): boolean {
  if (err && typeof err === "object" && "status" in err) {
    return (err as { status: number }).status === 429;
  }
  return false;
}

export class QuotaExceededError extends Error {
  constructor() {
    super("AI quota exceeded. Please try again in a few hours.");
    this.name = "QuotaExceededError";
  }
}

export async function generateQuestion(ctx: InterviewContext): Promise<string> {
  const prompt = buildPrompt(ctx);
  const MAX_ATTEMPTS = 3;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { maxTokens: 512 });
      const cleaned = raw.replace(/^["'""\u201c\u201d]|["'""\u201c\u201d]$/g, "").trim();
      if (cleaned.length > 10) return cleaned;
      throw new Error("AI returned an empty or too-short response");
    } catch (err) {
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt === MAX_ATTEMPTS - 1) throw err;
      await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
    }
  }

  throw new QuotaExceededError();
}

// ─────────────────────────────────────────────────────────────
// STUDENT PROFILE GENERATION
// ─────────────────────────────────────────────────────────────

export interface StudentProfileData {
  narrativeSummary: string;
  interests: string[];
  strengths: string[];
  dislikes: string[];
  learningStyle: string;
  workingStyle: string;
  peopleVsSystems: string;
  creativityVsLogic: string;
  stabilityVsFreedom: string;
  financialMindset: string;
  studyPatience: string;
  pressureHandling: string;
  motivations: string[];
  futureGoals: string;
  constraints: string[];
  personalityNotes: string[];
  careerAvoidance: string[];
  confidenceScore: number;
}

export async function generateStudentProfile(params: {
  stage: string;
  stream?: string | null;
  subjects?: string[];
  graduationDegree?: string | null;
  qa: QAPair[];
}): Promise<StudentProfileData> {
  let background = `Academic stage: ${stageLabel(params.stage)}`;
  if (params.stream) background += `\nStream: ${params.stream}`;
  if (params.subjects?.length) background += `\nSubjects: ${params.subjects.join(", ")}`;
  if (params.graduationDegree) background += `\nDegree: ${params.graduationDegree}`;

  const qaBlock = params.qa
    .map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`)
    .join("\n\n");

  const prompt = `You are analyzing a completed career discovery interview with an Indian student.
Create a detailed, honest student profile based only on what the student actually said.
Do not invent traits — only extract what is genuinely evident from their answers.

STUDENT BACKGROUND:
${background}

FULL INTERVIEW:
${qaBlock}

Generate a JSON object with exactly these fields:

{
  "narrativeSummary": "3–4 rich paragraphs in warm third-person. Cover: who this student is, their academic background, personality, what drives them, what they struggle with, and the life they want. This is the most important field — be specific, not generic.",

  "interests": ["5–10 specific interests clearly expressed or strongly implied in their answers"],
  "strengths": ["4–8 genuine strengths — observed from how they answered AND what they said"],
  "dislikes": ["3–6 things they clearly dislike, avoid, or find draining"],

  "learningStyle": "exactly one of: hands-on | reading | watching | experimenting | being-taught | mixed",
  "workingStyle": "exactly one of: solo | team | mixed",
  "peopleVsSystems": "exactly one of: people | systems | both",
  "creativityVsLogic": "exactly one of: creative | logical | balanced",
  "stabilityVsFreedom": "exactly one of: stability | freedom | balanced",
  "financialMindset": "exactly one of: security-first | growth-first | impact-first | balanced",
  "studyPatience": "exactly one of: low | medium | high",
  "pressureHandling": "exactly one of: calm | avoidant | adaptive | struggles",

  "motivations": ["3–6 things that genuinely motivate this student, extracted from answers"],
  "futureGoals": "1–3 sentences on what life they want in 5–10 years",
  "constraints": ["real constraints mentioned: family pressure, finances, location, responsibilities — empty array if none mentioned"],

  "personalityNotes": ["3–5 specific behavioural or personality observations from the interview"],
  "careerAvoidance": ["fields or types of work they explicitly dislike or seem clearly unsuited for — empty array if none"],

  "confidenceScore": a number 0–100 — how clearly and honestly the student expressed themselves (85–100: very clear and self-aware; 60–84: reasonably clear; 40–59: somewhat vague; below 40: very unclear or evasive answers)
}

Return ONLY the JSON object. No explanation. No markdown. No code block wrapper.`;

  const MAX_ATTEMPTS = 3;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 4096 });
      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();

      const parsed = JSON.parse(cleaned) as StudentProfileData;
      if (!parsed.narrativeSummary || !Array.isArray(parsed.interests)) {
        throw new Error("AI returned incomplete profile JSON");
      }
      return parsed;
    } catch (err) {
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt === MAX_ATTEMPTS - 1) throw err;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }

  throw new QuotaExceededError();
}

// ─────────────────────────────────────────────────────────────
// CAREER RECOMMENDATION GENERATION
// ─────────────────────────────────────────────────────────────

// Minimum total career cards required per rank group.
export const MIN_CARDS: Record<number, number> = { 1: 10, 2: 15, 3: 25 };

export interface CareerCardData {
  careerName: string;
  qualification: string;        // e.g. "B.Tech CS" | "12th PCM" | "MBBS"
  salaryRange: string;          // e.g. "₹25K–₹3L+"
  pathToAchieve: string;        // e.g. "12th PCM → JEE → B.Tech CS"
  competitionLevel: string;     // "Low" | "Moderate" | "High" | "Very High"
  requiredSkills: string[];     // max 5 items, each ≤3 words
  growthScope: string;          // "Low" | "Moderate" | "High"
  workLifeBalance: string;      // "Low" | "Medium" | "High"
  jobSecurity: string;          // "Low" | "Medium" | "High"
  preparationCost: string;      // e.g. "₹2L–₹15L" | "Low" | "High"
  timeInvestment: string;       // e.g. "4 Years" | "6 Months"
  workEnvironment: string;      // e.g. "Office • Hybrid" | "Remote" | "Field"
  aiAutomationImpact: string;   // "Low Risk" | "Medium Risk" | "High Risk" | "Supportive"
  backupOptions: string[];      // max 3 items, each ≤3 words
  isExamRoute?: boolean;        // true for grouped govt exam routes (SSC CGL, UPSC, State PSC…)
  jobsViaExam?: string[];       // posts accessible via this exam, only when isExamRoute true
  recommendationRating: number; // 1–7
}

export interface RecCategoryData {
  name: string;
  description: string;
  cards: CareerCardData[];
}

export interface RecModeData {
  summary: string;
  categories: RecCategoryData[];
}

/** Saved student profile fields needed to generate recommendations. */
export interface ProfileForRec {
  stage: string;
  stream?: string | null;
  subjects?: string[];
  graduationDegree?: string | null;
  narrativeSummary?: string | null;
  interests: string[];
  strengths: string[];
  dislikes: string[];
  learningStyle?: string | null;
  workingStyle?: string | null;
  peopleVsSystems?: string | null;
  creativityVsLogic?: string | null;
  stabilityVsFreedom?: string | null;
  financialMindset?: string | null;
  studyPatience?: string | null;
  pressureHandling?: string | null;
  motivations: string[];
  futureGoals?: string | null;
  constraints: string[];
  personalityNotes: string[];
  careerAvoidance: string[];
}

const REC_MODE_DEFS: Record<number, { title: string; brief: string; ratingHint: string }> = {
  1: {
    title: "Best for you",
    brief:
      "the careers that fit this student BEST overall — the strongest alignment between their personality, interests, strengths, goals, and what is realistically achievable from their current stage",
    ratingHint: "These are the top fits — most cards should be rated 5–7.",
  },
  2: {
    title: "2nd best for you",
    brief:
      "strong alternative careers that fit well but are a slightly less perfect match than the best group — solid options the student should seriously consider",
    ratingHint: "Solid fits — most cards rated 4–6.",
  },
  3: {
    title: "3rd best for you",
    brief:
      "worth-considering and backup careers — decent fits or safety options that broaden the student's choices",
    ratingHint: "Reasonable fits / backups — most cards rated 3–5.",
  },
};

/** Stage- and stream-specific eligibility rules the model MUST respect. */
function eligibilityRules(
  stage: string,
  stream?: string | null,
  subjects?: string[],
  graduationDegree?: string | null,
): string {
  switch (stage) {
    case "below_10th":
      return `The student is still studying BELOW Class 10 and has NOT chosen a stream yet. Every major field is still open to them.
- Frame each career's path starting from "which stream to choose after Class 10".
- Do NOT exclude any career based on stream — they have not chosen one yet.
- Do NOT recommend careers as if the student has already completed Class 12 or graduation. The path must always begin from their current class.`;
    case "10th_passed":
      return `The student has PASSED Class 10 and is about to choose a stream. All major fields are still open.
- Frame each career's path starting from the stream and subjects they should pick now after Class 10.
- Do NOT exclude careers based on stream (not chosen yet).
- The path must begin from stream selection — never assume Class 12 or a degree is already done.`;
    case "12th_passed":
      return `The student has COMPLETED Class 12 with stream "${stream ?? "unspecified"}"${
        subjects?.length ? ` and subjects: ${subjects.join(", ")}` : ""
      }.
HARD ELIGIBILITY RULES — you MUST respect these. Never recommend a career the student is now ineligible for:
- Commerce students: do NOT recommend MBBS/medical, or engineering that requires PCM. Valid: CA, CS, CMA, CFA, finance, economics, business, management, law, design, civil services, data/analytics via BCA/BSc.
- Science (PCM) students: valid are engineering, technology, architecture, data science, pure sciences, and broadly accessible fields. Pure MBBS/medical is NOT valid unless they also studied Biology.
- Science (PCB) students: valid are medical, life sciences, biotech, pharmacy, psychology, nutrition, and broadly accessible fields. Core engineering needing maths is NOT valid.
- Arts/Humanities students: valid are law, civil services, design, journalism, psychology, social work, languages, humanities, management. Do NOT recommend engineering or medical.
- The "pathToAchieve" must start from "just finished Class 12".`;
    case "graduation":
      return `The student is at GRADUATION level. Their degree: "${graduationDegree ?? "unspecified"}".
- Match careers using this degree. Recommend careers that build on it, sensible pivots from it, and broadly accessible paths (civil services, management, public sector).
- Do NOT recommend careers that require a completely different undergraduate degree the student does not have (e.g. do not recommend "Doctor" to a B.Com graduate).
- The "pathToAchieve" must start from their current degree.`;
    default:
      return `Recommend stage-appropriate careers. The path for every career MUST start from where the student currently is.`;
  }
}

function buildProfileBlock(p: ProfileForRec): string {
  return [
    `Academic stage: ${stageLabel(p.stage)}`,
    p.stream ? `Stream: ${p.stream}` : "",
    p.subjects?.length ? `Subjects: ${p.subjects.join(", ")}` : "",
    p.graduationDegree ? `Degree: ${p.graduationDegree}` : "",
    "",
    p.narrativeSummary ? `Summary: ${p.narrativeSummary}` : "",
    p.interests.length ? `Interests: ${p.interests.join(", ")}` : "",
    p.strengths.length ? `Strengths: ${p.strengths.join(", ")}` : "",
    p.dislikes.length ? `Dislikes: ${p.dislikes.join(", ")}` : "",
    p.learningStyle ? `Learning style: ${p.learningStyle}` : "",
    p.workingStyle ? `Working style: ${p.workingStyle}` : "",
    p.peopleVsSystems ? `People vs systems: ${p.peopleVsSystems}` : "",
    p.creativityVsLogic ? `Creativity vs logic: ${p.creativityVsLogic}` : "",
    p.stabilityVsFreedom ? `Stability vs freedom: ${p.stabilityVsFreedom}` : "",
    p.financialMindset ? `Financial mindset: ${p.financialMindset}` : "",
    p.studyPatience ? `Study patience: ${p.studyPatience}` : "",
    p.pressureHandling ? `Under pressure: ${p.pressureHandling}` : "",
    p.motivations.length ? `Motivations: ${p.motivations.join(", ")}` : "",
    p.futureGoals ? `Future goals: ${p.futureGoals}` : "",
    p.constraints.length ? `Constraints: ${p.constraints.join(", ")}` : "",
    p.personalityNotes.length ? `Personality notes: ${p.personalityNotes.join("; ")}` : "",
    p.careerAvoidance.length ? `Wants to avoid: ${p.careerAvoidance.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Whether a category name refers to government / public-sector careers. */
export function isGovernmentCategory(name: string): boolean {
  return /government|public sector|civil service|govt/i.test(name);
}

function nonEmpty(s: unknown): s is string {
  return typeof s === "string" && s.trim().length > 0;
}

function validateRecMode(m: RecModeData): void {
  if (!m || !Array.isArray(m.categories) || m.categories.length === 0) {
    throw new Error("Invalid recommendation: no categories");
  }

  // MANDATORY: every mode must carry a government / public-sector category.
  if (!m.categories.some((c) => nonEmpty(c.name) && isGovernmentCategory(c.name))) {
    throw new Error("Invalid recommendation: missing Government Career Options category");
  }

  let totalCards = 0;
  for (const c of m.categories) {
    if (!nonEmpty(c.name) || !Array.isArray(c.cards) || c.cards.length === 0) {
      throw new Error("Invalid recommendation: category missing name or cards");
    }
    for (const card of c.cards) {
      totalCards++;
      if (
        !nonEmpty(card.careerName) ||
        typeof card.recommendationRating !== "number" ||
        Number.isNaN(card.recommendationRating)
      ) {
        throw new Error("Invalid recommendation: incomplete career card");
      }
    }
  }

  if (totalCards === 0) {
    throw new Error("Invalid recommendation: no career cards");
  }
}

/**
 * Generate ONE recommendation mode (Best / 2nd best / 3rd best) for a student.
 * Eligibility-first, then fit. Always includes a "Government Career Options" category.
 * Tries each model in MODELS; retries once per model on invalid JSON output.
 */
export async function generateRecommendationMode(params: {
  profile: ProfileForRec;
  rank: number;
  excludeCareers: string[];
}): Promise<RecModeData> {
  const mode = REC_MODE_DEFS[params.rank] ?? REC_MODE_DEFS[1];
  const p = params.profile;

  const excludeBlock = params.excludeCareers.length
    ? `\n\nALREADY RECOMMENDED in higher-ranked groups — DO NOT repeat any of these, choose different careers:\n${params.excludeCareers.join(", ")}`
    : "";

  const prompt = `You are an expert Indian career counsellor creating career recommendations for a student.

STUDENT PROFILE:
${buildProfileBlock(p)}

ELIGIBILITY RULES (most important — never break these):
${eligibilityRules(p.stage, p.stream, p.subjects, p.graduationDegree)}
${excludeBlock}

YOUR TASK:
Generate the "${mode.title}" group of careers — ${mode.brief}.
Rank careers by ELIGIBILITY FIRST (only careers truly achievable from this student's stage and stream), then by FIT with their profile.
${mode.ratingHint}

CARD COUNT TARGET (mandatory):
${params.rank === 1 ? "Generate AT LEAST 10 career cards total. Use 3–5 categories with 2–4 cards each." : ""}${params.rank === 2 ? "Generate AT LEAST 15 career cards total. Use 4–6 categories with 2–4 cards each." : ""}${params.rank === 3 ? "Generate AT LEAST 25 career cards total. Use 5–8 categories with 3–5 cards each." : ""}
Only include careers that genuinely fit this student — do NOT pad with irrelevant options to reach the count. Quality > quantity, but aim to hit the target.

CATEGORY RULES:
Group the careers into categories YOU decide based on the careers (e.g. "Engineering & Technology", "Creative & Design", "Business & Finance"). Do NOT use fixed categories — let the careers define the grouping.

MANDATORY GOVERNMENT CATEGORY:
One category MUST be named exactly "Government Career Options". It should contain 1–3 eligible government / public-sector careers.

GOVERNMENT CARD RULES (read carefully):
India has two kinds of government careers:
1. GROUPED EXAM ROUTES — one exam unlocks many posts (SSC CGL, UPSC Civil Services, State PSC, IBPS PO, RRB NTPC, NDA, etc.). For these: set "isExamRoute": true and list 3–6 specific posts in "jobsViaExam". The careerName is the EXAM name, not a specific post.
2. DIRECT SELECTION POSTS — individually and separately recruited (e.g. ISRO Scientist, HAL Engineer, specific PSU direct recruit). For these: set "isExamRoute": false and omit "jobsViaExam".
NEVER suggest a single post title (e.g. "Income Tax Officer") as a direct career — it is accessed via a grouped exam (SSC CGL), not individually.

COMPACT CARD FORMAT — STRICT RULES:
Every field must be ultra-short (chip/badge style). No sentences. No paragraphs. No explanations.

Field rules and EXACT examples:
"careerName"         → 1–4 words. "Software Engineer" | "SSC CGL" | "UPSC Civil Services"
"qualification"      → ≤5 words. "B.Tech CS" | "12th PCM" | "Any Graduation" | "B.Com / CA"
"salaryRange"        → Indian short format. "₹20K–₹1L+" | "₹50K–₹3L+"
"pathToAchieve"      → arrow steps, ≤12 words. "12th PCM → JEE → B.Tech CS"
"competitionLevel"   → exactly: "Low" | "Moderate" | "High" | "Very High"
"requiredSkills"     → 3–5 items, ≤3 words each. ["Coding","Logic","Debugging"]
"growthScope"        → exactly: "Low" | "Moderate" | "High"
"workLifeBalance"    → exactly: "Low" | "Medium" | "High"
"jobSecurity"        → exactly: "Low" | "Medium" | "High"
"preparationCost"    → short. "₹1L–₹15L" | "Low" | "High"
"timeInvestment"     → number+unit. "4 Years" | "6 Months"
"workEnvironment"    → short labels, • separated. "Office • Hybrid" | "Remote" | "Field"
"aiAutomationImpact" → exactly: "Low Risk" | "Medium Risk" | "High Risk" | "Supportive"
"backupOptions"      → 2–3 items, ≤3 words each. ["Data Analyst","Lecturer"]
"isExamRoute"        → true for grouped exam routes, false otherwise
"jobsViaExam"        → only when isExamRoute true. ["Tax Inspector","Sub-Inspector","Auditor"]
"recommendationRating" → integer 1–7

FORBIDDEN: sentences, hedging, "depends on", "approximately", any value > 15 words.

Return a JSON object with EXACTLY this structure (show one regular card and one exam-route card as examples):
{
  "summary": "1 short sentence on why this group fits the student",
  "categories": [
    {
      "name": "Engineering & Technology",
      "description": "Strong logical and technical fit",
      "cards": [
        {
          "careerName": "Software Engineer",
          "qualification": "B.Tech CS",
          "salaryRange": "₹25K–₹3L+",
          "pathToAchieve": "12th PCM → JEE → B.Tech CS",
          "competitionLevel": "High",
          "requiredSkills": ["Coding", "Logic", "Problem Solving"],
          "growthScope": "High",
          "workLifeBalance": "Medium",
          "jobSecurity": "High",
          "preparationCost": "₹2L–₹15L",
          "timeInvestment": "4 Years",
          "workEnvironment": "Office • Hybrid",
          "aiAutomationImpact": "Supportive",
          "backupOptions": ["Data Analyst", "Business Analyst"],
          "isExamRoute": false,
          "recommendationRating": 6
        }
      ]
    },
    {
      "name": "Government Career Options",
      "description": "Stable, secure public-sector paths",
      "cards": [
        {
          "careerName": "SSC CGL",
          "qualification": "Any Graduation",
          "salaryRange": "₹25K–₹1.5L",
          "pathToAchieve": "Graduation → SSC CGL Exam → Group B/C Post",
          "competitionLevel": "Very High",
          "requiredSkills": ["Reasoning", "Maths", "English"],
          "growthScope": "Moderate",
          "workLifeBalance": "High",
          "jobSecurity": "High",
          "preparationCost": "₹5K–₹50K",
          "timeInvestment": "1–2 Years",
          "workEnvironment": "Office • Field",
          "aiAutomationImpact": "Low Risk",
          "backupOptions": ["SSC CHSL", "Banking"],
          "isExamRoute": true,
          "jobsViaExam": ["Tax Inspector", "Sub-Inspector", "Auditor", "Assistant"],
          "recommendationRating": 5
        }
      ]
    }
  ]
}

Return ONLY the JSON object. No explanation, no markdown, no code block wrapper.`;

  const MAX_ATTEMPTS = 3;
  let lastErr: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 16384 });
      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();

      const parsed = JSON.parse(cleaned) as RecModeData;
      validateRecMode(parsed);
      console.log(`[recGen] Success on attempt ${attempt + 1}`);
      return parsed;
    } catch (err) {
      const status =
        err && typeof err === "object" && "status" in err
          ? (err as { status: number }).status
          : "?";
      const msg = err instanceof Error ? err.message.slice(0, 200) : String(err);
      console.error(`[recGen] Attempt ${attempt + 1} failed — status:${status} — ${msg}`);
      lastErr = err;
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt < MAX_ATTEMPTS - 1) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("Recommendation generation failed");
}

/**
 * Generate government/public-sector FILL cards for a mode that fell below its
 * minimum career count. All returned cards are grouped exam-route careers
 * (isExamRoute: true). Non-fatal — returns [] on failure so generation can proceed.
 */
export async function generateGovtFillCards(params: {
  profile: ProfileForRec;
  needed: number;
  excludeCareers: string[];
}): Promise<CareerCardData[]> {
  const p = params.profile;
  const excludeBlock = params.excludeCareers.length
    ? `\nDo NOT repeat any of these already-suggested careers: ${params.excludeCareers.join(", ")}`
    : "";

  const prompt = `You are an expert Indian government career counsellor.

STUDENT PROFILE:
${buildProfileBlock(p)}

ELIGIBILITY:
${eligibilityRules(p.stage, p.stream, p.subjects, p.graduationDegree)}
${excludeBlock}

TASK:
Generate exactly ${params.needed} government/public-sector career cards for this student.

RULES:
- Every card MUST be a GROUPED EXAM ROUTE (one exam → many posts). Examples: SSC CGL, SSC CHSL, UPSC Civil Services, UPSC CDS, NDA, State PSC, IBPS PO, IBPS Clerk, SBI PO, RRB NTPC, RRB Group D, CAPF AC, etc.
- Set "isExamRoute": true for ALL cards.
- Put the EXAM NAME as careerName (not a single post title).
- List 3–6 specific posts accessible via the exam in "jobsViaExam".
- Only include exams this student is genuinely eligible for based on their stage and stream.
- COMPACT format — no sentences, no paragraphs — chip/badge values only.

Return a JSON object:
{
  "cards": [
    {
      "careerName": "SSC CGL",
      "qualification": "Any Graduation",
      "salaryRange": "₹25K–₹1.5L",
      "pathToAchieve": "Graduation → SSC CGL Exam → Group B/C Post",
      "competitionLevel": "Very High",
      "requiredSkills": ["Reasoning", "Maths", "English"],
      "growthScope": "Moderate",
      "workLifeBalance": "High",
      "jobSecurity": "High",
      "preparationCost": "₹5K–₹50K",
      "timeInvestment": "1–2 Years",
      "workEnvironment": "Office • Field",
      "aiAutomationImpact": "Low Risk",
      "backupOptions": ["SSC CHSL", "Banking"],
      "isExamRoute": true,
      "jobsViaExam": ["Tax Inspector", "Sub-Inspector", "Auditor", "Assistant"],
      "recommendationRating": 5
    }
  ]
}

Return ONLY the JSON object. No explanation, no markdown, no code block wrapper.`;

  const MAX_ATTEMPTS = 2;
  let lastErr: unknown;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 8192 });
      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();
      const parsed = JSON.parse(cleaned) as { cards: CareerCardData[] };
      if (!Array.isArray(parsed.cards)) throw new Error("Invalid govt fill response: no cards array");
      console.log(`[govtFill] Generated ${parsed.cards.length} fill card(s)`);
      return parsed.cards.slice(0, params.needed);
    } catch (err) {
      console.error(`[govtFill] Attempt ${attempt + 1} failed:`, err);
      lastErr = err;
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt < MAX_ATTEMPTS - 1) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  console.error("[govtFill] All attempts failed — proceeding without fill:", lastErr);
  return [];
}
