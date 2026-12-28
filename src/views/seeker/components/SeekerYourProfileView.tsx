import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Edit2,
  Plus,
  Mail,
  User,
  Briefcase,
  GraduationCap,
  FolderGit2,
  Award,
  HeartHandshake,
  Trophy,
  Wrench,
  FileText,
  CheckCircle2,
  Trash2,
  X,
  Loader2,
  Sparkles,
  FileCheck2,
  Upload,
} from 'lucide-react';
import { JobSeekerProfile } from '../../../types';
import { supabase } from '../../../lib/supabase';

export interface SeekerProjectItem {
  id: string;
  name: string;
  role: string;
  from: string;
  to: string;
  current?: boolean;
  url?: string;
  description?: string;
}

export interface SeekerVolunteerItem {
  id: string;
  title: string;
  organization: string;
  role?: string;
  from: string;
  to: string;
  current?: boolean;
  description?: string;
  website?: string;
}

export interface SeekerAwardItem {
  id: string;
  title: string;
  organization: string;
  dateAwarded: string;
  description?: string;
}

interface SeekerYourProfileViewProps {
  profile: JobSeekerProfile;
  onBack: () => void;
  onEditContact: () => void;
  onEditAbout: () => void;
  onAddExperience: () => void;
  onAddEducation: () => void;
  onAddCertificate: () => void;
  onEditSkills: () => void;
  onUploadResume: () => void;
  onOpenResumeBuilder: () => void;
  onOpenAtsCheck: () => void;
}

