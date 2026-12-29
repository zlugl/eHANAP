import { JobPost, JobSeekerProfile } from '../types';

export interface MatchWeights {
  skills: number;
  education: number;
  experience: number;
  eligibility: number;
}

export type MatchPresetKey =
  | 'balanced'
  | 'skills_first'
  | 'experience_heavy'
  | 'education_focused'
  | 'custom';

export interface MatchPresetDefinition {
  key: Exclude<MatchPresetKey, 'custom'>;
  label: string;
  description: string;
  weights: MatchWeights;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  skills: 35,
  education: 25,
  experience: 25,
  eligibility: 15,
};

export const MATCH_WEIGHT_PRESETS: MatchPresetDefinition[] = [
  {
    key: 'balanced',
    label: 'Balanced',
    description: 'General all-around hiring priority',
    weights: { skills: 35, education: 25, experience: 25, eligibility: 15 },
  },
  {
    key: 'skills_first',
    label: 'Skills-First',
    description: 'Service crew, food service, retail & trade roles',
    weights: { skills: 45, education: 15, experience: 25, eligibility: 15 },
  },
  {
    key: 'experience_heavy',
    label: 'Experience-Heavy',
    description: 'Mechanics, drivers, technicians & senior sales',
    weights: { skills: 30, education: 10, experience: 50, eligibility: 10 },
  },
  {
    key: 'education_focused',
    label: 'Education-Focused',
    description: 'Accountants, admin staff & licensed roles',
    weights: { skills: 30, education: 40, experience: 20, eligibility: 10 },
  },
];

export function normalizeMatchWeights(raw?: Partial<MatchWeights> | null): MatchWeights {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_MATCH_WEIGHTS };
  const s = Math.max(0, Math.round(Number(raw.skills)));
  const e = Math.max(0, Math.round(Number(raw.education)));
  const x = Math.max(0, Math.round(Number(raw.experience)));
  const c = Math.max(0, Math.round(Number(raw.eligibility)));
  if ([s, e, x, c].some((n) => !Number.isFinite(n))) {
    return { ...DEFAULT_MATCH_WEIGHTS };
  }
  const sum = s + e + x + c;
  if (sum !== 100) return { ...DEFAULT_MATCH_WEIGHTS };
  return { skills: s, education: e, experience: x, eligibility: c };
}

export function detectPresetKey(weights: MatchWeights): MatchPresetKey {
  for (const preset of MATCH_WEIGHT_PRESETS) {
    if (
      preset.weights.skills === weights.skills &&
      preset.weights.education === weights.education &&
      preset.weights.experience === weights.experience &&
      preset.weights.eligibility === weights.eligibility
    ) {
      return preset.key;
    }
  }
  return 'custom';
}

export function getPresetLabel(weights?: Partial<MatchWeights> | null): string {
  const norm = normalizeMatchWeights(weights);
  const key = detectPresetKey(norm);
  if (key === 'custom') return 'Custom Priorities';
  return MATCH_WEIGHT_PRESETS.find((p) => p.key === key)?.label || 'Balanced';
}

export interface DecisionTreeTraceNode {
  stage: 'A' | 'B';
  branch: 'Eligibility Gate' | 'Education' | 'Skills & Tools' | 'Experience' | 'Eligibility';
  inputSummary: string;
  ruleEvaluated: string;
  rawSubScore: number;
  weightApplied: number;
  weightedContribution: number;
}

export interface EmployerWeightedMatchResult {
  matchScore: number;
  tierLabel: 'Strong Fit' | 'Good Fit' | 'Partial Fit' | 'Below Minimum Requirement';
  meetsMinimum: boolean;
  unmetHardCriteria: string[];
  plainReasons: string[];
  missingHint?: string;
  weightsUsed: MatchWeights;
  presetLabel: string;
  trace: DecisionTreeTraceNode[];
}

function educationRank(label?: string | null): number {
  const s = String(label || '').toLowerCase();
  if (!s || s.includes('no formal') || s.includes('any')) return 0;
  if (s.includes('elementary') || s.includes('out-of-school') || s.includes('osy')) return 1;
  if (s.includes('junior high') || s.includes('high school')) return 2;
  if (s.includes('senior high') || s.includes('shs') || s.includes('k-12')) return 3;
  if (s.includes('vocational') || s.includes('tesda') || s.includes('associate') || s.includes('undergraduate')) return 4;
  if (s.includes('college') || s.includes('bachelor')) return 5;
  if (s.includes('master') || s.includes('doctorate') || s.includes('post')) return 6;
  return 2;
}

