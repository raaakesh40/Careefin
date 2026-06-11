"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CardView {
  id: string;
  careerName: string;
  qualification: string;
  kya: string;
  kahan: string;
  shortIntro: string;
  salaryRange: string;
  pathToAchieve: string;
  competitionLevel: string;
  requiredSkills: string[];
  growthScope: string;
  jobSecurity: string;
  workLifeBalance: string;
  preparationCost: string;
  timeInvestment: string;
  workEnvironment: string;
  aiAutomationImpact: string;
  backupOptions: string[];
  isExamRoute: boolean;
  jobsViaExam: string[];
  examMonths: string[];
  requirements: string[];
  recommendationRating: number;
}

export interface CategoryView {
  id: string;
  name: string;
  description: string | null;
  cards: CardView[];
}

export interface SectionView {
  id: string;
  rank: number;
  title: string;
  summary: string | null;
  categories: CategoryView[];
}

export interface InteractionState {
  liked: boolean;
  starred: boolean;
  explored: boolean;
  tags: string[];
}

interface Props {
  status: string;
  sections: SectionView[];
  sessionSection: string;
  initialInteractions?: Record<string, InteractionState>;
}

const PRIORITY_TAGS = ["Top 1", "Top 2", "Top 3", "Top 4", "Top 5"];
const EMPTY_STATE: InteractionState = { liked: false, starred: false, explored: false, tags: [] };
const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeLeftLabel(examMonths: string[]): string {
  if (!examMonths?.length) return "";
  const cm = new Date().getMonth();
  let minDiff = 13;
  for (const m of examMonths) {
    const idx = MONTH_NAMES.indexOf(m);
    if (idx === -1) continue;
    let diff = idx - cm;
    if (diff < 0) diff += 12;
    if (diff < minDiff) minDiff = diff;
  }
  if (minDiff >= 13) return "";
  if (minDiff === 0) return "This month";
  if (minDiff === 1) return "~1 month";
  if (minDiff <= 3) return `~${minDiff} months`;
  if (minDiff <= 6) return `~${minDiff} months`;
  if (minDiff <= 9) return `~${minDiff} months`;
  return "~1 year";
}

function parseSalaryLPA(salary: string): number {
  if (!salary) return 0;
  const match = salary.match(/[\d.]+/);
  if (!match) return 0;
  const n = parseFloat(match[0]);
  const s = salary.toLowerCase();
  if (s.includes("cr")) return n * 100;
  if (s.includes("k")) return n / 100;
  return n;
}

function parsePrepYears(ti: string): number {
  if (!ti) return 0;
  const t = ti.toLowerCase();
  const match = t.match(/[\d.]+/);
  if (!match) return 0;
  const n = parseFloat(match[0]);
  if (t.includes("month")) return n / 12;
  return n;
}

function timeLeftMonths(examMonths: string[]): number {
  if (!examMonths?.length) return 13;
  const cm = new Date().getMonth();
  let minDiff = 13;
  for (const m of examMonths) {
    const idx = MONTH_NAMES.indexOf(m);
    if (idx === -1) continue;
    let diff = idx - cm;
    if (diff < 0) diff += 12;
    if (diff < minDiff) minDiff = diff;
  }
  return minDiff;
}

function passesFilters(
  card: CardView,
  search: string,
  fSalary: string,
  fMonth: string,
  fTimeLeft: string,
  fPrep: string,
): boolean {
  if (search && !card.careerName.toLowerCase().includes(search.toLowerCase())) return false;

  if (fSalary !== "any") {
    const s = parseSalaryLPA(card.salaryRange);
    if (fSalary === "<5" && s >= 5) return false;
    if (fSalary === "5-15" && (s < 5 || s >= 15)) return false;
    if (fSalary === "15-30" && (s < 15 || s >= 30)) return false;
    if (fSalary === "30+" && s < 30) return false;
  }

  if (fMonth !== "any") {
    if (!card.examMonths?.includes(fMonth)) return false;
  }

  if (fTimeLeft !== "any") {
    const tl = timeLeftMonths(card.examMonths);
    if (fTimeLeft === "<3" && tl >= 3) return false;
    if (fTimeLeft === "3-6" && (tl < 3 || tl >= 6)) return false;
    if (fTimeLeft === "6+" && tl < 6) return false;
  }

  if (fPrep !== "any") {
    const p = parsePrepYears(card.timeInvestment);
    if (fPrep === "<1" && p >= 1) return false;
    if (fPrep === "1-2" && (p < 1 || p >= 2)) return false;
    if (fPrep === "2-4" && (p < 2 || p >= 4)) return false;
    if (fPrep === "4+" && p < 4) return false;
  }

  return true;
}

// ── Icons ─────────────────────────────────────────────────────────────────────

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24"
      fill={filled ? "#e11d48" : "none"}
      stroke={filled ? "#e11d48" : "#94a3b8"}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24"
      fill={filled ? "#f59e0b" : "none"}
      stroke={filled ? "#f59e0b" : "#94a3b8"}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

