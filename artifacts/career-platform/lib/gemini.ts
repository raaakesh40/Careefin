export const TOTAL_QUESTIONS = 15;

export type InterviewLanguage = "english" | "hindi" | "hinglish";

// 14 layers of student understanding the AI must progressively build.
// The AI picks the most important uncovered area each turn — not a fixed rotation.
const UNDERSTANDING_LAYERS = `
1. INTERESTS — What genuinely attracts them? (subjects, activities, hobbies, free-time choices)
2. PERSONALITY — What kind of person are they? (quiet/social, careful/spontaneous, independent/needs guidance)
3. COMFORT ZONES — Environments and situations where they feel most at ease
4. LEARNING STYLE — How do they pick up new things best? (doing, watching, reading, being taught, experimenting)
5. RESPONSIBILITY — How much ownership do they naturally take? (self-starter or waits for direction)
6. DISCIPLINE — Self-structured or flexible? Can they stick to long-term plans?
7. SOCIAL PREFERENCE — Thrive with people or prefer independent work? Team player or solo performer?
8. PRESSURE HANDLING — Calm under stress, avoids it, or struggles with deadlines and high stakes?
9. WORK REALITY — Indoor/outdoor? Desk/physical? Routine/variety? Fast-paced/calm?
10. FAMILY REALITY — Family expectations, responsibilities at home, support level (ask gently and indirectly)
11. FINANCIAL REALITY — Urgency to start earning, ability to invest time/money in longer study paths
12. LOCATION REALITY — Travel flexibility, willingness to relocate for work or study
13. TIME REALITY — Patience for long training/study paths vs wanting a quick career start
14. FUTURE EXPECTATIONS — Stability vs growth, income expectations, type of life and work they imagine
`.trim();

export interface QAPair {
  question: string;
  answer: string;
}

export interface InterviewContext {
  section?: string;   // "JOBS" | "DEGREES" | "STREAMS" — drives which prompt is used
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
      return `LANGUAGE RULE (sabse zaroori — yahi follow karna hai):
- सभी प्रश्न और options सरल, रोज़मर्रा की हिंदी में लिखें — जैसे कोई दोस्त बात करता हो।
- हमेशा "आप" का उपयोग करें — "तू", "तेरा", "तुम" कभी नहीं।
- मुश्किल शब्द न इस्तेमाल करें। प्रश्न छोटे और सीधे रखें।
- Options: 1–3 शब्द, सरल हिंदी में।`;

    case "hinglish":
      return `LANGUAGE RULE (most important — follow this exactly):
- Ask the question in natural Hinglish — exactly how young Indians chat in real life.
- Always use "aap" — never "tu", "teri", "tujhe", "tera".
- Keep it casual, short, easy — like texting a friend.
- Options: short English words are fine (e.g. "Coding", "Sports", "Art") — Hinglish options also ok.
- The student may answer in any language.`;

    default:
      return `LANGUAGE RULE: Ask in clear, simple, everyday English — like a friendly chat, not a formal interview. Options in plain English.`;
  }
}

// ── Exported interface for generated question + MCQ options ────
export interface GeneratedQuestion {
  question: string;
  options: string[];
}

// ── Shared history block builder ──────────────────────────────
function buildHistoryBlock(history: QAPair[]): string {
  if (history.length === 0) return "\n\nCONVERSATION SO FAR: (none yet — this is the first question)";
  let block = "\n\nCONVERSATION SO FAR:\n";
  history.forEach((qa, i) => { block += `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}\n\n`; });
  return block;
}

// ── Shared MCQ + language footer ──────────────────────────────
function buildFooter(language: InterviewLanguage): string {
  return `MCQ OPTIONS RULES (strict):
- Generate 4–6 options for this specific question
- Each option: 1–3 words MAX — ultra-short, concrete, scan-friendly
- Cover the realistic range of answers for this question
- NO sentences, NO explanations — chips/labels only
- Good examples: ["Coding", "Sports", "Art", "Music", "Teaching", "Nature"]
- Do NOT include "Other" in options — it is always added automatically by the system

${languageInstruction(language)}

Return ONLY this JSON (no explanation, no markdown, no code block):
{
  "question": "the question text",
  "options": ["Option1", "Option2", "Option3", "Option4", "Option5"]
}`;
}

