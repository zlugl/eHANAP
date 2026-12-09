# eHANAP — PESO Roxas Employment Matching & Labor Market Platform

**eHANAP** is a Decision Tree-based localized job placement, automated candidate ranking, and labor market monitoring system developed for the **Municipality of Roxas, Oriental Mindoro**, operating under the supervision of the **Public Employment Service Office (PESO)** and the Local Government Unit (LGU).

**Live Production Deployment:** https://ehanap-zlugls-projects.vercel.app

---

## Core Features & User Roles

### 1. Job Seekers
- **Resume & Bio-Data Parsing**: Upload corporate resumes or traditional Philippine Bio-Data sheets (`PDF`, `DOCX`, or Image OCR) with AI-assisted and deterministic fallback extraction.
- **Decision Tree Compatibility Scoring**: View real-time compatibility percentages (`0–100%`) and qualification tiers (*Highly Qualified*, *Qualified*, *Moderately Qualified*, *Low Match*) with transparent sub-score breakdowns across education, degree alignment, skills, experience, and certifications.
- **Minimalist Application Status Tracker**: Track every application in a dedicated **Application Status** tab (Active & History) with `#APP-XXXX` reference IDs, a 5-stage vertical progress stepper (*Application Submitted → Application Received → Shortlisted → For Interview → Decision / Offer*), live **"Already Applied"** status bars on job listings, and map-free interview & offer response controls.
- **ATS Resume Evaluator & Builder**: Scan resumes for keyword density, section completeness, and formatting or build a standardized resume.
- **Profile Hub & Public Profile**: Manage personal details, photo, skills, credentials, preferences, notifications, and Supabase Cloud Sync from a minimalist **Profile Hub**, with publicly viewable read-only profile pages (`/profile/:userId`) and strict owner-only edit permissions.

