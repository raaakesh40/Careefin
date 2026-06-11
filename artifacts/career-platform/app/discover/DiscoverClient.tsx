"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

// ── Types ─────────────────────────────────────────────────────────────────────

interface CardData {
  id: string;
  careerName: string;
  tagline: string;
  industry: string;
  subjectArea: string;
  environment: string;
  workStyle: string;
  rating: string | null;
  displayOrder: number;
}

type Phase = "loading" | "rating" | "generating" | "done";
type ExitDir = "left" | "right" | null;

const MIN_RATINGS = 8;

// ── Helpers ───────────────────────────────────────────────────────────────────

const INDUSTRY_COLORS: Record<string, { bg: string; color: string }> = {
  Technology:           { bg: "#eff6ff", color: "#1d4ed8" },
  Healthcare:           { bg: "#fdf2f8", color: "#9d174d" },
  Finance:              { bg: "#fffbeb", color: "#92400e" },
  Creative:             { bg: "#fdf4ff", color: "#7e22ce" },
  Education:            { bg: "#f0fdf4", color: "#166534" },
  Government:           { bg: "#f1f5f9", color: "#334155" },
  "Media & Content":    { bg: "#fff7ed", color: "#c2410c" },
  "Sports & Fitness":   { bg: "#f0fdf4", color: "#065f46" },
  "Science & Research": { bg: "#eff6ff", color: "#1e40af" },
  "Law & Policy":       { bg: "#fef9c3", color: "#713f12" },
  Agriculture:          { bg: "#f0fdf4", color: "#166534" },
  Hospitality:          { bg: "#fdf4ff", color: "#7e22ce" },
  Manufacturing:        { bg: "#f1f5f9", color: "#334155" },
  "Social Impact":      { bg: "#f0fdf4", color: "#065f46" },
};

