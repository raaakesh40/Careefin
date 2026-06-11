---
name: Prisma on Replit first run
description: Prisma schema must be pushed to Replit's Postgres DB before the app can use it
---

Replit provisions a Postgres DB (heliumdb) but tables don't auto-create.
On first run, Prisma throws: P2021 "The table public.X does not exist"

**Why:** DATABASE_URL points to a fresh empty DB. Prisma needs `db push` or migration to create tables.

**How to apply:** Run `cd artifacts/<app> && npx prisma db push` (or `pnpm --filter @workspace/<app> run db:push`).