// ── Neon pill components ───────────────────────────────────────────────────────

function SalaryPill({ salary }: { salary: string }) {
  if (!salary) return null;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "4px",
      background: "#dcfce7", color: "#15803d", border: "1.5px solid #86efac",
      fontSize: "12px", fontWeight: 700, padding: "4px 10px", borderRadius: "20px",
      whiteSpace: "nowrap",
    }}>
      ₹ {salary}
    </span>
  );
}

function MonthChip({ month }: { month: string }) {
  return (
    <span style={{
      background: "#dbeafe", color: "#1e40af", border: "1.5px solid #93c5fd",
      fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "20px",
      whiteSpace: "nowrap",
    }}>
      {month}
    </span>
  );
}

function TimeLeftPill({ label }: { label: string }) {
  if (!label) return null;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "3px",
      background: "#fef3c7", color: "#92400e", border: "1.5px solid #fcd34d",
      fontSize: "11px", fontWeight: 700, padding: "3px 9px", borderRadius: "20px",
      whiteSpace: "nowrap",
    }}>
      ⏰ {label}
    </span>
  );
}

function PrepPill({ time }: { time: string }) {
  if (!time) return null;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "3px",
      background: "#f3e8ff", color: "#7c3aed", border: "1.5px solid #c4b5fd",
      fontSize: "11px", fontWeight: 700, padding: "3px 9px", borderRadius: "20px",
      whiteSpace: "nowrap",
    }}>
      ⏳ {time}
    </span>
  );
}

function QualPill({ qual }: { qual: string }) {
  if (!qual) return null;
  return (
    <span style={{
      background: "#f5f3ff", color: "#6d28d9", border: "1.5px solid #ddd6fe",
      fontSize: "11px", fontWeight: 600, padding: "3px 9px", borderRadius: "20px",
      whiteSpace: "nowrap",
    }}>
      {qual}
    </span>
  );
}

// ── Stat / Block / Pills helpers (for expanded detail) ────────────────────────

function Stat({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
      <span style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px" }}>{label}</span>
      <span style={{ fontSize: "13px", color: "#334155", lineHeight: 1.45 }}>{value}</span>
    </div>
  );
}

function Block({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "4px" }}>{label}</p>
      <p style={{ fontSize: "13px", color: "#334155", lineHeight: 1.55 }}>{value}</p>
    </div>
  );
}

function InlinePills({ items, color, bg }: { items: string[]; color: string; bg: string }) {
  if (!items?.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
      {items.map((t, i) => (
        <span key={i} style={{ fontSize: "12px", color, background: bg, padding: "3px 9px", borderRadius: "20px" }}>{t}</span>
      ))}
    </div>
  );
}

function competitionColor(level: string) {
  const l = level.toLowerCase();
  if (l.includes("very")) return { color: "#b91c1c", bg: "#fef2f2" };
  if (l.includes("high")) return { color: "#c2410c", bg: "#fff7ed" };
  if (l.includes("low")) return { color: "#166534", bg: "#f0fdf4" };
  return { color: "#b45309", bg: "#fffbeb" };
}

// ── Expanded detail (shared by both card types) ───────────────────────────────

function ExpandedDetail({
  card,
  state,
  handlers,
}: {
  card: CardView;
  state: InteractionState;
  handlers: CardHandlers;
}) {
  const comp = competitionColor(card.competitionLevel);
  const activeTag = PRIORITY_TAGS.find((t) => state.tags.includes(t));

  return (
    <div style={{ padding: "16px 18px 18px", display: "flex", flexDirection: "column", gap: "16px", borderTop: "1px solid #f1f5f9" }}>
      {/* Priority tag selector */}
      <div>
        <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "8px" }}>
          Set priority
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {PRIORITY_TAGS.map((tag) => {
            const active = state.tags.includes(tag);
            return (
              <button key={tag} type="button"
                onClick={() => handlers.onToggleTag(card.id, card.careerName, tag)}
                style={{
                  fontSize: "12px", fontWeight: 600, padding: "6px 12px", borderRadius: "20px", cursor: "pointer",
                  border: active ? "1px solid #4f46e5" : "1px solid #e2e8f0",
                  background: active ? "#4f46e5" : "#fff",
                  color: active ? "#fff" : "#475569",
                }}
              >
                {active ? `★ ${tag}` : tag}
              </button>
            );
          })}
        </div>
        {activeTag && (
          <p style={{ fontSize: "11px", color: "#4338ca", marginTop: "6px" }}>★ Marked as {activeTag}</p>
        )}
      </div>

      <Block label="How to get there" value={card.pathToAchieve} />

      {card.isExamRoute && card.jobsViaExam?.length > 0 && (
        <div>
          <p style={{ fontSize: "10px", fontWeight: 600, color: "#0369a1", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "6px" }}>
            Jobs via this exam
          </p>
          <InlinePills items={card.jobsViaExam} color="#0369a1" bg="#e0f2fe" />
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "14px" }}>
        <Stat label="Salary range" value={card.salaryRange} />
        <Stat label="Job security" value={card.jobSecurity} />
        <Stat label="Work-life balance" value={card.workLifeBalance} />
        <Stat label="Prep cost" value={card.preparationCost} />
        <Stat label="Time investment" value={card.timeInvestment} />
        <Stat label="Work environment" value={card.workEnvironment} />
      </div>

      {card.competitionLevel && (
        <div>
          <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "5px" }}>Competition</p>
          <span style={{ fontSize: "12px", fontWeight: 600, color: comp.color, background: comp.bg, padding: "4px 10px", borderRadius: "8px" }}>
            {card.competitionLevel}
          </span>
        </div>
      )}

      {card.requiredSkills?.length > 0 && (
        <div>
          <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "6px" }}>Skills needed</p>
          <InlinePills items={card.requiredSkills} color="#1d4ed8" bg="#eff6ff" />
        </div>
      )}

      <Block label="Growth scope" value={card.growthScope} />
      <Block label="AI / automation impact" value={card.aiAutomationImpact} />

      {card.backupOptions?.length > 0 && (
        <div>
          <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "6px" }}>Backup options</p>
          <InlinePills items={card.backupOptions} color="#64748b" bg="#f1f5f9" />
        </div>
      )}
    </div>
  );
}