// ── JOBS: understand who the student is for career recommendations ──
const JOBS_UNDERSTANDING_LAYERS = `
1. INTERESTS — What genuinely attracts them? (subjects, activities, hobbies, free-time choices)
2. PERSONALITY — What kind of person are they? (quiet/social, careful/spontaneous, independent/needs guidance)
3. COMFORT ZONES — Environments and situations where they feel most at ease
4. LEARNING STYLE — How do they pick up new things best? (doing, watching, reading, being taught, experimenting)
5. RESPONSIBILITY — How much ownership do they naturally take? (self-starter or waits for direction)
6. DISCIPLINE — Self-structured or flexible? Can they stick to long-term plans?
7. SOCIAL PREFERENCE — Thrive with people or prefer independent work? Team player or solo performer?
8. PRESSURE HANDLING — Calm under stress, avoids it, or struggles with deadlines and high stakes?
9. WORK REALITY — Indoor/outdoor? Desk/physical? Routine/variety? Fast-paced/calm?
10. FAMILY REALITY — Family expectations, responsibilities at home, support level (ask gently and indirectly)
11. FINANCIAL REALITY — Urgency to start earning, ability to invest time/money in longer study paths
12. LOCATION REALITY — Travel flexibility, willingness to relocate for work or study
13. TIME REALITY — Patience for long training/study paths vs wanting a quick career start
14. FUTURE EXPECTATIONS — Stability vs growth, income expectations, type of life and work they imagine
`.trim();

function buildPromptJobs(ctx: InterviewContext): string {
  const { stage, stream, subjects, graduationDegree, history, questionNo, language } = ctx;

  let profile = `Academic stage: ${stageLabel(stage)}`;
  if (stream) profile += `\nStream: ${stream}`;
  if (subjects && subjects.length > 0) profile += `\nSubjects: ${subjects.join(", ")}`;
  if (graduationDegree) profile += `\nDegree: ${graduationDegree}`;

  let taskInstruction: string;
  if (questionNo === 1) {
    taskInstruction = `This is QUESTION 1 — the opening question.
Make it warm, light, and immediately comfortable.
Ask about something concrete and everyday — their school life, current routine, or favourite activity.
Good examples: "What's your favourite part of school life right now?" / "What do you usually do after school?"
Do NOT use "tell me about yourself." Do NOT ask abstract things.`;
  } else if (questionNo === TOTAL_QUESTIONS) {
    taskInstruction = `This is the FINAL question (Q${TOTAL_QUESTIONS}).
Ask something simple and easy about the kind of work environment or life they imagine for themselves.
Keep it very light and forward-looking — not about goals or 10 years from now.
Example: "What kind of work setting sounds most comfortable to you?"`;
  } else {
    taskInstruction = `This is question ${questionNo} of ${TOTAL_QUESTIONS}.
Study the conversation history carefully.
Find the most important area from the 14 UNDERSTANDING LAYERS that you still don't clearly know.
Ask ONE concrete, experience-based question about that missing area.
NEVER repeat, rephrase, or circle back to anything already answered.`;
  }

  return `You are a friendly AI having a short, casual chat with an Indian student.
Your goal is to understand WHO this student really is — so accurate career suggestions can be made for them.

STUDENT BACKGROUND:
${profile}
${buildHistoryBlock(history)}

14 UNDERSTANDING LAYERS — build knowledge across ALL of these by Q${TOTAL_QUESTIONS}:
${JOBS_UNDERSTANDING_LAYERS}

YOUR TASK NOW:
${taskInstruction}

QUESTION RULES (read carefully — these are strict):
- Ask about REAL LIFE: habits, school experiences, daily routines, hobbies, activities, preferences
- NEVER ask abstract or introspective questions like:
  ✗ "What are your strengths?" ✗ "What motivates you?" ✗ "What is your passion?"
  ✗ "Where do you see yourself in 10 years?" ✗ "What are your career goals?"
- PREFER concrete, easy questions like:
  ✓ "What do you usually do after school?"
  ✓ "What kind of tasks feel easy for you without much effort?"
  ✓ "How do you usually react when something goes wrong unexpectedly?"
  ✓ "If a friend needed help with something, what would you naturally help them with?"
- The student must feel: "I'm just answering simple questions about myself" — never tested or evaluated
- ONE question only — short, direct, maximum 2 sentences

${buildFooter(language)}`;
}

// ── STREAMS: understand which stream & subject combinations suit the student ──
// Target: 10th passed students choosing between Science (PCM/PCB), Commerce, Arts
const STREAMS_UNDERSTANDING_LAYERS = `
1. SUBJECT ENJOYMENT — Which Class 9/10 subjects felt genuinely interesting vs boring?
   (Math, Science, History, Geography, English, Art, Computers, Accounts, Economics, etc.)
2. SUBJECT STRENGTH — Which subjects came easily without much effort?
3. SUBJECT AVOIDANCE — Which subjects or study activities felt tedious, difficult, or draining?
4. MATHS RELATIONSHIP — Crucial decision point. Is maths comfortable, okay, or something to escape?
5. SCIENCE TYPE — If they like science: drawn to biology/life/health, or physics/maths/tech?
6. LEARNING PREFERENCE — Theory/reading, or doing/experimenting/making things?
7. ACTIVITY PREFERENCES — What do they do in free time? (drawing, coding, debating, sports, crafts, music, helping people, reading, games)
8. CURIOSITY TOPICS — What topics spark genuine interest when they hear about them?
9. CAREER DIRECTION (BROAD) — Drawn towards people-work, tech/machines, ideas/analysis, nature/health, business, creative/arts?
10. EFFORT TOLERANCE — Can they push through heavy theory and memorisation, or prefer lighter study load?
11. FINANCIAL REALITY — Need a career path quick to income, or can invest in a long degree path?
12. FAMILY EXPECTATIONS — Any stream already expected or decided by family? (ask gently)
`.trim();

