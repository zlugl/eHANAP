export type CourseCategory = 'College' | 'SHS' | 'TESDA' | 'Diploma';

export interface CourseEntry {
  label: string;
  shortCode?: string;
  aliases: string[];
  category: CourseCategory;
}

export const PH_COURSES: CourseEntry[] = [
  // Computing & IT
  {
    label: 'BACHELOR OF SCIENCE IN COMPUTER SCIENCE',
    shortCode: 'BSCS',
    aliases: ['COMPUTER SCIENCE', 'COMP SCI', 'CS', 'COMSCI', 'BSCS', 'BS COMP SCI'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY',
    shortCode: 'BSIT',
    aliases: ['INFORMATION TECHNOLOGY', 'INFO TECH', 'IT', 'BSIT', 'BS INFO TECH'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN INFORMATION SYSTEMS',
    shortCode: 'BSIS',
    aliases: ['INFORMATION SYSTEMS', 'INFO SYS', 'IS', 'BSIS'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN COMPUTER ENGINEERING',
    shortCode: 'BSCpE',
    aliases: ['COMPUTER ENGINEERING', 'COMP ENG', 'CPE', 'BSCPE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN ENTERTAINMENT AND MULTIMEDIA COMPUTING',
    shortCode: 'BSEMC',
    aliases: ['MULTIMEDIA COMPUTING', 'GAME DEVELOPMENT', 'BSEMC'],
    category: 'College',
  },
  {
    label: 'ASSOCIATE IN COMPUTER TECHNOLOGY',
    shortCode: 'ACT',
    aliases: ['COMPUTER TECHNOLOGY', 'ACT', 'ASSOCIATE COMPUTER'],
    category: 'Diploma',
  },

  // Business, Accounting & Finance
  {
    label: 'BACHELOR OF SCIENCE IN ACCOUNTANCY',
    shortCode: 'BSA',
    aliases: ['ACCOUNTANCY', 'ACCOUNTING', 'CPA', 'BSA'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN MANAGEMENT ACCOUNTING',
    shortCode: 'BSMA',
    aliases: ['MANAGEMENT ACCOUNTING', 'BSMA'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN ACCOUNTING INFORMATION SYSTEM',
    shortCode: 'BSAIS',
    aliases: ['ACCOUNTING INFORMATION SYSTEM', 'BSAIS'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN BUSINESS ADMINISTRATION',
    shortCode: 'BSBA',
    aliases: ['BUSINESS ADMINISTRATION', 'BUSINESS AD', 'BSBA'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN BUSINESS ADMINISTRATION MAJOR IN FINANCIAL MANAGEMENT',
    shortCode: 'BSBA-FM',
    aliases: ['FINANCIAL MANAGEMENT', 'FINANCE', 'BSBA FM', 'BSBA FINANCIAL MANAGEMENT'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN BUSINESS ADMINISTRATION MAJOR IN MARKETING MANAGEMENT',
    shortCode: 'BSBA-MM',
    aliases: ['MARKETING MANAGEMENT', 'MARKETING', 'BSBA MM', 'BSBA MARKETING'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN BUSINESS ADMINISTRATION MAJOR IN HUMAN RESOURCE MANAGEMENT',
    shortCode: 'BSBA-HRM',
    aliases: ['HUMAN RESOURCE MANAGEMENT', 'HR MANAGEMENT', 'BSBA HRM', 'HRDM'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN BUSINESS ADMINISTRATION MAJOR IN OPERATIONS MANAGEMENT',
    shortCode: 'BSBA-OM',
    aliases: ['OPERATIONS MANAGEMENT', 'BSBA OM'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN ENTREPRENEURSHIP',
    shortCode: 'BSEntrep',
    aliases: ['ENTREPRENEURSHIP', 'ENTREP', 'BSENTREP'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN OFFICE ADMINISTRATION',
    shortCode: 'BSOA',
    aliases: ['OFFICE ADMINISTRATION', 'OFFICE ADMIN', 'BSOA'],
    category: 'College',
  },

  // Hospitality, Tourism & Food
  {
    label: 'BACHELOR OF SCIENCE IN HOSPITALITY MANAGEMENT',
    shortCode: 'BSHM',
    aliases: ['HOSPITALITY MANAGEMENT', 'BSHM', 'HM'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN HOTEL AND RESTAURANT MANAGEMENT',
    shortCode: 'BSHRM',
    aliases: ['HOTEL AND RESTAURANT MANAGEMENT', 'HRM', 'BSHRM'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN TOURISM MANAGEMENT',
    shortCode: 'BSTM',
    aliases: ['TOURISM MANAGEMENT', 'TOURISM', 'BSTM'],
    category: 'College',
  },

  // Education
  {
    label: 'BACHELOR OF ELEMENTARY EDUCATION',
    shortCode: 'BEEd',
    aliases: ['ELEMENTARY EDUCATION', 'BEED', 'ELEM ED'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SECONDARY EDUCATION',
    shortCode: 'BSEd',
    aliases: ['SECONDARY EDUCATION', 'BSED', 'HIGH SCHOOL TEACHER'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SECONDARY EDUCATION MAJOR IN ENGLISH',
    shortCode: 'BSEd-Eng',
    aliases: ['BSED ENGLISH', 'SECONDARY EDUCATION ENGLISH'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SECONDARY EDUCATION MAJOR IN MATHEMATICS',
    shortCode: 'BSEd-Math',
    aliases: ['BSED MATH', 'BSED MATHEMATICS', 'SECONDARY EDUCATION MATHEMATICS'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SECONDARY EDUCATION MAJOR IN SCIENCE',
    shortCode: 'BSEd-Sci',
    aliases: ['BSED SCIENCE', 'SECONDARY EDUCATION SCIENCE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SECONDARY EDUCATION MAJOR IN FILIPINO',
    shortCode: 'BSEd-Fil',
    aliases: ['BSED FILIPINO', 'SECONDARY EDUCATION FILIPINO'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SECONDARY EDUCATION MAJOR IN SOCIAL STUDIES',
    shortCode: 'BSEd-SocStud',
    aliases: ['BSED SOCIAL STUDIES', 'SECONDARY EDUCATION SOCIAL STUDIES'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF TECHNICAL-VOCATIONAL TEACHER EDUCATION',
    shortCode: 'BTVTEd',
    aliases: ['TECHNICAL VOCATIONAL TEACHER', 'BTVTED'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF EARLY CHILDHOOD EDUCATION',
    shortCode: 'BECEd',
    aliases: ['EARLY CHILDHOOD EDUCATION', 'BECED', 'PRESCHOOL'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF PHYSICAL EDUCATION',
    shortCode: 'BPEd',
    aliases: ['PHYSICAL EDUCATION', 'BPED', 'PE'],
    category: 'College',
  },

  // Engineering & Architecture
  {
    label: 'BACHELOR OF SCIENCE IN CIVIL ENGINEERING',
    shortCode: 'BSCE',
    aliases: ['CIVIL ENGINEERING', 'BSCE', 'CIVIL ENG'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN ELECTRICAL ENGINEERING',
    shortCode: 'BSEE',
    aliases: ['ELECTRICAL ENGINEERING', 'BSEE', 'EE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN MECHANICAL ENGINEERING',
    shortCode: 'BSME',
    aliases: ['MECHANICAL ENGINEERING', 'BSME', 'ME'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN ELECTRONICS ENGINEERING',
    shortCode: 'BSECE',
    aliases: ['ELECTRONICS ENGINEERING', 'BSECE', 'ECE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN INDUSTRIAL ENGINEERING',
    shortCode: 'BSIE',
    aliases: ['INDUSTRIAL ENGINEERING', 'BSIE', 'IE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN ARCHITECTURE',
    shortCode: 'BSArch',
    aliases: ['ARCHITECTURE', 'BSARCH', 'ARCH'],
    category: 'College',
  },

  // Health & Sciences
  {
    label: 'BACHELOR OF SCIENCE IN NURSING',
    shortCode: 'BSN',
    aliases: ['NURSING', 'BSN', 'NURSE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN MEDICAL TECHNOLOGY',
    shortCode: 'BSMT',
    aliases: ['MEDICAL TECHNOLOGY', 'MEDTECH', 'BSMT'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN PHARMACY',
    shortCode: 'BSPharm',
    aliases: ['PHARMACY', 'BSPHARM', 'PHARMACIST'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN PSYCHOLOGY',
    shortCode: 'BS Psych',
    aliases: ['PSYCHOLOGY', 'PSYCH', 'BS PSYCH'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN MIDWIFERY',
    shortCode: 'BSM',
    aliases: ['MIDWIFERY', 'BSM', 'MIDWIFE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN BIOLOGY',
    shortCode: 'BSBio',
    aliases: ['BIOLOGY', 'BSBIO', 'BIO'],
    category: 'College',
  },

  // Agriculture, Fisheries & Environment (Local Roxas Relevance)
  {
    label: 'BACHELOR OF SCIENCE IN AGRICULTURE',
    shortCode: 'BSA-Agri',
    aliases: ['AGRICULTURE', 'AGRI', 'BSA AGRI'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN AGRICULTURAL AND BIOSYSTEMS ENGINEERING',
    shortCode: 'BSABE',
    aliases: ['AGRICULTURAL ENGINEERING', 'BIOSYSTEMS ENGINEERING', 'BSABE', 'ABE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN FISHERIES',
    shortCode: 'BSFi',
    aliases: ['FISHERIES', 'BSFI', 'AQUACULTURE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN FORESTRY',
    shortCode: 'BSF',
    aliases: ['FORESTRY', 'BSF'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN ENVIRONMENTAL SCIENCE',
    shortCode: 'BSES',
    aliases: ['ENVIRONMENTAL SCIENCE', 'BSES', 'ENVI SCI'],
    category: 'College',
  },

  // Criminology, Arts, Law & Public Admin
  {
    label: 'BACHELOR OF SCIENCE IN CRIMINOLOGY',
    shortCode: 'BSCrim',
    aliases: ['CRIMINOLOGY', 'CRIM', 'BSCRIM'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF PUBLIC ADMINISTRATION',
    shortCode: 'BPA',
    aliases: ['PUBLIC ADMINISTRATION', 'BPA', 'PUB AD'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF ARTS IN COMMUNICATION',
    shortCode: 'BA Comm',
    aliases: ['COMMUNICATION', 'MASS COMM', 'AB COMM', 'BA COMM'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF ARTS IN POLITICAL SCIENCE',
    shortCode: 'BA PolSci',
    aliases: ['POLITICAL SCIENCE', 'POLSCI', 'AB POLSCI', 'BA POLSCI'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN SOCIAL WORK',
    shortCode: 'BSSW',
    aliases: ['SOCIAL WORK', 'BSSW'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN MARINE TRANSPORTATION',
    shortCode: 'BSMT-Marine',
    aliases: ['MARINE TRANSPORTATION', 'SEAFARER', 'NAUTICAL', 'BSMT MARINE'],
    category: 'College',
  },
  {
    label: 'BACHELOR OF SCIENCE IN MARINE ENGINEERING',
    shortCode: 'BSMarE',
    aliases: ['MARINE ENGINEERING', 'BSMARE'],
    category: 'College',
  },

  // Senior High School (SHS) Strands
  {
    label: 'STEM - SCIENCE, TECHNOLOGY, ENGINEERING, AND MATHEMATICS',
    shortCode: 'STEM',
    aliases: ['STEM', 'SCIENCE TECHNOLOGY ENGINEERING MATHEMATICS'],
    category: 'SHS',
  },
  {
    label: 'ABM - ACCOUNTANCY, BUSINESS, AND MANAGEMENT',
    shortCode: 'ABM',
    aliases: ['ABM', 'ACCOUNTANCY BUSINESS MANAGEMENT'],
    category: 'SHS',
  },
  {
    label: 'HUMSS - HUMANITIES AND SOCIAL SCIENCES',
    shortCode: 'HUMSS',
    aliases: ['HUMSS', 'HUMANITIES SOCIAL SCIENCES'],
    category: 'SHS',
  },
  {
    label: 'GAS - GENERAL ACADEMIC STRAND',
    shortCode: 'GAS',
    aliases: ['GAS', 'GENERAL ACADEMIC STRAND'],
    category: 'SHS',
  },
  {
    label: 'TVL - INFORMATION AND COMMUNICATIONS TECHNOLOGY (ICT)',
    shortCode: 'TVL-ICT',
    aliases: ['TVL ICT', 'ICT', 'INFORMATION COMMUNICATIONS TECHNOLOGY'],
    category: 'SHS',
  },
  {
    label: 'TVL - HOME ECONOMICS (HE)',
    shortCode: 'TVL-HE',
    aliases: ['TVL HE', 'HOME ECONOMICS'],
    category: 'SHS',
  },
  {
    label: 'TVL - INDUSTRIAL ARTS (IA)',
    shortCode: 'TVL-IA',
    aliases: ['TVL IA', 'INDUSTRIAL ARTS'],
    category: 'SHS',
  },
  {
    label: 'TVL - AGRI-FISHERY ARTS (AFA)',
    shortCode: 'TVL-AFA',
    aliases: ['TVL AFA', 'AGRI FISHERY ARTS'],
    category: 'SHS',
  },
  {
    label: 'ARTS AND DESIGN TRACK',
    shortCode: 'A&D',
    aliases: ['ARTS AND DESIGN', 'SHS ARTS'],
    category: 'SHS',
  },
  {
    label: 'SPORTS TRACK',
    shortCode: 'SPORTS',
    aliases: ['SPORTS TRACK', 'SHS SPORTS'],
    category: 'SHS',
  },

  // Common TESDA / Vocational NC II & III
  {
    label: 'COOKERY NC II',
    shortCode: 'NC II',
    aliases: ['COOKERY', 'COOKING', 'CHEF', 'TESDA COOKERY'],
    category: 'TESDA',
  },
  {
    label: 'FOOD AND BEVERAGE SERVICES NC II',
    shortCode: 'FBS NC II',
    aliases: ['FOOD AND BEVERAGE', 'FOOD BEV', 'FBS', 'WAITSTAFF'],
    category: 'TESDA',
  },
  {
    label: 'BREAD AND PASTRY PRODUCTION NC II',
    shortCode: 'BPP NC II',
    aliases: ['BREAD AND PASTRY', 'BAKING', 'BPP', 'PASTRY'],
    category: 'TESDA',
  },
  {
    label: 'HOUSEKEEPING NC II',
    shortCode: 'NC II',
    aliases: ['HOUSEKEEPING', 'ROOM ATTENDANT'],
    category: 'TESDA',
  },
  {
    label: 'FRONT OFFICE SERVICES NC II',
    shortCode: 'FOS NC II',
    aliases: ['FRONT OFFICE', 'RECEPTIONIST', 'FOS'],
    category: 'TESDA',
  },
  {
    label: 'BARISTA NC II',
    shortCode: 'NC II',
    aliases: ['BARISTA', 'COFFEE'],
    category: 'TESDA',
  },
  {
    label: 'DRIVING NC II',
    shortCode: 'NC II',
    aliases: ['DRIVING', 'DRIVER'],
    category: 'TESDA',
  },
  {
    label: 'AUTOMOTIVE SERVICING NC II',
    shortCode: 'NC II',
    aliases: ['AUTOMOTIVE', 'MECHANIC', 'AUTO SERVICING'],
    category: 'TESDA',
  },
  {
    label: 'MOTORCYCLE / SMALL ENGINE SERVICING NC II',
    shortCode: 'NC II',
    aliases: ['MOTORCYCLE', 'SMALL ENGINE', 'MOTOR MECHANIC'],
    category: 'TESDA',
  },
  {
    label: 'ELECTRICAL INSTALLATION AND MAINTENANCE NC II',
    shortCode: 'EIM NC II',
    aliases: ['ELECTRICAL INSTALLATION', 'EIM', 'ELECTRICIAN'],
    category: 'TESDA',
  },
  {
    label: 'SHIELDED METAL ARC WELDING (SMAW) NC II',
    shortCode: 'SMAW NC II',
    aliases: ['SMAW', 'WELDING', 'WELDER', 'ARC WELDING'],
    category: 'TESDA',
  },
  {
    label: 'COMPUTER SYSTEMS SERVICING (CSS) NC II',
    shortCode: 'CSS NC II',
    aliases: ['CSS', 'COMPUTER SYSTEMS SERVICING', 'PC REPAIR', 'TECH SUPPORT'],
    category: 'TESDA',
  },
  {
    label: 'BOOKKEEPING NC III',
    shortCode: 'NC III',
    aliases: ['BOOKKEEPING', 'BOOKKEEPER'],
    category: 'TESDA',
  },
  {
    label: 'EVENTS MANAGEMENT SERVICES NC III',
    shortCode: 'EMS NC III',
    aliases: ['EVENTS MANAGEMENT', 'EMS'],
    category: 'TESDA',
  },
  {
    label: 'CAREGIVING NC II',
    shortCode: 'NC II',
    aliases: ['CAREGIVING', 'CAREGIVER'],
    category: 'TESDA',
  },
  {
    label: 'HEALTH CARE SERVICES NC II',
    shortCode: 'HCS NC II',
    aliases: ['HEALTH CARE', 'HCS', 'NURSING AIDE'],
    category: 'TESDA',
  },
  {
    label: 'REFRIGERATION AND AIR CONDITIONING (RAC) SERVICING NC II',
    shortCode: 'RAC NC II',
    aliases: ['RAC', 'AIRCON', 'REFRIGERATION', 'HVAC'],
    category: 'TESDA',
  },
  {
    label: 'HEAVY EQUIPMENT OPERATION (HEO)',
    shortCode: 'HEO',
    aliases: ['HEO', 'HEAVY EQUIPMENT', 'BACKHOE', 'FORKLIFT'],
    category: 'TESDA',
  },
  {
    label: 'CARPENTRY NC II',
    shortCode: 'NC II',
    aliases: ['CARPENTRY', 'CARPENTER'],
    category: 'TESDA',
  },
  {
    label: 'PLUMBING NC II',
    shortCode: 'NC II',
    aliases: ['PLUMBING', 'PLUMBER'],
    category: 'TESDA',
  },
  {
    label: 'AGRICULTURAL CROPS PRODUCTION NC II',
    shortCode: 'ACP NC II',
    aliases: ['AGRICULTURAL CROPS', 'ACP', 'FARMING'],
    category: 'TESDA',
  },
  {
    label: 'ORGANIC AGRICULTURE PRODUCTION NC II',
    shortCode: 'OAP NC II',
    aliases: ['ORGANIC AGRICULTURE', 'OAP'],
    category: 'TESDA',
  },
];

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function preferredCategoryFromEducation(educationLevel?: string): CourseCategory | null {
  if (!educationLevel) return null;
  const lower = educationLevel.toLowerCase();
  if (lower.includes('senior high') || lower.includes('shs')) return 'SHS';
  if (lower.includes('tesda') || lower.includes('vocational')) return 'TESDA';
  if (lower.includes('college') || lower.includes('bachelor') || lower.includes('undergraduate')) {
    return 'College';
  }
  return null;
}

export function searchCourses(
  rawQuery: string,
  maxResults = 7,
  educationLevel?: string
): CourseEntry[] {
  const q = rawQuery.trim().toUpperCase();
  if (q.length < 2) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const boostedCategory = preferredCategoryFromEducation(educationLevel);

  const scored: Array<{ entry: CourseEntry; score: number }> = [];

  for (const entry of PH_COURSES) {
    const label = entry.label.toUpperCase();
    const shortCode = (entry.shortCode || '').toUpperCase();
    const aliases = entry.aliases.map((a) => a.toUpperCase());

    let score = 0;

    // 1. Exact shortCode or alias match
    if (shortCode === q || aliases.includes(q)) {
      score = 100;
    } else if (shortCode && shortCode.startsWith(q)) {
      score = 92;
    } else if (label === q) {
      score = 95;
    } else if (label.startsWith(q)) {
      score = 88;
    } else if (label.includes(q)) {
      score = 82;
    } else if (aliases.some((a) => a.startsWith(q) || a.includes(q))) {
      score = 78;
    } else if (tokens.length > 1) {
      // 3. Multi-word token match
      const haystack = `${label} ${shortCode} ${aliases.join(' ')}`;
      if (tokens.every((t) => haystack.includes(t))) {
        score = 70;
      }
    }

    // 4. Light typo tolerance (Levenshtein <= 2 against words >= 5 chars)
    if (score === 0) {
      const targetWords = `${label} ${aliases.join(' ')}`
        .replace(/[^A-Z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 5);

      const queryWords = tokens.filter((t) => t.length >= 4);
      if (queryWords.length > 0) {
        const allFuzzyMatched = queryWords.every((qw) =>
          targetWords.some((tw) => {
            if (tw.includes(qw)) return true;
            const dist = levenshtein(qw, tw.slice(0, Math.max(qw.length, tw.length)));
            if (dist <= 2) return true;
            return levenshtein(qw, tw) <= 2;
          })
        );
        if (allFuzzyMatched) {
          score = 55;
        }
      }
    }

    if (score > 0) {
      if (boostedCategory && entry.category === boostedCategory) {
        score += 5;
      }
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.label.localeCompare(b.entry.label));

  const seen = new Set<string>();
  const results: CourseEntry[] = [];
  for (const item of scored) {
    if (seen.has(item.entry.label)) continue;
    seen.add(item.entry.label);
    results.push(item.entry);
    if (results.length >= maxResults) break;
  }

  return results;
}
