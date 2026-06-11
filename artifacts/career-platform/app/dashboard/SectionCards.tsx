"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type SectionData = {
  section: string;
  label: string;
  emoji: string;
  description: string;
  unlocked: boolean;
  activeSessionId: string | null;
  interviewCompleted: boolean;
  completedSessionId: string | null;
  recStatus: string | null; // PENDING | READY | FAILED | null
};

function LockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

function SectionCard({ data }: { data: SectionData }) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);

  const recReady = data.recStatus === "READY";
  const recFailed = data.recStatus === "FAILED";

  async function handleStart() {
    setStarting(true);
    try {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: data.section }),
      });
      const result = await res.json();
      if (res.ok && result.sessionId) {
        router.push(`/interview?session=${result.sessionId}`);
      }
    } catch {
      // ignore
    } finally {
      setStarting(false);
    }
  }

  // ── LOCKED ────────────────────────────────────────────────────────────────
  if (!data.unlocked) {
    return (
      <div
        style={{
          background: "#f8fafc",
          border: "1.5px dashed #cbd5e1",
          borderRadius: "16px",
          padding: "20px 22px",
          display: "flex",
          alignItems: "center",
          gap: "16px",
          opacity: 0.85,
        }}
      >
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "12px",
            background: "#e2e8f0",
            color: "#94a3b8",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            fontSize: "20px",
            lineHeight: 1,
          }}
        >
          {data.emoji}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "7px", marginBottom: "2px" }}>
            <p style={{ fontSize: "15px", fontWeight: "700", color: "#64748b" }}>{data.label}</p>
            <span style={{ color: "#94a3b8" }}>
              <LockIcon />
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "#94a3b8" }}>{data.description}</p>
        </div>
        <a
          href={`/auth/unlock?section=${data.section}`}
          style={{
            flexShrink: 0,
            padding: "8px 14px",
            borderRadius: "9px",
            background: "#f1f5f9",
            border: "1px solid #e2e8f0",
            color: "#475569",
            fontSize: "13px",
            fontWeight: "600",
            textDecoration: "none",
            whiteSpace: "nowrap",
          }}
        >
          Unlock →
        </a>
      </div>
    );
  }

  // ── IN PROGRESS ────────────────────────────────────────────────────────────
  if (data.activeSessionId) {
    return (
      <a
        href={`/interview?session=${data.activeSessionId}`}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)",
          borderRadius: "16px",
          padding: "20px 22px",
          textDecoration: "none",
          boxShadow: "0 4px 20px rgba(79,70,229,0.22)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: "rgba(255,255,255,0.15)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              fontSize: "20px",
              lineHeight: 1,
            }}
          >
            {data.emoji}
          </div>
          <div>
            <p style={{ fontSize: "15px", fontWeight: "700", color: "#fff", marginBottom: "2px" }}>
              {data.label}
            </p>
            <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.72)" }}>
              Interview in progress — continue where you left off
            </p>
          </div>
        </div>
        <span
          style={{
            background: "rgba(255,255,255,0.18)",
            borderRadius: "9px",
            padding: "8px 14px",
            color: "#fff",
            fontSize: "13px",
            fontWeight: "600",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          Continue →
        </span>
      </a>
    );
  }

  // ── COMPLETED ──────────────────────────────────────────────────────────────
  if (data.interviewCompleted) {
    const statusColor = recReady ? "#16a34a" : recFailed ? "#dc2626" : "#d97706";
    const statusBg = recReady ? "#dcfce7" : recFailed ? "#fef2f2" : "#fef9c3";
    const statusText = recReady
      ? "Results ready"
      : recFailed
        ? "Generation failed — tap to retry"
        : "Preparing your results…";

    const showDiscover = recReady && data.section !== "JOBS";

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <a
          href={`/report`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            background: "#fff",
            border: "1px solid #e8ecf4",
            borderRadius: "16px",
            padding: "20px 22px",
            textDecoration: "none",
            boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: statusBg,
              color: statusColor,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              fontSize: "20px",
              lineHeight: 1,
            }}
          >
            {data.emoji}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: "15px", fontWeight: "700", color: "#0f172a", marginBottom: "2px" }}>
              {data.label}
            </p>
            <p style={{ fontSize: "13px", color: statusColor }}>{statusText}</p>
          </div>
          <span style={{ color: "#cbd5e1", flexShrink: 0 }}>
            <ChevronRight />
          </span>
        </a>

        {/* Discover CTA — only for non-JOBS sections with ready recommendations */}
        {showDiscover && (
          <a
            href={`/discover?section=${data.section}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              background: "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)",
              border: "1px solid #a7f3d0",
              borderRadius: "14px",
              padding: "14px 18px",
              textDecoration: "none",
            }}
          >
            <div style={{
              width: "36px", height: "36px", borderRadius: "10px",
              background: "#059669", color: "#fff",
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0, fontSize: "18px",
            }}>
              🎯
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: "14px", fontWeight: "700", color: "#065f46", margin: 0, marginBottom: "1px" }}>
                Discover what excites you
              </p>
              <p style={{ fontSize: "12px", color: "#047857", margin: 0 }}>
                Rate careers one by one → get more personalised picks
              </p>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </a>
        )}
      </div>
    );
  }

  // ── UNLOCKED BUT NOT STARTED ────────────────────────────────────────────────
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e8ecf4",
        borderRadius: "16px",
        padding: "20px 22px",
        display: "flex",
        alignItems: "center",
        gap: "16px",
        boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
      }}
    >
      <div
        style={{
          width: "44px",
          height: "44px",
          borderRadius: "12px",
          background: "#eef2ff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          fontSize: "20px",
          lineHeight: 1,
        }}
      >
        {data.emoji}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: "15px", fontWeight: "700", color: "#0f172a", marginBottom: "2px" }}>
          {data.label}
        </p>
        <p style={{ fontSize: "13px", color: "#64748b" }}>
          Start your AI interview to get personalised{" "}
          {data.section === "DEGREES" ? "degree recommendations" : data.section === "STREAMS" ? "stream recommendations" : "career matches"}.
        </p>
      </div>
      <button
        onClick={handleStart}
        disabled={starting}
        style={{
          flexShrink: 0,
          padding: "9px 16px",
          borderRadius: "9px",
          background: starting ? "#c7d2fe" : "linear-gradient(135deg, #4f46e5, #6d28d9)",
          color: "#fff",
          fontSize: "13px",
          fontWeight: "600",
          border: "none",
          cursor: starting ? "not-allowed" : "pointer",
          whiteSpace: "nowrap",
          boxShadow: starting ? "none" : "0 3px 10px rgba(79,70,229,0.25)",
        }}
      >
        {starting ? "Starting…" : "Start →"}
      </button>
    </div>
  );
}

export default function SectionCards({
  sections,
  anyCompleted,
}: {
  sections: SectionData[];
  anyCompleted: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {/* Section cards */}
      {sections.map((s) => (
        <SectionCard key={s.section} data={s} />
      ))}

      {/* Global tiles — shown only when at least one section is completed with results */}
      {anyCompleted && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "8px" }}>
          <div style={{ height: "1px", background: "#e8ecf4", margin: "4px 0" }} />

          <a
            href="/profile"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              background: "#fff",
              border: "1px solid #e8ecf4",
              borderRadius: "16px",
              padding: "18px 22px",
              textDecoration: "none",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}
          >
            <div style={{ width: "40px", height: "40px", borderRadius: "11px", background: "#eef2ff", color: "#4f46e5", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginBottom: "1px" }}>Your profile</p>
              <p style={{ fontSize: "12px", color: "#64748b" }}>Interests, strengths & personality</p>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </a>

          <a
            href="/liked"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              background: "#fff",
              border: "1px solid #e8ecf4",
              borderRadius: "16px",
              padding: "18px 22px",
              textDecoration: "none",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}
          >
            <div style={{ width: "40px", height: "40px", borderRadius: "11px", background: "#fff1f2", color: "#e11d48", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginBottom: "1px" }}>Saved careers</p>
              <p style={{ fontSize: "12px", color: "#64748b" }}>Careers you liked & your priorities</p>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </a>
        </div>
      )}
    </div>
  );
}
