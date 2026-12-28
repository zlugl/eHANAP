import React, { useState } from 'react';
import { ArrowLeft, Search, ChevronDown, ChevronUp, MapPin, Mail, Shield } from 'lucide-react';

interface SeekerHelpCenterViewProps {
  onBack: () => void;
}

const FAQ_ITEMS = [
  {
    category: 'Jobs & Matching',
    q: 'How does eHANAP Decision Tree matching work?',
    a: 'eHANAP evaluates your verified educational attainment, skills, work experience, and Roxas barangay preferences against each PESO-verified vacancy to compute an explainable compatibility percentage.',
  },
  {
    category: 'Profile & Resume',
    q: 'How do I build or upload a resume?',
    a: 'Open Profile → Your Profile → Resume / CV to upload a PDF/DOCX resume or use the built-in Resume Builder with your 2x2 ID photo and ATS Resume Checker.',
  },
  {
    category: 'Jobs & Matching',
    q: 'How do I track my job applications?',
    a: 'Open the Applications tab to view every submitted application with its live mirrored status stepper (Application → Interview → Hired / Rejected).',
  },
  {
    category: 'Jobs & Matching',
    q: 'How do I save a job vacancy for later?',
    a: 'Tap the bookmark icon on any vacancy card in Home or Vacancies. You can access saved vacancies anytime from your Profile menu.',
  },
  {
    category: 'Account',
    q: 'How do I reset or change my password?',
    a: 'Open Profile → Settings → Change Password while signed in, or use "Forgot Password?" on the Sign In screen.',
  },
];

const CATEGORIES = ['All', 'Jobs & Matching', 'Profile & Resume', 'Account'] as const;

export const SeekerHelpCenterView: React.FC<SeekerHelpCenterViewProps> = ({ onBack }) => {
  const [tab, setTab] = useState<'faq' | 'contact'>('faq');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filteredFaqs = FAQ_ITEMS.filter((item) => {
    const matchesCat = category === 'All' || item.category === category;
    const matchesQ =
      !query.trim() ||
      item.q.toLowerCase().includes(query.toLowerCase()) ||
      item.a.toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQ;
  });

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="min-w-[44px] min-h-[44px] rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Help Center</h1>
        <div className="w-11" />
      </div>

      {/* 2-Tab Underline Switcher */}
      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-white/10">
        <button
          type="button"
          onClick={() => setTab('faq')}
          className={`min-h-[44px] text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'faq'
              ? 'border-[#0B5FFF] text-[#0B5FFF] dark:text-blue-300'
              : 'border-transparent text-slate-500'
          }`}
        >
          FAQ
        </button>
        <button
          type="button"
          onClick={() => setTab('contact')}
          className={`min-h-[44px] text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'contact'
              ? 'border-[#0B5FFF] text-[#0B5FFF] dark:text-blue-300'
              : 'border-transparent text-slate-500'
          }`}
        >
          Contact Us
        </button>
      </div>

      {tab === 'faq' ? (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search help topics..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/30"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-[#0B5FFF] text-[#FFFFFF] border-[#0B5FFF]'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredFaqs.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-white/10">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#0B5FFF] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">PESO Roxas Office</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Municipal Hall Compound, Roxas, Oriental Mindoro 5212
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#0B5FFF] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Official Email</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                peso.roxasormin@gmail.com
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 flex items-start gap-3">
            <Shield className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Data Privacy (RA 10173)</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                All personal information and bio-data are protected in alignment with the Philippine Data Privacy Act of 2012.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
