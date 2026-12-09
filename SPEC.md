# eHANAP — Architecture, Audit & Hardening Specification
**Updated:** 2026-12-10 (Round 3 WP-17 completed on `chore/wp-17-toast-vercel-parity` — 5/5 work packages completed)  
**Baseline Verified:** `npm run lint` (`tsc --noEmit`: 0 errors); `npx tsx scripts/verify-wp17.ts` (**19/19**); `npx tsx scripts/verify-wp15.ts` (**23/23**); `npx tsx scripts/verify-wp08.ts` (**48/48**); `npx tsx scripts/verify-phase1-supabase.ts` (**42/42**); `npx tsx scripts/verify-wp04.ts` (**19/19**); `npx tsx scripts/verify-wp14.ts` (**15/15**); `npx tsx scripts/verify-arch08-modular-server.ts` (**88/88**); `npx tsx scripts/verify-wp05.ts` (**29/29**); `npx tsx scripts/verify-wp13.ts` (**19/19**); `npx tsx scripts/verify-wp09.ts` (**25/25**); `npm test` (`npx tsx scripts/verify-milestone07.ts`: **697/697** passing across **14/14** suites — 0 failures); `verify-arch01-context-slicing.ts` (**57/57**); `verify-arch07-match-resolver.ts` (**93/93**); `verify-arch05-code-splitting.ts` (**60/60**); `npm run build` (passed).  
**Prior Releases / Cycles:** Round 1 (`WP-01`–`WP-07`, 2026-11-25 @ `55d3e7d`, COMPLETED); Round 2 (`WP-08`–`WP-12`, 2026-11-26 @ `b08ad5b`, COMPLETED); Upstream Feature Wave (11 commits `2e67d00..606e3b6`, 2026-12-05–2026-12-08).  
**Active Roadmap:** Round 3 — Post-Dec-8 Security, Sync & Regression Hardening (`WP-13`–`WP-17`, `5/5 COMPLETED`)

---

## Executive Summary

**What this repo does:** eHANAP is a Decision Tree-based localized job placement, candidate ranking, and labor market monitoring platform built for the Public Employment Service Office (PESO) in Roxas, Oriental Mindoro. Job seekers upload resumes or Philippine Bio-Data sheets (or build resumes in-app), employers post vacancies and review ranked candidates, and PESO/LGU administrators verify business permits, coordinate Local Recruitment Activities (LRA), and issue official referral slips.  
**Assumed runtime / load:** A live municipal job portal deployed on Vercel + Supabase + Express (`README.md`, `vercel.json`) with many concurrent job seekers, employers, PESO administrators, and shared public PESO kiosks/browsers.

**Verdict:** Fix Must Fix blockers #1–#7 (and reconcile schema/notification defects #8–#9) before production rollout: stale local password fallbacks, unverified password changes, shared-device PII leaks on `/profile/:userId`, unconstrained remote URL fetches in `/api/ats-check`, automatic 14-table `localStorage` overwrites into Supabase, an open `Host` redirect, and 7 failing `npm test` assertions represent active security, data-integrity, and regression gaps.  
**Lean Opportunity:** ~-320 lines possible by deleting the dead no-op `PUT /api/profile/:userId` endpoint (`server/app.ts:L227-L282`), merging duplicate camelCase/snake_case column allowlists in `src/services/supabaseService.ts`, and removing duplicate interview notification blocks in `src/context/JobsContext.tsx`.

---

## Architecture & Module Map

