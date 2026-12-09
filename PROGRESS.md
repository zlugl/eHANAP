# eHANAP — Architecture, Hardening & Feature Progress

Tracking Round 3 milestones from [SPEC.md](SPEC.md) under [AGENT.md](AGENT.md) rules.

---

## Baseline Verification
- **Test Regression Baseline:** 697/697 tests passing across 14 suites (`npm test` -> `npx tsx scripts/verify-milestone07.ts` — all 14 suites passed, 0 failures).
- **Lint / Build Status:** `npm run lint` (`tsc --noEmit`) passes with 0 errors; `verify-arch01-context-slicing.ts` passes (`57/57`); `verify-arch07-match-resolver.ts` passes (`93/93`); `verify-arch05-code-splitting.ts` passes (`60/60`); `verify-wp13.ts` (`19/19`), `verify-wp14.ts` (`15/15`), `verify-wp15.ts` (`23/23`), `verify-wp17.ts` (`19/19`); `npm run build` passes cleanly (`vite build` + `dist/server.cjs`).
- **Prior Releases / Cycles:** Round 1 (`WP-01`–`WP-07` @ `55d3e7d`, `COMPLETED`); Round 2 (`WP-08`–`WP-12` @ `b08ad5b`, `COMPLETED`); Upstream Feature Wave (`2e67d00..606e3b6`, 2026-12-05–2026-12-08).
- **Active Roadmap (Round 3 — Post-Dec-8 Security, Sync & Regression Hardening):** **5/5 COMPLETED** (`WP-13` `COMPLETED`, `WP-14` `COMPLETED`, `WP-15` `COMPLETED`, `WP-16` `COMPLETED`, `WP-17` `COMPLETED`).

---

## Work Package Roadmap (from SPEC.md)

| Priority | ID | Work Package | Findings | Status | Target Deliverables | Verification Target |
| :---: | :---: | :--- | :---: | :---: | :--- | :--- |
| **1** | **WP-13** | **Auth Hardening, Password Security & Shared-Device Privacy (Effort: M)** | #1, #2, #3 | `COMPLETED` | `src/context/AuthContext.tsx`<br>`src/context/DirectoryContext.tsx`<br>`src/context/JobsContext.tsx`<br>`src/components/profile/ProfileHub.tsx`<br>`src/utils/routeGuards.ts`<br>`src/views/PublicProfilePage.tsx`<br>`scripts/verify-wp13.ts` | `npm run lint`, `verify-wp13.ts` (19/19), `verify-wp09.ts` (25/25), `npm test` (669/676, 0 regressions), `npm run build`; branch `fix/wp-13-auth-privacy-hardening` |
| **2** | **WP-14** | **Server Security Hardening & Dead Route Removal (Effort: S)** | #4, #6, #10 | `COMPLETED` | `server/controllers/resumeController.ts`<br>`server/app.ts`<br>`scripts/verify-wp14.ts` | `npm run lint`, `verify-wp14.ts` (15/15), `verify-arch08-modular-server.ts` (82/82), `verify-wp05.ts` (29/29), `npm test` (669/676, 0 regressions), `npm run build`; branch `fix/wp-14-server-hardening` |
| **3** | **WP-15** | **Supabase Schema Parity, Sync Guard & Allowlist Deduplication (Effort: M)** | #5, #8, #11 | `COMPLETED` | `src/context/DirectoryContext.tsx`<br>`src/services/supabaseService.ts`<br>`supabase_schema.sql`<br>`supabase/migrations/20261205000001_sync_all_ehanap_fields.sql`<br>`scripts/verify-wp15.ts` | `npm run lint`, `verify-wp15.ts` (23/23), `verify-wp08.ts` (40/40), `verify-phase1-supabase.ts` (42/42), `verify-wp04.ts` (19/19), `npm test` (669/676, 0 regressions), `npm run build`; branch `fix/wp-15-schema-sync-cleanup` |
| **4** | **WP-16** | **Interview Notification Deduplication & Verification Suite Repair (Effort: M)** | #7, #9, #12 | `COMPLETED` | `src/context/JobsContext.tsx`<br>`src/context/AuthContext.tsx`<br>`src/context/AppContext.tsx`<br>`src/context/persistence.ts`<br>`scripts/verify-*.ts` | `npm run lint`, `npm run build`, `npm test` (697/697, 14/14), `verify-arch05-code-splitting.ts` (60/60); branch `fix/wp-16-notifications-test-repair` |
| **5** | **WP-17** | **Login Toast Hydration Polish & Vercel API Parity (Effort: S)** | #13, #14 | `COMPLETED` | `src/App.tsx`<br>`src/context/AuthContext.tsx`<br>`src/utils/apiBase.ts`<br>`src/utils/resumeParser.ts`<br>`src/components/AtsResumeModal.tsx`<br>`api/index.ts`<br>`vercel.json`<br>`README.md`<br>`scripts/verify-wp17.ts` | `npm run lint`, `verify-wp17.ts` (19/19), `npm test` (697/697, 14/14), `verify-arch05-code-splitting.ts` (60/60), `verify-arch01-context-slicing.ts` (57/57), `verify-arch07-match-resolver.ts` (93/93), `npm run build`; branch `chore/wp-17-toast-vercel-parity` |

