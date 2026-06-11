export const VALID_SECTIONS = ["JOBS", "DEGREES", "STREAMS"] as const;
export type Section = (typeof VALID_SECTIONS)[number];

export const SECTION_LABELS: Record<string, string> = {
  JOBS: "Know about jobs",
  DEGREES: "Know about degree options",
  STREAMS: "Know about streams & subjects",
};

export const SECTION_DESCRIPTIONS: Record<string, string> = {
  JOBS: "Discover careers that match your personality, strengths, and goals.",
  DEGREES: "Find degree programmes and specialisations best suited for you.",
  STREAMS: "Find out which 11th-grade stream fits your interests and future.",
};

export const SECTION_EMOJI: Record<string, string> = {
  JOBS: "💼",
  DEGREES: "🎓",
  STREAMS: "📚",
};

// Which sections are unlockable per academic stage
export const STAGE_SECTIONS: Record<string, string[]> = {
  below_10th: ["JOBS"],
  "10th_passed": ["JOBS", "STREAMS"],
  "12th_passed": ["JOBS", "DEGREES"],
  graduation: ["JOBS"],
};

export function isValidSection(s: unknown): s is Section {
  return VALID_SECTIONS.includes(s as Section);
}
