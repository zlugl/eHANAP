export interface SeekerCompletenessResult {
  isComplete: boolean;
  missingItems: string[];
  missingSummary: string;
}

export function getSeekerProfileCompleteness(
  profile: any,
  hasResumeOverride?: boolean
): SeekerCompletenessResult {
  if (!profile) {
    return {
      isComplete: false,
      missingItems: ['profile details', 'skills', 'resume'],
      missingSummary: 'profile details, skills, and resume',
    };
  }

  const missing: string[] = [];

  const hasName = Boolean((profile.firstName || '').trim() && (profile.lastName || '').trim());
  const hasContact = Boolean((profile.contactNumber || '').trim() || (profile.email || '').trim());
  const hasLocation = Boolean((profile.barangay || profile.municipality || profile.address || '').trim());
  if (!hasName || !hasContact || !hasLocation) {
    missing.push('contact & location');
  }

  const skillsCount =
    (profile.practicalSkills?.length || 0) +
    (profile.technicalSkills?.length || 0) +
    (profile.tradeSkills?.length || 0) +
    (profile.skills?.length || 0);
  if (skillsCount === 0) {
    missing.push('skills');
  }

  const eduText = `${profile.educationalAttainment || ''} ${profile.educationCategory || ''}`.toLowerCase();
  const isCollege = eduText.includes('college') || eduText.includes('bachelor') || eduText.includes('master');
  const hasResume =
    Boolean(hasResumeOverride) ||
    Boolean(profile.resumeUrl || profile.resumeFileName) ||
    Boolean(Array.isArray(profile.resumes) && profile.resumes.length > 0);

  if (isCollege && !hasResume) {
    missing.push('resume');
  } else if (!isCollege && !hasResume && skillsCount === 0) {
    missing.push('bio-data or skills');
  }

  const missingSummary =
    missing.length === 0
      ? ''
      : missing.length === 1
        ? missing[0]
        : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`;

  return {
    isComplete: missing.length === 0,
    missingItems: missing,
    missingSummary,
  };
}