function industryStyle(ind: string) {
  return INDUSTRY_COLORS[ind] ?? { bg: "#f1f5f9", color: "#475569" };
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function DiscoverClient({
  section,
  sectionLabel,
}: {
  section: string;
  sectionLabel: string;
}) {
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("loading");
  const [deck, setDeck] = useState<CardData[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [sessionId, setSessionId] = useState("");
  const [ratedCount, setRatedCount] = useState(0);
  const [likedCount, setLikedCount] = useState(0);
  const [isRating, setIsRating] = useState(false);
  const [exitDir, setExitDir] = useState<ExitDir>(null);
  const [cardKey, setCardKey] = useState(0);
  const [error, setError] = useState("");

  // ── Load deck on mount ─────────────────────────────────────────────────────
  useEffect(() => {
    async function init() {
      try {
        const res = await fetch("/api/discover/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ section }),
        });

        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setError(err.error === "no_profile"
            ? "Please complete your interview first."
            : "Something went wrong loading your deck. Please try again.");
          return;
        }

        const data = (await res.json()) as {
          sessionId: string;
          section: string;
          cards: CardData[];
          ratedCount: number;
          likedCount: number;
          resumed: boolean;
        };

        setSessionId(data.sessionId);
        setDeck(data.cards);
        setRatedCount(data.ratedCount);
        setLikedCount(data.likedCount);

        const firstUnratedIdx = data.cards.findIndex((c) => !c.rating);
        if (firstUnratedIdx < 0) {
          setCurrentIdx(data.cards.length);
          setPhase("done");
        } else {
          setCurrentIdx(firstUnratedIdx);
          setPhase("rating");
        }
      } catch {
        setError("Could not load your discovery deck. Please refresh and try again.");
      }
    }
    void init();
  }, [section]);

  // ── Rate a card ────────────────────────────────────────────────────────────
  async function rate(rating: "LIKED" | "DISLIKED" | "SKIPPED") {
    if (isRating || phase !== "rating") return;
    const card = deck[currentIdx];
    if (!card) return;

    setIsRating(true);

    const dir: ExitDir =
      rating === "LIKED" ? "right" : rating === "DISLIKED" ? "left" : null;
    if (dir) setExitDir(dir);

    // Wait for card exit animation
    await new Promise<void>((r) => setTimeout(r, dir ? 230 : 0));

    // Fire-and-forget API call
    void fetch("/api/discover/rate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, cardId: card.id, rating }),
    });

    // Update counts
    if (rating !== "SKIPPED") setRatedCount((n) => n + 1);
    if (rating === "LIKED") setLikedCount((n) => n + 1);

    setExitDir(null);

    const nextIdx = currentIdx + 1;
    if (nextIdx >= deck.length) {
      setPhase("done");
    } else {
      setCurrentIdx(nextIdx);
      setCardKey((k) => k + 1);
    }

    setIsRating(false);
  }

  // ── Generate refined recommendations ──────────────────────────────────────
  async function handleGenerate() {
    if (phase === "generating") return;
    setPhase("generating");
    try {
      const res = await fetch("/api/discover/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) {
        setPhase(deck[currentIdx] ? "rating" : "done");
        return;
      }
      router.push("/report");
    } catch {
      setPhase(deck[currentIdx] ? "rating" : "done");
    }
  }

  const currentCard = deck[currentIdx] ?? null;
  const progress = deck.length > 0 ? ratedCount / deck.length : 0;
  const showGenerate = ratedCount >= MIN_RATINGS;
  const remaining = deck.length - currentIdx;

  // ── Shared styles ──────────────────────────────────────────────────────────
  const globalStyle = `
    @keyframes cardEnter {
      from { opacity: 0; transform: translateY(16px) scale(0.97); }
      to   { opacity: 1; transform: none; }
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    * { box-sizing: border-box; margin: 0; padding: 0; }
  `;

  // ── Loading state ──────────────────────────────────────────────────────────
  if (phase === "loading") {
    return (
      <div style={{ minHeight: "100svh", background: "#f8fafc", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 20px", gap: "20px" }}>
        <style>{globalStyle}</style>
        <div style={{ width: "52px", height: "52px", border: "3px solid #e2e8f0", borderTop: "3px solid #4f46e5", borderRadius: "50%", animation: "spin 0.9s linear infinite" }} />
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", marginBottom: "6px" }}>
            Preparing your discovery deck…
          </p>
          <p style={{ fontSize: "13px", color: "#94a3b8" }}>
            We're picking 25 careers to show you — just for your profile
          </p>
        </div>
      </div>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div style={{ minHeight: "100svh", background: "#f8fafc", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 20px", gap: "16px" }}>
        <style>{globalStyle}</style>
        <p style={{ fontSize: "32px" }}>😔</p>
        <p style={{ fontSize: "16px", color: "#0f172a", fontWeight: 700 }}>Something went wrong</p>
        <p style={{ fontSize: "14px", color: "#64748b", textAlign: "center", maxWidth: "280px" }}>{error}</p>
        <a href="/dashboard" style={{ fontSize: "14px", color: "#4f46e5", fontWeight: 600, textDecoration: "none" }}>
          ← Back to dashboard
        </a>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100svh", background: "#f8fafc", display: "flex", flexDirection: "column" }}>
      <style>{globalStyle}</style>

      {/* ── Sticky header ─────────────────────────────────────────────────── */}
      <div style={{
        background: "#fff",
        borderBottom: "1px solid #e8ecf4",
        padding: "14px 20px",
        position: "sticky",
        top: 0,
        zIndex: 10,
      }}>
        <div style={{ maxWidth: "440px", margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
            <a href="/dashboard" style={{
              fontSize: "13px", color: "#64748b", textDecoration: "none",
              fontWeight: 600, display: "flex", alignItems: "center", gap: "4px",
              flexShrink: 0,
            }}>
              ← Dashboard
            </a>
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600, flexShrink: 0 }}>
              {ratedCount} / {deck.length} rated
            </span>
          </div>
          <div style={{ height: "5px", background: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
            <div style={{
              height: "5px",
              background: "linear-gradient(90deg, #4f46e5, #7c3aed)",
              borderRadius: "3px",
              width: `${progress * 100}%`,
              transition: "width 0.35s ease",
            }} />
          </div>
        </div>
      </div>

      {/* ── Card area ────────────────────────────────────────────────────── */}
      <div style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 20px 12px",
      }}>
        <div style={{ width: "100%", maxWidth: "400px" }}>

          {/* DONE state */}
          {phase === "done" && (
            <div style={{ textAlign: "center", padding: "20px 0 32px" }}>
              <div style={{ fontSize: "52px", marginBottom: "18px" }}>🎉</div>
              <h2 style={{ fontSize: "22px", fontWeight: 800, color: "#0f172a", marginBottom: "10px", lineHeight: 1.3 }}>
                You've seen all {deck.length} careers!
              </h2>
              <p style={{ fontSize: "14px", color: "#475569", marginBottom: "4px" }}>
                <strong style={{ color: "#16a34a" }}>{likedCount} interested</strong>
                {" · "}
                <span>{ratedCount - likedCount} passed</span>
              </p>
              <p style={{ fontSize: "13px", color: "#94a3b8", marginTop: "6px" }}>
                Ready to generate your personalised {sectionLabel.toLowerCase()} picks.
              </p>
            </div>
          )}

          {/* GENERATING state */}
          {phase === "generating" && (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <div style={{ width: "52px", height: "52px", border: "3px solid #e2e8f0", borderTop: "3px solid #16a34a", borderRadius: "50%", margin: "0 auto 20px", animation: "spin 0.9s linear infinite" }} />
              <p style={{ fontSize: "17px", fontWeight: 700, color: "#0f172a", marginBottom: "8px" }}>
                Generating your personalised picks…
              </p>
              <p style={{ fontSize: "13px", color: "#64748b" }}>
                Using your {ratedCount} ratings to find the perfect {sectionLabel.toLowerCase()} for you
              </p>
            </div>
          )}

          {/* RATING state — one card at a time */}
          {phase === "rating" && currentCard && (
            <>
              <div
                key={cardKey}
                style={{
                  background: "#fff",
                  borderRadius: "24px",
                  padding: "32px 24px",
                  boxShadow: "0 4px 28px rgba(0,0,0,0.09)",
                  border: "1px solid #e8ecf4",
                  textAlign: "center",
                  animation: "cardEnter 0.22s ease",
                  transform:
                    exitDir === "right"
                      ? "translateX(80px) rotate(6deg)"
                      : exitDir === "left"
                        ? "translateX(-80px) rotate(-6deg)"
                        : "none",
                  opacity: exitDir ? 0 : 1,
                  transition: exitDir
                    ? "transform 220ms ease, opacity 220ms ease"
                    : "none",
                  pointerEvents: isRating ? "none" : "auto",
                  willChange: "transform, opacity",
                }}
              >
                {/* Career name */}
                <h2 style={{
                  fontSize: "28px",
                  fontWeight: 900,
                  color: "#0f172a",
                  lineHeight: 1.15,
                  marginBottom: "14px",
                  letterSpacing: "-0.5px",
                }}>
                  {currentCard.careerName}
                </h2>

                {/* Tagline */}
                <p style={{
                  fontSize: "15px",
                  color: "#475569",
                  lineHeight: 1.65,
                  marginBottom: "24px",
                  fontStyle: "italic",
                  minHeight: "50px",
                }}>
                  "{currentCard.tagline}"
                </p>

                {/* Tag chips */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "7px", justifyContent: "center" }}>
                  <span style={{
                    fontSize: "11px", fontWeight: 700,
                    padding: "4px 11px", borderRadius: "20px",
                    ...industryStyle(currentCard.industry),
                  }}>
                    {currentCard.industry}
                  </span>
                  <span style={{
                    fontSize: "11px", fontWeight: 600,
                    padding: "4px 11px", borderRadius: "20px",
                    background: "#f1f5f9", color: "#475569",
                  }}>
                    📍 {currentCard.environment}
                  </span>
                  <span style={{
                    fontSize: "11px", fontWeight: 600,
                    padding: "4px 11px", borderRadius: "20px",
                    background: "#faf5ff", color: "#7e22ce",
                  }}>
                    ⚡ {currentCard.workStyle}
                  </span>
                  <span style={{
                    fontSize: "11px", fontWeight: 600,
                    padding: "4px 11px", borderRadius: "20px",
                    background: "#f0fdf4", color: "#166534",
                  }}>
                    📚 {currentCard.subjectArea}
                  </span>
                </div>
              </div>

              {/* Remaining count */}
              <p style={{ textAlign: "center", marginTop: "12px", fontSize: "12px", color: "#94a3b8" }}>
                {remaining > 1 ? `${remaining} more careers to discover` : "Last one!"}
              </p>
            </>
          )}
        </div>
      </div>

      {/* ── Bottom action area ──────────────────────────────────────────── */}
      <div style={{
        padding: "8px 20px 40px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        maxWidth: "400px",
        margin: "0 auto",
        width: "100%",
      }}>

        {/* Generate button — appears after MIN_RATINGS, stays visible */}
        {showGenerate && phase !== "generating" && (
          <button
            onClick={handleGenerate}
            style={{
              width: "100%",
              padding: "15px",
              borderRadius: "14px",
              border: "none",
              background: "linear-gradient(135deg, #16a34a, #15803d)",
              color: "#fff",
              fontSize: "15px",
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 3px 14px rgba(22,163,74,0.30)",
              letterSpacing: "0.1px",
            }}
          >
            ✨ Generate my {sectionLabel.toLowerCase()} picks →
          </button>
        )}

        {/* Like / Dislike — only in rating phase */}
        {phase === "rating" && currentCard && (
          <>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                onClick={() => void rate("DISLIKED")}
                disabled={isRating}
                style={{
                  flex: 1,
                  padding: "16px 8px",
                  borderRadius: "14px",
                  border: "2px solid #fca5a5",
                  background: "#fff",
                  color: "#dc2626",
                  fontSize: "16px",
                  fontWeight: 700,
                  cursor: isRating ? "not-allowed" : "pointer",
                  opacity: isRating ? 0.55 : 1,
                  transition: "opacity 0.15s",
                }}
              >
                ✗ Not for me
              </button>
              <button
                onClick={() => void rate("LIKED")}
                disabled={isRating}
                style={{
                  flex: 1,
                  padding: "16px 8px",
                  borderRadius: "14px",
                  border: "none",
                  background: isRating
                    ? "#c7d2fe"
                    : "linear-gradient(135deg, #4f46e5, #7c3aed)",
                  color: "#fff",
                  fontSize: "16px",
                  fontWeight: 700,
                  cursor: isRating ? "not-allowed" : "pointer",
                  boxShadow: isRating ? "none" : "0 3px 12px rgba(79,70,229,0.28)",
                  transition: "background 0.15s",
                }}
              >
                ♥ Interested
              </button>
            </div>

            <button
              onClick={() => void rate("SKIPPED")}
              disabled={isRating}
              style={{
                background: "none",
                border: "none",
                color: "#94a3b8",
                fontSize: "13px",
                cursor: isRating ? "not-allowed" : "pointer",
                padding: "6px",
                textDecoration: "underline",
              }}
            >
              Skip this one
            </button>
          </>
        )}

        {/* Done → prominent generate button */}
        {phase === "done" && (
          <button
            onClick={handleGenerate}
            style={{
              width: "100%",
              padding: "17px",
              borderRadius: "14px",
              border: "none",
              background: "linear-gradient(135deg, #16a34a, #15803d)",
              color: "#fff",
              fontSize: "16px",
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 4px 16px rgba(22,163,74,0.30)",
            }}
          >
            ✨ Generate my personalised picks →
          </button>
        )}
      </div>
    </div>
  );
}