| Module / Path | Responsibility & Boundaries |
| :--- | :--- |
| `src/App.tsx` | Root shell, SPA path routing (`/`, `/jobs`, `/employers`, `/profile/:userId`, `/privacy-policy`, `/terms-of-use`), lazy-loaded views, and auth/onboarding route gating. |
| `src/context/*` | Sliced React state contexts (`AuthContext`, `DirectoryContext`, `JobsContext`, `PesoLraContext`, `ChatSocialContext`, `NotificationContext`, `ToastContext`) unified via `AppContext.tsx` and `persistence.ts`. |
| `src/services/supabaseService.ts` | Supabase Auth/Storage/Realtime wrapper, `toSnakeCase`/`toCamelCase` serialization, column sanitization, and `syncAllLocalStorageToSupabase`. |
| `src/components/profile/*` & `src/views/PublicProfilePage.tsx` | Minimalist `ProfileHub` settings/security/theme hub, `DetailedProfileView`, and read-only `/profile/:userId` views. |
| `src/components/SecureDocumentViewer.tsx` | Canvas-rendered PDF/image and DOMPurify-sanitized DOCX viewer with watermarks, anti-capture shields, and inline display (`src/utils/secureDocumentHelper.ts`). |
| `src/components/AtsResumeModal.tsx` & `ResumeBuilderModal.tsx` | Active-resume ATS evaluation client (`/api/ats-check` + local fallback), 2x2 ID photo upload, live resume preview, and watermarked PDF export (`ResumePDFExportModal.tsx`). |
| `src/utils/*` | Single Decision Tree scoring engine (`decisionTree.ts`, `matchResolver.ts`), role/verified-employer guards (`routeGuards.ts`), 5-stage tracker helpers (`applicationStatusUtils.ts`), `spamProtection.ts`, and Light/Dark `theme.ts`. |
| `server/*` | Express app factory (`app.ts`), resume parsing & ATS check controllers (`controllers/resumeController.ts`), Gemini AI + deterministic fallback (`services/aiResumeService.ts`), and `scripts/seedVacancies.ts`. |
| `supabase/migrations/*` & `supabase_schema.sql` | PostgreSQL schema, CHECK constraints, RLS policies, and Realtime setup (`20261109000001`, `20261205000001`, `20261208000001`). |
| `scripts/verify-*.ts` | Automated verification runner (`scripts/verify-milestone07.ts` covering 14 suites) plus standalone architecture/WP checks. |

---

## Audit Findings

### Must Fix

1. **Local password fallback bypasses Supabase Auth and keeps plaintext passwords in the browser** (`src/context/AuthContext.tsx:L573-L595`, `src/components/profile/ProfileHub.tsx:L247-L254`)
   - **What this is:** Sign-in authentication (`loginAs`) and password updates (`handleSavePassword`) when Supabase is configured.
   - **Problem:** When `signInWithSupabase` fails, `loginAs` falls back to comparing `found?.password === password` from browser `localStorage`, and `ProfileHub` writes plaintext `password` back into `storageAdapter.setStoredUsers`. Stale passwords remain valid after remote resets, and fallback logins have no Supabase JWT so protected reads/writes and `/api/ats-check` fail.
   - **Fix:** Remove the `hasMatchingLocalPassword` fallback when `supabaseConfigured` is true, and stop persisting `password` into `storageAdapter.setStoredUsers` in `ProfileHub.tsx:L247-L254`.
   - **If we skip it:** Old passwords continue granting access on cached browsers, and affected users enter a broken half-authenticated state where cloud writes fail.

2. **Password change skips current-password verification when blank** (`src/components/profile/ProfileHub.tsx:L220-L237`, `src/components/profile/ProfileHub.tsx:L492-L501`)
   - **What this is:** The "Password & Security" modal form in `ProfileHub`.
   - **Problem:** The Current Password field is not `required`, and `handleSavePassword` only re-authenticates `if (currentPassword && email)`. Submitting with Current Password empty calls `supabase.auth.updateUser({ password: newPassword })` immediately without proving identity.
   - **Fix:** Require and verify `currentPassword` via `signInWithPassword` for email/password accounts before calling `updateUser`; skip only when the active Supabase session's `app_metadata.provider === 'google'`.
   - **If we skip it:** Anyone walking up to an unlocked PESO kiosk or borrowed device can hijack the account password in seconds.

3. **Public profile route exposes cached job seeker PII and resumes on shared devices** (`src/views/PublicProfilePage.tsx:L39-L128`, `src/components/profile/DetailedProfileView.tsx:L276-L367`, `src/context/AuthContext.tsx:L790-L795`, `src/utils/routeGuards.ts:L4-L19`)
   - **What this is:** The unauthenticated `/profile/:userId` public route rendering from `jobSeekers` in memory/`localStorage`.
   - **Problem:** `logout()` clears only `currentUser` and leaves cached `jobSeekers` and `applications` in `localStorage`. On a shared computer where an admin or employer previously signed in, any guest or other user visiting `/profile/<id>` can view the seeker's phone, email, barangay address, and resume attachments.
   - **Fix:** Clear private collections (`jobSeekers`, `applications`, `interviews`, `users`) from state and `localStorage` on `logout()`, and restrict `PublicProfilePage.tsx:L116-L128` so `job_seeker` profiles are viewable only by the owner, verified employers, or PESO admins.
   - **If we skip it:** Job seeker personal information protected under RA 10173 leaks to strangers on shared municipal computers.

