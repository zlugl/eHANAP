import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { ROXAS_BARANGAYS, JOB_CATEGORIES } from '../constants';
import { getOrCalculateMatch } from '../utils/matchResolver';
import { isJobVisibleToSeekers } from '../utils/routeGuards';
import { useViewportMode } from '../hooks/useViewportMode';
import { JobCardAppliedStatusBar } from '../components/JobCardAppliedStatusBar';
import { 
  Search, 
  MapPin, 
  Briefcase, 
  Sparkles, 
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  X,
  SlidersHorizontal,
  Building2,
  Heart,
  LayoutGrid,
  List,
  Folder,
  Banknote,
  CheckCircle2,
  Zap
} from 'lucide-react';

interface JobSearchPageProps {
  initialQuery?: string;
  initialBarangay?: string;
  initialMunicipality?: string;
  initialTab?: 'all' | 'recommended';
  onNavigate: (view: string, params?: any) => void;
}

// Visual palette generator for company squircle logos
const LOGO_THEMES = [
  { bg: 'bg-indigo-900 text-white', letter: 'A' },
  { bg: 'bg-slate-900 text-white', letter: 'S' },
  { bg: 'bg-slate-800 text-white', letter: 'C' },
  { bg: 'bg-emerald-800 text-white', letter: 'M' },
  { bg: 'bg-amber-800 text-white', letter: 'F' },
  { bg: 'bg-rose-900 text-white', letter: 'H' },
  { bg: 'bg-blue-900 text-white', letter: 'T' },
  { bg: 'bg-indigo-950 text-white', letter: 'P' },
];

