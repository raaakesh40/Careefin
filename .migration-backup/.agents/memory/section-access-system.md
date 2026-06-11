---
name: Section-based access system
description: Architecture of the section (JOBS/DEGREES/STREAMS) unlock system replacing the old 1-to-1 access code model.
---

## Core Model
- Each `AccessCode` has a `section` field (JOBS | DEGREES | STREAMS, default JOBS).
- `UserSectionUnlock` model: `@@unique([userId, section])` + `@unique accessCodeId` — one code per section unlock, one unlock per section per user.
- Old `User.accessCodeId` and `AccessCode.user` (1-to-1) were REMOVED with `--accept-data-loss`.
- `InterviewSession` has `section` field (default JOBS) — each session is tagged with which section it belongs to.

## Session JWT
- Added `unlockedSections?: string[]` to `SessionPayload` (optional for backward compat with old cookies).
- `hasUnlocked` = derived from `sectionUnlocks.length > 0` in auth/session route.

## Middleware Changes
- `/auth/unlock` allows through if: `!hasUnlocked` (first unlock) OR `?section=` param present (additional section unlock).
- Without section param and already unlocked → redirect to dashboard.

## Code Verify Flow (auth/code/verify)
1. Validates `code.section` matches `body.section` if provided.
2. Checks `@@unique([userId, section])` — rejects duplicate section unlock.
3. Atomic: marks code USER_USED + creates `UserSectionUnlock`.
4. If user already has `StageProfile`: creates `InterviewSession` for the section directly and returns `{ needsStageSetup: false, sessionId }`.
5. If no `StageProfile`: returns `{ needsStageSetup: true, section }` → client redirects to `/onboarding/stage?section=SECTION`.

## Dashboard Section Cards
- Sections shown are determined by `STAGE_SECTIONS[stageProfile.stage]` from `lib/sections.ts`.
- Per-section state computed server-side: LOCKED / NOT_STARTED / IN_PROGRESS / COMPLETED.
- `SectionCards.tsx` is a "use client" component receiving serialized section data as props.
- NOT_STARTED "Start" button calls `POST /api/sessions/start` to create InterviewSession.

## Stage Selection
- `/onboarding/stage?section=SECTION` — section read via `useSearchParams` (wrapped in Suspense).
- Stage API (`/api/onboarding/stage`) accepts `section` param → tags the new InterviewSession.

## Stage-Section Mapping (lib/sections.ts)
- below_10th: [JOBS]
- 10th_passed: [JOBS, STREAMS]
- 12th_passed: [JOBS, DEGREES]
- graduation: [JOBS]

## New API Route
- `POST /api/sessions/start` — creates InterviewSession for an already-unlocked section (fallback for NOT_STARTED state).
- Added `/api/sessions` to career-platform's artifact.toml paths (required or it proxies to api-server).

## Admin Changes
- `POST /api/admin/codes` accepts `section` param (default JOBS).
- `GET /api/admin/codes` returns `section` field.
- `GET /api/admin/users` uses LEFT JOIN on UserSectionUnlock instead of old `accessCodeId` JOIN.
- Admin portal Dashboard: section dropdown in create form + Section badge column in codes table.
