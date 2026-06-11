import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

function parseServiceAccountKey(raw: string): object {
  try {
    return JSON.parse(raw);
  } catch {}

  try {
    return JSON.parse(raw.replace(/\\n/g, "\n"));
  } catch {}

  try {
    const inner = JSON.parse(raw) as string;
    if (typeof inner === "string") return JSON.parse(inner);
  } catch {}

  try {
    const decoded = Buffer.from(raw.trim(), "base64").toString("utf8");
    if (decoded.includes("private_key")) return JSON.parse(decoded);
  } catch {}

  try {
    let inString = false;
    let escaped = false;
    let result = "";
    for (const ch of raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n")) {
      if (escaped) { escaped = false; result += ch; continue; }
      if (ch === "\\") { escaped = true; result += ch; continue; }
      if (ch === '"') { inString = !inString; result += ch; continue; }
      if (inString && ch.charCodeAt(0) < 32) {
        result += `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`;
        continue;
      }
      result += ch;
    }
    return JSON.parse(result);
  } catch {}

  throw new Error(
    "FIREBASE_SERVICE_ACCOUNT_KEY could not be parsed. Ensure the full JSON is stored in the secret."
  );
}

function initAdmin() {
  if (getApps().length > 0) return;

  const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!serviceAccountKey) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set.");
  }

  const serviceAccount = parseServiceAccountKey(serviceAccountKey);
  initializeApp({ credential: cert(serviceAccount as Parameters<typeof cert>[0]) });
}

initAdmin();

export const adminAuth = getAuth();
