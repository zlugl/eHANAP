import React from 'react';
import { ArrowLeft, Shield, Lock, Database, FileCheck, Mail } from 'lucide-react';

interface PrivacyPolicyPageProps {
  onNavigate: (view: string, params?: any) => void;
  onGoBack?: () => void;
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onNavigate, onGoBack }) => {
  return (
    <div className="min-h-screen bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] py-8 sm:py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (onGoBack ? onGoBack() : onNavigate('landing'))}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-xs font-medium text-[#111111] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>
          <span className="text-xs text-[#525866]">Effective Date: December 2026</span>
        </div>

        <article className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-6 sm:p-10 space-y-8">
          <header className="space-y-3 border-b border-[#EAEAEA] pb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] text-xs font-medium text-[#111111]">
              <Shield className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Republic Act No. 10173 · Data Privacy Act of 2012</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111111]">
              Privacy Policy
            </h1>
            <p className="text-sm text-[#525866] leading-relaxed">
              The Public Employment Service Office (PESO) of the Municipality of Roxas, Oriental Mindoro operates <strong>eHANAP</strong> in compliance with the Philippine Data Privacy Act of 2012 (RA 10173) and its Implementing Rules and Regulations.
            </p>
          </header>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#525866]" aria-hidden="true" />
              <span>1. Personal Information We Collect</span>
            </h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              We collect only information strictly necessary for municipal employment facilitation, credential verification, and deterministic job matching:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#525866]">
              <li><strong>Job Seekers:</strong> Name, email, contact number, barangay/municipality, educational attainment, degree/TVET certifications, work history, skills inventory, profile photo, and uploaded resumes or municipal bio-data.</li>
              <li><strong>Employers:</strong> Establishment name, representative details, business contact info, job vacancy details, and PESO-LGU regulatory verification files (Mayor&apos;s Permit, DTI/SEC, BIR 2303, and municipal clearances).</li>
              <li><strong>PESO Walk-In &amp; LRA Records:</strong> Referral slips, interview schedules, application stage timestamps, and administrative compliance logs.</li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111] flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-[#525866]" aria-hidden="true" />
              <span>2. How We Use &amp; Share Your Data</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#525866]">
              <li>Match job seekers to verified vacancies in Roxas and Oriental Mindoro using transparent 5-node Decision Tree scoring.</li>
              <li>Display read-only public profile summaries to accredited employers and PESO officers when you apply or appear in candidate matching.</li>
              <li>Facilitate interview scheduling, job offers, official PESO Referral Slips, and municipal labor market analytics (aggregated and anonymized).</li>
              <li>We <strong>never sell</strong> personal data to third-party brokers or unauthorized advertisers.</li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#525866]" aria-hidden="true" />
              <span>3. Storage, Local Caching &amp; Document Security</span>
            </h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              Account records are stored in Supabase PostgreSQL protected by Row Level Security (RLS) and transmitted over HTTPS. Your browser&apos;s <code className="text-[#111111]">localStorage</code> is used strictly for session continuity, offline resilience, and display preferences—we do not use third-party advertising cookies. Privacy-friendly, cookieless Vercel Web Analytics and Speed Insights are used solely to monitor site reliability and performance.
            </p>
            <p className="text-sm text-[#525866] leading-relaxed">
              Uploaded resumes and regulatory documents are previewed inline inside our protected in-app viewer with dynamic viewer watermarking and anti-download controls to prevent unauthorized redistribution.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111]">4. Your Rights Under RA 10173</h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              As a data subject, you have the right to be informed, access your personal records, correct inaccurate profile entries directly from your Profile Hub, object to processing, withdraw applications, and request erasure or blocking of your account data subject to statutory LGU record-retention rules.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111]">5. Data Retention &amp; Contact (DPO)</h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              Records are retained while your account remains active or as required by Department of Labor and Employment (DOLE) and Municipal PESO reporting mandates. For privacy inquiries, access requests, or data deletion, contact the PESO Roxas Data Protection Desk:
            </p>
            <div className="p-4 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] text-xs text-[#525866] space-y-1">
              <p className="font-semibold text-[#111111] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Public Employment Service Office (PESO) — Roxas, Oriental Mindoro</span>
              </p>
              <p>Municipal Hall Compound, Roxas, Oriental Mindoro 5212</p>
              <p>Email: peso.roxas@ormindoro.gov.ph · Telephone: (043) 289-ROXAS</p>
            </div>
          </section>

          <footer className="pt-4 border-t border-[#EAEAEA] flex flex-wrap items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('terms-of-use')}
              className="font-medium text-[#111111] underline hover:opacity-75 cursor-pointer"
            >
              Read Terms of Use
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="px-4 py-2 rounded-full bg-[#111111] hover:bg-[#262626] text-white font-semibold transition-colors cursor-pointer"
            >
              Return to Home
            </button>
          </footer>
        </article>
      </div>
    </div>
  );
};