---

## Detailed Work Package Checklists

### Work Package 1: WP-13 — Auth Hardening, Password Security & Shared-Device Privacy
- **Status:** [x] **COMPLETED** (Priority 1 • Effort: M • Branch: `fix/wp-13-auth-privacy-hardening`)
- **Tasks**:
  - [x] Remove `hasMatchingLocalPassword` fallback in `src/context/AuthContext.tsx:L573-L595` when Supabase is configured, and stop writing plaintext `password` into `storageAdapter.setStoredUsers` in `src/components/profile/ProfileHub.tsx:L247-L254`.
  - [x] Enforce mandatory `currentPassword` verification (`signInWithPassword`) for email/password accounts in `ProfileHub.tsx:L220-L237, L492-L501` (skipping only for OAuth providers).
  - [x] Clear private user/seeker/application/interview caches from React state and `localStorage` on `logout()` (`src/context/AuthContext.tsx:L790-L795`).
  - [x] Restrict `job_seeker` profiles on `src/views/PublicProfilePage.tsx:L116-L128` to authenticated owners, verified employers, or PESO admins.
- **Verification (2026-12-10)**: `npm run lint` (`0` errors), `npx tsx scripts/verify-wp13.ts` (`19/19`), `npx tsx scripts/verify-wp09.ts` (`25/25`), `npx tsx scripts/verify-arch01-context-slicing.ts` (`57/57`), `npm test` (`669/676` across 14 suites; 11 passed, 3 pre-existing failures tracked in WP-16), `npm run build` (passed).

### Work Package 2: WP-14 — Server Security Hardening & Dead Route Removal
- **Status:** [x] **COMPLETED** (Priority 2 • Effort: S • Branch: `fix/wp-14-server-hardening`)
- **Tasks**:
  - [x] Harden `handleAtsResumeCheck` remote `fileUrl` fetch in `server/controllers/resumeController.ts:L54-L71` (`redirect: 'error'`, `AbortSignal.timeout(10_000)`, 10 MB cap, `/storage/v1/object/` path check).
  - [x] Replace raw `req.headers.host` HTTPS redirect in `server/app.ts:L124-L137` with an allowlisted `PUBLIC_APP_ORIGIN` check (or remove when proxy-terminated).
  - [x] Delete dead no-op `PUT /api/profile/:userId` endpoint in `server/app.ts:L227-L282`.
- **Verification (2026-12-10)**: `npm run lint` (`0` errors), `npx tsx scripts/verify-wp14.ts` (`15/15`), `npx tsx scripts/verify-arch08-modular-server.ts` (`82/82`), `npx tsx scripts/verify-wp05.ts` (`29/29`), `npm test` (`669/676` across 14 suites; 11 passed, 3 pre-existing failures tracked in WP-16), `npm run build` (passed).

### Work Package 3: WP-15 — Supabase Schema Parity, Sync Guard & Allowlist Deduplication
- **Status:** [x] **COMPLETED** (Priority 3 • Effort: M • Branch: `fix/wp-15-schema-sync-cleanup`)
- **Tasks**:
  - [x] Remove automatic `syncAllLocalStorageToSupabase()` calls on boot and login in `src/context/DirectoryContext.tsx:L107-L113, L196-L201`, keeping sync strictly manual/explicit.
  - [x] Remove `'paused'` from `supabase/migrations/20261205000001_sync_all_ehanap_fields.sql:L120, L291` and synchronize `supabase_schema.sql` with `20261205000001` and `20261208000001`.
  - [x] Consolidate duplicate `sanitizeForTable` and `TABLE_ALLOWED_COLUMNS` allowlists in `src/services/supabaseService.ts:L216-L355, L424-L798` into one canonical allowlist.