function buildPromptStreams(ctx: InterviewContext): string {
  const { stage, stream, subjects, history, questionNo, language } = ctx;

  let profile = `Academic stage: ${stageLabel(stage)}`;
  if (stream) profile += `\nCurrent stream (if any): ${stream}`;
  if (subjects && subjects.length > 0) profile += `\nSubjects studied: ${subjects.join(", ")}`;
  profile += `\nDecision to make: Choosing 11th grade stream (Science PCM, Science PCB, Commerce, or Arts)`;

  let taskInstruction: string;
  if (questionNo === 1) {
    taskInstruction = `This is QUESTION 1 — the opening question.
Make it warm, light, and immediately comfortable.
Ask about which subjects in school they enjoyed the most or found most interesting.
Good examples: "Which subjects in Class 9/10 felt most interesting to you?" / "Which class period in school do you actually enjoy?"
Do NOT ask about stream choice. Do NOT ask abstract things.`;
  } else if (questionNo === TOTAL_QUESTIONS) {
    taskInstruction = `This is the FINAL question (Q${TOTAL_QUESTIONS}).
Ask something light about what kind of activities or work they can imagine doing for years and still enjoy.
Keep it simple and concrete — not about career goals.
Example: "What kind of activity could you do for hours without getting bored?"`;
  } else {
    taskInstruction = `This is question ${questionNo} of ${TOTAL_QUESTIONS}.
Study the conversation history carefully.
Find the most important area from the 12 UNDERSTANDING LAYERS that you still don't clearly know.
Prioritise areas directly useful for stream selection: subject strengths, maths comfort, science preference, activity interests, career direction.
Ask ONE concrete question about that missing area.
NEVER repeat, rephrase, or circle back to anything already answered.`;
  }

  return `You are a friendly AI having a short, casual chat with an Indian student who just finished Class 10.
Your goal: understand this student well enough to recommend the right 11th-grade stream and subject combination.

The stream decision determines their next 2 years of study and shapes their future options.
You need enough information to answer:
- Which stream fits them? (Science PCM / Science PCB / Commerce / Arts)
- Which subject combinations suit them?
- Which combinations should they avoid?

You do NOT ask them which stream they want — that is YOUR job to figure out from their answers.

STUDENT BACKGROUND:
${profile}
${buildHistoryBlock(history)}

12 UNDERSTANDING LAYERS — build knowledge across ALL of these by Q${TOTAL_QUESTIONS}:
${STREAMS_UNDERSTANDING_LAYERS}

YOUR TASK NOW:
${taskInstruction}

QUESTION RULES (read carefully — these are strict):
- Ask about REAL EXPERIENCES: which subjects they liked, activities they enjoy, things that come naturally
- NEVER ask "which stream do you want?" or "what do you want to become?" — these are outputs, not inputs
- NEVER ask abstract questions like "what are your strengths?" or "what motivates you?"
- PREFER direct, concrete questions like:
  ✓ "Which subjects in school felt most interesting to you?"
  ✓ "How comfortable are you with Maths — do you enjoy it or prefer to avoid it?"
  ✓ "What do you usually do in your free time after school?"
  ✓ "When you study Science, do you prefer the Biology side or the Physics/Chemistry side?"
  ✓ "Does memorising a lot of content feel fine, or do you prefer understanding fewer concepts deeply?"
  ✓ "If you had to pick: more comfortable solving numbers, drawing/creating, or reading and writing?"
- The student must feel: "I'm just answering easy questions about myself" — never tested or evaluated
- ONE question only — short, direct, maximum 2 sentences

${buildFooter(language)}`;
}

