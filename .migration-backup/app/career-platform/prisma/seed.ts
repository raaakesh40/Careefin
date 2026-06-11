import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

// ─── Section-specific access codes ────────────────────────────────────────────
// JOB CODES — one pool per academic stage
// STREAM CODES — for streams & subjects section
// DEGREE CODES — for degree options section

const CODES = [
  // ── Jobs: Below 10th ──────────────────────────────────────────────────────
  { code: "JOBS-BELOW-001", label: "Jobs Below 10th - User 1", section: "JOBS_BELOW_10TH" },
  { code: "JOBS-BELOW-002", label: "Jobs Below 10th - User 2", section: "JOBS_BELOW_10TH" },
  { code: "JOBS-BELOW-003", label: "Jobs Below 10th - User 3", section: "JOBS_BELOW_10TH" },

  // ── Jobs: 10th Passed ────────────────────────────────────────────────────
  { code: "JOBS-10TH-001", label: "Jobs 10th - User 1", section: "JOBS_10TH" },
  { code: "JOBS-10TH-002", label: "Jobs 10th - User 2", section: "JOBS_10TH" },
  { code: "JOBS-10TH-003", label: "Jobs 10th - User 3", section: "JOBS_10TH" },

  // ── Jobs: 12th Passed ────────────────────────────────────────────────────
  { code: "JOBS-12TH-001", label: "Jobs 12th - User 1", section: "JOBS_12TH" },
  { code: "JOBS-12TH-002", label: "Jobs 12th - User 2", section: "JOBS_12TH" },
  { code: "JOBS-12TH-003", label: "Jobs 12th - User 3", section: "JOBS_12TH" },

  // ── Jobs: Graduation ─────────────────────────────────────────────────────
  { code: "JOBS-GRAD-001", label: "Jobs Graduation - User 1", section: "JOBS_GRADUATION" },
  { code: "JOBS-GRAD-002", label: "Jobs Graduation - User 2", section: "JOBS_GRADUATION" },
  { code: "JOBS-GRAD-003", label: "Jobs Graduation - User 3", section: "JOBS_GRADUATION" },

  // ── Streams ──────────────────────────────────────────────────────────────
  { code: "STREAMS-001", label: "Streams - User 1", section: "STREAMS" },
  { code: "STREAMS-002", label: "Streams - User 2", section: "STREAMS" },
  { code: "STREAMS-003", label: "Streams - User 3", section: "STREAMS" },

  // ── Degrees ──────────────────────────────────────────────────────────────
  { code: "DEGREES-001", label: "Degrees - User 1", section: "DEGREES" },
  { code: "DEGREES-002", label: "Degrees - User 2", section: "DEGREES" },
  { code: "DEGREES-003", label: "Degrees - User 3", section: "DEGREES" },

  // ── Admin / testing ──────────────────────────────────────────────────────
  { code: "ADMIN-MASTER-001", label: "Admin Test - Below 10th", section: "JOBS_BELOW_10TH" },
  { code: "ADMIN-MASTER-002", label: "Admin Test - 10th", section: "JOBS_10TH" },
];

async function main() {
  console.log("Seeding section-specific access codes...");

  for (const entry of CODES) {
    await db.accessCode.upsert({
      where: { code: entry.code },
      update: { section: entry.section, label: entry.label },
      create: {
        code: entry.code,
        label: entry.label,
        status: "AVAILABLE",
        section: entry.section,
      },
    });
  }

  console.log(`Seeded ${CODES.length} access codes across 6 section types.`);
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect());
