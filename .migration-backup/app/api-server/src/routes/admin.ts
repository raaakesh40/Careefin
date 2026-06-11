import { Router, type Request, type Response, type NextFunction } from "express";
import { SignJWT, jwtVerify } from "jose";
import { pool } from "@workspace/db";
import crypto from "crypto";
import rateLimit from "express-rate-limit";

const router = Router();

const VALID_SECTIONS = ["JOBS", "DEGREES", "STREAMS"];

function getAdminSecret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET not set");
  return new TextEncoder().encode(s + ":admin-panel-v1");
}

async function requireAdmin(_req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = _req.headers.authorization ?? "";
  if (!header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    await jwtVerify(header.slice(7), getAdminSecret());
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

function generateCode(isAdmin: boolean): string {
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = lower + digits;

  const letters = Array.from({ length: 5 }, () => lower[Math.floor(Math.random() * lower.length)]);
  const nums = Array.from({ length: 3 }, () => digits[Math.floor(Math.random() * digits.length)]);
  const mixed = [...letters, ...nums].sort(() => Math.random() - 0.5).join("");

  void all;
  return isAdmin ? `ADMIN-${mixed}` : mixed;
}

function auditLog(event: string, detail: Record<string, unknown>): void {
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: "AUDIT", event, ...detail }));
}

// Rate limiter: max 10 login attempts per 15 minutes per IP
const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    auditLog("ADMIN_AUTH_RATE_LIMITED", { ip: _req.ip });
    res.status(429).json({ error: "Too many login attempts. Try again in 15 minutes." });
  },
});