function experienceRank(label?: string | null): number {
  const s = String(label || '').toLowerCase();
  if (!s || s.includes('entry') || s.includes('no experience') || s.includes('fresh') || s.includes('intern')) return 0;
  if (s.includes('associate') || s.includes('1-2') || s.includes('junior')) return 1;
  if (s.includes('mid') || s.includes('3-5')) return 2;
  if (s.includes('senior') || s.includes('supervis') || s.includes('lead')) return 3;
  if (s.includes('manager') || s.includes('exec')) return 4;
  return 0;
}

export function evaluateEmployerWeightedMatch(
  seeker: Partial<JobSeekerProfile> | null | undefined,
  job: Partial<JobPost> & Record<string, any>,
  overrideWeights?: Partial<MatchWeights> | null
): EmployerWeightedMatchResult {
  const weightsUsed = normalizeMatchWeights(
    overrideWeights || (job as any)?.matchWeights || (job as any)?.match_weights
  );
  const presetLabel = getPresetLabel(weightsUsed);
  const trace: DecisionTreeTraceNode[] = [];
  const unmetHardCriteria: string[] = [];

  // Gather seeker attributes safely
  const seekerEduLabel = seeker?.educationalAttainment || seeker?.educationCategory || '';
  const seekerEduRank = educationRank(seekerEduLabel);
  const seekerSkills = Array.from(
    new Set(
      [
        ...(seeker?.technicalSkills || []),
        ...(seeker?.practicalSkills || []),
        ...(seeker?.tradeSkills || []),
        ...(seeker?.softSkills || []),
        ...(seeker?.tradeCertifications || []),
      ]
        .map((s) => String(s || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
  const seekerExpCount = Array.isArray(seeker?.workExperience) ? seeker!.workExperience.length : 0;
  const seekerLocation = `${seeker?.barangay || ''} ${seeker?.municipality || ''} ${seeker?.address || ''}`.toLowerCase();
  const isLocalRoxas = seekerLocation.includes('roxas') || Boolean(seeker?.barangay);

  // Gather job criteria safely
  const acceptedEduLevels: string[] = Array.isArray(job.acceptedEducationLevels)
    ? job.acceptedEducationLevels
    : job.educationRequirement
    ? [job.educationRequirement]
    : [];
  const minJobEduRank =
    acceptedEduLevels.length === 0
      ? 0
      : Math.min(...acceptedEduLevels.map((lvl) => educationRank(lvl)));

  const jobSkills: string[] = (
    Array.isArray(job.requiredSkills)
      ? job.requiredSkills
      : Array.isArray((job as any).skills)
      ? (job as any).skills
      : []
  )
    .map((s: any) => String(s || '').trim().toLowerCase())
    .filter(Boolean);

  const reqExpRank = experienceRank(job.experienceLevel);

  // STAGE A: Hard-Requirement / Eligibility Gate (Flags only, never auto-rejects)
  const isStrictEduRequired = minJobEduRank >= 5 && acceptedEduLevels.length > 0;
  if (isStrictEduRequired && seekerEduRank < minJobEduRank) {
    unmetHardCriteria.push(`Requires ${acceptedEduLevels[0]}`);
  }
  const meetsMinimum = unmetHardCriteria.length === 0;
  trace.push({
    stage: 'A',
    branch: 'Eligibility Gate',
    inputSummary: `Seeker: ${seekerEduLabel || 'Unspecified'} vs. Min Required: ${acceptedEduLevels[0] || 'Open / Entry'}`,
    ruleEvaluated: meetsMinimum
      ? 'Passes mandatory minimum requirements'
      : `Flagged unmet hard requirement: ${unmetHardCriteria.join('; ')}`,
    rawSubScore: meetsMinimum ? 100 : 0,
    weightApplied: 0,
    weightedContribution: 0,
  });

  // STAGE B1: Fair Relative Education Branch (0–100)
  let eduScore = 100;
  let eduRule = 'Open / entry-level requirement — full credit awarded';
  if (minJobEduRank === 0) {
    eduScore = 100;
  } else if (seekerEduRank >= minJobEduRank) {
    eduScore = 100;
    eduRule = `Meets or exceeds required education level (${acceptedEduLevels[0]})`;
  } else if (seekerEduRank === minJobEduRank - 1) {
    eduScore = 70;
    eduRule = 'One tier below preferred education level';
  } else {
    eduScore = 40;
    eduRule = 'Below preferred education level';
  }
  const eduContribution = (eduScore * weightsUsed.education) / 100;
  trace.push({
    stage: 'B',
    branch: 'Education',
    inputSummary: seekerEduLabel || 'Not specified',
    ruleEvaluated: eduRule,
    rawSubScore: eduScore,
    weightApplied: weightsUsed.education,
    weightedContribution: Number(eduContribution.toFixed(1)),
  });

  // STAGE B2: Skills & Tools Branch (0–100)
  let skillsScore = 75;
  let skillsRule = 'No specific hard skills listed by vacancy — baseline credit';
  let matchedSkillCount = 0;
  if (jobSkills.length > 0) {
    matchedSkillCount = jobSkills.filter((js) =>
      seekerSkills.some((ss) => ss.includes(js) || js.includes(ss))
    ).length;
    skillsScore = Math.round((matchedSkillCount / jobSkills.length) * 100);
    skillsRule = `Matched ${matchedSkillCount} of ${jobSkills.length} listed vacancy skills`;
  } else if (seekerSkills.length > 0) {
    skillsScore = 90;
    skillsRule = `Seeker lists ${seekerSkills.length} transferable skill(s)`;
  }
  const skillsContribution = (skillsScore * weightsUsed.skills) / 100;
  trace.push({
    stage: 'B',
    branch: 'Skills & Tools',
    inputSummary: `${seekerSkills.length} seeker skill(s) vs. ${jobSkills.length} vacancy skill(s)`,
    ruleEvaluated: skillsRule,
    rawSubScore: skillsScore,
    weightApplied: weightsUsed.skills,
    weightedContribution: Number(skillsContribution.toFixed(1)),
  });

  // STAGE B3: Experience & Career Level Branch (0–100)
  let expScore = 100;
  let expRule = 'Entry-level / open experience role — full credit';
  if (reqExpRank === 0) {
    expScore = 100;
  } else if (seekerExpCount >= reqExpRank) {
    expScore = 100;
    expRule = `Seeker has ${seekerExpCount} experience record(s) meeting ${job.experienceLevel}`;
  } else if (seekerExpCount > 0) {
    expScore = 70;
    expRule = `Partial experience match (${seekerExpCount} record(s))`;
  } else {
    expScore = 35;
    expRule = 'No prior work experience listed for experienced role';
  }
  const expContribution = (expScore * weightsUsed.experience) / 100;
  trace.push({
    stage: 'B',
    branch: 'Experience',
    inputSummary: `${seekerExpCount} work record(s) vs. ${job.experienceLevel || 'Entry Level'}`,
    ruleEvaluated: expRule,
    rawSubScore: expScore,
    weightApplied: weightsUsed.experience,
    weightedContribution: Number(expContribution.toFixed(1)),
  });

  // STAGE B4: Eligibility & Local Roxas Residency Branch (0–100)
  const eligScore = isLocalRoxas ? 100 : 70;
  const eligRule = isLocalRoxas
    ? 'Local Roxas, Oriental Mindoro resident priority'
    : 'Non-Roxas applicant (eligible, standard priority)';
  const eligContribution = (eligScore * weightsUsed.eligibility) / 100;
  trace.push({
    stage: 'B',
    branch: 'Eligibility',
    inputSummary: seeker?.barangay ? `Brgy. ${seeker.barangay}, Roxas` : seeker?.municipality || 'Unspecified',
    ruleEvaluated: eligRule,
    rawSubScore: eligScore,
    weightApplied: weightsUsed.eligibility,
    weightedContribution: Number(eligContribution.toFixed(1)),
  });

  const rawFinal = Math.round(
    eduContribution + skillsContribution + expContribution + eligContribution
  );
  const matchScore = Math.max(0, Math.min(100, rawFinal));

  const tierLabel: EmployerWeightedMatchResult['tierLabel'] = !meetsMinimum
    ? 'Below Minimum Requirement'
    : matchScore >= 80
    ? 'Strong Fit'
    : matchScore >= 60
    ? 'Good Fit'
    : 'Partial Fit';

  // Plain-language user-facing reasons (zero algorithm/weight jargon)
  const plainReasons: string[] = [];
  if (eduScore >= 90) plainReasons.push('Meets the required education level');
  if (skillsScore >= 70) plainReasons.push('Matches key listed skills');
  if (expScore >= 90) plainReasons.push('Aligns with the experience level for this role');
  if (isLocalRoxas) plainReasons.push('Located in Roxas, Oriental Mindoro');
  plainReasons.push('PESO-verified employer with zero placement fees');

  const missingHint =
    skillsScore < 60 && jobSkills.length > 0
      ? 'Add relevant skills to your profile to strengthen your match.'
      : undefined;

  return {
    matchScore,
    tierLabel,
    meetsMinimum,
    unmetHardCriteria,
    plainReasons: plainReasons.slice(0, 4),
    missingHint,
    weightsUsed,
    presetLabel,
    trace,
  };
}
