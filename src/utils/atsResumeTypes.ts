export interface AtsResumeExperience {
  id: string;
  jobTitle: string;
  company: string;
  location?: string;
  startDate: string;
  endDate: string;
  current?: boolean;
  bullets: string[];
}

export interface AtsResumeEducation {
  id: string;
  degree: string;
  school: string;
  startDate?: string;
  graduationDate: string;
  major?: string;
  thesis?: string;
  honors?: string;
  coursework?: string;
}

export interface AtsResumeProject {
  id: string;
  name: string;
  role?: string;
  dates?: string;
  url?: string;
  bullets: string[];
}

export interface AtsResumeCertification {
  id: string;
  name: string;
  issuer: string;
  date?: string;
}

export interface AtsResumeSimpleItem {
  id: string;
  title: string;
  organization: string;
  date?: string;
  description?: string;
}

export interface AtsResumeData {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  summary: string;
  experience: AtsResumeExperience[];
  education: AtsResumeEducation[];
  projects: AtsResumeProject[];
  certifications: AtsResumeCertification[];
  skills: string[];
  skillsLabel?: 'Technical Skills' | 'Skills';
  languages?: string[];
  includePhoto?: boolean;
  photoUrl?: string;
  volunteer: AtsResumeSimpleItem[];
  awards: AtsResumeSimpleItem[];
}

export function sanitizeResumeFileName(fullName?: string): string {
  const clean = String(fullName || 'SEEKER')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${clean || 'SEEKER'}_ATS_Resume.pdf`;
}

export function dedupeLocationParts(parts: Array<string | null | undefined>): string {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const part of parts) {
    const raw = String(part || '').trim();
    if (!raw) continue;
    for (const seg of raw.split(',')) {
      const cleanSeg = seg.trim();
      if (!cleanSeg) continue;
      const key = cleanSeg.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tokens.push(cleanSeg);
    }
  }
  return tokens.join(', ');
}

export function normalizeResumeDraft(
  base: Partial<AtsResumeData> | null | undefined,
  override?: Partial<AtsResumeData> | null | undefined
): AtsResumeData {
  const merged = { ...(base || {}), ...(override || {}) };
  return {
    fullName: String(merged.fullName || '').trim(),
    email: String(merged.email || '').trim(),
    phone: String(merged.phone || '').trim(),
    location: dedupeLocationParts([merged.location]),
    linkedinUrl: String(merged.linkedinUrl || '').trim(),
    portfolioUrl: String(merged.portfolioUrl || '').trim(),
    summary: String(merged.summary || '').trim(),
    experience: Array.isArray(merged.experience) ? merged.experience : [],
    education: Array.isArray(merged.education) ? merged.education : [],
    projects: Array.isArray(merged.projects) ? merged.projects : [],
    certifications: Array.isArray(merged.certifications) ? merged.certifications : [],
    skills: Array.isArray(merged.skills)
      ? merged.skills.map((s) => String(s || '').trim()).filter(Boolean)
      : [],
    skillsLabel: merged.skillsLabel === 'Skills' ? 'Skills' : 'Technical Skills',
    languages: Array.isArray(merged.languages)
      ? merged.languages.map((l) => String(l || '').trim()).filter(Boolean)
      : [],
    includePhoto: Boolean(merged.includePhoto),
    photoUrl: String(merged.photoUrl || '').trim(),
    volunteer: Array.isArray(merged.volunteer) ? merged.volunteer : [],
    awards: Array.isArray(merged.awards) ? merged.awards : [],
  };
}

