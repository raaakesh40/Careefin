/**
 * Structured audit logger for security-relevant events.
 * Writes to stdout as JSON — easy to ingest into any log aggregator.
 */

type AuditEvent =
  | "AUTH_LOGIN"
  | "AUTH_LOGOUT"
  | "CODE_REDEEMED"
  | "CODE_REDEEM_FAILED"
  | "CODE_REDEEM_RATE_LIMITED"
  | "INTERVIEW_STARTED"
  | "INTERVIEW_COMPLETED"
  | "SECTION_UNLOCK_DUPLICATE"
  | "ACCESS_DENIED";

interface AuditEntry {
  event: AuditEvent;
  uid?: string;
  ip?: string;
  detail?: Record<string, unknown>;
}

export function auditLog(entry: AuditEntry): void {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: "AUDIT",
      ...entry,
    })
  );
}