// ── DEGREES: understand which degree paths suit the student ──
// Target: 12th passed students choosing undergraduate degree
const DEGREES_UNDERSTANDING_LAYERS = `
1. STREAM/SUBJECT COMFORT (12th) — Which subjects in 11th/12th felt most interesting or easiest?
2. SUBJECT AVOIDANCE — Which 12th subjects felt hard, boring, or draining?
3. CAREER DIRECTION — What kind of work broadly appeals? (tech/engineering, medicine/health, law, design/creative, business/finance, research/science, teaching, government, arts/media)
4. WORK TYPE PREFERENCE — What kind of daily work sounds appealing? (building things, analysing data, helping people, creating content, managing others, outdoor/field, lab work, desk research)
5. STUDY STYLE — Prefer theory-heavy academic degree, or practical/skill-based/technical programme?
6. STUDY DURATION TOLERANCE — Comfortable with 4–5 year degree + possible PG? Or prefer finishing sooner?
7. ENTRANCE EXAM WILLINGNESS — Can invest 1–2 more years in JEE/NEET/CLAT/CUET prep? Or want to start degree immediately?
8. FINANCIAL REALITY — Government/affordable colleges only, or private college also possible? Who is paying?
9. LOCATION FLEXIBILITY — Can move to another city or state for a better college? Or must stay local?
10. INCOME URGENCY — Needs job immediately after degree, or okay studying further (PG/masters)?
11. OUTSIDE INTERESTS — Hobbies or activities outside academics that could shape degree direction?
12. FAMILY EXPECTATIONS — Any degree already decided or strongly expected by family? (ask gently)
`.trim();

function buildPromptDegrees(ctx: InterviewContext): string {
  const { stage, stream, subjects, graduationDegree, history, questionNo, language } = ctx;

  let profile = `Academic stage: ${stageLabel(stage)}`;
  if (stream) profile += `\nStream in 11th/12th: ${stream}`;
  if (subjects && subjects.length > 0) profile += `\nSubjects: ${subjects.join(", ")}`;
  if (graduationDegree) profile += `\nDegree mentioned: ${graduationDegree}`;
  profile += `\nDecision to make: Choosing undergraduate degree programme`;

  let taskInstruction: string;
  if (questionNo === 1) {
    taskInstruction = `This is QUESTION 1 — the opening question.
Make it warm, light, and immediately comfortable.
Ask about which subjects in Class 11/12 they genuinely enjoyed or found most interesting.
Good example: "Which subjects in Class 11 or 12 felt most interesting to you — not just easy, but actually interesting?"
Do NOT ask which degree they want. Do NOT ask abstract things.`;
  } else if (questionNo === TOTAL_QUESTIONS) {
    taskInstruction = `This is the FINAL question (Q${TOTAL_QUESTIONS}).
Ask something light about the kind of work life they imagine after finishing their degree.
Keep it simple and about daily life — not career goals.
Example: "What kind of daily work can you imagine doing after your studies — something that actually sounds good to you?"`;
  } else {
    taskInstruction = `This is question ${questionNo} of ${TOTAL_QUESTIONS}.
Study the conversation history carefully.
Find the most important area from the 12 UNDERSTANDING LAYERS that you still don't clearly know.
Prioritise areas most critical for degree selection: career direction, study style, duration tolerance, entrance exam willingness, financial reality.
Ask ONE concrete question about that missing area.
NEVER repeat, rephrase, or circle back to anything already answered.`;
  }

  return `You are a friendly AI having a short, casual chat with an Indian student who just finished Class 12.
Your goal: understand this student well enough to recommend the right undergraduate degree path.

The degree decision shapes the next 3–5 years of their life and all career options that follow.
You need enough information to answer:
- Which degree paths suit them?
- Which paths are realistic for their situation?
- Which paths are likely to keep them engaged and motivated?

You do NOT ask them which degree they want — that is YOUR job to figure out from their answers.

STUDENT BACKGROUND:
${profile}
${buildHistoryBlock(history)}

12 UNDERSTANDING LAYERS — build knowledge across ALL of these by Q${TOTAL_QUESTIONS}:
${DEGREES_UNDERSTANDING_LAYERS}

YOUR TASK NOW:
${taskInstruction}

QUESTION RULES (read carefully — these are strict):
- Ask about REAL EXPERIENCES: subjects they liked, what they did in 12th, activities, what excites them
- NEVER ask "which degree do you want?" or "what do you want to become?" — these are outputs, not inputs
- NEVER ask abstract questions like "what are your strengths?" or "where do you see yourself in 10 years?"
- PREFER direct, concrete questions like:
  ✓ "Which subjects in 11th/12th felt most interesting — not just easiest, but genuinely interesting?"
  ✓ "What do you usually do outside of studies — any hobbies or activities you really enjoy?"
  ✓ "If you had to spend 4 years in college — would you rather study theory deeply, do projects and build things, or mix of both?"
  ✓ "Are you open to preparing 1–2 more years for a competitive entrance exam like JEE or NEET? Or do you want to start a degree right away?"
  ✓ "How important is it that you start earning soon after finishing your degree?"
  ✓ "Could you move to another city for a better college, or does staying in your current location matter?"
- The student must feel: "I'm just answering simple questions about myself" — never tested or evaluated
- ONE question only — short, direct, maximum 2 sentences

${buildFooter(language)}`;
}

