import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  FileText,
  FolderKanban,
  GraduationCap,
  HeartHandshake,
  Layers,
  Loader2,
  Plus,
  Save,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import {
  BioPersonalSection,
  BioPersonalSectionProps,
} from './sections/BioPersonalSection';
import { EducationSection } from './sections/EducationSection';
import { ExperienceSection } from './sections/ExperienceSection';
import { SkillsSection } from './sections/SkillsSection';
import { CertificationsSection } from './sections/CertificationsSection';
import { ResumesSection } from './sections/ResumesSection';
import { CourseAutocompleteInput } from '../../../components/common/CourseAutocompleteInput';
import { supabase } from '../../../lib/supabase';

export type PersonalTabType =
  | 'personal'
  | 'about'
  | 'experience'
  | 'education'
  | 'projects'
  | 'certifications'
  | 'volunteer'
  | 'awards'
  | 'skills'
  | 'resumes';

export interface SeekerPersonalInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  seekerId?: string;
  activeTab?: PersonalTabType;
  onTabChange?: (tab: PersonalTabType) => void;
  saveSuccessMsg?: string;

  // Bio Props
  bioProps: BioPersonalSectionProps;

  // Education Props
  educationList: any[];
  onOpenAddEdu: () => void;
  onOpenEditEdu: (record: any) => void;
  onDeleteEdu: (id: string) => void;

  // Experience Props
  experienceList: any[];
  onOpenAddExp: () => void;
  onOpenEditExp: (record: any) => void;
  onDeleteExp: (id: string) => void;

  // Skills Props
  technicalSkills?: string[];
  softSkills?: string[];
  onAddTechnicalSkill: (skill: string) => void;
  onRemoveTechnicalSkill: (skill: string) => void;
  onRemoveSoftSkill: (skill: string) => void;

  // Certifications Props
  certificationsList: any[];
  onOpenAddCert: () => void;
  onOpenEditCert: (record: any) => void;
  onPreviewProof: (proof: { name: string; url: string; issuer: string; date?: string }) => void;

  // Resumes Props
  resumesList: any[];
  activeResumeId?: string;
  onOpenResumeBuilder: () => void;
  onOpenUploadCV: () => void;
  onOpenAtsAudit: (resume: any) => void;
  onSetActiveResume: (resumeId: string) => void;
}

