import { JobSeekerProfile, ResumeFile } from '../types';

/**
 * Returns true if the resume record represents a Built Resume created in Resume Builder.
 */
export function isBuiltResumeRecord(res: ResumeFile | null | undefined): boolean {
  if (!res) return false;
  if (res.source === 'builder') return true;
  if (res.id.startsWith('res-builder-') || res.id.startsWith('res-gen-')) return true;
  if (res.fileSize === 'Generated Profile Resume') return true;
  return false;
}

/**
 * Returns all actual uploaded resume files (PDF, DOCX, PNG, JPG) stored by the seeker.
 */
export function getUploadedResumes(seeker: JobSeekerProfile | null | undefined): ResumeFile[] {
  if (!seeker?.resumes || !Array.isArray(seeker.resumes)) return [];
  return seeker.resumes.filter(
    (r) => !isBuiltResumeRecord(r) && Boolean((r.fileUrl && r.fileUrl.trim()) || r.source === 'uploaded')
  );
}

/**
 * Returns the seeker's Built Resume record if they have created & saved one in Resume Builder.
 */
export function getBuiltResume(seeker: JobSeekerProfile | null | undefined): ResumeFile | null {
  if (!seeker?.resumes || !Array.isArray(seeker.resumes)) return null;
  return seeker.resumes.find((r) => isBuiltResumeRecord(r)) || null;
}

/**
 * Resolves the seeker's 2x2 ID photo URL for Resume Builder & Preview Resume.
 * Respects explicit removal (`idPhotoUrl === ''`) and never returns stock placeholders.
 */
export function getResumeIdPhotoUrl(seeker: JobSeekerProfile | null | undefined): string {
  if (!seeker) return '';
  const built = getBuiltResume(seeker);
  if (built && built.idPhotoUrl !== undefined) {
    return (built.idPhotoUrl || '').trim();
  }
  return (seeker.profilePicture || seeker.avatarUrl || '').trim();
}