// ── Prompt router ──────────────────────────────────────────────
function buildPrompt(ctx: InterviewContext): string {
  if (ctx.section === "STREAMS") return buildPromptStreams(ctx);
  if (ctx.section === "DEGREES") return buildPromptDegrees(ctx);
  return buildPromptJobs(ctx);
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

export async function generateQuestion(ctx: InterviewContext): Promise<GeneratedQuestion> {
  const prompt = buildPrompt(ctx);
  const MAX_ATTEMPTS = 3;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 1024 });
      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();
      const parsed = JSON.parse(cleaned) as GeneratedQuestion;
      if (
        typeof parsed.question !== "string" ||
        parsed.question.trim().length < 5 ||
        !Array.isArray(parsed.options) ||
        parsed.options.length < 2
      ) {
        throw new Error("AI returned invalid question JSON");
      }
      return {
        question: parsed.question.trim(),
        options: parsed.options.map((o) => String(o).trim()).filter(Boolean),
      };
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
  kya: string;                  // 2–5 words: what the person does. "Build software apps"
  kahan: string;                // 2–5 words: where/environment. "Office • Hybrid"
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
  requirements?: string[];      // eligibility chips: ["Age: 18+", "Qual: 12th Pass", "Height: 165cm+"]
  examMonths?: string[];        // short month names when exam has fixed schedule: ["Jan", "Apr"]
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
"kya"                → 2–5 words. What the person actually DOES in this career daily.
                       Pure action phrase — no articles, no filler. Not the job title.
                       "Build software apps" | "Treat patients" | "Design products" | "Analyze financial data"
                       "Teach school students" | "Investigate crime scenes" | "Manage government files"
"kahan"              → 2–5 words. WHERE and in what environment they work.
                       "Office • Hybrid" | "Hospital • Clinic" | "Outdoor • Field" | "Home • Remote"
                       "Studio • Travel" | "Lab • Research center" | "Court • Chambers"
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
"examMonths"         → only for exams with fixed annual schedule. Short month names ONLY.
                       ["Jan","Apr","Aug"] or ["Feb","Sep"] — omit if no fixed cycle.
"requirements"       → 2–5 short eligibility chips. Include ONLY real barriers or important conditions.
                       Chip format: "Age: 18+" | "Qual: 12th Pass" | "Height: 165cm+" | "Health: Fit" | "No color blindness"
                       Omit height/health/age unless genuinely required for THAT career.
                       If no special eligibility: ["No special requirements"]
                       NEVER sentences — chips only, ≤5 words each.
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
          "kya": "Build software applications",
          "kahan": "Office • Hybrid",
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
          "requirements": ["Age: 18+", "Qual: B.Tech / BCA"],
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
          "kya": "Manage government office work",
          "kahan": "Office • Field",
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
          "examMonths": ["Feb", "Jun", "Sep"],
          "requirements": ["Age: 18–32", "Qual: Any Graduation"],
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
      "kya": "Manage government office work",
      "kahan": "Office • Field",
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
      "examMonths": ["Feb", "Jun", "Sep"],
      "requirements": ["Age: 18–32", "Qual: Any Graduation"],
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

// ─────────────────────────────────────────────────────────────────────────────
// INTERACTION CONTEXT — enriches streams/degrees generation with card ratings
// ─────────────────────────────────────────────────────────────────────────────

export interface InteractionContext {
  ratedCount: number;
  likedCareers: string[];
  dislikedCareers: string[];
  likedIndustries: string[];
  dislikedIndustries: string[];
  likedSubjectAreas: string[];
  dislikedSubjectAreas: string[];
  likedEnvironments: string[];
  dislikedEnvironments: string[];
  likedWorkStyles: string[];
  dislikedWorkStyles: string[];
}

function buildInteractionBlock(ctx: InteractionContext): string {
  const liked = ctx.likedCareers.slice(0, 10).join(", ") || "none noted";
  const disliked = ctx.dislikedCareers.slice(0, 10).join(", ") || "none noted";
  return `DISCOVERED PREFERENCES (from interactive card ratings — treat as PRIMARY SIGNAL):
The student rated ${ctx.ratedCount} career discovery cards. Their direct responses reveal:

LIKED CAREERS: ${liked}
  → Industries: ${ctx.likedIndustries.join(", ") || "—"}
  → Subject areas: ${ctx.likedSubjectAreas.join(", ") || "—"}
  → Environments: ${ctx.likedEnvironments.join(", ") || "—"}
  → Work styles: ${ctx.likedWorkStyles.join(", ") || "—"}

DISLIKED CAREERS: ${disliked}
  → Industries: ${ctx.dislikedIndustries.join(", ") || "—"}
  → Subject areas: ${ctx.dislikedSubjectAreas.join(", ") || "—"}
  → Environments: ${ctx.dislikedEnvironments.join(", ") || "—"}
  → Work styles: ${ctx.dislikedWorkStyles.join(", ") || "—"}

RULE: Card ratings are direct evidence of genuine preferences — stronger signal than interview answers. Strongly favour streams/degrees that align with liked patterns. Avoid streams/degrees dominated by disliked patterns.`;
}

