import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing required server env vars: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const args = new Set(process.argv.slice(2));
const isCleanup = args.has('--cleanup');
const isPendingMode = args.has('--pending');

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const NOW_ISO = new Date().toISOString();
const TODAY_STR = NOW_ISO.slice(0, 10);
const ONE_YEAR_FROM_NOW = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

interface DemoEmployerSeed {
  employerId: string;
  email: string;
  password: string;
  companyName: string;
  representativeName: string;
  position: string;
  phone: string;
  industry: string;
  subCategory: string;
  address: string;
  barangay: string;
  website: string;
  tagline: string;
  description: string;
  dtiRegNo: string;
  jobs: Array<{
    id: string;
    title: string;
    category: string;
    employmentType: string;
    workLocation: string;
    vacanciesCount: number;
    salaryRange: string;
    minEducation: string;
    preferredCourses: string[];
    skills: string[];
    perks: string[];
    description: string;
    responsibilities: string[];
  }>;
}

const DEMO_EMPLOYERS: DemoEmployerSeed[] = [
  {
    employerId: 'emp_demo_tech_002',
    email: 'carlo.mendoza@example.com',
    password: 'ByteWorks!2026',
    companyName: 'MINDORO BYTEWORKS IT SOLUTIONS',
    representativeName: 'CARLO MENDOZA',
    position: 'OPERATIONS MANAGER',
    phone: '0917-000-0148',
    industry: 'INFORMATION & COMMUNICATIONS TECHNOLOGY (ICT)',
    subCategory: 'WEB/POS SOFTWARE, NETWORKING & IT SUPPORT SERVICES',
    address: 'UNIT 2B, RIZAL STREET, BARANGAY BAGUMBAYAN, ROXAS, ORIENTAL MINDORO',
    barangay: 'Bagumbayan',
    website: 'https://example.com/mindoro-byteworks',
    tagline: 'Practical web systems, point-of-sale setups, and reliable IT support for local businesses.',
    description:
      'Mindoro Byteworks builds lightweight point-of-sale tools, custom web trackers, and structured office networks for SMEs across southern Oriental Mindoro. We welcome fresh graduates and hands-on builders who learn fast and care about clear documentation.',
    dtiRegNo: '00000000-DEMO',
    jobs: [
      {
        id: 'job_demo_201',
        title: 'JUNIOR WEB & POS DEVELOPER',
        category: 'Information Technology & Software',
        employmentType: 'Full-time',
        workLocation: 'Hybrid',
        vacanciesCount: 2,
        salaryRange: '₱18,000 - ₱24,000/month',
        minEducation: 'College Graduate',
        preferredCourses: ['BS COMPUTER SCIENCE', 'BS INFORMATION TECHNOLOGY'],
        skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'REST APIs', 'Git'],
        perks: ['SSS / PhilHealth / Pag-IBIG', '13th-Month Pay', 'Flexible Hours', 'Learning Allowance'],
        description:
          'Build and maintain lightweight web-based POS systems, inventory dashboards, and client tracking apps for local SMEs in Roxas and southern Oriental Mindoro.',
        responsibilities: [
          'Develop responsive React & TypeScript interfaces for POS and inventory workflows.',
          'Build and maintain Node.js REST APIs backed by PostgreSQL.',
          'Document deployments and assist with client onboarding and bug fixes.',
        ],
      },
      {
        id: 'job_demo_202',
        title: 'IT SUPPORT & NETWORK TECHNICIAN',
        category: 'Information Technology & Software',
        employmentType: 'Full-time',
        workLocation: 'On-site',
        vacanciesCount: 2,
        salaryRange: '₱14,000 - ₱17,500/month',
        minEducation: 'Vocational / TESDA',
        preferredCourses: [
          'NC II COMPUTER SYSTEMS SERVICING',
          'BS COMPUTER SCIENCE',
          'BS INFORMATION TECHNOLOGY',
          'BS COMPUTER ENGINEERING',
        ],
        skills: [
          'LAN/Wi-Fi Troubleshooting',
          'Hardware Diagnostics',
          'Windows Administration',
          'Router Setup',
          'Customer Support',
        ],
        perks: ['SSS / PhilHealth / Pag-IBIG', '13th-Month Pay', 'Field Transport Allowance', 'Overtime Pay'],
        description:
          'Provide on-site hardware diagnostics, structured LAN/Wi-Fi setup, and friendly technical support for partner offices and retail stores.',
        responsibilities: [
          'Install and troubleshoot routers, switches, POS terminals, and office workstations.',
          'Perform preventative hardware maintenance and Windows OS configuration.',
          'Respond to client support tickets and log clear service reports.',
        ],
      },
    ],
  },
  {
    employerId: 'emp_demo_tech_003',
    email: 'camille.santos@example.com',
    password: 'KathaTech!2026',
    companyName: 'KATHAWORKS CREATIVE TECHNOLOGY',
    representativeName: 'CAMILLE SANTOS',
    position: 'CREATIVE TECHNOLOGY DIRECTOR',
    phone: '0917-000-0264',
    industry: 'INFORMATION & COMMUNICATIONS TECHNOLOGY (ICT) / CREATIVE INDUSTRIES',
    subCategory: 'SOFTWARE DEVELOPMENT, INTERACTIVE MEDIA & CREATIVE TECHNOLOGY',
    address: 'UNIT 3A, NATIONAL HIGHWAY, BARANGAY DANGAY, ROXAS, ORIENTAL MINDORO',
    barangay: 'Dangay',
    website: 'https://example.com/kathaworks-creative-tech',
    tagline: 'Where full-stack software meets interactive design, motion, and digital storytelling.',
    description:
      'KathaWorks bridges software engineering and creative direction. We build responsive web platforms, animated campaign microsites, interactive event visuals, and product demos for local enterprises, tourism initiatives, and remote startup clients. Developers with an eye for design—and designers curious about code—thrive here.',
    dtiRegNo: '00000000-DEMO-CT',
    jobs: [
      {
        id: 'job_demo_301',
        title: 'CREATIVE TECHNOLOGIST (INTERACTIVE WEB)',
        category: 'Information Technology & Software',
        employmentType: 'Full-time',
        workLocation: 'Hybrid',
        vacanciesCount: 1,
        salaryRange: '₱22,000 - ₱32,000/month',
        minEducation: 'College Graduate',
        preferredCourses: [
          'BS COMPUTER SCIENCE',
          'BS INFORMATION TECHNOLOGY',
          'BS ENTERTAINMENT AND MULTIMEDIA COMPUTING',
        ],
        skills: ['React', 'TypeScript', 'Tailwind CSS', 'Three.js', 'GSAP', 'HTML5 Canvas', 'Figma'],
        perks: [
          'SSS / PhilHealth / Pag-IBIG',
          '13th-Month Pay',
          'Hybrid Work Setup',
          'Creative Tools & Software Allowance',
        ],
        description:
          'Craft interactive campaign microsites, smooth motion interfaces, and creative web experiences combining modern frontend engineering with visual storytelling.',
        responsibilities: [
          'Translate Figma prototypes into responsive React, Tailwind CSS, and GSAP animations.',
          'Build interactive HTML5 Canvas and Three.js product showcases.',
          'Collaborate with designers and backend engineers to ship fast, accessible pages.',
        ],
      },
      {
        id: 'job_demo_302',
        title: 'FULL-STACK WEB & APP DEVELOPER',
        category: 'Information Technology & Software',
        employmentType: 'Full-time',
        workLocation: 'Hybrid',
        vacanciesCount: 2,
        salaryRange: '₱20,000 - ₱30,000/month',
        minEducation: 'College Graduate',
        preferredCourses: ['BS COMPUTER SCIENCE', 'BS INFORMATION TECHNOLOGY', 'BS COMPUTER ENGINEERING'],
        skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST APIs', 'Git', 'Cloud Deployment'],
        perks: [
          'SSS / PhilHealth / Pag-IBIG',
          '13th-Month Pay',
          'Flexible Hours',
          'Learning & Certification Stipend',
        ],
        description:
          'Design, build, and deploy full-stack web applications and digital platforms for local enterprises, tourism initiatives, and startup partners.',
        responsibilities: [
          'Architect and ship TypeScript, React, and Node.js features end-to-end.',
          'Design clean PostgreSQL schemas and secure REST APIs.',
          'Manage Git workflows, automated builds, and cloud deployments.',
        ],
      },
      {
        id: 'job_demo_303',
        title: 'MULTIMEDIA & MOTION GRAPHICS DESIGNER',
        category: 'Creative, Media & Design',
        employmentType: 'Full-time',
        workLocation: 'Remote',
        vacanciesCount: 1,
        salaryRange: '₱16,000 - ₱24,000/month',
        minEducation: 'Undergraduate',
        preferredCourses: [
          'BS ENTERTAINMENT AND MULTIMEDIA COMPUTING',
          'BA MULTIMEDIA ARTS',
          'BS INFORMATION TECHNOLOGY',
          'BS COMPUTER SCIENCE',
        ],
        skills: [
          'Figma',
          'Adobe After Effects',
          'Blender',
          'Canva',
          'CapCut',
          'Motion Graphics',
          'UI Prototyping',
        ],
        perks: ['SSS / PhilHealth / Pag-IBIG', '13th-Month Pay', 'Project Bonuses', 'Portfolio-Friendly Credits'],
        description:
          'Produce motion graphics, event visuals, product demo reels, and clean UI prototypes for local and remote digital campaigns.',
        responsibilities: [
          'Create engaging 2D/3D motion graphics using After Effects, Blender, and CapCut.',
          'Design brand assets and interactive UI prototypes in Figma and Canva.',
          'Deliver polished visual exports optimized for web and social campaigns.',
        ],
      },
    ],
  },
];

