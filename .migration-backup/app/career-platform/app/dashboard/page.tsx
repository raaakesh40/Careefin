import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import TopNav from "@/components/TopNav";
import SectionCards, { type SectionData } from "./SectionCards";
import { STAGE_SECTIONS, SECTION_LABELS, SECTION_DESCRIPTIONS, SECTION_EMOJI, getParentSection } from "@/lib/sections";

export const metadata = { title: "Dashboard — careefin" };

export default async function DashboardPage() {
  const session = await getSession();
  if (!session || !session.hasUnlocked) redirect("/auth/login");

  const firstName = session.name?.split(" ")[0] ?? "there";
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  let sectionDataList: SectionData[] = [];
  let anyCompleted = false;

  try {
    const user = await db.user.findUnique({
      where: { id: session.uid },
      include: {
        sectionUnlocks: true,
        stageProfile: true,
        sessions: {
          orderBy: { createdAt: "desc" },
          include: {
            studentProfile: {
              include: { recommendation: { select: { status: true } } },
            },
          },
        },
      },
    });

    if (user) {
      // Determine which sections to show based on academic stage
      const stage = user.stageProfile?.stage ?? "below_10th";
      const sectionsToShow = STAGE_SECTIONS[stage] ?? ["JOBS"];
      const unlockedSectionKeys = new Set(user.sectionUnlocks.map((u) => u.section));

      sectionDataList = sectionsToShow.map((section) => {
        const unlocked = unlockedSectionKeys.has(section);

        // Find sessions for this section
        // InterviewSession.section stores the parent (JOBS/STREAMS/DEGREES), not the fine-grained section
        const parentSection = getParentSection(section);
        const sectionSessions = user.sessions.filter((s) => s.section === parentSection);
        const inProgress = sectionSessions.find((s) => s.status === "IN_PROGRESS");
        const completed = sectionSessions.find((s) => s.status === "COMPLETED");

        const recStatus = completed?.studentProfile?.recommendation?.status ?? null;
        const interviewCompleted = !!completed;

        if (interviewCompleted && recStatus === "READY") {
          anyCompleted = true;
        }

        return {
          section,
          label: SECTION_LABELS[section] ?? section,
          emoji: SECTION_EMOJI[section] ?? "📋",
          description: SECTION_DESCRIPTIONS[section] ?? "",
          unlocked,
          activeSessionId: inProgress?.id ?? null,
          interviewCompleted,
          completedSessionId: completed?.id ?? null,
          recStatus,
        };
      });
    }
  } catch {
    // Non-critical — show empty dashboard if DB fails
  }

  // Derive greeting subtitle
  const allComplete = sectionDataList.length > 0 && sectionDataList.every((s) => s.interviewCompleted);
  const anyInProgress = sectionDataList.some((s) => !!s.activeSessionId);
  const subtitle = allComplete
    ? "Here's everything from your career discovery."
    : anyInProgress
      ? "You have an interview in progress — pick up where you left off."
      : "Let's discover the options that fit you best.";

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc" }}>
      <TopNav session={session} />

      <main style={{ maxWidth: "680px", margin: "0 auto", padding: "40px 20px" }}>
        {/* Greeting */}
        <div style={{ marginBottom: "28px" }}>
          <h1
            style={{
              fontSize: "26px",
              fontWeight: "700",
              color: "#0f172a",
              letterSpacing: "-0.4px",
              marginBottom: "4px",
            }}
          >
            {greeting}, {firstName}
          </h1>
          <p style={{ color: "#64748b", fontSize: "15px" }}>{subtitle}</p>
        </div>

        {/* Section cards */}
        {sectionDataList.length > 0 ? (
          <SectionCards sections={sectionDataList} anyCompleted={anyCompleted} />
        ) : (
          // Fallback if no stage profile loaded
          <div
            style={{
              background: "#fff",
              border: "1px solid #e8ecf4",
              borderRadius: "16px",
              padding: "28px 24px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "14px",
            }}
          >
            Loading your dashboard…
          </div>
        )}
      </main>
    </div>
  );
}
