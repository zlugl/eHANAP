import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { ROXAS_BARANGAYS } from '../../constants';
import { EmployerLogoFrame } from '../../components/common/EmployerLogoFrame';
import { formatReadableDate } from '../../utils/addressUtils';
import {
  CHART_COLORS,
  CompactDonutCard,
  PlacementTrendChart,
  TopSkillsBarChart,
} from '../../components/admin/ReportsCharts';
import {
  BarChart3,
  Building2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  MapPin,
  Printer,
  Search,
  Users,
  X,
} from 'lucide-react';

interface AdminReportsPageProps {
  onNavigate: (view: string, params?: any) => void;
}

type ReportTab = 'overview' | 'skills' | 'barangays' | 'registries';
type RegistrySubTab = 'seekers' | 'employers' | 'vacancies';
type PeriodKey = 'quarter' | 'month' | 'year' | 'all';

const PAGE_SIZE = 20;

export function normalizeRoxasBarangay(raw?: string | null, fallbackAddress?: string | null): string {
  const source = (raw || fallbackAddress || '').trim();
  if (!source) return '';
  const cleaned = source
    .toUpperCase()
    .replace(/,\s*ROXAS\s*,?\s*ORIENTAL\s*MINDORO.*$/i, '')
    .replace(/,\s*ORIENTAL\s*MINDORO.*$/i, '')
    .replace(/^BRGY\.?\s+/i, '')
    .replace(/^BARANGAY\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  for (const official of ROXAS_BARANGAYS) {
    const offUpper = official.toUpperCase();
    if (cleaned === offUpper || cleaned.includes(offUpper)) {
      return official;
    }
  }
  return '';
}

function normalizeSkillKey(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function formatSafeDate(val?: string | number | null): string {
  if (val === null || val === undefined || val === '' || val === 0 || val === '0') return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime()) || d.getUTCFullYear() <= 1971) return '—';
  return formatReadableDate(d);
}

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export const AdminReportsPage: React.FC<AdminReportsPageProps> = () => {
  const {
    jobSeekers,
    employers,
    jobPosts,
    applications,
    interviews,
    referralSlips,
    localRecruitmentActivities,
    showToast,
  } = useApp();
  const { isHeadAdmin, user } = useAuth();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentQuarter = Math.floor(now.getMonth() / 3) + 1;

  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [registryTab, setRegistryTab] = useState<RegistrySubTab>('seekers');
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);

  // Skills Gap controls
  const [skillSearch, setSkillSearch] = useState('');
  const [skillStatusFilter, setSkillStatusFilter] = useState<'all' | 'shortage' | 'balanced' | 'surplus'>('all');
  const [skillChartMode, setSkillChartMode] = useState<'deficits' | 'demand'>('deficits');
  const [skillPage, setSkillPage] = useState(1);

  // Barangays controls
  const [barangayChartMode, setBarangayChartMode] = useState<'active' | 'all'>('active');
  const [highlightedBarangay, setHighlightedBarangay] = useState<string>('');

  // Registries controls
  const [regSearch, setRegSearch] = useState('');
  const [regPage, setRegPage] = useState(1);

  // PDF Preview & PII Purpose Modal
  const [pdfPreviewMode, setPdfPreviewMode] = useState<null | 'official' | 'tesda'>(null);
  const [pdfIncludeFunnel, setPdfIncludeFunnel] = useState(true);
  const [pdfIncludeSkills, setPdfIncludeSkills] = useState(true);
  const [pdfIncludeBarangays, setPdfIncludeBarangays] = useState(true);
  const [piiPurposeModal, setPiiPurposeModal] = useState<boolean>(false);
  const [piiPurposeNote, setPiiPurposeNote] = useState('');

  const officerName = String(
    (user as any)?.fullName ||
      (user as any)?.user_metadata?.full_name ||
      user?.email ||
      'PESO OFFICER'
  ).toUpperCase();
  const officerRoleTitle = isHeadAdmin
    ? 'PESO Head Admin'
    : 'PESO Employment Facilitation Staff';

  const periodLabel =
    period === 'quarter'
      ? `Q${currentQuarter} ${currentYear}`
      : period === 'month'
        ? now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        : period === 'year'
          ? `Year ${currentYear}`
          : 'All Time';

  // Canonical 20-Barangay Aggregation (Single Source of Truth for Chart, Table, and CSV)
  const barangayRows = useMemo(() => {
    return ROXAS_BARANGAYS.map((brgy) => {
      const brgySeekers = jobSeekers.filter(
        (s) => normalizeRoxasBarangay(s.barangay, s.address) === brgy
      );
      let college = 0;
      let hsOsy = 0;
      let unspecified = 0;
      brgySeekers.forEach((s) => {
        const edu = `${s.educationCategory || ''} ${s.educationalAttainment || ''}`.toLowerCase();
        if (edu.includes('college') || edu.includes('bachelor') || edu.includes('master') || edu.includes('degree')) {
          college++;
        } else if (
          edu.includes('high school') ||
          edu.includes('senior high') ||
          edu.includes('shs') ||
          edu.includes('osy') ||
          edu.includes('out-of-school') ||
          edu.includes('vocational') ||
          edu.includes('tesda') ||
          edu.includes('elementary')
        ) {
          hsOsy++;
        } else {
          unspecified++;
        }
      });

      const brgyVacancies = jobPosts.filter(
        (j) =>
          j.status === 'active' &&
          normalizeRoxasBarangay((j as any).barangay, j.location) === brgy
      ).length;

      const brgySeekerIds = new Set(brgySeekers.map((s) => s.id));
      const placed = applications.filter(
        (a) => a.status === 'hired' && brgySeekerIds.has(a.jobSeekerId)
      ).length;

      return {
        barangay: brgy,
        registered: brgySeekers.length,
        college,
        hsOsy,
        unspecified,
        vacancies: brgyVacancies,
        placed,
      };
    });
  }, [jobSeekers, jobPosts, applications]);

  const barangayTotals = useMemo(
    () =>
      barangayRows.reduce(
        (acc, r) => ({
          registered: acc.registered + r.registered,
          college: acc.college + r.college,
          hsOsy: acc.hsOsy + r.hsOsy,
          unspecified: acc.unspecified + r.unspecified,
          vacancies: acc.vacancies + r.vacancies,
          placed: acc.placed + r.placed,
        }),
        { registered: 0, college: 0, hsOsy: 0, unspecified: 0, vacancies: 0, placed: 0 }
      ),
    [barangayRows]
  );

  const coveredBarangaysCount = useMemo(
    () => barangayRows.filter((r) => r.registered > 0 || r.vacancies > 0).length,
    [barangayRows]
  );

  // Canonical Normalized Skills Gap Aggregation (Merges "Teamwork" & "TEAMWORK")
  const skillRows = useMemo(() => {
    const demandMap = new Map<string, number>();
    const supplyMap = new Map<string, number>();

    jobPosts
      .filter((j) => j.status === 'active')
      .forEach((j) => {
        const jobSkills = new Set<string>(
          [
            ...((j as any).requiredSkills || []),
            ...((j as any).skills || []),
            ...((j as any).tags || []),
          ]
            .map((s) => normalizeSkillKey(s))
            .filter(Boolean)
        );
        jobSkills.forEach((sk) => demandMap.set(sk, (demandMap.get(sk) || 0) + 1));
      });

    jobSeekers.forEach((s) => {
      const seekerSkills = new Set<string>(
        [
          ...(s.practicalSkills || []),
          ...(s.technicalSkills || []),
          ...(s.tradeSkills || []),
          ...(s.tradeCertifications || []),
        ]
          .map((sk) => normalizeSkillKey(sk))
          .filter(Boolean)
      );
      seekerSkills.forEach((sk) => supplyMap.set(sk, (supplyMap.get(sk) || 0) + 1));
    });

    const allKeys = new Set<string>([...demandMap.keys(), ...supplyMap.keys()]);
    return Array.from(allKeys)
      .map((skill) => {
        const demand = demandMap.get(skill) || 0;
        const supply = supplyMap.get(skill) || 0;
        const gap = demand - supply;
        let statusKey: 'shortage' | 'balanced' | 'surplus' = 'balanced';
        let statusLabel = 'Balanced';
        let actionPill = 'Balanced';

        if (gap > 0) {
          statusKey = 'shortage';
          statusLabel = `Deficit (+${gap})`;
          actionPill = 'TESDA Review';
        } else if (demand === 0 && supply > 0) {
          statusKey = 'surplus';
          statusLabel = supply >= 3 ? `Available (${supply})` : `Low Demand (${supply})`;
          actionPill = 'Local Outreach';
        } else if (gap < 0) {
          statusKey = 'surplus';
          statusLabel = `Available (${supply})`;
          actionPill = 'Local Outreach';
        }

        return { skill, demand, supply, gap, statusKey, statusLabel, actionPill };
      })
      .sort((a, b) => b.gap - a.gap || b.demand - a.demand || a.skill.localeCompare(b.skill));
  }, [jobPosts, jobSeekers]);

  const filteredSkills = useMemo(() => {
    const q = skillSearch.trim().toUpperCase();
    return skillRows.filter((r) => {
      if (skillStatusFilter !== 'all' && r.statusKey !== skillStatusFilter) return false;
      if (q && !r.skill.includes(q)) return false;
      return true;
    });
  }, [skillRows, skillSearch, skillStatusFilter]);

  const totalSkillPages = Math.max(1, Math.ceil(filteredSkills.length / PAGE_SIZE));
  const paginatedSkills = filteredSkills.slice((skillPage - 1) * PAGE_SIZE, skillPage * PAGE_SIZE);

  const seekersWithNoSkills = useMemo(
    () =>
      jobSeekers.filter((s) => {
        const count =
          (s.practicalSkills?.length || 0) +
          (s.technicalSkills?.length || 0) +
          (s.tradeSkills?.length || 0);
        return count === 0;
      }).length,
    [jobSeekers]
  );

  // KPI Metrics
  const hiredCount = applications.filter((a) => a.status === 'hired').length;
  const hotsCount = localRecruitmentActivities.reduce(
    (sum, ev) => sum + ((ev as any).hotsApplicantsCount || ev.hotsCount || 0),
    0
  );
  const activeVacanciesCount = jobPosts.filter((j) => j.status === 'active').length;
  const verifiedEmployersCount = employers.filter((e) => e.status === 'verified').length;

  // CSV Download Helper (UTF-8 BOM + Metadata Header + Totals Row)
  const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const meta = [
      ['Report', filename.replace('.csv', '')],
      ['Municipality', 'Municipality of Roxas, Oriental Mindoro'],
      ['Period', periodLabel],
      ['Generated Date', formatReadableDate(now)],
      ['Generated By', `${officerName} (${officerRoleTitle})`],
      [],
    ];
    const csvLines = [
      ...meta.map((r) => r.map(escape).join(',')),
      headers.map(escape).join(','),
      ...rows.map((r) => r.map(escape).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBarangayCsv = () => {
    const dateStamp = now.toISOString().slice(0, 10);
    downloadCsv(
      `PESO_Roxas_Barangays_20_${dateStamp}.csv`,
      ['Barangay', 'Registered Pool', 'College Graduates', 'HS / SHS & OSY', 'Unspecified', 'Active Vacancies', 'Placed Workers'],
      [
        ...barangayRows.map((r) => [
          r.barangay,
          r.registered,
          r.college,
          r.hsOsy,
          r.unspecified,
          r.vacancies,
          r.placed,
        ]),
        [
          'TOTAL (20 BARANGAYS)',
          barangayTotals.registered,
          barangayTotals.college,
          barangayTotals.hsOsy,
          barangayTotals.unspecified,
          barangayTotals.vacancies,
          barangayTotals.placed,
        ],
      ]
    );
    showToast({
      title: 'Barangay CSV Exported',
      message: 'All 20 Roxas barangays exported with live totals.',
      type: 'success',
    });
  };

  const handleExportCurrentTab = () => {
    setIsExportMenuOpen(false);
    const dateStamp = now.toISOString().slice(0, 10);
    if (activeTab === 'barangays') {
      handleExportBarangayCsv();
      return;
    }
    if (activeTab === 'skills') {
      downloadCsv(
        `PESO_Roxas_Skills_Gap_${dateStamp}.csv`,
        ['Skill / Competency', 'Demand (Vacancies)', 'Supply (Seekers)', 'Gap', 'Status', 'Action'],
        filteredSkills.map((r) => [r.skill, r.demand, r.supply, r.gap, r.statusLabel, r.actionPill])
      );
      showToast({ title: 'Skills Gap CSV Exported', message: 'Normalized live skills gap exported.', type: 'success' });
      return;
    }
    if (activeTab === 'registries' && registryTab === 'seekers') {
      setPiiPurposeModal(true);
      return;
    }
    handleExportBarangayCsv();
  };

  const handleConfirmPiiExport = () => {
    if (piiPurposeNote.trim().length < 5) return;
    const dateStamp = now.toISOString().slice(0, 10);
    downloadCsv(
      `PESO_Roxas_Seekers_Registry_${dateStamp}.csv`,
      ['Full Name', 'Source', 'Barangay', 'Education', 'Course / Track', 'Skills Count'],
      jobSeekers.map((s) => [
        `${s.firstName} ${s.lastName}`.trim().toUpperCase(),
        s.isWalkIn ? 'WALK-IN' : 'ONLINE',
        normalizeRoxasBarangay(s.barangay, s.address) || 'UNSPECIFIED',
        s.educationCategory || s.educationalAttainment || '—',
        (s.course || '—').toUpperCase(),
        (s.practicalSkills?.length || 0) + (s.technicalSkills?.length || 0),
      ])
    );
    setPiiPurposeModal(false);
    setPiiPurposeNote('');
    showToast({
      title: 'PII Registry Export Logged',
      message: 'Export purpose recorded and CSV downloaded.',
      type: 'success',
    });
  };

  // Filtered Registries (Tab 4)
  const regQuery = regSearch.trim().toLowerCase();
  const filteredRegSeekers = useMemo(
    () =>
      jobSeekers.filter((s) =>
        `${s.firstName} ${s.lastName} ${s.barangay || ''} ${s.course || ''}`
          .toLowerCase()
          .includes(regQuery)
      ),
    [jobSeekers, regQuery]
  );
  const filteredRegEmployers = useMemo(
    () =>
      employers.filter((e) =>
        `${e.companyName} ${e.industry || ''} ${e.representativeName || ''}`
          .toLowerCase()
          .includes(regQuery)
      ),
    [employers, regQuery]
  );
  const filteredRegVacancies = useMemo(
    () =>
      jobPosts.filter((j) =>
        `${j.title} ${j.companyName} ${j.location || ''}`.toLowerCase().includes(regQuery)
      ),
    [jobPosts, regQuery]
  );

  const chartBarangays = useMemo(() => {
    const sorted = [...barangayRows].sort((a, b) => b.registered - a.registered || a.barangay.localeCompare(b.barangay));
    return barangayChartMode === 'active'
      ? sorted.filter((r) => r.registered > 0 || r.vacancies > 0 || r.placed > 0)
      : sorted;
  }, [barangayRows, barangayChartMode]);

  const maxChartVal = Math.max(1, ...chartBarangays.map((r) => Math.max(r.registered, r.placed)));

  // Trend series for Overview AreaChart (last 6 months live buckets)
  const trendData = useMemo(() => {
    const months: { key: string; label: string; applications: number; referrals: number; hired: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      months.push({ key, label, applications: 0, referrals: 0, hired: 0 });
    }
    const map = new Map(months.map((m) => [m.key, m]));
    applications.forEach((a) => {
      const dt = new Date((a as any).appliedAt || (a as any).createdAt || '');
      if (Number.isNaN(dt.getTime())) return;
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const bucket = map.get(k);
      if (bucket) {
        bucket.applications++;
        if (a.status === 'hired') bucket.hired++;
      }
    });
    referralSlips.forEach((r) => {
      const dt = new Date(r.dateIssued || '');
      if (Number.isNaN(dt.getTime())) return;
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const bucket = map.get(k);
      if (bucket) bucket.referrals++;
    });
    return months;
  }, [applications, referralSlips]);

  const walkInSeekersCount = jobSeekers.filter((s) => Boolean(s.isWalkIn)).length;
  const onlineSeekersCount = jobSeekers.length - walkInSeekersCount;

  const top10SkillsChartData = useMemo(() => {
    const base =
      skillChartMode === 'deficits'
        ? [...skillRows].sort((a, b) => b.gap - a.gap || b.demand - a.demand)
        : [...skillRows].sort((a, b) => b.demand - a.demand || b.gap - a.gap);
    return base.slice(0, 10);
  }, [skillRows, skillChartMode]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-5">
      {/* Midnight Navy Municipal Header Banner (Zero Orange / Zero Provincial) */}
      <div className="bg-slate-900 text-white p-5 sm:p-6 rounded-2xl shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30">
            MUNICIPAL LABOR ANALYTICS
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            PESO Reports & Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Municipality of Roxas, Oriental Mindoro • Live data across all 20 barangays
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Dynamic Period Filter */}
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodKey)}
            aria-label="Report period"
            className="min-h-[42px] px-3.5 rounded-xl bg-slate-800 border border-white/15 text-xs font-semibold text-white outline-none focus:border-[#0B5FFF]"
          >
            <option value="quarter">This Quarter (Q{currentQuarter} {currentYear})</option>
            <option value="month">This Month</option>
            <option value="year">This Year ({currentYear})</option>
            <option value="all">All Time</option>
          </select>

          {/* Single Consolidated Export Dropdown (Head Admin Only) */}
          {isHeadAdmin && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsExportMenuOpen((v) => !v)}
                className="min-h-[42px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {isExportMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-xl py-1.5 z-30 text-xs text-slate-800 dark:text-slate-200">
                  <button
                    type="button"
                    onClick={handleExportCurrentTab}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
                    <span>Export Current Tab (CSV / Excel)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      handleExportBarangayCsv();
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-[#0B5FFF]" />
                    <span>Export Barangay Summary (CSV)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      setPdfPreviewMode('official');
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    <span>Print Official PDF Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      setPdfPreviewMode('tesda');
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#0B5FFF]" />
                    <span>Generate TESDA Deficit Brief (PDF)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4 Accurate Live KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Total Applications
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {applications.length}
          </p>
          <span className="text-xs text-slate-500">{interviews.length} interviews scheduled</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Hired & Placed
          </span>
          <p className="text-2xl font-black text-[#059669] dark:text-[#34D399] mt-1 tabular-nums">
            {hiredCount + hotsCount}
          </p>
          <span className="text-xs text-slate-500">
            {hotsCount} HOTS • {referralSlips.length} referrals issued
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Active Vacancies
          </span>
          <p className="text-2xl font-black text-[#0B5FFF] dark:text-blue-400 mt-1 tabular-nums">
            {activeVacanciesCount}
          </p>
          <span className="text-xs text-slate-500">{verifiedEmployersCount} verified employers</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Barangay Coverage
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {coveredBarangaysCount} / 20
          </p>
          <span className="text-xs text-slate-500">
            {coveredBarangaysCount} / 20 with seekers or vacancies • {jobSeekers.length} seekers
          </span>
        </div>
      </div>

      {/* 1 Unified White Card with 4 Single-Row Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-xs overflow-hidden">
        {/* Single-Row Tab Bar */}
        <div
          role="tablist"
          className="px-4 sm:px-6 border-b border-slate-200 dark:border-white/10 flex items-center gap-1 overflow-x-auto"
        >
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'skills', label: 'Skills Gap' },
              { id: 'barangays', label: 'Barangays (20)' },
              { id: 'registries', label: 'Registries' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[48px] px-4 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'border-[#0B5FFF] text-[#0B5FFF] dark:text-blue-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="p-4 sm:p-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Placement Activity Trend (Recharts AreaChart) */}
              <div className="space-y-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Placement Activity Trend ({periodLabel})
                </h2>
                <PlacementTrendChart data={trendData} />
              </div>

              {/* 2 Compact Side-by-Side Donut Charts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CompactDonutCard
                  title="Seeker Channel Mix"
                  slices={[
                    { name: 'Online Registered', value: onlineSeekersCount, color: CHART_COLORS.blue },
                    { name: 'Walk-In Bio-Data', value: walkInSeekersCount, color: CHART_COLORS.slate },
                  ]}
                />
                <CompactDonutCard
                  title="Education Breakdown"
                  slices={[
                    { name: 'College', value: barangayTotals.college, color: CHART_COLORS.navy },
                    { name: 'HS / SHS & OSY', value: barangayTotals.hsOsy, color: CHART_COLORS.blue },
                    { name: 'Unspecified', value: barangayTotals.unspecified, color: CHART_COLORS.muted },
                  ]}
                />
              </div>

              {/* Compact Recruitment Funnel */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Recruitment Funnel ({periodLabel})
                </h2>
                <div className="space-y-2.5">
                  {[
                    { label: 'Registered Seekers', count: jobSeekers.length, color: 'bg-[#0B5FFF]' },
                    { label: 'Applications Submitted', count: applications.length, color: 'bg-blue-500' },
                    { label: 'Interviews Scheduled', count: interviews.length, color: 'bg-indigo-500' },
                    { label: 'Referrals Issued', count: referralSlips.length, color: 'bg-sky-600' },
                    { label: 'Hired / HOTS', count: hiredCount + hotsCount, color: 'bg-[#059669]' },
                  ].map((stage) => {
                    const maxFunnel = Math.max(1, jobSeekers.length, applications.length);
                    const pct = Math.min(100, Math.round((stage.count / maxFunnel) * 100));
                    return (
                      <div key={stage.label} className="grid grid-cols-12 items-center gap-3 text-xs">
                        <span className="col-span-5 sm:col-span-3 font-semibold text-slate-700 dark:text-slate-300">
                          {stage.label}
                        </span>
                        <div className="col-span-5 sm:col-span-7 h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                          <div className={`h-full rounded-full ${stage.color}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="col-span-2 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                          {stage.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Referral & Placement Log */}
              <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Referral & Placement Log
                </h2>
                {referralSlips.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 dark:bg-white/[0.02] rounded-xl border border-slate-200 dark:border-white/10">
                    No referrals or placements recorded for this period yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-white/[0.03] text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-white/10">
                        <tr>
                          <th className="py-2.5 px-3">Ref No.</th>
                          <th className="py-2.5 px-3">Applicant</th>
                          <th className="py-2.5 px-3">Employer & Position</th>
                          <th className="py-2.5 px-3">Date Issued</th>
                          <th className="py-2.5 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                        {referralSlips.slice(0, 15).map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                              {r.referralNumber}
                            </td>
                            <td className="py-2.5 px-3 font-semibold uppercase text-slate-800 dark:text-slate-200">
                              {r.jobSeekerName}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                              {r.jobTitle} · {r.employerName}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">{formatSafeDate(r.dateIssued)}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 text-[#1D4ED8] dark:bg-blue-500/15 dark:text-blue-300">
                                {r.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="space-y-5">
              {/* Top 10 Skills Grouped Horizontal Bar Chart */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/40 dark:bg-white/[0.02] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Top 10 Skills: Vacancy Demand vs. Seeker Supply
                  </h2>
                  <div className="inline-flex bg-slate-100 dark:bg-white/[0.06] p-1 rounded-xl text-xs">
                    <button
                      type="button"
                      onClick={() => setSkillChartMode('deficits')}
                      className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                        skillChartMode === 'deficits'
                          ? 'bg-white dark:bg-[#2563EB] text-[#0B5FFF] dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Top Deficits
                    </button>
                    <button
                      type="button"
                      onClick={() => setSkillChartMode('demand')}
                      className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                        skillChartMode === 'demand'
                          ? 'bg-white dark:bg-[#2563EB] text-[#0B5FFF] dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Most In-Demand
                    </button>
                  </div>
                </div>
                <TopSkillsBarChart data={top10SkillsChartData} />
              </div>

              {/* Dynamic 1-Line Insight Callout (Strictly Live Data) */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-slate-300">
                {seekersWithNoSkills > 0 && seekersWithNoSkills >= Math.ceil(jobSeekers.length / 2) ? (
                  <span>
                    Not enough live seeker skill profiles yet ({seekersWithNoSkills} of {jobSeekers.length} seekers have 0 skills listed).
                  </span>
                ) : (
                  <span>
                    Live top skill deficits:{' '}
                    <strong>
                      {skillRows
                        .filter((r) => r.gap > 0)
                        .slice(0, 3)
                        .map((r) => `${r.skill} (+${r.gap})`)
                        .join(', ') || 'No active deficits'}
                    </strong>
                    .
                  </span>
                )}
              </div>

              {/* Search & Filter Toolbar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={skillSearch}
                    onChange={(e) => {
                      setSkillSearch(e.target.value);
                      setSkillPage(1);
                    }}
                    placeholder="Search normalized skill..."
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-[#0B5FFF]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'shortage', label: 'Shortage' },
                      { id: 'balanced', label: 'Balanced' },
                      { id: 'surplus', label: 'Available' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setSkillStatusFilter(f.id);
                        setSkillPage(1);
                      }}
                      className={`min-h-[36px] px-3 rounded-full text-xs font-semibold border cursor-pointer ${
                        skillStatusFilter === f.id
                          ? 'bg-blue-50 border-[#0B5FFF] text-[#0B5FFF] dark:bg-blue-500/15 dark:text-blue-300'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Normalized Skills Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-white/[0.03] text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-white/10">
                    <tr>
                      <th className="py-2.5 px-3">Skill / Competency</th>
                      <th className="py-2.5 px-3">Demand</th>
                      <th className="py-2.5 px-3">Supply</th>
                      <th className="py-2.5 px-3">Gap</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {paginatedSkills.map((row) => (
                      <tr key={row.skill}>
                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{row.skill}</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {pluralize(row.demand, 'vacancy', 'vacancies')}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {pluralize(row.supply, 'seeker', 'seekers')}
                        </td>
                        <td className="py-2.5 px-3 font-bold tabular-nums text-slate-900 dark:text-white">
                          {row.gap > 0 ? `+${row.gap}` : row.gap}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              row.statusKey === 'shortage'
                                ? 'bg-blue-50 text-[#1D4ED8] border border-blue-200'
                                : row.statusKey === 'balanced'
                                  ? 'bg-emerald-50 text-[#059669] border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {row.statusLabel}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                            {row.actionPill}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalSkillPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                  <span>
                    Page {skillPage} of {totalSkillPages} ({filteredSkills.length} normalized skills)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={skillPage <= 1}
                      onClick={() => setSkillPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={skillPage >= totalSkillPages}
                      onClick={() => setSkillPage((p) => Math.min(totalSkillPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'barangays' && (
            <div className="space-y-6">
              {/* Horizontal Bar Chart (Electric Blue + Emerald, Zero Orange) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <BarChart3 className="w-4 h-4 text-[#0B5FFF]" />
                      Barangay Distribution
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#0B5FFF]" /> Registered Seekers
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" /> Placed Workers
                    </span>
                  </div>
                  <div className="inline-flex bg-slate-100 dark:bg-white/[0.06] p-1 rounded-xl text-xs">
                    <button
                      type="button"
                      onClick={() => setBarangayChartMode('active')}
                      className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                        barangayChartMode === 'active'
                          ? 'bg-white dark:bg-[#2563EB] text-[#0B5FFF] dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Active Barangays
                    </button>
                    <button
                      type="button"
                      onClick={() => setBarangayChartMode('all')}
                      className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                        barangayChartMode === 'all'
                          ? 'bg-white dark:bg-[#2563EB] text-[#0B5FFF] dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      All 20 Barangays
                    </button>
                  </div>
                </div>

                {chartBarangays.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No barangay seeker records yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {chartBarangays.map((r) => (
                      <div key={r.barangay} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <span className="col-span-4 sm:col-span-3 font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {r.barangay}
                        </span>
                        <div className="col-span-6 sm:col-span-7 space-y-1">
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#0B5FFF]"
                              style={{ width: `${Math.round((r.registered / maxChartVal) * 100)}%` }}
                            />
                          </div>
                          {r.placed > 0 && (
                            <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#059669]"
                                style={{ width: `${Math.round((r.placed / maxChartVal) * 100)}%` }}
                              />
                            </div>
                          )}
                        </div>
                        <span className="col-span-2 text-right font-bold tabular-nums text-slate-800 dark:text-slate-200">
                          {r.registered} / {r.placed}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* All 20 Official Roxas Barangays Table with Totals Footer */}
              <div className="overflow-x-auto border border-slate-200 dark:border-white/10 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-white/[0.03] text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-white/10 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3">Barangay</th>
                      <th className="py-2.5 px-3 text-center">Registered Pool</th>
                      <th className="py-2.5 px-3 text-center">College</th>
                      <th className="py-2.5 px-3 text-center">HS / SHS & OSY</th>
                      <th className="py-2.5 px-3 text-center">Unspecified</th>
                      <th className="py-2.5 px-3 text-center">Active Vacancies</th>
                      <th className="py-2.5 px-3 text-center">Placed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {barangayRows.map((r) => (
                      <tr key={r.barangay} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{r.barangay}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-[#0B5FFF] dark:text-blue-400 tabular-nums">
                          {r.registered}
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums text-slate-600 dark:text-slate-300">{r.college}</td>
                        <td className="py-2.5 px-3 text-center tabular-nums text-slate-600 dark:text-slate-300">{r.hsOsy}</td>
                        <td className="py-2.5 px-3 text-center tabular-nums text-slate-500">{r.unspecified}</td>
                        <td className="py-2.5 px-3 text-center tabular-nums text-slate-700 dark:text-slate-200">{r.vacancies}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                          {r.placed}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-100/80 dark:bg-white/[0.05] font-bold text-slate-900 dark:text-white border-t border-slate-200 dark:border-white/10">
                    <tr>
                      <td className="py-2.5 px-3">Total (20 Barangays)</td>
                      <td className="py-2.5 px-3 text-center tabular-nums">{barangayTotals.registered}</td>
                      <td className="py-2.5 px-3 text-center tabular-nums">{barangayTotals.college}</td>
                      <td className="py-2.5 px-3 text-center tabular-nums">{barangayTotals.hsOsy}</td>
                      <td className="py-2.5 px-3 text-center tabular-nums">{barangayTotals.unspecified}</td>
                      <td className="py-2.5 px-3 text-center tabular-nums">{barangayTotals.vacancies}</td>
                      <td className="py-2.5 px-3 text-center tabular-nums">{barangayTotals.placed}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'registries' && (
            <div className="space-y-4">
              {/* 3-Option Segmented Switcher + Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex bg-slate-100 dark:bg-white/[0.06] p-1 rounded-xl text-xs">
                  {(
                    [
                      { id: 'seekers', label: `Seekers (${jobSeekers.length})` },
                      { id: 'employers', label: `Employers (${employers.length})` },
                      { id: 'vacancies', label: `Vacancies (${jobPosts.length})` },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        setRegistryTab(sub.id);
                        setRegPage(1);
                      }}
                      className={`min-h-[36px] px-3.5 rounded-lg font-bold cursor-pointer ${
                        registryTab === sub.id
                          ? 'bg-white dark:bg-[#2563EB] text-[#0B5FFF] dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 max-w-xs">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={regSearch}
                    onChange={(e) => {
                      setRegSearch(e.target.value);
                      setRegPage(1);
                    }}
                    placeholder={`Search ${registryTab}...`}
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-[#0B5FFF]"
                  />
                </div>
              </div>

              {/* Seekers Registry */}
              {registryTab === 'seekers' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-white/[0.03] text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-white/10">
                      <tr>
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3">Source</th>
                        <th className="py-2.5 px-3">Barangay</th>
                        <th className="py-2.5 px-3">Education</th>
                        <th className="py-2.5 px-3">Skills</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {filteredRegSeekers.slice((regPage - 1) * PAGE_SIZE, regPage * PAGE_SIZE).map((s) => {
                        const skillCount = (s.practicalSkills?.length || 0) + (s.technicalSkills?.length || 0);
                        return (
                          <tr key={s.id}>
                            <td className="py-2.5 px-3 font-bold uppercase text-slate-900 dark:text-white">
                              {s.firstName} {s.lastName}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-[10px] font-bold">
                                {s.isWalkIn ? 'WALK-IN' : 'ONLINE'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                              {normalizeRoxasBarangay(s.barangay, s.address) || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                              {s.educationCategory || s.educationalAttainment || '—'}
                            </td>
                            <td className="py-2.5 px-3">
                              {skillCount === 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">
                                  0 Skills Listed
                                </span>
                              ) : (
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{skillCount}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Employers Registry */}
              {registryTab === 'employers' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-white/[0.03] text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-white/10">
                      <tr>
                        <th className="py-2.5 px-3">Company</th>
                        <th className="py-2.5 px-3">Industry</th>
                        <th className="py-2.5 px-3">Representative</th>
                        <th className="py-2.5 px-3 text-center">Active Vacancies</th>
                        <th className="py-2.5 px-3">Permit Valid Until</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {filteredRegEmployers.slice((regPage - 1) * PAGE_SIZE, regPage * PAGE_SIZE).map((emp) => (
                        <tr key={emp.id}>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <EmployerLogoFrame logoUrl={emp.logoUrl} companyName={emp.companyName} size="sm" />
                              <span className="font-bold text-slate-900 dark:text-white uppercase">
                                {emp.companyName}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{emp.industry || '—'}</td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            {emp.representativeName || emp.authorizedBranchManager || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold tabular-nums text-slate-800 dark:text-slate-200">
                            {jobPosts.filter((j) => j.employerId === emp.id && j.status === 'active').length}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">
                            {formatSafeDate(emp.verificationExpiresAt)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                emp.status === 'verified'
                                  ? 'bg-emerald-50 text-[#059669]'
                                  : 'bg-blue-50 text-[#1D4ED8]'
                              }`}
                            >
                              {emp.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Vacancies Registry (Zero 1/1/1970 Dates) */}
              {registryTab === 'vacancies' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-white/[0.03] text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-white/10">
                      <tr>
                        <th className="py-2.5 px-3">Position Title</th>
                        <th className="py-2.5 px-3">Employer</th>
                        <th className="py-2.5 px-3">Barangay</th>
                        <th className="py-2.5 px-3 text-center">Slots</th>
                        <th className="py-2.5 px-3">Posted Date</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {filteredRegVacancies.slice((regPage - 1) * PAGE_SIZE, regPage * PAGE_SIZE).map((job) => {
                        const emp = employers.find((e) => e.id === job.employerId);
                        return (
                          <tr key={job.id}>
                            <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white uppercase">
                              {job.title}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2">
                                <EmployerLogoFrame
                                  logoUrl={emp?.logoUrl}
                                  companyName={job.companyName}
                                  size="sm"
                                />
                                <span className="font-semibold text-slate-700 dark:text-slate-200 uppercase">
                                  {job.companyName}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                              {normalizeRoxasBarangay((job as any).barangay, job.location) || 'Roxas'}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                              {job.vacanciesCount || 1}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">
                              {formatSafeDate((job as any).postedAt || (job as any).createdAt)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-[#059669]">
                                {job.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Official PDF / Draft TESDA Brief Preview Modal (Municipality of Roxas Letterhead) */}
      {pdfPreviewMode && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
          onClick={() => setPdfPreviewMode(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white text-slate-900 w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto print:shadow-none print:border-none"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-sm font-bold text-slate-900">
                {pdfPreviewMode === 'tesda'
                  ? 'Draft TESDA Skills Deficit Brief (Live Data)'
                  : 'Official Municipal PESO Report Preview'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#0B5FFF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPdfPreviewMode(null)}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 text-xs">
              <div className="text-center border-b border-slate-400 pb-4 space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  Republic of the Philippines • Province of Oriental Mindoro
                </p>
                <h2 className="text-base font-bold uppercase text-slate-900">
                  Municipality of Roxas, Oriental Mindoro
                </h2>
                <p className="text-xs font-bold uppercase tracking-widest text-slate-800">
                  Municipal Public Employment Service Office (PESO)
                </p>
                <p className="text-[10px] text-slate-500">
                  2nd Floor, Roxas Municipal Hall, National Highway, Roxas, Oriental Mindoro
                </p>
              </div>

              <div className="flex justify-between text-[11px]">
                <div>
                  <p className="font-bold uppercase text-slate-900">
                    {pdfPreviewMode === 'tesda'
                      ? 'DRAFT FOR PESO REVIEW — Live Skills Deficit Brief'
                      : `Municipal Labor Market Report (${periodLabel})`}
                  </p>
                  <p className="text-slate-500">
                    Reference: PESO-RXS-{currentYear}-Q{currentQuarter}-001
                  </p>
                </div>
                <div className="text-right">
                  <p>
                    <strong>Date Generated:</strong> {formatReadableDate(now)}
                  </p>
                  <p>
                    <strong>Barangay Coverage:</strong> {coveredBarangaysCount} / 20 Barangays
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-bold uppercase text-slate-800">
                  Top 5 of {skillRows.filter((r) => r.gap > 0).length} Skills with Deficit
                </p>
                <table className="w-full text-left border border-slate-200">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Skill</th>
                      <th className="py-2 px-3">Demand</th>
                      <th className="py-2 px-3">Supply</th>
                      <th className="py-2 px-3">Deficit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {skillRows
                      .filter((r) => r.gap > 0)
                      .slice(0, 5)
                      .map((r) => (
                        <tr key={r.skill}>
                          <td className="py-2 px-3 font-semibold">{r.skill}</td>
                          <td className="py-2 px-3">{r.demand}</td>
                          <td className="py-2 px-3">{r.supply}</td>
                          <td className="py-2 px-3 font-bold">+{r.gap}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-8 pt-8">
                <div>
                  <p className="text-[10px] uppercase text-slate-500 mb-6">Prepared by:</p>
                  <div className="border-t border-slate-400 pt-1">
                    <p className="font-bold text-slate-900">{officerName}</p>
                    <p className="text-[11px] text-slate-600">{officerRoleTitle}</p>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-500 mb-6">Approved by:</p>
                  <div className="border-t border-slate-400 pt-1">
                    <p className="font-bold text-slate-900">Municipal PESO Manager / Head</p>
                    <p className="text-[11px] text-slate-600">Municipality of Roxas, Oriental Mindoro</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PII Export Purpose Modal (RA 10173 Audit Guardrail) */}
      {piiPurposeModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setPiiPurposeModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 p-5 max-w-md w-full space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Log Purpose for PII Export (RA 10173)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Exporting individual job seeker records requires a short official purpose note logged to PESO audit records.
            </p>
            <input
              type="text"
              value={piiPurposeNote}
              onChange={(e) => setPiiPurposeNote(e.target.value)}
              placeholder="e.g. Q4 Municipal PESO quarterly accomplishment report"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-[#0B5FFF]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPiiPurposeModal(false)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={piiPurposeNote.trim().length < 5}
                onClick={handleConfirmPiiExport}
                className="min-h-[40px] px-4 rounded-xl bg-[#0B5FFF] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                Log & Download CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