4. **`/api/ats-check` fetches remote `fileUrl` without size cap, timeout, or redirect blocking** (`server/controllers/resumeController.ts:L54-L71`)
   - **What this is:** Server-side download of Supabase Storage resume URLs inside `handleAtsResumeCheck`.
   - **Problem:** `fetch(payload.fileUrl)` allows HTTP redirects by default (enabling SSRF if any redirect exists on the target host) and buffers the entire response into memory via `arrayBuffer()` with no timeout or byte-size limit.
   - **Fix:** Pass `{ redirect: 'error', signal: AbortSignal.timeout(10_000) }` to `fetch`, enforce a 10 MB byte limit on `content-length` and streamed body, and validate the path starts with `/storage/v1/object/`.
   - **If we skip it:** Large or stalled remote downloads can exhaust server memory or hang Express worker threads.

5. **Auto-sync pushes all 14 `localStorage` tables into Supabase on every boot and login** (`src/context/DirectoryContext.tsx:L107-L113`, `src/context/DirectoryContext.tsx:L196-L201`, `src/services/supabaseService.ts:L1528-L1665`)
   - **What this is:** `syncAllLocalStorageToSupabase()` invoked automatically during `DirectoryProvider` initialization and again on `currentUser?.id` change.
   - **Problem:** Every anonymous page load triggers failed RLS-blocked upsert batches across 14 tables, and on a shared browser User B signing in pushes User A's stale cached records over newer database rows.
   - **Fix:** Remove automatic `syncAllLocalStorageToSupabase()` calls from `DirectoryContext.tsx:L108` and `DirectoryContext.tsx:L198`, keeping cloud sync strictly as an explicit user/admin action.
   - **If we skip it:** Stale `localStorage` silently overwrites newer cloud data and wastes Supabase write quota on every visit.

6. **Production HTTPS redirect trusts the raw `Host` header (open redirect)** (`server/app.ts:L124-L137`)
   - **What this is:** Express middleware redirecting `x-forwarded-proto === 'http'` traffic to HTTPS when `NODE_ENV === 'production'`.
   - **Problem:** `server/app.ts:L133` constructs `https://${req.headers.host}${req.originalUrl}` directly from an untrusted `Host` header, letting a forged `Host` header trigger a `301` redirect to an attacker domain.
   - **Fix:** Redirect only to an allowlisted `PUBLIC_APP_ORIGIN` env var, or remove the redirect middleware when TLS termination is handled by the hosting proxy.
   - **If we skip it:** Attackers can abuse the domain for open-redirect phishing links.

7. **Broken automated verification suites: 7 failures in `npm test` and 6 in `verify-arch05`** (`scripts/verify-milestone02-auth.ts:L286-L298`, `scripts/verify-milestone03-data-flow.ts:L242-L328`, `scripts/verify-wp07.ts:L224-L225`, `scripts/verify-arch05-code-splitting.ts:L129-L133`, `src/context/AuthContext.tsx:L703-L780`, `src/context/JobsContext.tsx:L1268-L1272`, `src/context/AppContext.tsx:L533-L594`)
   - **What this is:** The automated test runner (`npm test` -> `669/676` across 14 suites) and code-splitting verifier (`verify-arch05-code-splitting.ts` -> `54/60`).
   - **Problem:** `continueWithGoogle('employer')` defaults `source` to `'login'` and omits returned profile objects (2 failures in Milestone 02); `applyForJob`, `updateApplicationStatus`, and `scheduleInterview` changed status/history/title strings to the 5-stage tracker without updating contracts or tests (4 failures in Milestone 03); `syncLocalDataToSupabase` grew `AppContext.tsx` to 766 lines exceeding the `<= 650` line WP-07 rule (1 failure in WP-07); and `verify-arch05` still asserts eager imports for lazy-split views and `exportElementToPdf` delegation in modals (6 failures).
   - **Fix:** Return `{ user, employerProfile, seekerProfile }` from `provisionOAuthAccount`, extract `syncLocalDataToSupabase` out of `AppContext.tsx` (`<= 650` lines), and reconcile the Milestone 02/03 and `verify-arch05` contracts/assertions with the intended behavior.
   - **If we skip it:** Red verification suites mask real regressions on every future change.

