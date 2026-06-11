// ─── Fine-grained section types ───────────────────────────────────────────────
// JOB CODES — one per academic stage
// STREAM CODES — streams & subjects
// DEGREE CODES — degree options
export const VALID_SECTIONS = [
  "JOBS_BELOW_10TH",
  "JOBS_10TH",
  "JOBS_12TH",
  "JOBS_GRADUATION",
  "STREAMS",
  "DEGREES",
] as const;

export type Section = (typeof VALID_SECTIONS)[number];

// ─── Parent sections (used by InterviewSession + AI/recommendations) ──────────
export const PARENT_SECTIONS = ["JOBS", "STREAMS", "DEGREES"] as const;
export type ParentSection = (typeof PARENT_SECTIONS)[number];

/** Maps a fine-grained section to its parent (for InterviewSession, AI prompts) */
export function getParentSection(section: string): string {
  if (
    section === "JOBS_BELOW_10TH" ||
    section === "JOBS_10TH" ||
    section === "JOBS_12TH" ||
    section === "JOBS_GRADUATION"
  ) {
    return "JOBS";
  }
  return section; // STREAMS | DEGREES already at parent level
}

// ─── Stage → job-section mapping ──────────────────────────────────────────────
/** Which JOBS_* section a user with this academic stage should unlock */
export const STAGE_TO_JOB_SECTION: Record<string, string> = {
  below_10th: "JOBS_BELOW_10TH",
  "10th_passed": "JOBS_10TH",
  "12th_passed": "JOBS_12TH",
  graduation: "JOBS_GRADUATION",
};

/** Which stage a JOBS_* code requires */
export const JOB_SECTION_TO_STAGE: Record<string, string> = {
  JOBS_BELOW_10TH: "below_10th",
  JOBS_10TH: "10th_passed",
  JOBS_12TH: "12th_passed",
  JOBS_GRADUATION: "graduation",
};

/** Whether a section is a stage-specific job section */
export function isJobSection(section: string): boolean {
  return section in JOB_SECTION_TO_STAGE;
}

// ─── Labels, descriptions, emojis ─────────────────────────────────────────────
export const SECTION_LABELS: Record<string, string> = {
  JOBS_BELOW_10TH: "Know about Jobs",
  JOBS_10TH: "Know about Jobs",
  JOBS_12TH: "Know about Jobs",
  JOBS_GRADUATION: "Know about Jobs",
  STREAMS: "Know about streams & subjects",
  DEGREES: "Know about degree options",
};

export const SECTION_DESCRIPTIONS: Record<string, string> = {
  JOBS_BELOW_10TH: "Discover careers that match your personality, strengths, and goals.",
  JOBS_10TH: "Discover careers that match your personality, strengths, and goals.",
  JOBS_12TH: "Discover careers that match your personality, strengths, and goals.",
  JOBS_GRADUATION: "Discover careers that match your personality, strengths, and goals.",
  STREAMS: "Find out which 11th-grade stream fits your interests and future.",
  DEGREES: "Find degree programmes and specialisations best suited for you.",
};

export const SECTION_EMOJI: Record<string, string> = {
  JOBS_BELOW_10TH: "💼",
  JOBS_10TH: "💼",
  JOBS_12TH: "💼",
  JOBS_GRADUATION: "💼",
  STREAMS: "📚",
  DEGREES: "🎓",
};

// ─── Stage → which sections are shown on the dashboard ────────────────────────
export const STAGE_SECTIONS: Record<string, string[]> = {
  below_10th: ["JOBS_BELOW_10TH"],
  "10th_passed": ["JOBS_10TH", "STREAMS"],
  "12th_passed": ["JOBS_12TH", "DEGREES"],
  graduation: ["JOBS_GRADUATION"],
};

export function isValidSection(s: unknown): s is Section {
  return VALID_SECTIONS.includes(s as Section);
}