export const SeekerPersonalInfoModal: React.FC<SeekerPersonalInfoModalProps> = ({
  isOpen,
  onClose,
  seekerId,
  activeTab: externalTab,
  onTabChange,
  saveSuccessMsg,
  bioProps,
  educationList,
  onOpenAddEdu,
  onOpenEditEdu,
  onDeleteEdu,
  experienceList,
  onOpenAddExp,
  onOpenEditExp,
  onDeleteExp,
  technicalSkills,
  softSkills,
  onAddTechnicalSkill,
  onRemoveTechnicalSkill,
  onRemoveSoftSkill,
  certificationsList,
  onOpenAddCert,
  onOpenEditCert,
  onPreviewProof,
  resumesList,
  activeResumeId,
  onOpenResumeBuilder,
  onOpenUploadCV,
  onOpenAtsAudit,
  onSetActiveResume,
}) => {
  const [internalTab, setInternalTab] = useState<PersonalTabType>('personal');
  const activeTab = externalTab || internalTab;

  // Extended JSONB sections (Projects, Volunteer Experience, Awards)
  const [projects, setProjects] = useState<any[]>([]);
  const [volunteerList, setVolunteerList] = useState<any[]>([]);
  const [awards, setAwards] = useState<any[]>([]);
  const [savingExtra, setSavingExtra] = useState(false);
  const [extraStatusMsg, setExtraStatusMsg] = useState('');

  // Quick-add form states
  const [projForm, setProjForm] = useState({ name: '', role: '', from: '', to: '', current: false, url: '', description: '' });
  const [volForm, setVolForm] = useState({ title: '', organization: '', role: '', from: '', to: '', current: false, website: '', description: '' });
  const [awardForm, setAwardForm] = useState({ title: '', organization: '', dateAwarded: '', description: '' });

  useEffect(() => {
    if (!isOpen || !seekerId) return;
    let active = true;
    supabase
      .from('seeker_profiles')
      .select('projects, volunteer_experience, awards')
      .eq('id', seekerId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        if (Array.isArray(data.projects)) setProjects(data.projects);
        if (Array.isArray(data.volunteer_experience)) setVolunteerList(data.volunteer_experience);
        if (Array.isArray(data.awards)) setAwards(data.awards);
      });
    return () => {
      active = false;
    };
  }, [isOpen, seekerId]);

  const persistExtendedSection = async (
    column: 'projects' | 'volunteer_experience' | 'awards',
    nextArray: any[],
    label: string
  ) => {
    if (!seekerId) return;
    setSavingExtra(true);
    setExtraStatusMsg('');
    try {
      await supabase
        .from('seeker_profiles')
        .update({ [column]: nextArray, updated_at: new Date().toISOString() })
        .eq('id', seekerId);
      setExtraStatusMsg(`${label} saved.`);
      setTimeout(() => setExtraStatusMsg(''), 2500);
    } finally {
      setSavingExtra(false);
    }
  };

  const handleTabClick = (tab: PersonalTabType) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  if (!isOpen) return null;

  // Completion calculation across all 10 sections
  const hasContact = Boolean(bioProps.firstName?.trim() && bioProps.lastName?.trim() && bioProps.contactNumber?.trim());
  const hasAbout = Boolean(bioProps.primaryDegree?.trim() || bioProps.bio?.trim());
  const hasExp = (experienceList?.length || 0) > 0;
  const hasEdu = (educationList?.length || 0) > 0;
  const hasProjects = projects.length > 0;
  const hasCerts = (certificationsList?.length || 0) > 0;
  const hasVol = volunteerList.length > 0;
  const hasAwards = awards.length > 0;
  const hasSkills = ((technicalSkills?.length || 0) + (softSkills?.length || 0)) > 0;
  const hasResumes = (resumesList?.length || 0) > 0;

  const completedCount = [
    hasContact,
    hasAbout,
    hasExp,
    hasEdu,
    hasProjects,
    hasCerts,
    hasVol,
    hasAwards,
    hasSkills,
    hasResumes,
  ].filter(Boolean).length;

  const tabs: Array<{
    id: PersonalTabType;
    label: string;
    icon: React.ReactNode;
    count?: number;
    completed?: boolean;
  }> = [
    { id: 'personal', label: 'Contact Info', icon: <User className="w-3.5 h-3.5" />, completed: hasContact },
    { id: 'about', label: 'About Me', icon: <FileText className="w-3.5 h-3.5" />, completed: hasAbout },
    { id: 'experience', label: 'Experience', icon: <Briefcase className="w-3.5 h-3.5" />, count: experienceList?.length || 0 },
    { id: 'education', label: 'Education', icon: <GraduationCap className="w-3.5 h-3.5" />, count: educationList?.length || 0 },
    { id: 'projects', label: 'Projects', icon: <FolderKanban className="w-3.5 h-3.5" />, count: projects.length },
    { id: 'certifications', label: 'Certificates & Licenses', icon: <Award className="w-3.5 h-3.5" />, count: certificationsList?.length || 0 },
    { id: 'volunteer', label: 'Volunteer Experience', icon: <HeartHandshake className="w-3.5 h-3.5" />, count: volunteerList.length },
    { id: 'awards', label: 'Awards & Achievements', icon: <Trophy className="w-3.5 h-3.5" />, count: awards.length },
    { id: 'skills', label: 'Skills', icon: <Layers className="w-3.5 h-3.5" />, completed: hasSkills },
    { id: 'resumes', label: 'Resume / CV', icon: <FileText className="w-3.5 h-3.5" />, count: resumesList?.length || 0 },
  ];

  return (
    <div className="max-w-5xl mx-auto pb-24 space-y-4">
      {/* In-Page Header Row */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Profile</span>
            </button>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
              Manage Profile
            </h1>
          </div>

          <span className="px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-[#1D4ED8] dark:text-blue-300 text-xs font-bold tabular-nums shrink-0">
            {completedCount}/10 Complete
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#0B5FFF] dark:bg-[#2563EB] transition-all duration-300"
            style={{ width: `${(completedCount / 10) * 100}%` }}
          />
        </div>
      </div>

      {/* Horizontal Scrollable Pill Tab Strip (All 10 Sections) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                isActive
                  ? 'bg-[#0B5FFF] dark:bg-[#2563EB] text-[#FFFFFF] border-[#0B5FFF] dark:border-[#2563EB] shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {tab.icon}
              <span>
                {tab.label}
                {typeof tab.count === 'number' ? ` (${tab.count})` : ''}
              </span>
              {tab.completed && !isActive && (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main White Rounded Form Card */}
      <div className="bg-white dark:bg-slate-900 w-full rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-xs p-5 sm:p-6 space-y-6">
        {(saveSuccessMsg || extraStatusMsg) && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{saveSuccessMsg || extraStatusMsg}</span>
          </div>
        )}

        {activeTab === 'personal' && <BioPersonalSection {...bioProps} />}

        {activeTab === 'about' && (
          <form onSubmit={bioProps.onSavePersonalInfo} className="space-y-5">
            <div>
              <CourseAutocompleteInput
                label="Professional Degree / Headline"
                value={bioProps.primaryDegree}
                onChange={bioProps.setPrimaryDegree}
                placeholder="E.G. BACHELOR OF SCIENCE IN COMPUTER SCIENCE"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Professional Summary &amp; Bio
                </label>
                <span className="text-xs text-slate-400 tabular-nums">
                  {(bioProps.bio || '').length}/1000
                </span>
              </div>
              <textarea
                rows={5}
                maxLength={1000}
                value={bioProps.bio}
                onChange={(e) => bioProps.setBio(e.target.value.toUpperCase())}
                placeholder="WRITE A BRIEF SUMMARY OF YOUR EXPERIENCE, STRENGTHS, AND CAREER GOALS..."
                className="w-full p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/15 focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none text-base text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Save className="w-4 h-4" />
                Save About Me
              </button>
            </div>
          </form>
        )}

        {activeTab === 'experience' && (
          <ExperienceSection
            experienceList={experienceList}
            onOpenAddExp={onOpenAddExp}
            onOpenEditExp={onOpenEditExp}
            onDeleteExp={onDeleteExp}
          />
        )}

        {activeTab === 'education' && (
          <EducationSection
            educationList={educationList}
            onOpenAddEdu={onOpenAddEdu}
            onOpenEditEdu={onOpenEditEdu}
            onDeleteEdu={onDeleteEdu}
          />
        )}

        {activeTab === 'projects' && (
          <div className="space-y-5">
            {projects.length > 0 && (
              <div className="space-y-2.5">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{p.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {p.role} {p.from ? `· ${p.from}${p.current ? ' – Present' : p.to ? ` – ${p.to}` : ''}` : ''}
                      </p>
                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#0B5FFF] hover:underline break-all"
                        >
                          {p.url}
                        </a>
                      )}
                      {p.description && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{p.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = projects.filter((x) => x.id !== p.id);
                        setProjects(next);
                        persistExtendedSection('projects', next, 'Projects');
                      }}
                      className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-rose-600 flex items-center justify-center"
                      aria-label="Delete project"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">+ Add Project</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="PROJECT NAME *"
                  value={projForm.name}
                  onChange={(e) => setProjForm({ ...projForm, name: e.target.value.toUpperCase() })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="ROLE (E.G. LEAD DEVELOPER)"
                  value={projForm.role}
                  onChange={(e) => setProjForm({ ...projForm, role: e.target.value.toUpperCase() })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="FROM (E.G. 2024)"
                  value={projForm.from}
                  onChange={(e) => setProjForm({ ...projForm, from: e.target.value })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                <input
                  type="url"
                  placeholder="Live Project URL (optional)"
                  value={projForm.url}
                  onChange={(e) => setProjForm({ ...projForm, url: e.target.value })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
              </div>
              <textarea
                rows={2}
                placeholder="DESCRIPTION (OPTIONAL)"
                value={projForm.description}
                onChange={(e) => setProjForm({ ...projForm, description: e.target.value.toUpperCase() })}
                className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!projForm.name.trim() || savingExtra}
                  onClick={() => {
                    const next = [...projects, { id: `proj-${Date.now()}`, ...projForm }];
                    setProjects(next);
                    setProjForm({ name: '', role: '', from: '', to: '', current: false, url: '', description: '' });
                    persistExtendedSection('projects', next, 'Projects');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-45 text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savingExtra ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Save Project
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'certifications' && (
          <CertificationsSection
            certificationsList={certificationsList}
            onOpenAddCert={onOpenAddCert}
            onOpenEditCert={onOpenEditCert}
            onPreviewProof={onPreviewProof}
          />
        )}

        {activeTab === 'volunteer' && (
          <div className="space-y-5">
            {volunteerList.length > 0 && (
              <div className="space-y-2.5">
                {volunteerList.map((v) => (
                  <div
                    key={v.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{v.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {v.organization} {v.role ? `· ${v.role}` : ''}
                      </p>
                      {v.description && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{v.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = volunteerList.filter((x) => x.id !== v.id);
                        setVolunteerList(next);
                        persistExtendedSection('volunteer_experience', next, 'Volunteer Experience');
                      }}
                      className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-rose-600 flex items-center justify-center"
                      aria-label="Delete volunteer experience"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">+ Add Volunteer Experience</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="TITLE *"
                  value={volForm.title}
                  onChange={(e) => setVolForm({ ...volForm, title: e.target.value.toUpperCase() })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="ORGANIZATION *"
                  value={volForm.organization}
                  onChange={(e) => setVolForm({ ...volForm, organization: e.target.value.toUpperCase() })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="ROLE (OPTIONAL)"
                  value={volForm.role}
                  onChange={(e) => setVolForm({ ...volForm, role: e.target.value.toUpperCase() })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                <input
                  type="url"
                  placeholder="Organization Website (optional)"
                  value={volForm.website}
                  onChange={(e) => setVolForm({ ...volForm, website: e.target.value })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
              </div>
              <textarea
                rows={2}
                placeholder="DESCRIPTION (OPTIONAL)"
                value={volForm.description}
                onChange={(e) => setVolForm({ ...volForm, description: e.target.value.toUpperCase() })}
                className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!volForm.title.trim() || !volForm.organization.trim() || savingExtra}
                  onClick={() => {
                    const next = [...volunteerList, { id: `vol-${Date.now()}`, ...volForm }];
                    setVolunteerList(next);
                    setVolForm({ title: '', organization: '', role: '', from: '', to: '', current: false, website: '', description: '' });
                    persistExtendedSection('volunteer_experience', next, 'Volunteer Experience');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-45 text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savingExtra ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Save Volunteer Experience
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'awards' && (
          <div className="space-y-5">
            {awards.length > 0 && (
              <div className="space-y-2.5">
                {awards.map((a) => (
                  <div
                    key={a.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{a.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {a.organization} {a.dateAwarded ? `· ${a.dateAwarded}` : ''}
                      </p>
                      {a.description && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{a.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = awards.filter((x) => x.id !== a.id);
                        setAwards(next);
                        persistExtendedSection('awards', next, 'Awards & Achievements');
                      }}
                      className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-rose-600 flex items-center justify-center"
                      aria-label="Delete award"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">+ Add Award / Achievement</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="AWARD TITLE *"
                  value={awardForm.title}
                  onChange={(e) => setAwardForm({ ...awardForm, title: e.target.value.toUpperCase() })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="ORGANIZATION *"
                  value={awardForm.organization}
                  onChange={(e) => setAwardForm({ ...awardForm, organization: e.target.value.toUpperCase() })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="DATE AWARDED (E.G. 2025)"
                  value={awardForm.dateAwarded}
                  onChange={(e) => setAwardForm({ ...awardForm, dateAwarded: e.target.value })}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
              </div>
              <textarea
                rows={2}
                placeholder="DESCRIPTION (OPTIONAL)"
                value={awardForm.description}
                onChange={(e) => setAwardForm({ ...awardForm, description: e.target.value.toUpperCase() })}
                className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!awardForm.title.trim() || !awardForm.organization.trim() || savingExtra}
                  onClick={() => {
                    const next = [...awards, { id: `award-${Date.now()}`, ...awardForm }];
                    setAwards(next);
                    setAwardForm({ title: '', organization: '', dateAwarded: '', description: '' });
                    persistExtendedSection('awards', next, 'Awards & Achievements');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-45 text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savingExtra ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Save Award
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'skills' && (
          <SkillsSection
            technicalSkills={technicalSkills}
            softSkills={softSkills}
            onAddTechnicalSkill={onAddTechnicalSkill}
            onRemoveTechnicalSkill={onRemoveTechnicalSkill}
            onRemoveSoftSkill={onRemoveSoftSkill}
          />
        )}

        {activeTab === 'resumes' && (
          <ResumesSection
            resumesList={resumesList}
            activeResumeId={activeResumeId}
            onOpenResumeBuilder={onOpenResumeBuilder}
            onOpenUploadCV={onOpenUploadCV}
            onOpenAtsAudit={onOpenAtsAudit}
            onSetActiveResume={onSetActiveResume}
          />
        )}
      </div>
    </div>
  );
};