### Should Fix

8. **SQL schema and RLS drift across `supabase_schema.sql` and migrations** (`supabase_schema.sql:L793-L825`, `supabase/migrations/20261109000001_initial_ehanap_schema.sql:L795-L818`, `supabase/migrations/20261205000001_sync_all_ehanap_fields.sql:L120`, `supabase/migrations/20261205000001_sync_all_ehanap_fields.sql:L291`, `supabase/migrations/20261208000001_enforce_verified_employer_job_rls.sql:L84-L87`)
   - **What this is:** Standalone `supabase_schema.sql` vs incremental migrations in `supabase/migrations/`.
   - **Problem:** `20261205000001` re-added `'paused'` to `job_posts_status_check` (conflicting with WP-04 and `sanitizeForTable`), `20261208000001` dropped `'paused'` from UPDATE RLS while leaving it in the CHECK, and `supabase_schema.sql` lacks `candidate_invitations`, ~40 new columns, and the strict verified-employer `job_posts` RLS policies.
   - **Fix:** Remove `'paused'` from `20261205000001` and synchronize `supabase_schema.sql` with all changes from `20261205000001` and `20261208000001`.
   - **If we skip it:** Fresh environments initialized from `supabase_schema.sql` ship with permissive `job_posts` visibility and missing tables/columns.

9. **Every interview schedule, reschedule, and seeker response sends duplicate notifications** (`src/context/JobsContext.tsx:L1268-L1312`, `src/context/JobsContext.tsx:L1363-L1405`, `src/context/JobsContext.tsx:L1482-L1515`)
   - **What this is:** Interview lifecycle functions (`scheduleInterview`, `rescheduleInterview`, `respondToInterview`) that call `updateApplicationStatus` and also insert a notification.
   - **Problem:** `updateApplicationStatus` already dispatches a seeker/employer notification (`JobsContext.tsx:L988-L1042`), so each interview action writes two notifications for the same event and recipient.
   - **Fix:** Add `skipNotification?: boolean` to `UpdateApplicationStatusOptions` and pass `true` from those three interview functions (or drop their redundant notification blocks).
   - **If we skip it:** Users receive double notifications in the drawer and `notifications` table on every interview update.

10. **Dead no-op endpoint `PUT /api/profile/:userId` returns 200 OK without saving** (`server/app.ts:L227-L282`)
    - **What this is:** An Express route validating bearer token ownership against `:userId` and returning `{ success: true, userId }`.
    - **Problem:** It performs zero database writes and has zero callers anywhere in `src/` or `server/`.
    - **Fix:** Delete `PUT /api/profile/:userId` (56 lines) until a genuine server-side profile write handler is implemented.
    - **If we skip it:** Future callers can hit the route expecting persistence and silently lose profile edits.

11. **Duplicate column-sanitization allowlists in `supabaseService.ts` already disagree** (`src/services/supabaseService.ts:L216-L355`, `src/services/supabaseService.ts:L424-L798`)
    - **What this is:** Two separate column allowlists applied sequentially on every write: `sanitizeForTable` (camelCase) and `sanitizeSnakeRowForTable` (`TABLE_ALLOWED_COLUMNS`, snake_case).
    - **Problem:** `TABLE_ALLOWED_COLUMNS.job_posts` allows aliases (`department`, `vacancies`, `deadline`) already stripped by `sanitizeForTable`, and updating only one list silently drops fields.
    - **Fix:** Consolidate onto a single canonical column allowlist while keeping `sanitizeForTable` strictly for alias mapping and status normalization.
    - **If we skip it:** Schema additions remain error-prone and prone to silent field drops.