export const SeekerYourProfileView: React.FC<SeekerYourProfileViewProps> = ({
  profile,
  onBack,
  onEditContact,
  onEditAbout,
  onAddExperience,
  onAddEducation,
  onAddCertificate,
  onEditSkills,
  onUploadResume,
  onOpenResumeBuilder,
  onOpenAtsCheck,
}) => {
  const [projects, setProjects] = useState<SeekerProjectItem[]>([]);
  const [volunteers, setVolunteers] = useState<SeekerVolunteerItem[]>([]);
  const [awards, setAwards] = useState<SeekerAwardItem[]>([]);
  const [savingExtra, setSavingExtra] = useState(false);

  // Simple sub-modal for Projects / Volunteer / Awards
  const [activeEditor, setActiveEditor] = useState<'projects' | 'volunteer' | 'awards' | null>(null);
  const [fieldTitle, setFieldTitle] = useState('');
  const [fieldOrg, setFieldOrg] = useState('');
  const [fieldRole, setFieldRole] = useState('');
  const [fieldFrom, setFieldFrom] = useState('');
  const [fieldTo, setFieldTo] = useState('');
  const [fieldUrl, setFieldUrl] = useState('');
  const [fieldDesc, setFieldDesc] = useState('');

  useEffect(() => {
    let active = true;
    supabase
      .from('seeker_profiles')
      .select('projects, volunteer_experience, awards')
      .eq('id', profile.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        if (Array.isArray(data.projects)) setProjects(data.projects as SeekerProjectItem[]);
        if (Array.isArray(data.volunteer_experience))
          setVolunteers(data.volunteer_experience as SeekerVolunteerItem[]);
        if (Array.isArray(data.awards)) setAwards(data.awards as SeekerAwardItem[]);
      });
    return () => {
      active = false;
    };
  }, [profile.id]);

  const resetEditor = () => {
    setFieldTitle('');
    setFieldOrg('');
    setFieldRole('');
    setFieldFrom('');
    setFieldTo('');
    setFieldUrl('');
    setFieldDesc('');
    setActiveEditor(null);
  };

  const persistExtraColumn = async (
    column: 'projects' | 'volunteer_experience' | 'awards',
    nextList: any[]
  ) => {
    setSavingExtra(true);
    try {
      await supabase
        .from('seeker_profiles')
        .update({ [column]: nextList, updated_at: new Date().toISOString() })
        .eq('id', profile.id);
    } finally {
      setSavingExtra(false);
    }
  };

  const handleSaveExtra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldTitle.trim()) return;
    if (activeEditor === 'projects') {
      const next: SeekerProjectItem[] = [
        ...projects,
        {
          id: `proj-${Date.now()}`,
          name: fieldTitle.trim().toUpperCase(),
          role: fieldRole.trim().toUpperCase(),
          from: fieldFrom.trim(),
          to: fieldTo.trim(),
          url: fieldUrl.trim(),
          description: fieldDesc.trim().toUpperCase(),
        },
      ];
      setProjects(next);
      await persistExtraColumn('projects', next);
    } else if (activeEditor === 'volunteer') {
      const next: SeekerVolunteerItem[] = [
        ...volunteers,
        {
          id: `vol-${Date.now()}`,
          title: fieldTitle.trim().toUpperCase(),
          organization: fieldOrg.trim().toUpperCase(),
          role: fieldRole.trim().toUpperCase(),
          from: fieldFrom.trim(),
          to: fieldTo.trim(),
          website: fieldUrl.trim(),
          description: fieldDesc.trim().toUpperCase(),
        },
      ];
      setVolunteers(next);
      await persistExtraColumn('volunteer_experience', next);
    } else if (activeEditor === 'awards') {
      const next: SeekerAwardItem[] = [
        ...awards,
        {
          id: `awd-${Date.now()}`,
          title: fieldTitle.trim().toUpperCase(),
          organization: fieldOrg.trim().toUpperCase(),
          dateAwarded: fieldFrom.trim(),
          description: fieldDesc.trim().toUpperCase(),
        },
      ];
      setAwards(next);
      await persistExtraColumn('awards', next);
    }
    resetEditor();
  };

  const handleRemoveExtra = async (
    column: 'projects' | 'volunteer_experience' | 'awards',
    id: string
  ) => {
    if (column === 'projects') {
      const next = projects.filter((p) => p.id !== id);
      setProjects(next);
      await persistExtraColumn('projects', next);
    } else if (column === 'volunteer_experience') {
      const next = volunteers.filter((v) => v.id !== id);
      setVolunteers(next);
      await persistExtraColumn('volunteer_experience', next);
    } else {
      const next = awards.filter((a) => a.id !== id);
      setAwards(next);
      await persistExtraColumn('awards', next);
    }
  };

  const allSkills = Array.from(
    new Set([
      ...(profile.technicalSkills || []),
      ...(profile.tradeSkills || []),
      ...(profile.administrativeSkills || []),
      ...(profile.serviceHospitalitySkills || []),
      ...(profile.salesCustomerSkills || []),
      ...(profile.itCreativeSkills || []),
      ...(profile.softSkills || []),
    ])
  ).filter(Boolean);

  const hasContact = Boolean(profile.contactNumber || profile.address || profile.barangay);
  const hasAbout = Boolean(profile.professionalSummary && profile.professionalSummary.trim().length > 0);
  const hasExp = Boolean(profile.workExperience && profile.workExperience.length > 0);
  const hasEdu = Boolean(
    (profile.education && profile.education.length > 0) ||
      profile.primaryDegree ||
      profile.educationalAttainment
  );
  const hasProjects = projects.length > 0;
  const hasCerts = Boolean(profile.certifications && profile.certifications.length > 0);
  const hasVolunteer = volunteers.length > 0;
  const hasAwards = awards.length > 0;
  const hasSkills = allSkills.length > 0;
  const hasResume = Boolean(profile.resumeUrl || (profile.resumes && profile.resumes.length > 0));

  const completedCount = [
    hasContact,
    hasAbout,
    hasExp,
    hasEdu,
    hasProjects,
    hasCerts,
    hasVolunteer,
    hasAwards,
    hasSkills,
    hasResume,
  ].filter(Boolean).length;

  const renderEmptyRow = (
    title: string,
    icon: React.ReactNode,
    onClick: () => void
  ) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[60px] p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-500/40 flex items-center justify-between gap-3 transition-colors cursor-pointer text-left"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#0B5FFF] dark:text-blue-300 flex items-center justify-center shrink-0">
          {icon}
        </span>
        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{title}</span>
      </div>
      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
    </button>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header + X/10 Progress Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="min-w-[44px] min-h-[44px] rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 hover:bg-slate-50 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Your Profile
          </h1>
          <span className="text-xs font-bold text-[#1D4ED8] dark:text-blue-300 tabular-nums px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30">
            {completedCount}/10
          </span>
        </div>

        <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#0B5FFF] dark:bg-[#2563EB] rounded-full transition-all duration-300"
            style={{ width: `${(completedCount / 10) * 100}%` }}
          />
        </div>
      </div>

      {/* 10 Progressive Sections (2-column grid on desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* 1. Contact Info */}
        {!hasContact ? (
          renderEmptyRow('Contact Info', <Mail className="w-4 h-4" />, onEditContact)
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Contact Info</h2>
              </div>
              <button
                type="button"
                onClick={onEditContact}
                aria-label="Edit Contact Info"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
              {profile.email && <p>{profile.email}</p>}
              {profile.contactNumber && <p>{profile.contactNumber}</p>}
              {(profile.barangay || profile.address) && (
                <p>
                  {[profile.address, profile.barangay ? `Brgy. ${profile.barangay}` : '', profile.municipality || 'Roxas']
                    .filter(Boolean)
                    .join(', ')}
                </p>
              )}
            </div>
          </div>
        )}

        {/* 2. About Me */}
        {!hasAbout ? (
          renderEmptyRow('About Me', <User className="w-4 h-4" />, onEditAbout)
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">About Me</h2>
              </div>
              <button
                type="button"
                onClick={onEditAbout}
                aria-label="Edit About Me"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4">
              {profile.professionalSummary}
            </p>
          </div>
        )}

        {/* 3. Experience */}
        {!hasExp ? (
          renderEmptyRow('Experience', <Briefcase className="w-4 h-4" />, onAddExperience)
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Experience</h2>
              </div>
              <button
                type="button"
                onClick={onAddExperience}
                aria-label="Add Experience"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {(profile.workExperience || []).map((exp) => (
                <div key={exp.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs">
                  <p className="font-bold text-slate-900 dark:text-white">{exp.jobTitle}</p>
                  <p className="text-slate-600 dark:text-slate-300">{exp.company}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {exp.startDate} – {exp.isCurrent ? 'Present' : exp.endDate || 'Present'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Education */}
        {!hasEdu ? (
          renderEmptyRow('Education', <GraduationCap className="w-4 h-4" />, onAddEducation)
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Education</h2>
              </div>
              <button
                type="button"
                onClick={onAddEducation}
                aria-label="Add Education"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {profile.education && profile.education.length > 0 ? (
                profile.education.map((edu) => (
                  <div key={edu.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs">
                    <p className="font-bold text-slate-900 dark:text-white">{edu.degree}</p>
                    <p className="text-slate-600 dark:text-slate-300">{edu.school}</p>
                    {edu.yearGraduated && (
                      <p className="text-[11px] text-slate-500 mt-0.5">Graduated {edu.yearGraduated}</p>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {profile.primaryDegree || profile.educationalAttainment}
                  </p>
                  {profile.educationalAttainment && profile.primaryDegree && (
                    <p className="text-slate-600 dark:text-slate-300">{profile.educationalAttainment}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. Projects */}
        {!hasProjects ? (
          renderEmptyRow('Projects', <FolderGit2 className="w-4 h-4" />, () => setActiveEditor('projects'))
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Projects</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveEditor('projects')}
                aria-label="Add Project"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {projects.map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white">{p.name}</p>
                    {p.role && <p className="text-slate-600 dark:text-slate-300">{p.role}</p>}
                    {p.url && <p className="text-[11px] text-[#0B5FFF] truncate">{p.url}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveExtra('projects', p.id)}
                    aria-label="Remove project"
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. Certificates & Licenses */}
        {!hasCerts ? (
          renderEmptyRow('Certificates & Licenses', <Award className="w-4 h-4" />, onAddCertificate)
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Certificates &amp; Licenses
                </h2>
              </div>
              <button
                type="button"
                onClick={onAddCertificate}
                aria-label="Add Certificate"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {(profile.certifications || []).map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs">
                  <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                  <p className="text-slate-600 dark:text-slate-300">{c.issuingOrganization}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7. Volunteer Experience */}
        {!hasVolunteer ? (
          renderEmptyRow('Volunteer Experience', <HeartHandshake className="w-4 h-4" />, () =>
            setActiveEditor('volunteer')
          )
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Volunteer Experience
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveEditor('volunteer')}
                aria-label="Add Volunteer Experience"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {volunteers.map((v) => (
                <div key={v.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{v.title}</p>
                    <p className="text-slate-600 dark:text-slate-300">{v.organization}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveExtra('volunteer_experience', v.id)}
                    aria-label="Remove volunteer item"
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. Awards & Achievements */}
        {!hasAwards ? (
          renderEmptyRow('Awards & Achievements', <Trophy className="w-4 h-4" />, () =>
            setActiveEditor('awards')
          )
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Awards &amp; Achievements
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveEditor('awards')}
                aria-label="Add Award"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {awards.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{a.title}</p>
                    <p className="text-slate-600 dark:text-slate-300">{a.organization}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveExtra('awards', a.id)}
                    aria-label="Remove award"
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. Skills */}
        {!hasSkills ? (
          renderEmptyRow('Skills', <Wrench className="w-4 h-4" />, onEditSkills)
        ) : (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Skills</h2>
              </div>
              <button
                type="button"
                onClick={onEditSkills}
                aria-label="Edit Skills"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#0B5FFF] cursor-pointer"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allSkills.slice(0, 12).map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-50 text-[#1D4ED8] border border-blue-200/70 dark:bg-blue-500/15 dark:text-blue-200 dark:border-blue-400/30"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 10. Resume / CV */}
        <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {hasResume ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <FileText className="w-4 h-4 text-[#0B5FFF]" />
              )}
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Resume / CV</h2>
            </div>
            <button
              type="button"
              onClick={onUploadResume}
              className="text-xs font-semibold text-[#0B5FFF] hover:underline cursor-pointer inline-flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {hasResume
              ? 'Your active resume is attached and ready for job applications.'
              : 'Upload a PDF/DOCX resume or build one with your 2x2 ID photo.'}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenResumeBuilder}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Build Resume</span>
            </button>
            <button
              type="button"
              onClick={onOpenAtsCheck}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Check ATS Score</span>
            </button>
          </div>
        </div>
      </div>

      {/* Add Modal for Projects / Volunteer / Awards */}
      {activeEditor && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={resetEditor}
        >
          <form
            onSubmit={handleSaveExtra}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {activeEditor === 'projects'
                  ? 'Add Project'
                  : activeEditor === 'volunteer'
                  ? 'Add Volunteer Experience'
                  : 'Add Award / Achievement'}
              </h3>
              <button
                type="button"
                onClick={resetEditor}
                className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {activeEditor === 'projects' ? 'Project Name *' : 'Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={fieldTitle}
                  onChange={(e) => setFieldTitle(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white"
                />
              </div>

              {activeEditor !== 'projects' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Organization
                  </label>
                  <input
                    type="text"
                    value={fieldOrg}
                    onChange={(e) => setFieldOrg(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white"
                  />
                </div>
              )}

              {activeEditor !== 'awards' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Role (Optional)
                  </label>
                  <input
                    type="text"
                    value={fieldRole}
                    onChange={(e) => setFieldRole(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white"
                  />
                </div>
              )}

              {activeEditor !== 'awards' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {activeEditor === 'projects' ? 'Live Project URL (Optional)' : 'Organization Website (Optional)'}
                  </label>
                  <input
                    type="url"
                    value={fieldUrl}
                    onChange={(e) => setFieldUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={fieldDesc}
                  onChange={(e) => setFieldDesc(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingExtra}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {savingExtra ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Save</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