### 2. Employers
- **PESO-LGU Compliance & Accreditation**: Submit mandatory regulatory documents (Mayor's Permit, DTI/SEC, BIR 2303, Sanitary Permit, etc.) for PESO verification.
- **Automated Candidate Ranking & Proactive Scouting**: Automatically evaluate and rank registered job seekers by compatibility score whenever a vacancy is posted and approved, and send Scout invitations (`candidate_invitations`).
- **Applicant Pipeline & Two-Way Status Sync**: Review applicant match reports, update stages via a progressive-disclosure status update modal (with automatic sync to the built-in interview schedule), and inspect seeker public profiles.
- **Employer Profile Hub & Public Company Page**: Manage company branding, verification documents, active job postings, and Cloud Sync from the **Profile Hub**, while seekers and admins view a clean read-only company profile.

### 3. PESO / LGU Administrator
- **Employer & Vacancy Gatekeeping**: Verify employer accreditations (with inline secure document review) and approve or return job postings for compliance before public listing.
- **Walk-In Applicant Encoding & PESO Referral Slips**: Encode walk-in seekers (College Graduates, High School Graduates, Out-of-School Youth), assess practical/TESDA trade skills, and issue official PESO Referral Slips (`PESO-RXS-REF-*`).
- **Local Recruitment Activity (LRA) Management**: Coordinate visiting regional/external employers, track Letters of Intent, Mayor's Permits, and Hired-On-The-Spot (HOTS) counts.
- **Municipal Labor Market Analytics**: Track employment status distributions, barangay-level seeker demographics, and placement metrics across all 20 barangays of Roxas.

### 4. Security & Privacy Controls
- **Secure In-App Document & File Viewer**: All uploaded resumes, credentials, and employer verification files open inline inside a protected modal with **zero download or print buttons** and `Content-Disposition: inline` backend headers:
  - **Images (`PNG`, `JPG`, `JPEG`, `WEBP`)** and **PDFs (`PDF` via `pdfjs-dist`)** are rendered directly onto `<canvas>` elements with custom page navigation and zoom controls.
  - **Word Documents (`DOCX`)** are converted and sanitized inline (`mammoth` + `DOMPurify`) inside a read-only container.
  - **Dynamic Anti-Leak Watermarking**: Repeating diagonal watermark (`CONFIDENTIAL • VIEWED BY [User] • [Timestamp]`) baked directly onto canvas layers and reinforced with a `MutationObserver` tamper guard.
  - **Anti-Capture Deterrents**: Context menu, drag, copy/selection, print (`@media print`), and capture shortcuts are blocked, with an automatic Privacy Shield blur on window blur, tab switch, or `PrintScreen`.
- **Clean-Slate Production State**: Zero hardcoded demo accounts or pre-filled mock records; all accounts and records are created dynamically.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion, Lucide React, Recharts
- **In-App Document Viewing & Parsing**: `pdfjs-dist`, `mammoth`, `dompurify`, `pdf-parse`, `@google/genai` (Gemini API with deterministic fallback)
- **Backend**: Node.js, Express (`server.ts` / `server/app.ts`)
- **Database & Realtime**: Supabase (PostgreSQL, Row Level Security, Supabase Auth, Supabase Realtime) paired with browser `localStorage` caching and automatic + one-click `localStorage` → Supabase sync
- **Hosting & Deployment**: Vercel (Vite production bundle + `api/index.ts` Express Serverless Function + `vercel.json` routing)

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL="https://your-project-id.supabase.co"
VITE_SUPABASE_ANON_KEY="your-supabase-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-supabase-service-role-key"
DATABASE_URL="postgresql://postgres:[YOUR-PASSWORD]@db.your-project-id.supabase.co:5432/postgres"
GEMINI_API_KEY="your-gemini-api-key" # Optional: falls back to deterministic parser/ATS if omitted
VITE_API_BASE_URL="" # Optional: set only if /api/* is hosted on an external Express server
PUBLIC_APP_ORIGIN="" # Optional: allowlisted https:// origin for proxy HTTP->HTTPS redirect
```

### 3. Initialize & Migrate the Supabase Database
1. Open your **Supabase Dashboard** → **SQL Editor**.
2. Run the base schema migration: [`supabase/migrations/20261109000001_initial_ehanap_schema.sql`](./supabase/migrations/20261109000001_initial_ehanap_schema.sql) (or [`supabase_schema.sql`](./supabase_schema.sql)).
3. Run the forward alignment migration: [`supabase/migrations/20261205000001_sync_all_ehanap_fields.sql`](./supabase/migrations/20261205000001_sync_all_ehanap_fields.sql).
   - This aligns all 14 tables (including `candidate_invitations`, application tracking payloads, employer verification `documents`, and Profile Hub fields), CHECK constraints, RLS policies, and Realtime publications.

### 4. Start the Development Server
```bash
npm run dev
```
Open **`http://localhost:3000/`** in your browser.

---

## Cloud Sync (`localStorage` → Supabase)

eHANAP runs with **Supabase PostgreSQL** as its primary database and browser `localStorage` as a fast local cache/offline store:
- **Automatic Sync**: Whenever Supabase credentials are configured and reachable, local records in `localStorage` automatically sync to Supabase on app load and after sign-in (in strict foreign-key dependency order).
- **Manual One-Click Sync**: Trigger an on-demand sync with per-table saved counts anytime via:
  - **Job Seeker / Employer:** `Profile → Preferences → Cloud Sync (Supabase) → Sync Local Data to Supabase`
  - **PESO Admin:** `Admin Dashboard → Sync Local Data to Supabase`

---

## Deployment (Vercel)

- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **API & SPA Routing:** Configured in [`vercel.json`](./vercel.json) so `/api/*` requests route to the Express Vercel Serverless Function at [`api/index.ts`](./api/index.ts) (serving `/api/health`, `/api/parse-resume`, `/api/extract-resume`, and `/api/ats-check`), while all client routes (such as `/profile/:userId`) resolve cleanly to `/index.html`.
- **External API Override & Fallback:** Set optional `VITE_API_BASE_URL` if hosting the Express backend separately from the static frontend. Client-side deterministic extraction and ATS scoring automatically take over if `/api/*` is unreachable or a payload exceeds serverless limits.
- **Required Vercel Environment Variables:** Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Vercel → Project Settings → Environment Variables**. Add optional `GEMINI_API_KEY` to enable Gemini AI resume parsing and ATS evaluation (falls back deterministically when omitted or rate-limited), plus optional `VITE_API_BASE_URL` or `PUBLIC_APP_ORIGIN`.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Express + Vite development server at `http://localhost:3000/` |
| `npm run build` | Builds the frontend production bundle (`dist/`) and bundles the Express server (`dist/server.cjs`) |
| `npm start` | Runs the production server (`node dist/server.cjs`) |
| `npm run lint` | Runs TypeScript static type checking (`tsc --noEmit`) |
| `npm test` | Runs the automated milestone & architecture verification suite (`scripts/verify-milestone07.ts`) |

---

## Project Structure

```text
├── api/
│   └── index.ts               # Vercel serverless adapter wrapping server/app.ts
├── server.ts                  # Express + Vite server entry point
├── server/                    # Modular backend routes, document parser, profile owner guards & AI service
├── src/
│   ├── components/            # UI components, monochrome trackers, SecureDocumentViewer, ProfileHub
│   ├── constants/             # Roxas 20 barangays, Mindoro municipalities, and job categories
│   ├── context/               # Domain contexts (Auth, Directory, Jobs, PesoLra, ChatSocial, Notifications, App)
│   ├── data/                  # Regulatory checklists and clean-slate initializers
│   ├── hooks/                 # Custom React hooks (e.g., useSeekerProfileForm)
│   ├── lib/                   # Supabase client & unified localStorage adapter
│   ├── services/              # Supabase CRUD, schema-safe localStorage sync engine, realtime & auth
│   ├── utils/                 # Decision Tree, ATS Engine, Match Resolver, applicationStatusUtils, secureDocumentHelper
│   └── views/                 # Role-based views (Landing, PublicProfilePage, Seeker, Employer, PESO Admin)
├── supabase/
│   └── migrations/            # Idempotent SQL schema & alignment migrations
├── supabase_schema.sql        # Consolidated Supabase schema script
├── vercel.json                # Vercel SPA rewrite configuration
└── scripts/                   # Automated verification & diagnostic test suites
```