// POST /api/admin/auth
router.post("/admin/auth", adminAuthLimiter, async (req: Request, res: Response): Promise<void> => {
  const { username, password } = req.body as { username: string; password: string };

  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) {
    res.status(500).json({ error: "Admin credentials not configured" });
    return;
  }

  if (username !== process.env.ADMIN_USERNAME || password !== process.env.ADMIN_PASSWORD) {
    auditLog("ADMIN_AUTH_FAILED", { ip: req.ip, username: username ?? "(empty)" });
    await new Promise((r) => setTimeout(r, 600));
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const token = await new SignJWT({ admin: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getAdminSecret());

  auditLog("ADMIN_AUTH_SUCCESS", { ip: req.ip });
  res.json({ token });
});

// GET /api/admin/stats
router.get("/admin/stats", requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  const client = await pool.connect();
  try {
    const [users, total, used, available, revoked] = await Promise.all([
      client.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM "User"'),
      client.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM "AccessCode"'),
      client.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM "AccessCode" WHERE status IN ('USER_USED', 'ADMIN_USED')`
      ),
      client.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM "AccessCode" WHERE status = 'AVAILABLE'`
      ),
      client.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM "AccessCode" WHERE status = 'REVOKED'`
      ),
    ]);
    res.json({
      users: users.rows[0].count,
      totalCodes: total.rows[0].count,
      usedCodes: used.rows[0].count,
      availableCodes: available.rows[0].count,
      revokedCodes: revoked.rows[0].count,
    });
  } finally {
    client.release();
  }
});

// GET /api/admin/codes
router.get("/admin/codes", requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  const { rows } = await pool.query(
    `SELECT id, code, status, label, section, "usedAt", "createdAt"
     FROM "AccessCode"
     ORDER BY "createdAt" DESC`
  );
  res.json(rows);
});

// POST /api/admin/codes
router.post("/admin/codes", requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { code: customCode, isAdmin, section: rawSection } = req.body as {
    code?: string;
    isAdmin?: boolean;
    section?: string;
  };

  const code = (customCode ?? "").trim().toUpperCase() || generateCode(!!isAdmin);
  const section = VALID_SECTIONS.includes(rawSection ?? "") ? rawSection! : "JOBS";

  if (code.length < 5) {
    res.status(400).json({ error: "Code must be at least 5 characters" });
    return;
  }

  if (code.length > 40) {
    res.status(400).json({ error: "Code must be at most 40 characters" });
    return;
  }

  const existing = await pool.query('SELECT id FROM "AccessCode" WHERE code = $1', [code]);
  if (existing.rows.length > 0) {
    res.status(400).json({ error: "This code already exists" });
    return;
  }

  const id = crypto.randomUUID();
  const { rows } = await pool.query(
    `INSERT INTO "AccessCode" (id, code, status, section, "createdAt")
     VALUES ($1, $2, 'AVAILABLE', $3, NOW())
     RETURNING *`,
    [id, code, section]
  );

  auditLog("ADMIN_CODE_CREATED", { code, section, ip: req.ip });
  res.status(201).json(rows[0]);
});

// PATCH /api/admin/codes/:id — revoke | restore | tag | untag
router.patch("/admin/codes/:id", requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const { action } = req.body as { action: string };

  if (!["revoke", "restore", "tag", "untag"].includes(action)) {
    res.status(400).json({ error: "Invalid action. Use revoke | restore | tag | untag" });
    return;
  }

  const existing = await pool.query('SELECT * FROM "AccessCode" WHERE id = $1', [id]);
  if (!existing.rows.length) {
    res.status(404).json({ error: "Code not found" });
    return;
  }

  const current = existing.rows[0] as { status: string; code: string };

  if (action === "revoke" && current.status !== "AVAILABLE") {
    res.status(400).json({ error: "Only available codes can be revoked" });
    return;
  }
  if (action === "restore" && current.status !== "REVOKED") {
    res.status(400).json({ error: "Only revoked codes can be restored" });
    return;
  }

  let query: string;
  let params: unknown[];

  if (action === "tag") {
    query = `UPDATE "AccessCode" SET label = 'admin_sold' WHERE id = $1 RETURNING *`;
    params = [id];
  } else if (action === "untag") {
    query = `UPDATE "AccessCode" SET label = NULL WHERE id = $1 RETURNING *`;
    params = [id];
  } else {
    query = `UPDATE "AccessCode" SET status = $1 WHERE id = $2 RETURNING *`;
    params = [action === "revoke" ? "REVOKED" : "AVAILABLE", id];
  }

  const { rows } = await pool.query(query, params);
  auditLog("ADMIN_CODE_UPDATED", { action, codeId: id, code: current.code, ip: req.ip });
  res.json(rows[0]);
});

// DELETE /api/admin/codes/:id
router.delete("/admin/codes/:id", requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  const existing = await pool.query('SELECT * FROM "AccessCode" WHERE id = $1', [id]);
  if (!existing.rows.length) {
    res.status(404).json({ error: "Code not found" });
    return;
  }

  const code = existing.rows[0] as { status: string; code: string };
  if (["USER_USED", "ADMIN_USED"].includes(code.status)) {
    res.status(400).json({ error: "Cannot delete a code that has been claimed by a user" });
    return;
  }

  await pool.query('DELETE FROM "AccessCode" WHERE id = $1', [id]);
  auditLog("ADMIN_CODE_DELETED", { codeId: id, code: code.code, ip: req.ip });
  res.json({ deleted: true, id });
});

// POST /api/admin/codes/bulk — bulk actions on multiple codes
router.post("/admin/codes/bulk", requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { ids, action } = req.body as { ids?: string[]; action?: string };

  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: "ids must be a non-empty array" });
    return;
  }
  if (ids.length > 200) {
    res.status(400).json({ error: "Cannot bulk-process more than 200 codes at once" });
    return;
  }
  if (!["delete", "tag", "untag"].includes(action ?? "")) {
    res.status(400).json({ error: "Invalid action. Use delete | tag | untag" });
    return;
  }

  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");

  if (action === "delete") {
    const { rows: deleted } = await pool.query(
      `DELETE FROM "AccessCode"
       WHERE id IN (${placeholders})
         AND status NOT IN ('USER_USED', 'ADMIN_USED')
       RETURNING id`,
      ids
    );
    auditLog("ADMIN_BULK_DELETE", { count: deleted.length, ip: req.ip });
    res.json({ deleted: deleted.map((r: { id: string }) => r.id) });
    return;
  }

  const newLabel = action === "tag" ? "admin_sold" : null;
  const { rows: updated } = await pool.query(
    `UPDATE "AccessCode"
     SET label = $${ids.length + 1}
     WHERE id IN (${placeholders})
     RETURNING *`,
    [...ids, newLabel]
  );
  auditLog("ADMIN_BULK_TAG", { action, count: updated.length, ip: req.ip });
  res.json({ updated });
});

// GET /api/admin/users
router.get("/admin/users", requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  const { rows } = await pool.query(`
    SELECT
      u.id,
      u.email,
      u.name,
      u.role,
      u."createdAt",
      COALESCE(
        STRING_AGG(ac.code || ' [' || usu.section || ']', ', ' ORDER BY usu."unlockedAt"),
        NULL
      ) AS "accessCode"
    FROM "User" u
    LEFT JOIN "UserSectionUnlock" usu ON u.id = usu."userId"
    LEFT JOIN "AccessCode" ac ON usu."accessCodeId" = ac.id
    GROUP BY u.id, u.email, u.name, u.role, u."createdAt"
    ORDER BY u."createdAt" DESC
    LIMIT 20
  `);
  res.json(rows);
});

export default router;