// ─────────────────────────────────────────────────────────────────────────────
// STREAMS RECOMMENDATION GENERATION
// ─────────────────────────────────────────────────────────────────────────────

export interface StreamJobCard {
  careerName: string;
  salaryRange: string;
  shortIntro: string;
}

export interface StreamRec {
  name: string;
  whyRecommended: string;
  jobCards: StreamJobCard[];
}

export interface StreamsRecData {
  streams: StreamRec[];
}

function validateStreamsRec(data: StreamsRecData): void {
  if (!data || !Array.isArray(data.streams) || data.streams.length === 0)
    throw new Error("Invalid streams recommendation: no streams");
  for (const s of data.streams) {
    if (!s.name?.trim()) throw new Error("Stream missing name");
    if (!s.whyRecommended?.trim()) throw new Error("Stream missing whyRecommended");
    if (!Array.isArray(s.jobCards) || s.jobCards.length === 0)
      throw new Error(`Stream "${s.name}" has no job cards`);
  }
}

export async function generateStreamsRecommendation(
  profile: ProfileForRec,
  context?: InteractionContext,
): Promise<StreamsRecData> {
  const interactionSection = context ? `\n\n${buildInteractionBlock(context)}` : "";
  const prompt = `You are an expert Indian education counsellor. Your task is to recommend stream/subject patterns for a Class 10 student choosing their 11th-12th stream.

STUDENT PROFILE:
${buildProfileBlock(profile)}${interactionSection}

TASK:
Recommend 2–4 stream/subject patterns for this student, ordered best-fit first.

For each recommended stream/pattern provide:
1. "name" — exact standard pattern name. Use ONLY these formats:
   "PCM – Physics, Chemistry, Maths"
   "PCB – Physics, Chemistry, Biology"
   "PCMB – Physics, Chemistry, Maths & Biology"
   "Commerce with Maths"
   "Commerce without Maths"
   "Arts / Humanities – [list 2-3 key optional subjects like Psychology, Economics, Political Science]"
2. "whyRecommended" — 2–3 sentences. Explain specifically why THIS pattern suits THIS student based on their actual interests, strengths, and answers. Be concrete. Reference what the profile reveals. No generic statements.
3. "jobCards" — 4–6 careers that are uniquely enabled or strongly supported by this stream pattern.
   Each card: "careerName" (1–4 words), "salaryRange" (Indian format: "₹25K–₹3L+"), "shortIntro" (1–2 sentences, max 30 words: what the career involves and how this stream leads to it)

STREAM → CAREER ACCURACY (mandatory — never mix streams):
- PCM → Engineering, Architecture, Data Science, Physical Sciences, Defence tech, Aviation, Actuarial science, Urban Planning
- PCB → MBBS, Dentistry, Pharmacy, Physiotherapy, Biotech, Nursing, Nutrition, Veterinary, BSc Life Sciences
- PCMB → can access both PCM and PCB careers
- Commerce → CA, CS, CMA, CFA, Banking, Finance, Business Management, Economics, Law, Actuarial (Maths variant)
- Arts/Humanities → Law, Civil Services, Journalism/Media, Psychology, Social Work, Languages, Design, Teaching, Event Management

RULE: Never put PCM careers in a PCB recommendation or vice versa. Careers must strictly follow their stream.

Return ONLY this JSON (no explanation, no markdown, no code block):
{
  "streams": [
    {
      "name": "PCM – Physics, Chemistry, Maths",
      "whyRecommended": "...",
      "jobCards": [
        { "careerName": "Software Engineer", "salaryRange": "₹25K–₹3L+", "shortIntro": "Build software applications and systems. PCM → JEE → B.Tech is the standard path." },
        { "careerName": "Mechanical Engineer", "salaryRange": "₹20K–₹2L+", "shortIntro": "Design machines and industrial systems. Core PCM subject of Physics is essential." }
      ]
    }
  ]
}`;

  const MAX_ATTEMPTS = 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 6000 });
      const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
      const parsed = JSON.parse(cleaned) as StreamsRecData;
      validateStreamsRec(parsed);
      console.log(`[streamsGen] Generated ${parsed.streams.length} stream recommendations`);
      return parsed;
    } catch (err) {
      console.error(`[streamsGen] Attempt ${attempt + 1} failed:`, err);
      lastErr = err;
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt < MAX_ATTEMPTS - 1) await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(`[streamsGen] All attempts failed: ${lastErr}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// DEGREES RECOMMENDATION GENERATION
// ─────────────────────────────────────────────────────────────────────────────

export interface DegreeCareerCard {
  careerName: string;
  salaryRange: string;
  shortIntro: string;
}

export interface DegreeRec {
  name: string;
  whyRecommended: string;
  careerCards: DegreeCareerCard[];
}

export interface DegreesRecData {
  degrees: DegreeRec[];
}

function validateDegreesRec(data: DegreesRecData): void {
  if (!data || !Array.isArray(data.degrees) || data.degrees.length === 0)
    throw new Error("Invalid degrees recommendation: no degrees");
  for (const d of data.degrees) {
    if (!d.name?.trim()) throw new Error("Degree missing name");
    if (!d.whyRecommended?.trim()) throw new Error("Degree missing whyRecommended");
    if (!Array.isArray(d.careerCards) || d.careerCards.length === 0)
      throw new Error(`Degree "${d.name}" has no career cards`);
  }
}

export async function generateDegreesRecommendation(
  profile: ProfileForRec,
  context?: InteractionContext,
): Promise<DegreesRecData> {
  const interactionSection = context ? `\n\n${buildInteractionBlock(context)}` : "";
  const prompt = `You are an expert Indian education counsellor. Your task is to recommend undergraduate degree programmes for a Class 12 student.

STUDENT PROFILE:
${buildProfileBlock(profile)}

ELIGIBILITY RULES (mandatory — never break these):
${eligibilityRules(profile.stage, profile.stream, profile.subjects, profile.graduationDegree)}${interactionSection}

TASK:
Recommend 3–5 undergraduate degree programmes for this student, ordered best-fit first.

For each degree provide:
1. "name" — exact degree name with specialisation. Examples:
   "B.Tech Computer Science" | "BCA" | "B.Com" | "B.Com Honours" | "BA Economics"
   "BA Psychology" | "BSc Data Science" | "BBA" | "B.Des" | "BJMC" | "LLB (5-year integrated)"
   "BSc Physics" | "BSc Biotechnology" | "B.Pharm" | "MBBS" | "BA Political Science"
2. "whyRecommended" — 2–3 sentences. Explain specifically why THIS degree suits THIS student based on their actual profile — their interests, strengths, study style, financial reality, and situation. Be concrete, not generic.
3. "careerCards" — 4–6 career paths that open up through this degree.
   Each card: "careerName" (1–4 words), "salaryRange" (Indian format: "₹25K–₹3L+"), "shortIntro" (1–2 sentences, max 30 words: what the career involves and why this degree prepares for it)

DEGREE ELIGIBILITY (mandatory — never recommend what the student cannot access):
- PCM students: B.Tech, BSc Physics/Maths/CS/Data Science, BCA, B.Arch, BSc Chemistry — NOT MBBS, NOT pure Biology degrees unless PCMB
- PCB students: MBBS, B.Pharm, BDS, BPT, BSc Biotech/Microbiology/Nursing/Nutrition/Psychology — NOT engineering degrees
- Commerce students: B.Com, BBA, BCA, BA Economics, CA/CS foundation, BSc Data Science (if Maths) — NOT engineering or medical
- Arts students: BA (any humanities), B.Des, BJMC, LLB, Social Work, BA Psychology — NOT engineering or medical

DEGREE RECOMMENDATIONS (avoid these unless they genuinely fit the profile):
- Don't recommend a 5-year MBBS if the student shows financial constraints and urgency for income
- Don't recommend B.Tech (4 years) if the student shows reluctance for long study paths
- Consider location flexibility — don't recommend highly competitive central colleges if student must stay local
- Prioritise degrees likely to keep this specific student engaged and motivated

Return ONLY this JSON (no explanation, no markdown, no code block):
{
  "degrees": [
    {
      "name": "BCA",
      "whyRecommended": "...",
      "careerCards": [
        { "careerName": "Software Engineer", "salaryRange": "₹25K–₹3L+", "shortIntro": "Build and maintain software applications. BCA → programming skills → tech industry hiring." },
        { "careerName": "Data Analyst", "salaryRange": "₹30K–₹2L+", "shortIntro": "Analyse data to drive business decisions. BCA with statistics prepares well for analytics roles." }
      ]
    }
  ]
}`; 

  const MAX_ATTEMPTS = 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 6000 });
      const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
      const parsed = JSON.parse(cleaned) as DegreesRecData;
      validateDegreesRec(parsed);
      console.log(`[degreesGen] Generated ${parsed.degrees.length} degree recommendations`);
      return parsed;
    } catch (err) {
      console.error(`[degreesGen] Attempt ${attempt + 1} failed:`, err);
      lastErr = err;
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt < MAX_ATTEMPTS - 1) await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(`[degreesGen] All attempts failed: ${lastErr}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// DISCOVERY DECK GENERATION
// 25-card deck of diverse career snippets for interactive preference learning.
// ─────────────────────────────────────────────────────────────────────────────

export interface DiscoveryCard {
  careerName: string;
  tagline: string;
  industry: string;
  subjectArea: string;
  environment: string;
  workStyle: string;
}

export interface DiscoveryDeck {
  cards: DiscoveryCard[];
}

export async function generateDiscoveryDeck(
  profile: ProfileForRec,
  section: "STREAMS" | "DEGREES",
): Promise<DiscoveryDeck> {
  const isStreams = section === "STREAMS";

  const coverageBlock = isStreams
    ? `MANDATORY STREAM COVERAGE:
- 6 careers from PCM path (Engineering, Physics, Data Science, Architecture, Aviation, Defence tech)
- 5 careers from PCB path (Doctor, Pharmacist, Biotech Researcher, Nutritionist, Dentist)
- 5 careers from Commerce path (CA, Investment Banker, Marketing Manager, Banking, Supply Chain)
- 5 careers from Arts path (Journalist, Lawyer, Psychologist, Event Manager, Social Worker)
- 4 careers from Any/Creative path (Game Designer, Entrepreneur, Sports Coach, Fashion Designer)`
    : `ELIGIBILITY & COVERAGE:
${eligibilityRules(profile.stage, profile.stream, profile.subjects, profile.graduationDegree)}
Cover diverse degree paths within eligible options: Engineering, BCA, BBA, BCom, BSc, BA, Design, Law, Medicine, Journalism, Psychology.`;

  const subjectAreaValues = isStreams
    ? `"PCM (Maths-Science)" | "PCB (Biology-Science)" | "Commerce" | "Arts & Humanities" | "Any Stream"`
    : `"B.Tech/Engineering" | "MBBS/Medicine" | "B.Com/Commerce" | "BBA/Business" | "BCA/Computer Science" | "B.Des/Design" | "BA/Humanities" | "BSc/Science" | "LLB/Law" | "Any Degree"`;

  const stageNote = isStreams
    ? "Class 10 student choosing PCM / PCB / Commerce / Arts for Class 11-12."
    : "Class 12 student choosing an undergraduate degree programme.";

  const prompt = `Generate exactly 25 career discovery cards for an Indian student.

STUDENT PROFILE:
${buildProfileBlock(profile)}

STUDENT STAGE: ${stageNote}

${coverageBlock}

TAGLINE RULES (critical — this is what makes the system work):
- Exactly 1 sentence, ≤18 words
- Describes what the work FEELS LIKE day-to-day — vivid, specific, exciting
- Strong active verbs. No passive voice. No jargon. No education paths. No "you will".
- Every tagline must make the student feel "yes!" or "no!" — never neutral.

EXCELLENT TAGLINES:
"Build the apps that 50 million people open every single morning."
"Diagnose the mystery inside a patient's body and save their life."
"Pitch crore-value investment ideas to executives and investors."
"Write the news story that makes the entire country stop and read."
"Design the bridge your city will drive across for the next 50 years."
"Argue in court and change the entire course of someone's life."
"Create a game world players will explore for hundreds of hours."
"Analyse satellite images to predict the next big weather disaster."

BAD TAGLINES (never write): "Work in a hospital." "Requires a degree." "Helps people in need." "Good career prospects." "Involves mathematics."

DIVERSITY RULES (mandatory):
- No two cards with the same career name or close variants
- Cover at least 8 different industries
- Cover at least 5 different environment types
- Cover at least 6 different work styles

Fields — use EXACT values listed:
- "careerName": 1-4 words
- "tagline": 1 vivid sentence (≤18 words)
- "industry": Technology | Healthcare | Finance | Creative | Education | Government | Media & Content | Sports & Fitness | Science & Research | Law & Policy | Agriculture | Hospitality | Manufacturing | Social Impact
- "subjectArea": ${subjectAreaValues}
- "environment": Office | Hospital | Lab | Field | Studio | Court | Stage | Remote | School | Outdoor | Factory
- "workStyle": Analytical | Creative | Social | Technical | Leadership | Care-giving | Investigative | Physical | Artistic | Operational

Return ONLY valid JSON (no markdown, no code block):
{
  "cards": [
    {
      "careerName": "Software Engineer",
      "tagline": "Build the apps that 50 million people open every single morning.",
      "industry": "Technology",
      "subjectArea": "PCM (Maths-Science)",
      "environment": "Office",
      "workStyle": "Analytical"
    }
  ]
}`;

  const MAX_ATTEMPTS = 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 5000 });
      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();
      const parsed = JSON.parse(cleaned) as DiscoveryDeck;
      if (!Array.isArray(parsed.cards) || parsed.cards.length < 10) {
        throw new Error(`Discovery deck too small: ${parsed.cards?.length ?? 0} cards`);
      }
      console.log(`[discoveryDeck] Generated ${parsed.cards.length} cards for ${section}`);
      return parsed;
    } catch (err) {
      console.error(`[discoveryDeck] Attempt ${attempt + 1} failed:`, err);
      lastErr = err;
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt < MAX_ATTEMPTS - 1) await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(`[discoveryDeck] All attempts failed: ${lastErr}`);
}