12. **No automated tests cover `/api/ats-check`, `isJobVisibleToSeekers`, or Google OAuth role selection** (`server/controllers/resumeController.ts:L49-L112`, `src/utils/routeGuards.ts:L166-L191`, `src/context/AuthContext.tsx:L216-L273`)
    - **What this is:** Critical Dec-8 security and auth paths added without dedicated regression tests.
    - **Problem:** No test fails if `/api/ats-check` accepts empty payloads or bypasses auth, if unverified active jobs leak to seekers, or if `completeGoogleRoleSelection` breaks.
    - **Fix:** Add targeted regression tests in `scripts/verify-arch08-modular-server.ts`, `scripts/verify-wp08.ts`, and `scripts/verify-milestone02-auth.ts`.
    - **If we skip it:** Regressions in verified-employer gating or ATS validation go undetected.

### Nice to Have

13. **`LoginSuccessToast` fires on every page refresh for already-signed-in users** (`src/App.tsx:L239-L247`)
    - **What this is:** `useEffect` in `AppContent` watching `prevAuthUserIdRef` transition from `null` to `currentUser.id`.
    - **Problem:** On a browser reload, `prevAuthUserIdRef` initializes to `null`, so restoring an existing Supabase session shows `"Successfully logged in!"` again.
    - **Fix:** Trigger `showLoginSuccessToast()` only from explicit login and Google role-completion callbacks (ignoring initial session hydration).
    - **If we skip it:** Signed-in users see a login toast every time they reload the page.

14. **Vercel production deployment excludes `/api/*` with no `api/` serverless functions** (`vercel.json:L25-L30`, `README.md:L5`)
    - **What this is:** SPA rewrite exclusion for `/api/` on Vercel while client code calls `/api/ats-check` and `/api/parse-resume`.
    - **Problem:** Without an `api/` serverless entry or an external `VITE_API_BASE_URL`, Vercel production calls to `/api/*` return `404` before falling back to client heuristics (Gemini AI never runs in prod).
    - **Fix:** Add a Vercel serverless adapter under `api/` or support `VITE_API_BASE_URL` (and document static fallback behavior in `README.md` if intentional).
    - **If we skip it:** Production Vercel users generate `404` network errors on resume parsing and ATS checks and never reach Gemini AI.

### Not Checked

- `npm run build` execution on `606e3b6` (read-only audit left existing `dist/` untouched).
- Live PostgreSQL execution of `20261205000001_sync_all_ehanap_fields.sql` and `20261208000001_enforce_verified_employer_job_rls.sql` against a live Supabase project.
- Live Gemini AI responses, Google OAuth browser redirects, and visual/accessibility rendering of `SecureDocumentViewer` and Light/Dark mode.

---

## Design Constraints

- **Approved Tech Stack:** React 19, Vite 6, Tailwind CSS v4, Motion, Lucide React, Recharts, `dompurify`, `pdfjs-dist`, `html2canvas`, `jspdf`, `@vercel/analytics`, `@vercel/speed-insights`; Express + Node.js (`server.ts` via `tsx`); Supabase (PostgreSQL, Auth, RLS, Storage); `@google/genai`, `pdf-parse`, `mammoth`. No new dependencies without approval.
- **Database & Schema Parity:** Supabase-only persistence (Firebase retired); keep `supabase_schema.sql` and `supabase/migrations/*` in sync on every DDL/RLS/CHECK change; maintain clean-slate empty arrays in `src/data/mockData.ts`.
- **Single Decision Tree & PESO Gatekeeping:** Keep Decision Tree formulas exclusively in `src/utils/decisionTree.ts` and `src/utils/matchResolver.ts`; enforce verified-employer gating (`isJobVisibleToSeekers` + `job_posts` RLS).
- **Modularity & Purity:** Never trigger network persistence inside React `setState(prev => ...)` updaters; keep `src/context/AppContext.tsx <= 650` lines.
- **Session Boundary:** Implement **one milestone per session**, stopping at each milestone boundary after full verification.

---

## Round 3 — Post-Dec-8 Security, Sync & Regression Hardening Work Packages

