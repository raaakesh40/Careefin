"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import type { InterviewLanguage } from "@/lib/gemini";

const TOTAL_QUESTIONS = 15;

interface Question {
  id: string;
  questionNo: number;
  questionText: string;
  options: string[];
  answerText: string | null;
}

type Phase =
  | "loading"
  | "lang_select"
  | "starting"
  | "active"
  | "submitting"
  | "retrying"
  | "completed"
  | "error";

const LANG_OPTIONS: {
  id: InterviewLanguage;
  label: string;
  flag: string;
  desc: string;
  example: string;
}[] = [
  {
    id: "english",
    label: "English",
    flag: "🇬🇧",
    desc: "Clear, simple English",
    example: "\"What do you usually end up doing in your free time after school?\"",
  },
  {
    id: "hindi",
    label: "हिंदी",
    flag: "🇮🇳",
    desc: "शुद्ध हिंदी में",
    example: "\"आप स्कूल के बाद खाली समय में क्या करते हैं?\"",
  },
  {
    id: "hinglish",
    label: "Hinglish",
    flag: "💬",
    desc: "Hindi + English mix",
    example: "\"Aap school ke baad free time mein kya karte hain generally?\"",
  },
];

export default function InterviewClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string | null>(searchParams.get("session"));

  const [phase, setPhase] = useState<Phase>("loading");
  const [selectedLang, setSelectedLang] = useState<InterviewLanguage>("english");
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [retryCountdown, setRetryCountdown] = useState(0);

  // ── MCQ state ─────────────────────────────────────────────────
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [otherSelected, setOtherSelected] = useState(false);
  const [otherText, setOtherText] = useState("");
  const [multiSelect, setMultiSelect] = useState(false);
  const otherInputRef = useRef<HTMLInputElement>(null);

  const retryTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const savedAnswerRef = useRef<string>("");

  useEffect(() => {
    return () => { if (retryTimerRef.current) clearInterval(retryTimerRef.current); };
  }, []);

  useEffect(() => {
    const fromUrl = searchParams.get("session");
    if (fromUrl) setSessionId(fromUrl);
    else resolveActiveSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sessionId) loadSession(sessionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Auto-focus Other input when it appears
  useEffect(() => {
    if (otherSelected && otherInputRef.current) {
      otherInputRef.current.focus();
    }
  }, [otherSelected]);

  // Reset MCQ state when a new question arrives
  useEffect(() => {
    setSelectedOptions([]);
    setOtherSelected(false);
    setOtherText("");
  }, [currentQuestion?.id]);

  function resetMcq() {
    setSelectedOptions([]);
    setOtherSelected(false);
    setOtherText("");
  }

  async function resolveActiveSession() {
    try {
      const res = await fetch("/api/interview/active");
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data.completed) { setAnsweredCount(TOTAL_QUESTIONS); setPhase("completed"); return; }
      if (!data.session) { router.replace("/onboarding/stage"); return; }
      setSessionId(data.session.id);
    } catch {
      setErrorMsg("Could not load your interview. Please go back and try again.");
      setPhase("error");
    }
  }

  async function loadSession(sid: string) {
    try {
      const res = await fetch(`/api/interview/${sid}`);
      if (!res.ok) throw new Error();
      const data = await res.json();

      if (data.session.status === "COMPLETED") {
        setAnsweredCount(data.answeredCount);
        setPhase("completed");
        return;
      }

      setAnsweredCount(data.answeredCount);

      if (data.currentQuestion) {
        setCurrentQuestion(normalizeQuestion(data.currentQuestion));
        setPhase("active");
      } else if (data.questions.length === 0) {
        setPhase("lang_select");
      } else {
        setPhase("completed");
      }
    } catch {
      setErrorMsg("Something went wrong loading your interview. Please refresh.");
      setPhase("error");
    }
  }

  function normalizeQuestion(raw: Partial<Question> & { questionText: string }): Question {
    return {
      id: raw.id ?? "",
      questionNo: raw.questionNo ?? 1,
      questionText: raw.questionText,
      options: Array.isArray(raw.options) ? raw.options : [],
      answerText: raw.answerText ?? null,
    };
  }

  async function handleStartInterview() {
    if (!sessionId) return;
    setPhase("starting");
    try {
      const res = await fetch(`/api/interview/${sessionId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: selectedLang }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setCurrentQuestion(normalizeQuestion(data.question));
      setAnsweredCount(0);
      setPhase("active");
    } catch {
      setErrorMsg("Could not start your interview. Please refresh.");
      setPhase("error");
    }
  }

  function buildAnswerText(): string {
    const parts: string[] = [...selectedOptions];
    if (otherSelected) {
      const t = otherText.trim();
      parts.push(t ? `Other: ${t}` : "Other");
    }
    return parts.join(", ");
  }

  const canSubmit =
    selectedOptions.length > 0 || (otherSelected && otherText.trim().length > 0) || otherSelected;

  const applyAnswerResponse = useCallback(
    (data: { completed?: boolean; question?: Partial<Question> & { questionText: string }; alreadyDone?: boolean }) => {
      resetMcq();
      if (data.completed) {
        setAnsweredCount(TOTAL_QUESTIONS);
        setPhase("completed");
      } else if (data.question) {
        setCurrentQuestion(normalizeQuestion(data.question));
        setAnsweredCount((n) => n + 1);
        setPhase("active");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const startRetryCountdown = useCallback(
    (savedAnswer: string, seconds = 55) => {
      savedAnswerRef.current = savedAnswer;
      if (retryTimerRef.current) clearInterval(retryTimerRef.current);
      setRetryCountdown(seconds);
      setPhase("retrying");

      retryTimerRef.current = setInterval(() => {
        setRetryCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(retryTimerRef.current!);
            retryTimerRef.current = null;
            setPhase("submitting");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      setTimeout(async () => {
        if (!sessionId) return;
        try {
          const res = await fetch(`/api/interview/${sessionId}/answer`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answerText: savedAnswer }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            if (data.error === "quota_exceeded") { startRetryCountdown(savedAnswer, 55); return; }
            throw new Error();
          }
          applyAnswerResponse(data);
        } catch {
          setErrorMsg("Something went wrong. Please refresh and try again.");
          setPhase("error");
        }
      }, seconds * 1000);
    },
    [sessionId, applyAnswerResponse]
  );

  async function handleSubmit() {
    if (!canSubmit || !currentQuestion || !sessionId) return;
    const answerText = buildAnswerText();
    if (!answerText.trim()) return;

    setErrorMsg("");
    setPhase("submitting");

    try {
      const res = await fetch(`/api/interview/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerText }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.error === "quota_exceeded") {
          startRetryCountdown(answerText);
          return;
        }
        throw new Error();
      }

      applyAnswerResponse(data);
    } catch {
      setErrorMsg("Failed to save your answer. Please try again.");
      setPhase("active");
    }
  }

  function toggleOption(opt: string) {
    if (multiSelect) {
      setSelectedOptions((prev) =>
        prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt]
      );
    } else {
      setSelectedOptions([opt]);
      setOtherSelected(false);
      setOtherText("");
    }
  }

  function toggleOther() {
    if (multiSelect) {
      setOtherSelected((prev) => !prev);
    } else {
      const next = !otherSelected;
      setOtherSelected(next);
      setSelectedOptions([]);
      if (!next) setOtherText("");
    }
  }

  const progress = Math.round((answeredCount / TOTAL_QUESTIONS) * 100);
  const questionLabel = currentQuestion ? currentQuestion.questionNo : answeredCount + 1;

  // ── Completion ─────────────────────────────────────────────────
  if (phase === "completed") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, textAlign: "center", maxWidth: 480 }}>
          <div style={s.completionIcon}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </div>
          <h1 style={s.completionTitle}>Interview complete!</h1>
          <p style={s.completionSub}>
            You answered all {TOTAL_QUESTIONS} questions. We&apos;ve saved everything and will use it to build your personalised career profile.
          </p>
          <button onClick={() => router.push("/dashboard")} style={s.primaryBtn}>
            Continue to Dashboard
          </button>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Error ──────────────────────────────────────────────────────
  if (phase === "error") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, textAlign: "center", maxWidth: 420 }}>
          <p style={{ color: "#ef4444", fontSize: 15, marginBottom: 20 }}>{errorMsg}</p>
          <button onClick={() => window.location.reload()} style={s.primaryBtn}>Refresh</button>
        </div>
      </main>
    );
  }

  // ── Quota retry waiting ────────────────────────────────────────
  if (phase === "retrying") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, textAlign: "center", maxWidth: 480 }}>
          <div style={{ ...s.spinnerWrap, marginBottom: 20 }}><div style={s.spinner} /></div>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", marginBottom: 10 }}>AI is busy right now</h2>
          <p style={{ fontSize: 14, color: "#64748b", lineHeight: 1.6, marginBottom: 20 }}>
            Your answer has been saved. The next question will generate automatically.
          </p>
          <div style={{ fontSize: 48, fontWeight: 800, color: "#4f46e5", fontVariantNumeric: "tabular-nums", marginBottom: 8, letterSpacing: "-2px" }}>
            {retryCountdown}
          </div>
          <p style={{ fontSize: 13, color: "#94a3b8" }}>Retrying automatically…</p>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Loading / Starting ─────────────────────────────────────────
  if (phase === "loading" || phase === "starting") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, textAlign: "center", maxWidth: 420 }}>
          <div style={s.spinnerWrap}><div style={s.spinner} /></div>
          <p style={s.loadingText}>
            {phase === "starting" ? "Generating your first question…" : "Loading your interview…"}
          </p>
          <p style={s.loadingSubtext}>The AI is personalising your session.</p>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Language selection ─────────────────────────────────────────
  if (phase === "lang_select") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, maxWidth: 540 }}>
          <div style={s.aiBadge}>
            <span style={s.aiDot} />
            <span style={s.aiBadgeText}>AI Interview</span>
          </div>
          <h2 style={s.langTitle}>Choose your interview language</h2>
          <p style={s.langSubtitle}>
            The AI will ask all questions in your chosen language. You can answer in any language — that&apos;s totally fine.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, margin: "24px 0" }}>
            {LANG_OPTIONS.map((opt) => {
              const selected = selectedLang === opt.id;
              return (
                <button key={opt.id} onClick={() => setSelectedLang(opt.id)} style={{
                  display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8,
                  padding: "16px 18px", borderRadius: 14,
                  border: `2px solid ${selected ? "#4f46e5" : "#e2e8f0"}`,
                  background: selected ? "#eef2ff" : "#fafafa",
                  cursor: "pointer", textAlign: "left", transition: "all 0.15s ease",
                  boxShadow: selected ? "0 0 0 4px rgba(79,70,229,0.08)" : "none", width: "100%",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, width: "100%" }}>
                    <span style={{ fontSize: 22 }}>{opt.flag}</span>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 15, fontWeight: 700, color: selected ? "#312e81" : "#0f172a", marginBottom: 1 }}>{opt.label}</p>
                      <p style={{ fontSize: 12, color: selected ? "#6366f1" : "#94a3b8" }}>{opt.desc}</p>
                    </div>
                    <div style={{
                      width: 20, height: 20, borderRadius: "50%",
                      border: `2px solid ${selected ? "#4f46e5" : "#cbd5e1"}`,
                      background: selected ? "#4f46e5" : "transparent",
                      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    }}>
                      {selected && (
                        <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                  </div>
                  <div style={{
                    background: selected ? "rgba(79,70,229,0.07)" : "#f1f5f9",
                    borderRadius: 8, padding: "10px 12px", width: "100%", boxSizing: "border-box",
                  }}>
                    <p style={{ fontSize: 11, fontWeight: 600, color: selected ? "#4f46e5" : "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: 4 }}>
                      Example question
                    </p>
                    <p style={{ fontSize: 13, color: selected ? "#3730a3" : "#64748b", lineHeight: 1.5, fontStyle: "italic" }}>
                      {opt.example}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <button onClick={handleStartInterview} style={{ ...s.primaryBtn, width: "100%" }}>
            Start Interview →
          </button>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Active interview — MCQ ─────────────────────────────────────
  const opts = currentQuestion?.options ?? [];
  const isSubmitting = phase === "submitting";

  return (
    <main style={s.root}>
      {/* Progress bar */}
      <div style={s.progressWrap}>
        <div style={s.progressTrack}>
          <div style={{ ...s.progressFill, width: `${progress}%` }} />
        </div>
        <span style={s.progressLabel}>Question {questionLabel} of {TOTAL_QUESTIONS}</span>
      </div>

      <div style={{ ...s.card, maxWidth: 560 }}>
        {/* AI badge */}
        <div style={s.aiBadge}>
          <span style={s.aiDot} />
          <span style={s.aiBadgeText}>AI Interview</span>
        </div>

        {/* Question */}
        {isSubmitting ? (
          <div style={s.generatingWrap}>
            <div style={s.spinner} />
            <p style={s.generatingText}>Generating next question…</p>
          </div>
        ) : (
          <p style={s.questionText}>{currentQuestion?.questionText}</p>
        )}

        {!isSubmitting && (
          <>
            {/* Multi-select toggle */}
            <div style={s.toggleRow}>
              <span style={s.toggleLabel}>Select multiple</span>
              <button
                type="button"
                onClick={() => {
                  setMultiSelect((v) => !v);
                  resetMcq();
                }}
                style={{
                  ...s.toggleTrack,
                  background: multiSelect ? "#4f46e5" : "#cbd5e1",
                }}
                aria-label="Toggle multi-select"
              >
                <span style={{
                  ...s.toggleThumb,
                  transform: multiSelect ? "translateX(18px)" : "translateX(2px)",
                }} />
              </button>
            </div>

            {/* Option chips */}
            <div style={s.optionsGrid}>
              {opts.map((opt) => {
                const active = selectedOptions.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleOption(opt)}
                    style={{
                      ...s.optionChip,
                      background: active ? "#eef2ff" : "#f8fafc",
                      border: `2px solid ${active ? "#4f46e5" : "#e2e8f0"}`,
                      color: active ? "#312e81" : "#374151",
                      boxShadow: active ? "0 0 0 3px rgba(79,70,229,0.1)" : "none",
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    {multiSelect && (
                      <span style={{
                        display: "inline-flex", alignItems: "center", justifyContent: "center",
                        width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                        border: `2px solid ${active ? "#4f46e5" : "#cbd5e1"}`,
                        background: active ? "#4f46e5" : "transparent",
                        marginRight: 6,
                      }}>
                        {active && (
                          <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                            <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                    )}
                    {!multiSelect && (
                      <span style={{
                        display: "inline-block", width: 10, height: 10, borderRadius: "50%", flexShrink: 0,
                        border: `2px solid ${active ? "#4f46e5" : "#cbd5e1"}`,
                        background: active ? "#4f46e5" : "transparent",
                        marginRight: 6,
                      }} />
                    )}
                    {opt}
                  </button>
                );
              })}

              {/* Other chip — always last */}
              <button
                type="button"
                onClick={toggleOther}
                style={{
                  ...s.optionChip,
                  background: otherSelected ? "#fdf4ff" : "#f8fafc",
                  border: `2px solid ${otherSelected ? "#a855f7" : "#e2e8f0"}`,
                  color: otherSelected ? "#581c87" : "#374151",
                  boxShadow: otherSelected ? "0 0 0 3px rgba(168,85,247,0.1)" : "none",
                  fontWeight: otherSelected ? 700 : 500,
                }}
              >
                {multiSelect && (
                  <span style={{
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                    border: `2px solid ${otherSelected ? "#a855f7" : "#cbd5e1"}`,
                    background: otherSelected ? "#a855f7" : "transparent",
                    marginRight: 6,
                  }}>
                    {otherSelected && (
                      <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                        <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                )}
                {!multiSelect && (
                  <span style={{
                    display: "inline-block", width: 10, height: 10, borderRadius: "50%", flexShrink: 0,
                    border: `2px solid ${otherSelected ? "#a855f7" : "#cbd5e1"}`,
                    background: otherSelected ? "#a855f7" : "transparent",
                    marginRight: 6,
                  }} />
                )}
                Other
              </button>
            </div>

            {/* Other text input */}
            {otherSelected && (
              <div style={{ marginTop: 12 }}>
                <input
                  ref={otherInputRef}
                  type="text"
                  value={otherText}
                  onChange={(e) => setOtherText(e.target.value)}
                  placeholder="Tell us more…"
                  maxLength={300}
                  className="other-input"
                  style={s.otherInput}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleSubmit(); } }}
                />
              </div>
            )}

            {errorMsg && <p style={s.inlineError}>{errorMsg}</p>}

            {/* Submit */}
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              style={{
                ...s.primaryBtn,
                width: "100%",
                marginTop: 20,
                opacity: canSubmit ? 1 : 0.4,
                cursor: canSubmit ? "pointer" : "not-allowed",
              }}
            >
              {questionLabel === TOTAL_QUESTIONS ? "Finish Interview" : "Next Question →"}
            </button>

            {/* Hint */}
            <p style={s.hint}>
              {multiSelect
                ? "Select all that apply, then tap Next"
                : "Pick one option or select Other to type your own"}
            </p>
          </>
        )}
      </div>
      <style>{css}</style>
    </main>
  );
}

const s: Record<string, React.CSSProperties> = {
  root: {
    minHeight: "100vh",
    background: "linear-gradient(160deg, #f0f4ff 0%, #fafafa 55%, #f5f3ff 100%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px 16px 48px",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  progressWrap: { width: "100%", maxWidth: 560, marginBottom: 24 },
  progressTrack: { height: 6, background: "#e2e8f0", borderRadius: 99, overflow: "hidden", marginBottom: 10 },
  progressFill: { height: "100%", background: "linear-gradient(90deg, #4f46e5, #7c3aed)", borderRadius: 99, transition: "width 0.5s ease" },
  progressLabel: { fontSize: 13, fontWeight: 500, color: "#64748b", display: "block", textAlign: "center" },
  card: {
    width: "100%",
    background: "#ffffff",
    borderRadius: 20,
    border: "1px solid #e8ecf4",
    padding: "28px 24px",
    boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
  },
  aiBadge: { display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(79,70,229,0.07)", borderRadius: 20, padding: "4px 12px", marginBottom: 18 },
  aiDot: { display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", animation: "pulse 1.6s ease-in-out infinite" },
  aiBadgeText: { fontSize: 11, fontWeight: 600, color: "#4f46e5", letterSpacing: "0.5px", textTransform: "uppercase" },
  langTitle: { fontSize: "clamp(18px, 5vw, 22px)", fontWeight: 700, color: "#0f172a", letterSpacing: "-0.3px", marginBottom: 8 },
  langSubtitle: { fontSize: 14, color: "#64748b", lineHeight: 1.6 },
  questionText: {
    fontSize: "clamp(16px, 4vw, 20px)",
    fontWeight: 600,
    color: "#0f172a",
    lineHeight: 1.6,
    marginBottom: 20,
    letterSpacing: "-0.1px",
    wordBreak: "break-word",
    whiteSpace: "pre-wrap",
  },
  toggleRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: 500,
    color: "#64748b",
  },
  toggleTrack: {
    position: "relative",
    width: 40,
    height: 22,
    borderRadius: 99,
    border: "none",
    cursor: "pointer",
    padding: 0,
    transition: "background 0.2s ease",
    flexShrink: 0,
  },
  toggleThumb: {
    position: "absolute",
    top: 3,
    width: 16,
    height: 16,
    borderRadius: "50%",
    background: "#fff",
    boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
    transition: "transform 0.2s ease",
  },
  optionsGrid: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 4,
  },
  optionChip: {
    display: "inline-flex",
    alignItems: "center",
    padding: "10px 16px",
    borderRadius: 12,
    fontSize: 14,
    cursor: "pointer",
    transition: "all 0.15s ease",
    lineHeight: 1.3,
    textAlign: "left",
    whiteSpace: "nowrap",
  },
  otherInput: {
    width: "100%",
    borderRadius: 10,
    border: "1.5px solid #e2e8f0",
    padding: "11px 14px",
    fontSize: 14,
    lineHeight: 1.5,
    color: "#0f172a",
    background: "#faf5ff",
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "inherit",
    transition: "border-color 0.15s",
  },
  inlineError: { color: "#ef4444", fontSize: 13, marginTop: 8 },
  primaryBtn: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    padding: "14px 28px", borderRadius: 12,
    background: "linear-gradient(135deg, #4f46e5, #7c3aed)",
    color: "#fff", fontSize: 15, fontWeight: 600, border: "none", cursor: "pointer",
    boxShadow: "0 4px 16px rgba(79,70,229,0.28)", transition: "all 0.15s ease", letterSpacing: "-0.1px",
  },
  hint: { marginTop: 12, fontSize: 12, color: "#94a3b8", textAlign: "center" },
  spinnerWrap: { display: "flex", justifyContent: "center", marginBottom: 20 },
  spinner: { width: 36, height: 36, border: "3px solid #e2e8f0", borderTop: "3px solid #4f46e5", borderRadius: "50%", animation: "spin 0.8s linear infinite" },
  loadingText: { fontSize: 16, fontWeight: 600, color: "#0f172a", marginBottom: 8, textAlign: "center" },
  loadingSubtext: { fontSize: 14, color: "#64748b", textAlign: "center" },
  generatingWrap: { display: "flex", flexDirection: "column", alignItems: "center", padding: "20px 0", gap: 14 },
  generatingText: { fontSize: 15, color: "#64748b", fontWeight: 500 },
  completionIcon: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    width: 72, height: 72, borderRadius: "50%",
    background: "linear-gradient(135deg, #4f46e5, #7c3aed)",
    marginBottom: 24, boxShadow: "0 12px 32px rgba(79,70,229,0.3)",
    animation: "popIn 0.4s cubic-bezier(0.34,1.56,0.64,1)",
  },
  completionTitle: { fontSize: 26, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.5px", marginBottom: 12 },
  completionSub: { fontSize: 15, color: "#64748b", lineHeight: 1.6, marginBottom: 32 },
};

const css = `
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:0.45; transform:scale(0.8); } }
  @keyframes popIn { from { transform:scale(0.5); opacity:0; } to { transform:scale(1); opacity:1; } }
  .other-input:focus { border-color: #a855f7 !important; background: #fff !important; box-shadow: 0 0 0 3px rgba(168,85,247,0.1); }
`;