export const JobSearchPage: React.FC<JobSearchPageProps> = ({ 
  initialQuery = '', 
  initialBarangay = '', 
  initialMunicipality = '',
  initialTab = 'all',
  onNavigate 
}) => {
  const { 
    jobPosts, 
    employers,
    currentSeekerProfile, 
    applications, 
    bookmarkedJobIds, 
    toggleBookmarkJob, 
    candidateMatches,
    showToast 
  } = useApp();

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedBarangay, setSelectedBarangay] = useState(initialBarangay || initialMunicipality);
  const [selectedCategory, setSelectedCategory] = useState('');
  
  // Sidebar Checkboxes & Selects
  const [selectedJobTypes, setSelectedJobTypes] = useState<string[]>([]);
  const [minSalaryFilter, setMinSalaryFilter] = useState<number>(0);
  const [maxSalaryFilter, setMaxSalaryFilter] = useState<number>(0);
  const [selectedExperienceLevels, setSelectedExperienceLevels] = useState<string[]>([]);
  const [selectedCareerLevels, setSelectedCareerLevels] = useState<string[]>([]);
  
  // UI Display Controls
  const { isMobile } = useViewportMode();
  const [activeTab, setActiveTab] = useState<'all' | 'recommended'>(initialTab === 'recommended' ? 'recommended' : 'all');
  const [sortBy, setSortBy] = useState<'newest' | 'match' | 'deadline'>(
    initialTab === 'recommended' ? 'match' : 'newest'
  );
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [expandedMobileJobId, setExpandedMobileJobId] = useState<string | null>(null);

  const ITEMS_PER_PAGE = 10;

  React.useEffect(() => {
    if (initialTab === 'recommended') {
      setActiveTab('recommended');
      setSortBy('match');
      setCurrentPage(1);
    }
  }, [initialTab]);

  // Toggle helpers for multi-select checkboxes
  const toggleJobType = (type: string) => {
    setSelectedJobTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
    setCurrentPage(1);
  };

  const toggleExperienceLevel = (level: string) => {
    setSelectedExperienceLevels(prev => 
      prev.includes(level) ? prev.filter(l => l !== level) : [...prev, level]
    );
    setCurrentPage(1);
  };

  const toggleCareerLevel = (level: string) => {
    setSelectedCareerLevels(prev => 
      prev.includes(level) ? prev.filter(c => c !== level) : [...prev, level]
    );
    setCurrentPage(1);
  };

  // Filter & Score active job posts in Roxas
  const activeFilterCount = (selectedBarangay ? 1 : 0) + 
    (selectedCategory ? 1 : 0) + 
    selectedJobTypes.length + 
    selectedExperienceLevels.length + 
    selectedCareerLevels.length + 
    (minSalaryFilter > 0 || maxSalaryFilter > 0 ? 1 : 0);

  const filteredJobs = useMemo(() => {
    let result = jobPosts.filter(j => isJobVisibleToSeekers(j, employers));

    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(j => 
        j.title.toLowerCase().includes(q) ||
        j.companyName.toLowerCase().includes(q) ||
        j.description.toLowerCase().includes(q) ||
        (j.requiredSkills && j.requiredSkills.some(s => s.toLowerCase().includes(q))) ||
        (j.workLocation && j.workLocation.toLowerCase().includes(q))
      );
    }

    // 2. Barangay / Location Filter
    if (selectedBarangay) {
      result = result.filter(j => 
        (j.workLocation && j.workLocation.toLowerCase().includes(selectedBarangay.toLowerCase())) ||
        (j.municipality && j.municipality.toLowerCase().includes(selectedBarangay.toLowerCase())) ||
        j.description.toLowerCase().includes(selectedBarangay.toLowerCase())
      );
    }

    // 3. Category Filter
    if (selectedCategory) {
      result = result.filter(j => 
        j.category.toLowerCase().includes(selectedCategory.toLowerCase())
      );
    }

    // 4. Job Types Checkbox Filter
    if (selectedJobTypes.length > 0) {
      result = result.filter(j => {
        const typeLower = (j.employmentType || '').toLowerCase();
        return selectedJobTypes.some(t => {
          if (t === 'Full Time') return typeLower.includes('full');
          if (t === 'Part Time') return typeLower.includes('part');
          if (t === 'Contractor') return typeLower.includes('contract');
          if (t === 'Temporary') return typeLower.includes('temporary') || typeLower.includes('seasonal');
          if (t === 'Intern') return typeLower.includes('intern') || typeLower.includes('ojt');
          return typeLower.includes(t.toLowerCase());
        });
      });
    }

    // 5. Experience Level Checkbox Filter
    if (selectedExperienceLevels.length > 0) {
      result = result.filter(j => {
        const exp = j.minExperienceYears ?? 0;
        return selectedExperienceLevels.some(l => {
          if (l === 'Fresh') return exp === 0;
          if (l === '1 - 2 Years') return exp >= 1 && exp <= 2;
          if (l === '3 - 5 Years') return exp >= 3 && exp <= 5;
          if (l === '6 - 8 Years') return exp >= 6 && exp <= 8;
          if (l === '9+ Years') return exp >= 9;
          return true;
        });
      });
    }

    // 6. Career Level / Education Checkbox Filter
    if (selectedCareerLevels.length > 0) {
      result = result.filter(j => {
        const edu = (j.minEducationalAttainment || '').toLowerCase();
        const title = j.title.toLowerCase();
        return selectedCareerLevels.some(cl => {
          if (cl === 'Student') return edu.includes('high school') || edu.includes('senior') || title.includes('entry');
          if (cl === 'Entry Level') return edu.includes('vocational') || edu.includes('tvet') || j.minExperienceYears <= 1;
          if (cl === 'Senior') return title.includes('senior') || title.includes('lead') || j.minExperienceYears >= 3;
          if (cl === 'Manager') return title.includes('manager') || title.includes('supervisor');
          if (cl === 'Director') return title.includes('director') || title.includes('head');
          return true;
        });
      });
    }

    // 7. Salary range filter
    if (minSalaryFilter > 0 || maxSalaryFilter > 0) {
      result = result.filter(j => {
        const minSalaryNum = j.minSalary || 0;
        const maxSalaryNum = j.maxSalary || 999999;
        if (minSalaryFilter > 0 && maxSalaryNum < minSalaryFilter) return false;
        if (maxSalaryFilter > 0 && minSalaryNum > maxSalaryFilter) return false;
        return true;
      });
    }

    // Calculate match score and hydrate employer logo from live employer records
    const scoredJobs = result.map((rawJob, idx) => {
      const matchedEmployer = employers.find(
        (e) =>
          e.id === rawJob.employerId ||
          e.userId === rawJob.employerId ||
          (e.companyName &&
            rawJob.companyName &&
            e.companyName.trim().toLowerCase() === rawJob.companyName.trim().toLowerCase())
      );
      const resolvedLogo =
        [
          matchedEmployer?.logoUrl,
          (matchedEmployer as any)?.logo_url,
          (matchedEmployer as any)?.avatar_url,
          rawJob.companyLogo,
          (rawJob as any)?.logoUrl,
          (rawJob as any)?.logo_url,
        ].find((u) => typeof u === 'string' && u.trim().length > 0 && !u.trim().startsWith('blob:')) ||
        '';
      const job = resolvedLogo && resolvedLogo !== rawJob.companyLogo
        ? { ...rawJob, companyLogo: resolvedLogo }
        : rawJob;

      let matchScore = 0;
      let outcome = 'QUALIFIED';
      let matchResult: any = null;
      if (currentSeekerProfile) {
        matchResult = getOrCalculateMatch(currentSeekerProfile, job, { cachedMatches: candidateMatches });
        matchScore = matchResult.overallMatch;
        outcome = matchResult.outcome;
      }

      // Assign theme for visual logo
      const themeIndex = idx % LOGO_THEMES.length;
      const theme = LOGO_THEMES[themeIndex];
      const initial = job.companyName ? job.companyName.charAt(0).toUpperCase() : theme.letter;

      // Calculate days left from deadline
      let daysLeft = 30;
      if (job.applicationDeadline) {
        const diffMs = new Date(job.applicationDeadline).getTime() - Date.now();
        daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      }

      return { 
        job, 
        matchScore, 
        outcome, 
        matchResult, 
        theme, 
        initial, 
        daysLeft 
      };
    });

    // Sorting
    if (sortBy === 'match' && currentSeekerProfile) {
      scoredJobs.sort((a, b) => b.matchScore - a.matchScore);
    } else if (sortBy === 'deadline') {
      scoredJobs.sort((a, b) => a.daysLeft - b.daysLeft);
    } else {
      // Newest
      scoredJobs.sort((a, b) => new Date(b.job.postedDate).getTime() - new Date(a.job.postedDate).getTime());
    }

    return scoredJobs;
  }, [
    jobPosts, 
    employers,
    searchQuery, 
    selectedBarangay, 
    selectedCategory, 
    selectedJobTypes, 
    selectedExperienceLevels, 
    selectedCareerLevels, 
    minSalaryFilter, 
    maxSalaryFilter, 
    sortBy, 
    currentSeekerProfile
  ]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredJobs.length / ITEMS_PER_PAGE) || 1;
  const paginatedJobs = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredJobs.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredJobs, currentPage]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedBarangay('');
    setSelectedCategory('');
    setSelectedJobTypes([]);
    setSelectedExperienceLevels([]);
    setSelectedCareerLevels([]);
    setMinSalaryFilter(0);
    setMaxSalaryFilter(0);
    setCurrentPage(1);
  };

  const renderFilterFields = () => (
    <div className="space-y-6">
      {/* 1. JOB TYPE */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase">
          Job Type
        </h3>
        <div className="space-y-2.5">
          {[
            { label: 'Full Time', count: 18 },
            { label: 'Part Time', count: 6 },
            { label: 'Contractor', count: 4 },
            { label: 'Temporary', count: 2 },
            { label: 'Intern', count: 5 }
          ].map(({ label }) => {
            const checked = selectedJobTypes.includes(label);
            return (
              <label 
                key={label}
                className="flex items-center gap-3 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer select-none group"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleJobType(label)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                />
                <span className={checked ? 'font-bold text-slate-900' : ''}>
                  {label}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* 2. SALARY */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase">
          Monthly Salary (₱)
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <select
              value={minSalaryFilter}
              onChange={(e) => {
                setMinSalaryFilter(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="w-full text-xs py-2 pl-3 pr-6 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none font-medium cursor-pointer"
            >
              <option value="0">Min</option>
              <option value="10000">₱10,000</option>
              <option value="15000">₱15,000</option>
              <option value="25000">₱25,000</option>
              <option value="40000">₱40,000</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={maxSalaryFilter}
              onChange={(e) => {
                setMaxSalaryFilter(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="w-full text-xs py-2 pl-3 pr-6 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none font-medium cursor-pointer"
            >
              <option value="0">Max</option>
              <option value="20000">₱20,000</option>
              <option value="35000">₱35,000</option>
              <option value="60000">₱60,000</option>
              <option value="120000">₱120,000+</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* 3. EXPERIENCE LEVEL */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase">
          Experience Level
        </h3>
        <div className="space-y-2.5">
          {[
            'Fresh',
            '1 - 2 Years',
            '3 - 5 Years',
            '6 - 8 Years',
            '9+ Years'
          ].map((level) => {
            const checked = selectedExperienceLevels.includes(level);
            return (
              <label 
                key={level}
                className="flex items-center gap-3 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer select-none group"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleExperienceLevel(level)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                />
                <span className={checked ? 'font-bold text-slate-900' : ''}>
                  {level}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* 4. CAREER LEVEL */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase">
          Career Level
        </h3>
        <div className="space-y-2.5">
          {[
            'Student',
            'Entry Level',
            'Senior',
            'Manager',
            'Director'
          ].map((career) => {
            const checked = selectedCareerLevels.includes(career);
            return (
              <label 
                key={career}
                className="flex items-center gap-3 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer select-none group"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCareerLevel(career)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                />
                <span className={checked ? 'font-bold text-slate-900' : ''}>
                  {career}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 font-sans antialiased selection:bg-indigo-500 selection:text-white">

      {/* ======================================================== */}
      {/* 1. TOP BLUE WAVE-LINE HERO BANNER & SEARCH CAPSULE       */}
      {/* ======================================================== */}
      <section className="relative max-w-7xl mx-auto mt-4 sm:mt-6 rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0B5FFF] via-[#0066FF] to-[#1D4ED8] dark:from-[#1E3A8A] dark:to-[#2563EB] text-[#FFFFFF] pt-6 sm:pt-10 pb-7 sm:pb-10 px-5 sm:px-8 border border-[#2563EB]/30 shadow-md">
        {/* Subtle Curved Translucent Wave-Line Overlay */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 500 240"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M-20,40 Q150,-10 280,60 T520,30" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M-20,80 Q140,20 290,100 T520,60" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M-20,120 Q160,50 310,140 T520,90" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M-20,160 Q180,80 330,180 T520,130" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M-20,200 Q200,120 350,220 T520,170" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        </svg>

        <div className="relative z-10 max-w-5xl mx-auto space-y-4 sm:space-y-6">
          
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5 sm:mb-2">
                <span className="text-[11px] font-semibold bg-white/15 text-[#FFFFFF] border border-white/25 backdrop-blur-xs px-2.5 py-0.5 rounded-full">
                  PESO Roxas Verified Vacancies
                </span>
                <span className="text-[11px] text-[#DBEAFE] font-semibold">Oriental Mindoro</span>
              </div>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-[#FFFFFF] tracking-tight">
                Find Local Opportunities
              </h1>
              <p className="text-xs sm:text-sm text-[#DBEAFE] mt-1.5 sm:mt-2 max-w-xl leading-relaxed">
                Accredited employment vacancies across the Municipality of Roxas with explainable Decision Tree qualification matching.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
              <div className="px-4 py-2.5 sm:p-4 bg-white/12 backdrop-blur-sm rounded-2xl border border-white/20 inline-flex sm:block items-center gap-2.5 text-center">
                <p className="text-lg sm:text-2xl font-black text-[#FFFFFF] tabular-nums">
                  {jobPosts.filter(j => isJobVisibleToSeekers(j, employers)).length}
                </p>
                <p className="text-[11px] text-[#DBEAFE] font-medium">Active Vacancies</p>
              </div>
            </div>
          </div>

          {/* Search Bar Capsule Card */}
          <div className="pt-1 sm:pt-2">
            <div className="bg-white rounded-2xl sm:rounded-full p-2 sm:p-2 shadow-xl shadow-slate-950/15 border border-white/30 flex flex-col sm:flex-row items-stretch sm:items-center divide-y sm:divide-y-0 divide-slate-100 sm:gap-0 transition-all">
              
              {/* Field 1: Keywords */}
              <div className="flex-1 flex items-center gap-3 px-3 sm:px-4 py-2 sm:py-1.5 w-full">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input 
                  type="text"
                  aria-label="Search job title, keywords, or skills"
                  placeholder="Job title, keywords, or skills..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full text-base sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none bg-transparent min-h-[40px]"
                />
              </div>

              {/* Vertical Divider */}
              <div className="hidden sm:block w-px h-8 bg-slate-200" />

              {/* Field 2: Location */}
              <div className="flex-1 flex items-center gap-2.5 px-3 sm:px-4 py-2 sm:py-1.5 w-full relative">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <select
                  aria-label="Filter by barangay"
                  value={selectedBarangay}
                  onChange={(e) => {
                    setSelectedBarangay(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full text-xs sm:text-sm text-slate-700 bg-transparent focus:outline-none cursor-pointer pr-6 appearance-none font-medium min-h-[36px]"
                >
                  <option value="">All Barangays</option>
                  {ROXAS_BARANGAYS.map(b => (
                    <option key={b} value={b}>Brgy. {b}, Roxas</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-4" />
              </div>

              {/* Vertical Divider */}
              <div className="hidden sm:block w-px h-8 bg-slate-200" />

              {/* Field 3: Category */}
              <div className="flex-1 flex items-center gap-2.5 px-3 sm:px-4 py-2 sm:py-1.5 w-full relative">
                <Folder className="w-4 h-4 text-slate-400 shrink-0" />
                <select
                  aria-label="Filter by job category"
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full text-xs sm:text-sm text-slate-700 bg-transparent focus:outline-none cursor-pointer pr-6 appearance-none font-medium min-h-[36px]"
                >
                  <option value="">All Categories</option>
                  {JOB_CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-4" />
              </div>

              {/* Clear Text Action */}
              {(searchQuery || selectedBarangay || selectedCategory || selectedJobTypes.length > 0) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors cursor-pointer shrink-0 min-h-[40px]"
                  title="Clear search parameters"
                >
                  Clear
                </button>
              )}

              {/* Search Pill Button */}
              <div className="pt-2 sm:pt-0">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  className="w-full sm:w-auto px-7 py-2.5 min-h-[44px] bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] font-bold text-xs sm:text-sm rounded-xl sm:rounded-full transition-all shadow-sm active:scale-95 cursor-pointer shrink-0 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0B5FFF]"
                >
                  <span>Search</span>
                </button>
              </div>

            </div>
          </div>

          {/* Quick Filter Strip & Filter Launcher for Mobile */}
          <div className={`pt-2 ${isMobile ? 'flex' : 'lg:hidden flex'} items-center gap-2 overflow-x-auto no-scrollbar pb-1`}>
            <button
              type="button"
              onClick={() => setShowMobileFilters(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[44px] py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer shadow-xs active:scale-95 ${
                activeFilterCount > 0
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-white text-indigo-700 text-[10px] flex items-center justify-center font-black">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Quick toggle: Full Time */}
            <button
              type="button"
              onClick={() => toggleJobType('Full Time')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all shrink-0 cursor-pointer active:scale-95 ${
                selectedJobTypes.includes('Full Time')
                  ? 'bg-indigo-500 text-white font-bold'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              Full Time
            </button>

            {/* Quick toggle: Part Time */}
            <button
              type="button"
              onClick={() => toggleJobType('Part Time')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all shrink-0 cursor-pointer active:scale-95 ${
                selectedJobTypes.includes('Part Time')
                  ? 'bg-indigo-500 text-white font-bold'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              Part Time
            </button>

            {/* Barangay Chip (if selected) */}
            {selectedBarangay && (
              <button
                type="button"
                onClick={() => setSelectedBarangay('')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 shrink-0 cursor-pointer"
              >
                <span>Brgy. {selectedBarangay}</span>
                <X className="w-3 h-3" />
              </button>
            )}

            {/* Category Chip (if selected) */}
            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory('')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 shrink-0 cursor-pointer"
              >
                <span>{selectedCategory}</span>
                <X className="w-3 h-3" />
              </button>
            )}

            {/* Reset All (if any filters active) */}
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-2.5 py-1.5 text-xs text-slate-400 hover:text-white underline shrink-0 cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

        </div>
      </section>

      {/* Mobile Slide-Up Filters Bottom Sheet Modal */}
      {showMobileFilters && (
        <div
          className={`${isMobile ? 'flex' : 'lg:hidden flex'} fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150`}
          onClick={() => setShowMobileFilters(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-[24px] sm:rounded-3xl shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden mobile-sheet-enter"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Filter Vacancies</h3>
                {activeFilterCount > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                    {activeFilterCount} active
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="min-h-[40px] px-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  Reset all
                </button>
                <button
                  type="button"
                  onClick={() => setShowMobileFilters(false)}
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                  aria-label="Close filters"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {renderFilterFields()}
            </div>

            {/* Sticky Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/90 shrink-0 safe-pb">
              <button
                type="button"
                onClick={() => setShowMobileFilters(false)}
                className="w-full min-h-[44px] py-3.5 bg-indigo-600 hover:bg-indigo-700 active:scale-98 text-white font-bold text-sm rounded-2xl shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Show {filteredJobs.length} {filteredJobs.length === 1 ? 'Vacancy' : 'Vacancies'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. MAIN 2-COLUMN LAYOUT (Matches image.png on PC/Laptops) */}
      {/* ======================================================== */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className={isMobile ? 'space-y-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-start'}>

          {/* ---------------------------------------------------- */}
          {/* LEFT COLUMN: FILTER SIDEBAR (Desktop Only)           */}
          {/* ---------------------------------------------------- */}
          {!isMobile && (
          <aside className="hidden lg:block lg:col-span-3 space-y-7">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-6">
              
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900 tracking-tight">
                  Filter Vacancies
                </h2>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded px-1"
                >
                  Reset all
                </button>
              </div>

              {renderFilterFields()}

            </div>
          </aside>
          )}

          {/* ---------------------------------------------------- */}
          {/* RIGHT COLUMN: JOB LISTINGS                           */}
          {/* ---------------------------------------------------- */}
          <section className={isMobile ? 'space-y-3' : 'lg:col-span-9 space-y-4'}>
            
            {/* Top Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3.5 rounded-2xl border border-slate-200/90 shadow-xs">
              
              {/* Total Jobs Count */}
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-slate-900 tracking-tight tabular-nums">
                  {filteredJobs.length.toLocaleString()} vacancies available
                </span>
                {currentSeekerProfile && (
                  <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-emerald-600" />
                    <span>Decision Tree Match Active</span>
                  </span>
                )}
              </div>

              {/* View Mode Toggle and Sort Dropdown */}
              <div className="flex items-center gap-4">
                
                {/* Grid / List View Toggle Icons */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      viewMode === 'grid' 
                        ? 'bg-white text-slate-900 shadow-xs font-bold' 
                        : 'text-slate-400 hover:text-slate-700'
                    }`}
                    title="Grid layout view"
                    aria-label="Grid layout view"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      viewMode === 'list' 
                        ? 'bg-white text-slate-900 shadow-xs font-bold' 
                        : 'text-slate-400 hover:text-slate-700'
                    }`}
                    title="List layout view"
                    aria-label="List layout view"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>

                {/* Sort Dropdown */}
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-400 font-medium hidden sm:inline">Sort:</span>
                  <div className="relative">
                    <select
                      aria-label="Sort job vacancies"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className="text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 pr-6 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer appearance-none"
                    >
                      <option value="newest">Newest First</option>
                      {currentSeekerProfile && <option value="match">Highest Match %</option>}
                      <option value="deadline">Application Deadline</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-2.5 pointer-events-none" />
                  </div>
                </div>

              </div>

            </div>

            {/* Empty State */}
            {filteredJobs.length === 0 ? (
              <div className="bg-white p-12 rounded-3xl border border-slate-200/90 text-center space-y-3">
                <Briefcase className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-800">
                  {jobPosts.length === 0 ? 'No Job Vacancies Available Yet' : 'No matching vacancies found'}
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  {jobPosts.length === 0
                    ? 'There are currently no employers registered or active job offers posted in Roxas. Newly approved vacancies will be published here.'
                    : 'Try clearing your filters or searching for alternative job titles or skills in Roxas, Oriental Mindoro.'}
                </p>
                {jobPosts.length > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-600"
                  >
                    Clear All Filters
                  </button>
                )}
              </div>
            ) : (

              /* Job Cards List: Single-Column Expandable Cards on Mobile vs Multi-Column on Desktop */
              <div className={!isMobile && viewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 gap-4" : "space-y-3"}>
                {paginatedJobs.map(({ job, matchScore, daysLeft }) => {
                  const isBookmarked = bookmarkedJobIds.includes(job.id);
                  const ongoingApp = currentSeekerProfile 
                    ? applications.find(a => a.jobId === job.id && a.jobSeekerId === currentSeekerProfile.id)
                    : null;

                  if (isMobile) {
                    const isExpanded = expandedMobileJobId === job.id;
                    const topSkills = Array.from(
                      new Set([...(job.requiredSkills || []), ...(job.preferredSkills || [])].filter(Boolean))
                    ).slice(0, 4);

                    return (
                      <article
                        key={job.id}
                        className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden"
                      >
                        <div
                          onClick={() => setExpandedMobileJobId(isExpanded ? null : job.id)}
                          role="button"
                          tabIndex={0}
                          aria-expanded={isExpanded}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setExpandedMobileJobId(isExpanded ? null : job.id);
                            }
                          }}
                          className="p-4 flex items-start justify-between gap-3 cursor-pointer touch-manipulation"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="font-bold text-slate-900 text-sm leading-snug">
                                {job.title}
                              </h3>
                              {job.companyVerified && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                                  <span>PESO Verified</span>
                                </span>
                              )}
                            </div>

                            <p className="text-xs font-medium text-slate-600 truncate">
                              {job.companyName} · {job.workLocation || 'Roxas, Oriental Mindoro'}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/70 inline-flex items-center gap-1 tabular-nums">
                                <Banknote className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                                <span>{job.salaryRange || 'Competitive'}</span>
                              </span>
                              {currentSeekerProfile && (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30 inline-flex items-center gap-1 tabular-nums">
                                  <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                                  <span>{matchScore}% Match</span>
                                </span>
                              )}
                              {ongoingApp && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                                  Applied
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleBookmarkJob(job.id);
                                showToast({
                                  title: isBookmarked ? 'Bookmark Removed' : 'Job Bookmarked',
                                  message: isBookmarked
                                    ? `Removed ${job.title} from saved jobs.`
                                    : `Saved ${job.title} to your bookmarked jobs.`,
                                  type: 'info',
                                });
                              }}
                              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                              className="w-11 h-11 rounded-xl text-slate-400 hover:text-rose-500 flex items-center justify-center cursor-pointer touch-manipulation"
                            >
                              <Heart
                                className={`w-5 h-5 ${
                                  isBookmarked ? 'fill-rose-500 text-rose-500' : 'text-slate-300'
                                }`}
                              />
                            </button>
                            <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                              <ChevronDown
                                className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="px-4 pb-4 pt-3 border-t border-slate-100 bg-slate-50/70 space-y-3">
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="p-2.5 rounded-xl bg-white border border-slate-200/80">
                                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                                  Education
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {job.minEducationalAttainment || 'Any Qualified'}
                                </span>
                              </div>
                              <div className="p-2.5 rounded-xl bg-white border border-slate-200/80">
                                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                                  Employment Type
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {job.employmentType}
                                </span>
                              </div>
                            </div>

                            {topSkills.length > 0 && (
                              <div className="space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                  Key Decision Tree Skills
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {topSkills.map((skill) => (
                                    <span
                                      key={skill}
                                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
                                    >
                                      {skill}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {ongoingApp && (
                              <JobCardAppliedStatusBar
                                application={ongoingApp}
                                onTrackApplication={(applicationId) =>
                                  onNavigate('seeker-applications', { applicationId })
                                }
                              />
                            )}

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => onNavigate('job-detail', { jobId: job.id })}
                                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                              >
                                <span>View Vacancy &amp; Apply</span>
                                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  }

                  return (
                    <div
                      key={job.id}
                      onClick={() => onNavigate('job-detail', { jobId: job.id })}
                      className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 hover:border-slate-300 hover:shadow-md transition-all cursor-pointer relative group space-y-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onNavigate('job-detail', { jobId: job.id });
                        }
                      }}
                    >
                      {/* Top Row: Logo, Title, Subtitle, Badges & Bookmark */}
                      <div className="flex items-start justify-between gap-4">
                        
                        <div className="flex items-start gap-4 min-w-0">
                          
                          {/* Clickable Company Logo -> opens Employer Public Profile */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigate('public-profile', {
                                profileType: 'employer',
                                employerId: job.employerId,
                                companyName: job.companyName,
                              });
                            }}
                            title={`View ${job.companyName}'s profile`}
                            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-50 flex items-center justify-center shadow-xs shrink-0 overflow-hidden border border-slate-200/80 hover:border-[#111111] transition-colors cursor-pointer"
                          >
                            {job.companyLogo ? (
                              <img
                                src={job.companyLogo}
                                alt={`${job.companyName} logo`}
                                className="w-full h-full object-cover"
                                loading="lazy"
                                decoding="async"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : null}
                          </button>

                          {/* Titles & Meta */}
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold text-slate-900 text-base sm:text-lg group-hover:text-indigo-600 transition-colors leading-tight line-clamp-1">
                                {job.title}
                              </h3>
                              {job.companyVerified && (
                                <span title="PESO Verified Employer" className="inline-flex">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                </span>
                              )}
                              {ongoingApp && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F7F7F8] text-[#111111] border border-[#EAEAEA]">
                                  Already Applied
                                </span>
                              )}
                            </div>

                            {/* Subtitle: "by [Company] in [Category]" */}
                            <p className="text-xs text-slate-500 font-medium">
                              by{' '}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigate('public-profile', {
                                    profileType: 'employer',
                                    employerId: job.employerId,
                                    companyName: job.companyName,
                                  });
                                }}
                                className="font-semibold text-slate-800 hover:underline cursor-pointer"
                              >
                                {job.companyName}
                              </button>{' '}
                              in <span className="text-indigo-600 font-semibold">{job.category}</span>
                            </p>

                            {/* Badges Row */}
                            <div className="flex items-center gap-2 flex-wrap pt-1.5">
                              {/* 1. Job Type Badge */}
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                                {job.employmentType}
                              </span>

                              {/* 2. Location Badge */}
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200/60 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                <span>{job.workLocation || 'Roxas, Oriental Mindoro'}</span>
                              </span>

                              {/* 3. Salary Badge */}
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/60 flex items-center gap-1 tabular-nums">
                                <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{job.salaryRange}</span>
                              </span>

                              {/* 4. AI Match Score Badge (if seeker) */}
                              {currentSeekerProfile && (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30 inline-flex items-center gap-1 tabular-nums">
                                  <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  <span>{matchScore}% Match</span>
                                </span>
                              )}
                            </div>

                          </div>

                        </div>

                        {/* Top Right: Bookmark Heart & Feature Icon */}
                        <div className="flex flex-col items-end gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBookmarkJob(job.id);
                              showToast({
                                title: isBookmarked ? 'Bookmark Removed' : 'Job Bookmarked! 🔖',
                                message: isBookmarked 
                                  ? `Removed ${job.title} from saved jobs.` 
                                  : `Saved ${job.title} to your bookmarked jobs.`,
                                type: 'info'
                              });
                            }}
                            className="w-11 h-11 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 shrink-0"
                            title={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                          >
                            <Heart className={`w-5 h-5 transition-colors ${
                              isBookmarked 
                                ? 'fill-rose-500 text-rose-500' 
                                : 'text-slate-300 hover:text-rose-500'
                            }`} />
                          </button>

                          {/* Days left */}
                          <div className="text-right">
                            <span className="text-xs text-slate-400 font-medium tabular-nums">
                              {daysLeft > 0 ? `${daysLeft} days left to apply` : 'Open for applications'}
                            </span>
                          </div>
                        </div>

                      </div>

                      {/* Minimalist Already Applied Live Status Bar (Navigates directly to Application Status timeline) */}
                      {ongoingApp && (
                        <div className="pt-2">
                          <JobCardAppliedStatusBar
                            application={ongoingApp}
                            onTrackApplication={(applicationId) =>
                              onNavigate('seeker-applications', { applicationId })
                            }
                          />
                        </div>
                      )}

                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Row */}
            {totalPages > 1 && (
              <div className="pt-6 flex items-center justify-center gap-2">
                
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: totalPages }).map((_, i) => {
                  const pageNum = i + 1;
                  const isActive = currentPage === pageNum;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-9 h-9 rounded-full text-xs font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 tabular-nums ${
                        isActive
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  title="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

              </div>
            )}

          </section>

        </div>
      </main>
    </div>
  );
};