async function findAuthUserByEmail(email: string) {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return data.users.find((u) => (u.email || '').toLowerCase() === email.toLowerCase()) || null;
}

async function runCleanup() {
  console.log('Running cleanup for demo employers and their 5 job vacancies...');
  const jobIds = DEMO_EMPLOYERS.flatMap((e) => e.jobs.map((j) => j.id));
  const employerIds = DEMO_EMPLOYERS.map((e) => e.employerId);

  await admin.from('job_posts').delete().in('id', jobIds);
  await admin.from('employer_profiles').delete().in('id', employerIds);

  for (const emp of DEMO_EMPLOYERS) {
    const authUser = await findAuthUserByEmail(emp.email);
    if (authUser) {
      await admin.from('users').delete().eq('id', authUser.id);
      await admin.auth.admin.deleteUser(authUser.id);
      console.log(`Removed auth + user + profile for ${emp.email}`);
    } else {
      await admin.from('users').delete().ilike('email', emp.email);
      console.log(`Cleaned up DB rows for ${emp.email} (no auth user found)`);
    }
  }
  console.log('Cleanup complete.');
}

async function runSeed() {
  const statusVal = isPendingMode ? 'pending' : 'verified';
  const isVerified = !isPendingMode;
  console.log(`Seeding 2 demo employers (status: ${statusVal}) and 5 job vacancies...`);

  for (const emp of DEMO_EMPLOYERS) {
    // 1. Idempotent Auth user upsert
    let authUser = await findAuthUserByEmail(emp.email);
    if (!authUser) {
      const { data, error } = await admin.auth.admin.createUser({
        email: emp.email,
        password: emp.password,
        email_confirm: true,
        app_metadata: { role: 'employer' },
        user_metadata: { full_name: emp.companyName, role: 'employer' },
      });
      if (error || !data.user) throw error || new Error(`Failed to create auth user ${emp.email}`);
      authUser = data.user;
      console.log(`Created auth user: ${emp.email} (${authUser.id})`);
    } else {
      const { error } = await admin.auth.admin.updateUserById(authUser.id, {
        password: emp.password,
        email_confirm: true,
        app_metadata: { role: 'employer' },
        user_metadata: { full_name: emp.companyName, role: 'employer' },
      });
      if (error) throw error;
      console.log(`Updated existing auth user: ${emp.email} (${authUser.id})`);
    }

    // 2. Upsert public.users
    const { error: userErr } = await admin.from('users').upsert(
      {
        id: authUser.id,
        email: emp.email,
        role: 'employer',
        name: emp.companyName,
        avatar: null,
        phone: emp.phone,
        is_account_verified: true,
        is_profile_completed: true,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      { onConflict: 'id' }
    );
    if (userErr) throw userErr;

    // 3. Upsert public.employer_profiles (explicit null for logo/permits)
    const { error: empErr } = await admin.from('employer_profiles').upsert(
      {
        id: emp.employerId,
        user_id: authUser.id,
        company_name: emp.companyName,
        representative_name: emp.representativeName,
        contact_number: emp.phone,
        email: emp.email,
        address: emp.address,
        municipality: 'Roxas',
        barangay: emp.barangay,
        industry: emp.industry,
        company_description: emp.description,
        description: emp.tagline,
        website: emp.website,
        logo_url: null,
        status: statusVal,
        is_profile_completed: true,
        profile_setup_completed_at: NOW_ISO,
        establishment_type: 'local_established',
        authorized_branch_manager: `${emp.representativeName} (${emp.position})`,
        hr_contact_person: emp.representativeName,
        hr_contact_number: emp.phone,
        branch_location: emp.address,
        dti_sec_registration: emp.dtiRegNo,
        mayors_permit_file: null,
        barangay_clearance_file: null,
        bir_2303_file: null,
        dti_sec_file: null,
        employer_type: 'private',
        is_renewal_exempt: false,
        verified_at: isVerified ? NOW_ISO : null,
        verification_expires_at: isVerified ? ONE_YEAR_FROM_NOW : null,
        documents: [],
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      { onConflict: 'id' }
    );
    if (empErr) throw empErr;
    console.log(`Upserted employer_profiles: ${emp.employerId} (${emp.companyName})`);

    // 4. Upsert job_posts
    for (const job of emp.jobs) {
      const { error: jobErr } = await admin.from('job_posts').upsert(
        {
          id: job.id,
          employer_id: emp.employerId,
          company_name: emp.companyName,
          company_logo: null,
          company_municipality: 'Roxas',
          company_verified: isVerified,
          title: job.title,
          category: job.category,
          industry: emp.industry,
          description: job.description,
          responsibilities: job.responsibilities,
          employment_type: job.employmentType,
          work_location: job.workLocation,
          municipality: 'Roxas',
          vacancies_count: job.vacanciesCount,
          salary_range: job.salaryRange,
          application_deadline: null,
          posted_date: TODAY_STR,
          status: 'active',
          min_educational_attainment: job.minEducation,
          preferred_degree: job.preferredCourses.join(', '),
          required_skills: job.skills,
          preferred_skills: job.skills,
          technical_skills: job.skills,
          required_certifications: [],
          other_qualifications: `Perks: ${job.perks.join(', ')}`,
          requirements: {
            acceptedCourses: job.preferredCourses,
            benefits: job.perks,
          },
          match_weights: { skills: 35, education: 25, experience: 25, eligibility: 15 },
          created_at: NOW_ISO,
          updated_at: NOW_ISO,
        },
        { onConflict: 'id' }
      );
      if (jobErr) throw jobErr;
      console.log(`  Upserted job_posts: ${job.id} (${job.title})`);
    }
  }

  console.log('Seed complete.');
}

(isCleanup ? runCleanup() : runSeed()).catch((err) => {
  console.error('Seed script failed:', err?.message || err);
  process.exit(1);
});