- **Verification (2026-12-10)**: `npm run lint` (`0` errors), `npx tsx scripts/verify-wp15.ts` (`23/23`), `npx tsx scripts/verify-wp08.ts` (`40/40`), `npx tsx scripts/verify-phase1-supabase.ts` (`42/42`), `npx tsx scripts/verify-wp04.ts` (`19/19`), `npx tsx scripts/verify-arch01-context-slicing.ts` (`57/57`), `npm test` (`669/676` across 14 suites; 11 passed, 3 pre-existing failures tracked in WP-16), `npm run build` (passed).

### Work Package 4: WP-16 — Interview Notification Deduplication & Verification Suite Repair
- **Status:** [x] **COMPLETED** (Priority 4 • Effort: M • Branch: `fix/wp-16-notifications-test-repair`)
- **Tasks**:
  - [x] Add `skipNotification?: boolean` to `UpdateApplicationStatusOptions` in `src/context/JobsContext.tsx` and eliminate duplicate notifications from `scheduleInterview`, `rescheduleInterview`, and `respondToInterview`.
  - [x] Return `{ user, employerProfile, seekerProfile }` from `provisionOAuthAccount` in `src/context/AuthContext.tsx` and extract `syncLocalDataToSupabase` out of `src/context/AppContext.tsx` so `AppContext.tsx <= 650` lines (643 lines).
  - [x] Reconcile `scripts/verify-milestone02-auth.ts`, `scripts/verify-milestone03-data-flow.ts`, and `scripts/verify-arch05-code-splitting.ts` with current contracts and restore 0 failures across `npm test` and `verify-arch05`.
  - [x] Add regression tests covering `POST /api/ats-check` (401/400/200), `isJobVisibleToSeekers`, and `completeGoogleRoleSelection` / `cancelGoogleRoleSelection`.
- **Verification (2026-12-10)**: `npm run lint` (`0` errors), `npm run build` (passed), `npm test` (`697/697` across 14/14 suites), `npx tsx scripts/verify-arch05-code-splitting.ts` (`60/60`), `npx tsx scripts/verify-arch01-context-slicing.ts` (`57/57`), `npx tsx scripts/verify-arch07-match-resolver.ts` (`93/93`), `npx tsx scripts/verify-wp15.ts` (`23/23`), `npx tsx scripts/verify-wp14.ts` (`15/15`), `npx tsx scripts/verify-wp13.ts` (`19/19`).

### Work Package 5: WP-17 — Login Toast Hydration Polish & Vercel API Parity
- **Status:** [x] **COMPLETED** (Priority 5 • Effort: S • Branch: `chore/wp-17-toast-vercel-parity`)
- **Tasks**:
  - [x] Fire `showLoginSuccessToast()` only from explicit login and Google role-completion flows rather than initial session hydration in `src/App.tsx:L239-L247` (`AuthModal.onSuccessRole`, `GoogleRolePromptModal.onRoleSelected`, and one-shot `consumePendingOAuthLoginToast()` in `src/context/AuthContext.tsx`).
  - [x] Add a Vercel `/api/*` serverless entry (`api/index.ts`, `vercel.json` rewrite) and `VITE_API_BASE_URL` configuration (`src/utils/apiBase.ts` wired into `src/utils/resumeParser.ts` and `src/components/AtsResumeModal.tsx`), and update `README.md` to match production API behavior.
- **Verification (2026-12-10)**: `npm run lint` (`0` errors), `npx tsx scripts/verify-wp17.ts` (`19/19`), `npm test` (`697/697` across 14/14 suites), `npx tsx scripts/verify-arch05-code-splitting.ts` (`60/60`), `npx tsx scripts/verify-arch01-context-slicing.ts` (`57/57`), `npx tsx scripts/verify-arch07-match-resolver.ts` (`93/93`), `npm run build` (passed).