| Priority | ID | Work Package | Findings Covered | Effort | Status | Branch |
| :---: | :---: | :--- | :---: | :---: | :---: | :--- |
| **1** | **WP-13** | **Auth Hardening, Password Security & Shared-Device Privacy** | #1, #2, #3 | M | `COMPLETED` | `fix/wp-13-auth-privacy-hardening` |
| **2** | **WP-14** | **Server Security Hardening & Dead Route Removal** | #4, #6, #10 | S | `COMPLETED` | `fix/wp-14-server-hardening` |
| **3** | **WP-15** | **Supabase Schema Parity, Sync Guard & Allowlist Deduplication** | #5, #8, #11 | M | `COMPLETED` | `fix/wp-15-schema-sync-cleanup` |
| **4** | **WP-16** | **Interview Notification Deduplication & Verification Suite Repair** | #7, #9, #12 | M | `COMPLETED` | `fix/wp-16-notifications-test-repair` |
| **5** | **WP-17** | **Login Toast Hydration Polish & Vercel API Parity** | #13, #14 | S | `COMPLETED` | `chore/wp-17-toast-vercel-parity` |

### WP-13: Auth Hardening, Password Security & Shared-Device Privacy
- [x] Remove `hasMatchingLocalPassword` fallback in `src/context/AuthContext.tsx:L573-L595` when Supabase is configured, and stop writing plaintext `password` into `storageAdapter.setStoredUsers` in `src/components/profile/ProfileHub.tsx:L247-L254`.
- [x] Enforce mandatory `currentPassword` verification (`signInWithPassword`) for email/password accounts in `ProfileHub.tsx:L220-L237, L492-L501` (skipping only for OAuth providers).
- [x] Clear private user/seeker/application/interview caches from React state and `localStorage` on `logout()` (`src/context/AuthContext.tsx:L790-L795`).
- [x] Restrict `job_seeker` profiles on `src/views/PublicProfilePage.tsx:L116-L128` to authenticated owners, verified employers, or PESO admins.
- **Verified (2026-12-10):** `npm run lint` (0 errors); `npx tsx scripts/verify-wp13.ts` (`19/19`); `npx tsx scripts/verify-wp09.ts` (`25/25`); `npx tsx scripts/verify-arch01-context-slicing.ts` (`57/57`); `npm test` (`669/676`, 11/14 suites, 0 new regressions); `npm run build` (passed).

### WP-14: Server Security Hardening & Dead Route Removal
- [x] Harden `handleAtsResumeCheck` remote `fileUrl` fetch in `server/controllers/resumeController.ts:L54-L71` (`redirect: 'error'`, `AbortSignal.timeout(10_000)`, 10 MB cap, `/storage/v1/object/` path check).
- [x] Replace raw `req.headers.host` HTTPS redirect in `server/app.ts:L124-L137` with an allowlisted `PUBLIC_APP_ORIGIN` check (or remove when proxy-terminated).
- [x] Delete dead no-op `PUT /api/profile/:userId` endpoint in `server/app.ts:L227-L282`.
- **Verified (2026-12-10):** `npm run lint` (0 errors); `npx tsx scripts/verify-wp14.ts` (`15/15`); `npx tsx scripts/verify-arch08-modular-server.ts` (`82/82`); `npx tsx scripts/verify-wp05.ts` (`29/29`); `npm test` (`669/676`, 11/14 suites, 0 new regressions); `npm run build` (passed).

### WP-15: Supabase Schema Parity, Sync Guard & Allowlist Deduplication
- [x] Remove automatic `syncAllLocalStorageToSupabase()` calls on boot and login in `src/context/DirectoryContext.tsx:L107-L113, L196-L201`, keeping sync strictly manual/explicit.
- [x] Remove `'paused'` from `supabase/migrations/20261205000001_sync_all_ehanap_fields.sql:L120, L291` and synchronize `supabase_schema.sql` with `20261205000001` and `20261208000001`.
- [x] Consolidate duplicate `sanitizeForTable` and `TABLE_ALLOWED_COLUMNS` allowlists in `src/services/supabaseService.ts:L216-L355, L424-L798` into one canonical allowlist.
- **Verified (2026-12-10):** `npm run lint` (0 errors); `npx tsx scripts/verify-wp15.ts` (`23/23`); `npx tsx scripts/verify-wp08.ts` (`40/40`); `npx tsx scripts/verify-phase1-supabase.ts` (`42/42`); `npx tsx scripts/verify-wp04.ts` (`19/19`); `npx tsx scripts/verify-arch01-context-slicing.ts` (`57/57`); `npm test` (`669/676`, 11/14 suites, 0 new regressions); `npm run build` (passed).

