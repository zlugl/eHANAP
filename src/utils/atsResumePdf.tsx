import React from 'react';
import { Document, Page, Text, View, StyleSheet, pdf } from '@react-pdf/renderer';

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
  graduationDate: string;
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
  volunteer: AtsResumeSimpleItem[];
  awards: AtsResumeSimpleItem[];
}

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 10,
    lineHeight: 1.4,
    paddingTop: 36,
    paddingBottom: 36,
    paddingHorizontal: 40,
    color: '#111111',
    backgroundColor: '#FFFFFF',
  },
  name: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 18,
    letterSpacing: 0.6,
    marginBottom: 4,
    color: '#000000',
  },
  contactLine: {
    fontSize: 9.5,
    color: '#222222',
    marginBottom: 2,
  },
  section: {
    marginTop: 12,
  },
  sectionHeading: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 10.5,
    letterSpacing: 0.5,
    borderBottomWidth: 1,
    borderBottomColor: '#222222',
    paddingBottom: 2,
    marginBottom: 6,
    color: '#000000',
  },
  entry: {
    marginBottom: 7,
  },
  entryTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 10,
    color: '#000000',
  },
  entryMeta: {
    fontSize: 9.5,
    color: '#333333',
    marginBottom: 2,
  },
  paragraph: {
    fontSize: 9.8,
    color: '#111111',
  },
  bullet: {
    fontSize: 9.6,
    marginLeft: 10,
    marginBottom: 2,
    color: '#111111',
  },
});

export const AtsResumePdfDocument: React.FC<{ data: AtsResumeData }> = ({ data }) => {
  const contactParts = [data.location, data.phone, data.email].filter((p) => Boolean(p && p.trim()));
  const linkParts = [data.linkedinUrl, data.portfolioUrl].filter((p) => Boolean(p && p.trim()));

  return (
    <Document title={`${(data.fullName || 'RESUME').toUpperCase()} - ATS Resume`}>
      <Page size="A4" style={styles.page}>
        {/* Header & Contact inside main body (never PDF header/footer, zero photo/icons) */}
        <View>
          <Text style={styles.name}>{(data.fullName || '').toUpperCase()}</Text>
          {contactParts.length > 0 && (
            <Text style={styles.contactLine}>{contactParts.join(' | ')}</Text>
          )}
          {linkParts.length > 0 && (
            <Text style={styles.contactLine}>{linkParts.join(' | ')}</Text>
          )}
        </View>

        {/* PROFESSIONAL SUMMARY */}
        {data.summary.trim().length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>PROFESSIONAL SUMMARY</Text>
            <Text style={styles.paragraph}>{data.summary.trim()}</Text>
          </View>
        )}

        {/* WORK EXPERIENCE */}
        {data.experience.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>WORK EXPERIENCE</Text>
            {data.experience.map((exp) => (
              <View key={exp.id} style={styles.entry}>
                <Text style={styles.entryTitle}>
                  {[exp.jobTitle.toUpperCase(), exp.company.toUpperCase()].filter(Boolean).join(' - ')}
                </Text>
                <Text style={styles.entryMeta}>
                  {[
                    exp.location,
                    [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' - '),
                  ]
                    .filter(Boolean)
                    .join(' | ')}
                </Text>
                {exp.bullets
                  .filter((b) => b.trim().length > 0)
                  .map((b, i) => (
                    <Text key={i} style={styles.bullet}>
                      - {b.trim()}
                    </Text>
                  ))}
              </View>
            ))}
          </View>
        )}

        {/* EDUCATION */}
        {data.education.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>EDUCATION</Text>
            {data.education.map((edu) => (
              <View key={edu.id} style={styles.entry}>
                <Text style={styles.entryTitle}>{edu.degree.toUpperCase()}</Text>
                <Text style={styles.entryMeta}>
                  {[edu.school.toUpperCase(), edu.graduationDate].filter(Boolean).join(' | ')}
                </Text>
                {edu.honors && <Text style={styles.paragraph}>Honors: {edu.honors}</Text>}
                {edu.coursework && (
                  <Text style={styles.paragraph}>Relevant Coursework: {edu.coursework}</Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* PROJECTS */}
        {data.projects.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>PROJECTS</Text>
            {data.projects.map((proj) => (
              <View key={proj.id} style={styles.entry}>
                <Text style={styles.entryTitle}>
                  {[proj.name.toUpperCase(), proj.role].filter(Boolean).join(' - ')}
                </Text>
                {(proj.dates || proj.url) && (
                  <Text style={styles.entryMeta}>
                    {[proj.dates, proj.url].filter(Boolean).join(' | ')}
                  </Text>
                )}
                {proj.bullets
                  .filter((b) => b.trim().length > 0)
                  .map((b, i) => (
                    <Text key={i} style={styles.bullet}>
                      - {b.trim()}
                    </Text>
                  ))}
              </View>
            ))}
          </View>
        )}

        {/* CERTIFICATIONS */}
        {data.certifications.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>CERTIFICATIONS</Text>
            {data.certifications.map((cert) => (
              <Text key={cert.id} style={styles.bullet}>
                - {[cert.name.toUpperCase(), cert.issuer, cert.date].filter(Boolean).join(' | ')}
              </Text>
            ))}
          </View>
        )}

        {/* SKILLS */}
        {data.skills.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>SKILLS</Text>
            <Text style={styles.paragraph}>{data.skills.join(', ')}</Text>
          </View>
        )}

        {/* VOLUNTEER EXPERIENCE (optional) */}
        {data.volunteer.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>VOLUNTEER EXPERIENCE</Text>
            {data.volunteer.map((v) => (
              <View key={v.id} style={styles.entry}>
                <Text style={styles.entryTitle}>
                  {[v.title.toUpperCase(), v.organization.toUpperCase()].filter(Boolean).join(' - ')}
                </Text>
                {v.date && <Text style={styles.entryMeta}>{v.date}</Text>}
                {v.description && <Text style={styles.paragraph}>{v.description}</Text>}
              </View>
            ))}
          </View>
        )}

        {/* AWARDS & ACHIEVEMENTS (optional) */}
        {data.awards.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>AWARDS &amp; ACHIEVEMENTS</Text>
            {data.awards.map((a) => (
              <Text key={a.id} style={styles.bullet}>
                - {[a.title.toUpperCase(), a.organization, a.date].filter(Boolean).join(' | ')}
              </Text>
            ))}
          </View>
        )}
      </Page>
    </Document>
  );
};

export function sanitizeResumeFileName(fullName: string): string {
  const clean = (fullName || 'SEEKER')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${clean || 'SEEKER'}_ATS_Resume.pdf`;
}

export async function generateAtsResumePdfBlob(data: AtsResumeData): Promise<Blob> {
  return await pdf(<AtsResumePdfDocument data={data} />).toBlob();
}

export async function downloadAtsResumePdf(data: AtsResumeData): Promise<void> {
  const blob = await generateAtsResumePdfBlob(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeResumeFileName(data.fullName);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
