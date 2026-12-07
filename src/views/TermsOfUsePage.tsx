import React from 'react';
import { ArrowLeft, FileText, ShieldCheck, Scale, AlertCircle } from 'lucide-react';

interface TermsOfUsePageProps {
  onNavigate: (view: string, params?: any) => void;
  onGoBack?: () => void;
}

export const TermsOfUsePage: React.FC<TermsOfUsePageProps> = ({ onNavigate, onGoBack }) => {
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
              <Scale className="w-3.5 h-3.5 text-[#111111]" aria-hidden="true" />
              <span>Republic Act No. 8759 · PESO Act Compliance</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111111]">
              Terms of Use
            </h1>
            <p className="text-sm text-[#525866] leading-relaxed">
              By creating an account or accessing <strong>eHANAP</strong> (the Roxas, Oriental Mindoro PESO Local Employment Matching System), you agree to abide by these Terms of Use and applicable Philippine labor and data protection laws.
            </p>
          </header>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#525866]" aria-hidden="true" />
              <span>1. Free Public Employment Service (Zero Placement Fees)</span>
            </h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              eHANAP is a public municipal employment facilitation platform operated in accordance with Republic Act No. 8759 (PESO Act of 1999). Registration, vacancy matching, referrals, and application tracking are completely <strong>free of charge</strong> for job seekers. Employers are strictly prohibited from collecting illegal placement fees from applicants.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#525866]" aria-hidden="true" />
              <span>2. Account Eligibility &amp; Responsibilities</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#525866]">
              <li><strong>Job Seekers:</strong> Must provide truthful identity, educational attainment, TESDA/PRC credentials, and work history. Submitting falsified resumes or impersonating another individual is grounds for immediate account suspension.</li>
              <li><strong>Employers:</strong> Must hold valid municipal and national permits (Mayor&apos;s Permit, DTI/SEC registration, BIR 2303, and required clearances) and complete PESO verification before publishing active job vacancies.</li>
              <li><strong>Account Security:</strong> You are responsible for maintaining the confidentiality of your credentials and notifying PESO Roxas promptly of any unauthorized access.</li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111]">3. Confidential Document Viewing &amp; Anti-Leak Rules</h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              Resumes, identity credentials, and business permits accessed through the eHANAP in-app viewer are strictly confidential and watermarked with viewer identity and timestamps. Attempting to bypass in-app viewing restrictions, scrape applicant profiles, or redistribute confidential files outside official hiring evaluation is strictly prohibited and logged in the PESO audit trail.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#525866]" aria-hidden="true" />
              <span>4. Prohibited Conduct &amp; Enforcement</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#525866]">
              <li>Posting discriminatory, fraudulent, misleading, or unlawful job vacancies.</li>
              <li>Automated scraping, spam submissions, or attempting to circumvent role-based access controls or Row Level Security.</li>
              <li>Harassing or misusing contact information obtained via job applications or public profiles.</li>
            </ul>
            <p className="text-sm text-[#525866] leading-relaxed">
              PESO Roxas reserves the right to reject non-compliant vacancies, suspend offending accounts, and refer serious violations to DOLE or law enforcement authorities.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#111111]">5. Disclaimer &amp; Amendments</h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              While PESO Roxas verifies accredited employers and computes transparent Decision Tree compatibility scores, final hiring decisions remain between the employer and the job seeker. We may update these Terms of Use to reflect changes in municipal regulations or platform features; continued use constitutes acceptance of the revised terms.
            </p>
          </section>

          <footer className="pt-4 border-t border-[#EAEAEA] flex flex-wrap items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('privacy-policy')}
              className="font-medium text-[#111111] underline hover:opacity-75 cursor-pointer"
            >
              Read Privacy Policy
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