### WP-16: Interview Notification Deduplication & Verification Suite Repair
- [x] Add `skipNotification?: boolean` to `UpdateApplicationStatusOptions` in `src/context/JobsContext.tsx` and eliminate duplicate notifications from `scheduleInterview`, `rescheduleInterview`, and `respondToInterview`.
- [x] Return `{ user, employerProfile, seekerProfile }` from `provisionOAuthAccount` in `src/context/AuthContext.tsx` and extract `syncLocalDataToSupabase` out of `src/context/AppContext.tsx` so `AppContext.tsx <= 650` lines (643 lines).
- [x] Reconcile `scripts/verify-milestone02-auth.ts`, `scripts/verify-milestone03-data-flow.ts`, and `scripts/verify-arch05-code-splitting.ts` with current contracts and restore 0 failures across `npm test` and `verify-arch05`.
- [x] Add regression tests covering `POST /api/ats-check` (401/400/200), `isJobVisibleToSeekers`, and `completeGoogleRoleSelection` / `cancelGoogleRoleSelection`.
- **Verified (2026-12-10):** `npm run lint` (0 errors); `npm run build` (passed); `npm test` (`697/697`, 14/14 suites); `npx tsx scripts/verify-arch05-code-splitting.ts` (`60/60`); `npx tsx scripts/verify-arch01-context-slicing.ts` (`57/57`); `npx tsx scripts/verify-arch07-match-resolver.ts` (`93/93`); `npx tsx scripts/verify-wp15.ts` (`23/23`); `npx tsx scripts/verify-wp14.ts` (`15/15`); `npx tsx scripts/verify-wp13.ts` (`19/19`).

### WP-17: Login Toast Hydration Polish & Vercel API Parity
- [x] Fire `showLoginSuccessToast()` only from explicit login and Google role-completion flows rather than initial session hydration in `src/App.tsx:L239-L247` (`AuthModal.onSuccessRole`, `GoogleRolePromptModal.onRoleSelected`, and one-shot `consumePendingOAuthLoginToast()` in `src/context/AuthContext.tsx`).
- [x] Add a Vercel `/api/*` serverless entry (`api/index.ts`, `vercel.json` rewrite) and `VITE_API_BASE_URL` configuration (`src/utils/apiBase.ts` wired into `src/utils/resumeParser.ts` and `src/components/AtsResumeModal.tsx`), and update `README.md` to match production API behavior.
- **Verified (2026-12-10):** `npm run lint` (0 errors); `npx tsx scripts/verify-wp17.ts` (`19/19`); `npm test` (`697/697`, 14/14 suites); `npx tsx scripts/verify-arch05-code-splitting.ts` (`60/60`); `npx tsx scripts/verify-arch01-context-slicing.ts` (`57/57`); `npx tsx scripts/verify-arch07-match-resolver.ts` (`93/93`); `npm run build` (passed).

---

## Prior Cycles (Completed)

| Cycle | Scope | Baseline Commit | Status |
| :--- | :--- | :---: | :---: |
| **Round 1 (`WP-01`–`WP-07`)** | Clean-slate defaults, Decision Tree & match resolver isolation (`ARCH-07`), context slicing (`ARCH-01`), code splitting (`ARCH-05`), modular Express server (`ARCH-08`), server hardening (`WP-05`), and Seeker Wizard decomposition (`WP-07`). | `55d3e7d` (2026-11-25) | `COMPLETED` |
| **Round 2 (`WP-08`–`WP-12`)** | Supabase schema/RLS/payload alignment (`WP-08`), auth recovery & admin alert routing (`WP-09`), auth surface cleanup & dead code removal (`WP-10`), clean-slate test suite repair (`WP-11`), and `origin/main` reconciliation (`WP-12`). | `b08ad5b` (2026-11-26) | `COMPLETED` |
