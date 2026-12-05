import { JobSeekerProfile, ResumeFile } from '../types';
import { SecureDocumentFile } from '../components/SecureDocumentViewer';

export function buildResumeFallbackText(
  resume?: ResumeFile | null,
  seeker?: Partial<JobSeekerProfile> | null
): string {
  const lines: string[] = [];
  const fullName = seeker
    ? [seeker.firstName, seeker.middleName, seeker.lastName].filter(Boolean).join(' ').trim()
    : resume?.candidateName || '';

  if (fullName) lines.push(`APPLICANT: ${fullName}`);
  if (seeker?.primaryDegree || resume?.extractedDegree) {
    lines.push(`DEGREE / COURSE: ${seeker?.primaryDegree || resume?.extractedDegree}`);
  }
  if (seeker?.educationalAttainment || resume?.extractedEducation) {
    lines.push(`EDUCATION LEVEL: ${seeker?.educationalAttainment || resume?.extractedEducation}`);
  }
  if (seeker?.contactNumber || seeker?.email) {
    lines.push(
      `CONTACT: ${[seeker?.contactNumber, seeker?.email].filter(Boolean).join(' · ')}`
    );
  }
  if (seeker?.municipality || seeker?.address) {
    lines.push(`LOCATION: ${seeker?.address || seeker?.municipality}`);
  }

  const summary = seeker?.bio || seeker?.professionalSummary || seeker?.summary;
  if (summary) {
    lines.push('', 'PROFESSIONAL SUMMARY', summary);
  }

  const skills = Array.from(
    new Set([
      ...(resume?.extractedSkills || []),
      ...(seeker?.technicalSkills || []),
      ...(seeker?.softSkills || []),
    ].filter(Boolean))
  );
  if (skills.length > 0) {
    lines.push('', 'SKILLS & COMPETENCIES', skills.join(', '));
  }

  if (seeker?.education && seeker.education.length > 0) {
    lines.push('', 'EDUCATION');
    seeker.education.forEach((edu) => {
      lines.push(
        `• ${edu.degreeCourse} — ${edu.school}${edu.yearGraduated ? ` (${edu.yearGraduated})` : ''}`
      );
    });
  }

  if (seeker?.workExperience && seeker.workExperience.length > 0) {
    lines.push('', 'WORK EXPERIENCE');
    seeker.workExperience.forEach((exp) => {
      lines.push(
        `• ${exp.position} at ${exp.company} (${exp.startDate} – ${exp.isCurrent ? 'Present' : exp.endDate})`
      );
      if (exp.responsibilities) lines.push(`  ${exp.responsibilities}`);
    });
  }

  if (resume?.atsResult?.rawTextPreview) {
    lines.push('', 'EXTRACTED DOCUMENT TEXT', resume.atsResult.rawTextPreview);
  }

  return lines.join('\n').trim() || 'Resume metadata recorded in eHANAP.';
}

export function resumeToSecureDocument(
  resume?: ResumeFile | null,
  seeker?: Partial<JobSeekerProfile> | null
): SecureDocumentFile {
  const fileName =
    resume?.fileName ||
    (seeker
      ? `${seeker.firstName || 'Applicant'}_${seeker.lastName || 'Resume'}.pdf`.replace(/\s+/g, '_')
      : 'Applicant_Resume.pdf');

  const lower = fileName.toLowerCase();
  const inferredMime = lower.endsWith('.pdf')
    ? 'application/pdf'
    : lower.endsWith('.png')
    ? 'image/png'
    : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
    ? 'image/jpeg'
    : lower.endsWith('.webp')
    ? 'image/webp'
    : lower.endsWith('.docx')
    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : lower.endsWith('.doc')
    ? 'application/msword'
    : undefined;

  return {
    fileName,
    fileUrl: resume?.fileUrl,
    mimeType: inferredMime,
    fileSize: resume?.fileSize,
    documentType: 'Resume',
    fallbackText: buildResumeFallbackText(resume, seeker),
  };
}