// ── Card handlers interface ───────────────────────────────────────────────────

interface CardHandlers {
  onToggleLike: (cardId: string) => void;
  onToggleStar: (cardId: string) => void;
  onExplore: (cardId: string) => void;
  onToggleTag: (cardId: string, careerName: string, tag: string) => void;
}

// ── JOBS neon front card ──────────────────────────────────────────────────────

function JobsCareerCardItem({
  card,
  state,
  handlers,
}: {
  card: CardView;
  state: InteractionState;
  handlers: CardHandlers;
}) {
  const [open, setOpen] = useState(false);
  const tLeft = timeLeftLabel(card.examMonths);
  const hasExamData = card.examMonths?.length > 0;

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && !state.explored) handlers.onExplore(card.id);
  }

  return (
    <div style={{
      background: "#fff",
      border: "1px solid #e8ecf4",
      borderRadius: "16px",
      overflow: "hidden",
      boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
    }}>
      {/* ── Front ── */}
      <div style={{ padding: "15px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>

        {/* Row 1: Name + Like/Star */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h4 style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", lineHeight: 1.3, margin: 0 }}>
              {card.careerName}
            </h4>
            {state.explored && (
              <span style={{ fontSize: "10px", fontWeight: 700, color: "#64748b", background: "#f1f5f9", padding: "1px 7px", borderRadius: "20px", display: "inline-block", marginTop: "4px" }}>
                Explored
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
            <button type="button"
              aria-label={state.liked ? "Unlike" : "Like"}
              onClick={(e) => { e.stopPropagation(); handlers.onToggleLike(card.id); }}
              style={{
                background: state.liked ? "#fff1f2" : "#f8fafc",
                border: `1.5px solid ${state.liked ? "#fecdd3" : "#e8ecf4"}`,
                borderRadius: "10px", width: "36px", height: "36px",
                display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
              }}
            >
              <HeartIcon filled={state.liked} />
            </button>
            <button type="button"
              aria-label={state.starred ? "Unstar" : "Star"}
              onClick={(e) => { e.stopPropagation(); handlers.onToggleStar(card.id); }}
              style={{
                background: state.starred ? "#fffbeb" : "#f8fafc",
                border: `1.5px solid ${state.starred ? "#fcd34d" : "#e8ecf4"}`,
                borderRadius: "10px", width: "36px", height: "36px",
                display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
              }}
            >
              <StarIcon filled={state.starred} />
            </button>
          </div>
        </div>

        {/* Row 1b: Kya + Kahan */}
        {(card.kya || card.kahan) && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {card.kya && (
              <span style={{
                display: "inline-flex", alignItems: "center", gap: "5px",
                fontSize: "11px", fontWeight: 600,
                color: "#581c87", background: "#faf5ff",
                border: "1.5px solid #d8b4fe",
                padding: "3px 10px", borderRadius: "20px",
                maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}>
                <span style={{ fontSize: "9px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.5px", opacity: 0.65, flexShrink: 0 }}>Kya</span>
                {card.kya}
              </span>
            )}
            {card.kahan && (
              <span style={{
                display: "inline-flex", alignItems: "center", gap: "5px",
                fontSize: "11px", fontWeight: 600,
                color: "#7c2d12", background: "#fff7ed",
                border: "1.5px solid #fdba74",
                padding: "3px 10px", borderRadius: "20px",
                maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}>
                <span style={{ fontSize: "9px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.5px", opacity: 0.65, flexShrink: 0 }}>Kahan</span>
                {card.kahan}
              </span>
            )}
          </div>
        )}

        {/* Row 2: Salary + Qualification */}
        {(card.salaryRange || card.qualification) && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            <SalaryPill salary={card.salaryRange} />
            <QualPill qual={card.qualification} />
          </div>
        )}

        {/* Row 3: Exam months + time left */}
        {hasExamData && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", alignItems: "center" }}>
            <span style={{
              fontSize: "10px", fontWeight: 700, color: "#64748b",
              textTransform: "uppercase", letterSpacing: "0.5px", marginRight: "2px",
            }}>
              Exam
            </span>
            {card.examMonths.map((m) => <MonthChip key={m} month={m} />)}
            <TimeLeftPill label={tLeft} />
          </div>
        )}

        {/* Row 3b: Requirements */}
        {card.requirements?.length > 0 && !(card.requirements.length === 1 && card.requirements[0].toLowerCase().includes("no special")) && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", alignItems: "center" }}>
            <span style={{
              fontSize: "10px", fontWeight: 700, color: "#64748b",
              textTransform: "uppercase", letterSpacing: "0.5px", marginRight: "2px",
            }}>
              Need
            </span>
            {card.requirements.map((req) => (
              <span key={req} style={{
                fontSize: "11px", fontWeight: 600,
                color: "#0e7490",
                background: "#ecfeff",
                border: "1.5px solid #a5f3fc",
                padding: "3px 9px",
                borderRadius: "20px",
                whiteSpace: "nowrap",
                maxWidth: "200px",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}>
                {req}
              </span>
            ))}
          </div>
        )}

        {/* Row 4: Prep time + Explore toggle */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            <PrepPill time={card.timeInvestment} />
            {!hasExamData && card.isExamRoute && (
              <span style={{ fontSize: "11px", fontWeight: 600, color: "#0369a1", background: "#e0f2fe", border: "1.5px solid #7dd3fc", padding: "3px 9px", borderRadius: "20px" }}>
                Exam route
              </span>
            )}
          </div>
          <button type="button" onClick={toggleOpen}
            style={{
              flexShrink: 0, fontSize: "12px", fontWeight: 600,
              color: open ? "#4f46e5" : "#64748b",
              background: open ? "#eef2ff" : "#f8fafc",
              border: `1px solid ${open ? "#c7d2fe" : "#e2e8f0"}`,
              borderRadius: "8px", padding: "5px 12px", cursor: "pointer",
              display: "flex", alignItems: "center", gap: "4px",
            }}
          >
            {open ? "Less" : "Explore"}
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round"
              style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.18s" }}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      {/* ── Expanded detail ── */}
      {open && <ExpandedDetail card={card} state={state} handlers={handlers} />}
    </div>
  );
}

// ── Classic card (for non-JOBS sections: STREAMS / DEGREES) ──────────────────
// When card.shortIntro is set: shows salary pill + 2-line description, no expand.
// When card.shortIntro is empty: falls back to original chip + expand behaviour.

function CareerCardItem({
  card,
  state,
  handlers,
}: {
  card: CardView;
  state: InteractionState;
  handlers: CardHandlers;
}) {
  const [open, setOpen] = useState(false);
  const hasIntro = Boolean(card.shortIntro);

  function toggleOpen() {
    if (hasIntro) return; // no expand for intro-style cards
    const next = !open;
    setOpen(next);
    if (next && !state.explored) handlers.onExplore(card.id);
  }

  // ── Intro-style card (STREAMS / DEGREES) ──────────────────────────────────
  if (hasIntro) {
    return (
      <div style={{
        background: "#fff", border: "1px solid #e8ecf4",
        borderRadius: "14px", padding: "14px 16px",
        display: "flex", flexDirection: "column", gap: "8px",
        boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
      }}>
        {/* Row 1: name + buttons */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
          <h4 style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", lineHeight: 1.3, margin: 0, flex: 1, minWidth: 0 }}>
            {card.careerName}
          </h4>
          <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
            <button type="button" aria-label={state.liked ? "Unlike" : "Like"}
              onClick={() => handlers.onToggleLike(card.id)}
              style={{ background: state.liked ? "#fff1f2" : "#f8fafc", border: `1.5px solid ${state.liked ? "#fecdd3" : "#e8ecf4"}`, borderRadius: "9px", width: "34px", height: "34px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <HeartIcon filled={state.liked} />
            </button>
            <button type="button" aria-label={state.starred ? "Unstar" : "Star"}
              onClick={() => handlers.onToggleStar(card.id)}
              style={{ background: state.starred ? "#fffbeb" : "#f8fafc", border: `1.5px solid ${state.starred ? "#fcd34d" : "#e8ecf4"}`, borderRadius: "9px", width: "34px", height: "34px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <StarIcon filled={state.starred} />
            </button>
          </div>
        </div>

        {/* Row 2: salary chip */}
        {card.salaryRange && (
          <div>
            <SalaryPill salary={card.salaryRange} />
          </div>
        )}

        {/* Row 3: short intro text */}
        <p style={{ fontSize: "13px", color: "#475569", lineHeight: 1.55, margin: 0 }}>
          {card.shortIntro}
        </p>
      </div>
    );
  }

  // ── Original chip-style card (fallback for classic non-JOBS cards) ─────────
  const activeTag = PRIORITY_TAGS.find((t) => state.tags.includes(t));

  return (
    <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: "14px", overflow: "hidden" }}>
      <div role="button" tabIndex={0} onClick={toggleOpen}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleOpen(); } }}
        style={{ cursor: "pointer", padding: "16px 18px", display: "flex", flexDirection: "column", gap: "10px" }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h4 style={{ fontSize: "16px", fontWeight: 600, color: "#0f172a", lineHeight: 1.3 }}>{card.careerName}</h4>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px", marginTop: "4px" }}>
              {state.explored && (
                <span style={{ fontSize: "10px", fontWeight: 700, color: "#64748b", background: "#f1f5f9", padding: "2px 8px", borderRadius: "20px" }}>Explored</span>
              )}
              {activeTag && (
                <span style={{ fontSize: "10px", fontWeight: 700, color: "#4338ca", background: "#eef2ff", padding: "2px 8px", borderRadius: "20px" }}>★ {activeTag}</span>
              )}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <button type="button" aria-label={state.liked ? "Unlike" : "Like"}
              onClick={(e) => { e.stopPropagation(); handlers.onToggleLike(card.id); }}
              style={{ background: state.liked ? "#fff1f2" : "#f8fafc", border: `1px solid ${state.liked ? "#fecdd3" : "#e8ecf4"}`, borderRadius: "10px", width: "36px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <HeartIcon filled={state.liked} />
            </button>
            <button type="button" aria-label={state.starred ? "Unstar" : "Star"}
              onClick={(e) => { e.stopPropagation(); handlers.onToggleStar(card.id); }}
              style={{ background: state.starred ? "#fffbeb" : "#f8fafc", border: `1px solid ${state.starred ? "#fcd34d" : "#e8ecf4"}`, borderRadius: "10px", width: "36px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <StarIcon filled={state.starred} />
            </button>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round"
              style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </div>
        </div>
        {(card.qualification || card.salaryRange) && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
            {card.qualification && (
              <span style={{ fontSize: "11px", fontWeight: 500, color: "#5b21b6", background: "#f5f3ff", border: "1.5px solid #c4b5fd", borderRadius: "7px", padding: "2px 8px" }}>
                {card.qualification}
              </span>
            )}
            {card.salaryRange && (
              <span style={{ fontSize: "11px", fontWeight: 500, color: "#1d4ed8", background: "#eff6ff", border: "1.5px solid #bfdbfe", borderRadius: "7px", padding: "2px 8px" }}>
                {card.salaryRange}
              </span>
            )}
          </div>
        )}
      </div>
      {open && <ExpandedDetail card={card} state={state} handlers={handlers} />}
    </div>
  );
}

// ── Filter bar (JOBS section only) ────────────────────────────────────────────

interface FilterState {
  search: string;
  salary: string;
  month: string;
  timeLeft: string;
  prep: string;
}

function FilterBar({
  filters,
  onChange,
  allMonths,
}: {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  allMonths: string[];
}) {
  const sel: React.CSSProperties = {
    fontSize: "12px", fontWeight: 600, color: "#334155",
    background: "#fff", border: "1px solid #e2e8f0",
    borderRadius: "8px", padding: "6px 10px", cursor: "pointer",
    outline: "none", appearance: "none" as const,
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "4px" }}>
      {/* Search */}
      <div style={{ position: "relative" }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round"
          style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)" }}>
          <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          type="text"
          placeholder="Search careers…"
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          style={{
            width: "100%", boxSizing: "border-box",
            padding: "8px 12px 8px 32px",
            fontSize: "13px", color: "#0f172a",
            border: "1px solid #e2e8f0", borderRadius: "10px",
            outline: "none", background: "#fff",
          }}
        />
      </div>

      {/* Dropdowns row */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
        <select value={filters.salary} onChange={(e) => onChange({ ...filters, salary: e.target.value })} style={sel}>
          <option value="any">💰 Any salary</option>
          <option value="<5">₹ &lt;5 LPA</option>
          <option value="5-15">₹ 5–15 LPA</option>
          <option value="15-30">₹ 15–30 LPA</option>
          <option value="30+">₹ 30+ LPA</option>
        </select>

        <select value={filters.month} onChange={(e) => onChange({ ...filters, month: e.target.value })} style={sel}>
          <option value="any">📅 Any exam month</option>
          {allMonths.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>

        <select value={filters.timeLeft} onChange={(e) => onChange({ ...filters, timeLeft: e.target.value })} style={sel}>
          <option value="any">⏰ Any time left</option>
          <option value="<3">Within 3 months</option>
          <option value="3-6">3–6 months</option>
          <option value="6+">6+ months</option>
        </select>

        <select value={filters.prep} onChange={(e) => onChange({ ...filters, prep: e.target.value })} style={sel}>
          <option value="any">⏳ Any prep time</option>
          <option value="<1">Under 1 year</option>
          <option value="1-2">1–2 years</option>
          <option value="2-4">2–4 years</option>
          <option value="4+">4+ years</option>
        </select>

        {/* Clear filters */}
        {(filters.search || filters.salary !== "any" || filters.month !== "any" || filters.timeLeft !== "any" || filters.prep !== "any") && (
          <button type="button"
            onClick={() => onChange({ search: "", salary: "any", month: "any", timeLeft: "any", prep: "any" })}
            style={{ fontSize: "12px", fontWeight: 600, color: "#e11d48", background: "#fff1f2", border: "1px solid #fecdd3", borderRadius: "8px", padding: "6px 11px", cursor: "pointer" }}
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

// ── Rank badge ────────────────────────────────────────────────────────────────

function rankBadge(rank: number): { label: string; color: string; bg: string } {
  if (rank === 1) return { label: "Top match", color: "#15803d", bg: "#dcfce7" };
  if (rank === 2) return { label: "Strong fit", color: "#1d4ed8", bg: "#dbeafe" };
  return { label: "Worth considering", color: "#b45309", bg: "#fef3c7" };
}

// ── Pending move dialog ───────────────────────────────────────────────────────

interface PendingMove {
  cardId: string;
  tag: string;
  toCareerName: string;
  fromCareerName: string;
}

// ── Main component ────────────────────────────────────────────────────────────

export default function RecommendationsClient({ status, sections, sessionSection, initialInteractions }: Props) {
  const router = useRouter();
  const triggered = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const [interactions, setInteractions] = useState<Record<string, InteractionState>>(initialInteractions ?? {});
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(sections[0]?.id ?? null);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(sections[0]?.categories[0]?.id ?? null);

  const isJobs = sessionSection === "JOBS";

  const [filters, setFilters] = useState<FilterState>({
    search: "", salary: "any", month: "any", timeLeft: "any", prep: "any",
  });

  const inProgress = status === "PENDING" || status === "GENERATING";

  useEffect(() => {
    if (!inProgress) return;
    if (!triggered.current) {
      triggered.current = true;
      fetch("/api/recommendations/generate", { method: "POST" }).catch(() => {});
    }
    const interval = setInterval(() => router.refresh(), 12000);
    return () => clearInterval(interval);
  }, [inProgress, router]);

  function getState(id: string): InteractionState {
    return interactions[id] ?? EMPTY_STATE;
  }

  function toggleLike(cardId: string) {
    const cur = getState(cardId);
    const nextLiked = !cur.liked;
    setInteractions((p) => ({
      ...p,
      [cardId]: { ...(p[cardId] ?? EMPTY_STATE), liked: nextLiked, starred: nextLiked ? false : (p[cardId]?.starred ?? false) },
    }));
    const revert = () => setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), liked: cur.liked, starred: cur.starred } }));
    fetch("/api/interactions/like", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ careerCardId: cardId, liked: nextLiked }),
    }).then((res) => { if (!res.ok) revert(); }).catch(revert);
  }

  function toggleStar(cardId: string) {
    const cur = getState(cardId);
    const nextStarred = !cur.starred;
    setInteractions((p) => ({
      ...p,
      [cardId]: { ...(p[cardId] ?? EMPTY_STATE), starred: nextStarred, liked: nextStarred ? false : (p[cardId]?.liked ?? false) },
    }));
    const revert = () => setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), starred: cur.starred, liked: cur.liked } }));
    fetch("/api/interactions/star", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ careerCardId: cardId, starred: nextStarred }),
    }).then((res) => { if (!res.ok) revert(); }).catch(revert);
  }

  function markExplored(cardId: string) {
    if (getState(cardId).explored) return;
    setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), explored: true } }));
    fetch("/api/interactions/explore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ careerCardId: cardId }),
    }).catch(() => {});
  }

  function applyTagLocally(cardId: string, tag: string) {
    setInteractions((p) => {
      const copy: Record<string, InteractionState> = {};
      for (const id of Object.keys(p)) {
        copy[id] = p[id].tags.includes(tag)
          ? { ...p[id], tags: p[id].tags.filter((t) => t !== tag) }
          : p[id];
      }
      const base = copy[cardId] ?? EMPTY_STATE;
      copy[cardId] = { ...base, tags: Array.from(new Set([...base.tags, tag])) };
      return copy;
    });
  }

  function removeTagLocally(cardId: string, tag: string) {
    setInteractions((p) => ({
      ...p,
      [cardId]: { ...(p[cardId] ?? EMPTY_STATE), tags: (p[cardId]?.tags ?? []).filter((t) => t !== tag) },
    }));
  }

  async function toggleTag(cardId: string, careerName: string, tag: string) {
    const has = getState(cardId).tags.includes(tag);
    if (has) {
      removeTagLocally(cardId, tag);
      fetch("/api/interactions/tag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ careerCardId: cardId, tag, action: "remove" }),
      }).catch(() => {});
      return;
    }
    const res = await fetch("/api/interactions/tag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ careerCardId: cardId, tag, action: "assign", confirm: false }),
    }).catch(() => null);

    if (res && res.status === 409) {
      const data = (await res.json().catch(() => ({}))) as { currentCareerName?: string };
      setPendingMove({ cardId, tag, toCareerName: careerName, fromCareerName: data.currentCareerName ?? "another career" });
      return;
    }
    if (res && res.ok) applyTagLocally(cardId, tag);
  }

  async function confirmMove() {
    if (!pendingMove) return;
    const { cardId, tag } = pendingMove;
    setPendingMove(null);
    try {
      const res = await fetch("/api/interactions/tag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ careerCardId: cardId, tag, action: "assign", confirm: true }),
      });
      if (res.ok) applyTagLocally(cardId, tag);
    } catch { /* ignore */ }
  }

  async function retry() {
    setRetrying(true);
    try {
      await fetch("/api/recommendations/generate", { method: "POST" });
      router.refresh();
    } finally {
      setTimeout(() => setRetrying(false), 1500);
    }
  }

  const handlers: CardHandlers = {
    onToggleLike: toggleLike,
    onToggleStar: toggleStar,
    onExplore: markExplored,
    onToggleTag: toggleTag,
  };

  // ── In-progress ──────────────────────────────────────────────
  if (inProgress) {
    const loadingTitle = sessionSection === "STREAMS"
      ? "Finding your best streams…"
      : sessionSection === "DEGREES"
        ? "Finding your best degree paths…"
        : "Finding your best career matches…";
    const loadingDesc = sessionSection === "STREAMS"
      ? "The AI is analysing your profile to recommend the right stream and subject combinations. This takes about a minute — the page updates automatically."
      : sessionSection === "DEGREES"
        ? "The AI is matching your profile to the best undergraduate degree paths. This takes about a minute — the page updates automatically."
        : "The AI is building recommendations from your profile. This takes about a minute — the page updates automatically.";
    return (
      <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: "16px", padding: "36px 24px", textAlign: "center", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
        <div style={{ width: "48px", height: "48px", border: "3px solid #e2e8f0", borderTop: "3px solid #4f46e5", borderRadius: "50%", margin: "0 auto 20px", animation: "spin 0.9s linear infinite" }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        <p style={{ fontSize: "16px", fontWeight: 600, color: "#0f172a", marginBottom: "8px" }}>{loadingTitle}</p>
        <p style={{ fontSize: "14px", color: "#64748b" }}>{loadingDesc}</p>
      </div>
    );
  }

  // ── Failed ───────────────────────────────────────────────────
  if (status === "FAILED") {
    return (
      <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "16px", padding: "24px", textAlign: "center" }}>
        <p style={{ fontSize: "15px", fontWeight: 600, color: "#b91c1c", marginBottom: "8px" }}>Could not generate recommendations</p>
        <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "16px" }}>This is usually a temporary AI quota issue. You can try again now.</p>
        <button onClick={retry} disabled={retrying}
          style={{ background: "#dc2626", color: "#fff", fontSize: "14px", fontWeight: 600, padding: "9px 20px", borderRadius: "9px", border: "none", cursor: retrying ? "default" : "pointer", opacity: retrying ? 0.7 : 1 }}>
          {retrying ? "Retrying…" : "Try again"}
        </button>
      </div>
    );
  }

  // ── Ready ────────────────────────────────────────────────────
  if (status === "READY" && sections.length > 0) {
    // All cards flat list (used for filter mode)
    const allCards = sections.flatMap((s) => s.categories.flatMap((c) => c.cards));

    // Collect all unique exam months across all cards (for filter dropdown)
    const allMonths = Array.from(
      new Set(allCards.flatMap((c) => c.examMonths ?? []))
    ).sort((a, b) => MONTH_NAMES.indexOf(a) - MONTH_NAMES.indexOf(b));

    const isFilterActive =
      filters.search !== "" ||
      filters.salary !== "any" ||
      filters.month !== "any" ||
      filters.timeLeft !== "any" ||
      filters.prep !== "any";

    const filteredCards = isJobs && isFilterActive
      ? allCards.filter((c) => passesFilters(c, filters.search, filters.salary, filters.month, filters.timeLeft, filters.prep))
      : [];

    const activeSection = sections.find((s) => s.id === activeSectionId) ?? sections[0];
    const activeCategory =
      activeSection.categories.find((c) => c.id === activeCategoryId) ??
      activeSection.categories[0];

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

        {/* Filter bar — JOBS only */}
        {isJobs && (
          <FilterBar filters={filters} onChange={setFilters} allMonths={allMonths} />
        )}

        {/* Filtered flat list */}
        {isJobs && isFilterActive ? (
          <div>
            <p style={{ fontSize: "12px", color: "#94a3b8", marginBottom: "12px" }}>
              {filteredCards.length} {filteredCards.length === 1 ? "career" : "careers"} found
            </p>
            {filteredCards.length === 0 ? (
              <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: "14px", padding: "32px 20px", textAlign: "center", color: "#94a3b8", fontSize: "14px" }}>
                No careers match these filters. Try adjusting them.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {filteredCards.map((card) => (
                  <JobsCareerCardItem key={card.id} card={card} state={getState(card.id)} handlers={handlers} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Section selector — hidden when there is only one section (STREAMS/DEGREES) */}
            {sections.length > 1 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {sections.map((section) => {
                  const badge = rankBadge(section.rank);
                  const active = section.id === activeSection.id;
                  return (
                    <button key={section.id} type="button"
                      onClick={() => {
                        setActiveSectionId(section.id);
                        setActiveCategoryId(section.categories[0]?.id ?? null);
                      }}
                      style={{
                        display: "flex", alignItems: "center", gap: "7px",
                        padding: "8px 14px", borderRadius: "11px", cursor: "pointer",
                        background: active ? "#fff" : "transparent",
                        border: active ? "1.5px solid #c7d2fe" : "1.5px solid #e2e8f0",
                        boxShadow: active ? "0 2px 8px rgba(79,70,229,0.10)" : "none",
                      }}
                    >
                      <span style={{ fontSize: "11px", fontWeight: 700, color: badge.color, background: badge.bg, padding: "2px 8px", borderRadius: "20px" }}>
                        {badge.label}
                      </span>
                      <span style={{ fontSize: "13px", fontWeight: active ? 700 : 500, color: active ? "#0f172a" : "#64748b" }}>
                        {section.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Section summary */}
            {activeSection.summary && (
              <p style={{ fontSize: "13px", color: "#64748b", lineHeight: 1.6, margin: "0" }}>
                {activeSection.summary}
              </p>
            )}

            {/* Category tabs */}
            {activeSection.categories.length > 1 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
                {activeSection.categories.map((cat) => {
                  const active = cat.id === activeCategory?.id;
                  return (
                    <button key={cat.id} type="button"
                      onClick={() => setActiveCategoryId(cat.id)}
                      style={{
                        fontSize: "13px", fontWeight: active ? 700 : 500,
                        color: active ? "#4f46e5" : "#64748b",
                        background: active ? "#eef2ff" : "#f8fafc",
                        border: `1px solid ${active ? "#c7d2fe" : "#e2e8f0"}`,
                        borderRadius: "9px", padding: "6px 13px", cursor: "pointer",
                      }}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Cards */}
            {activeCategory && (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {/* "Why this fits you" block — styled for STREAMS/DEGREES, plain for JOBS */}
                {activeCategory.description && (
                  isJobs ? (
                    <p style={{ fontSize: "13px", color: "#64748b", lineHeight: 1.6, margin: 0 }}>
                      {activeCategory.description}
                    </p>
                  ) : (
                    <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "12px", padding: "14px 16px" }}>
                      <p style={{ fontSize: "10px", fontWeight: 800, color: "#15803d", textTransform: "uppercase", letterSpacing: "0.6px", margin: "0 0 6px 0" }}>
                        Why this fits you
                      </p>
                      <p style={{ fontSize: "13px", color: "#166534", lineHeight: 1.6, margin: 0 }}>
                        {activeCategory.description}
                      </p>
                    </div>
                  )
                )}
                {activeCategory.cards.map((card) =>
                  isJobs ? (
                    <JobsCareerCardItem key={card.id} card={card} state={getState(card.id)} handlers={handlers} />
                  ) : (
                    <CareerCardItem key={card.id} card={card} state={getState(card.id)} handlers={handlers} />
                  )
                )}
              </div>
            )}
          </>
        )}

        {/* Priority move confirmation dialog */}
        {pendingMove && (
          <div style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 50,
            display: "flex", alignItems: "center", justifyContent: "center", padding: "20px",
          }}>
            <div style={{ background: "#fff", borderRadius: "18px", padding: "28px 24px", maxWidth: "360px", width: "100%", boxShadow: "0 8px 32px rgba(0,0,0,0.18)" }}>
              <p style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", marginBottom: "10px" }}>Move priority tag?</p>
              <p style={{ fontSize: "14px", color: "#475569", lineHeight: 1.6, marginBottom: "20px" }}>
                <strong>{pendingMove.tag}</strong> is already set for <strong>{pendingMove.fromCareerName}</strong>. Move it to <strong>{pendingMove.toCareerName}</strong>?
              </p>
              <div style={{ display: "flex", gap: "10px" }}>
                <button type="button" onClick={() => setPendingMove(null)}
                  style={{ flex: 1, padding: "10px", borderRadius: "10px", border: "1px solid #e2e8f0", background: "#f8fafc", color: "#64748b", fontSize: "14px", fontWeight: 600, cursor: "pointer" }}>
                  Cancel
                </button>
                <button type="button" onClick={confirmMove}
                  style={{ flex: 1, padding: "10px", borderRadius: "10px", border: "none", background: "#4f46e5", color: "#fff", fontSize: "14px", fontWeight: 600, cursor: "pointer" }}>
                  Move tag
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
