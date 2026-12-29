import React from 'react';
import { Document, Image, Page, Text, View, StyleSheet, pdf } from '@react-pdf/renderer';
import {
  AtsResumeData,
  dedupeLocationParts,
  sanitizeResumeFileName,
} from './atsResumeTypes';

export type { AtsResumeData };
export { sanitizeResumeFileName };

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    lineHeight: 1.4,
    paddingTop: 38,
    paddingBottom: 38,
    paddingHorizontal: 40,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerPhoto: {
    width: 78,
    height: 90,
    objectFit: 'cover',
    marginRight: 18,
  },
  headerRight: {
    flex: 1,
  },
  name: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 19,
    letterSpacing: 0.5,
    marginBottom: 6,
    color: '#000000',
  },
  contactRow: {
    flexDirection: 'row',
    marginBottom: 2,
    fontSize: 9.5,
    lineHeight: 1.35,
  },
  contactLabel: {
    fontFamily: 'Helvetica-Bold',
    width: 60,
    color: '#000000',
  },
  contactValue: {
    flex: 1,
    color: '#111827',
  },
  section: {
    marginTop: 10,
  },
  sectionHeading: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 10.5,
    letterSpacing: 0.4,
    borderBottomWidth: 0.75,
    borderBottomColor: '#52525B',
    paddingBottom: 3,
    marginBottom: 6,
    color: '#000000',
    width: '100%',
  },
  entry: {
    marginBottom: 8,
  },
  entryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 1.5,
  },
  entryTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9.75,
    color: '#111827',
    flex: 1,
    paddingRight: 8,
  },
  entryDate: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9.25,
    color: '#111827',
  },
  schoolLine: {
    fontSize: 9.5,
    color: '#1F2937',
    marginBottom: 2,
  },
  paragraph: {
    fontSize: 9.5,
    lineHeight: 1.4,
    color: '#111827',
  },
  bulletRow: {
    flexDirection: 'row',
    marginBottom: 2,
    paddingLeft: 6,
  },
  bulletGlyph: {
    width: 10,
    fontSize: 9.25,
    color: '#111827',
  },
  bulletText: {
    flex: 1,
    fontSize: 9.25,
    lineHeight: 1.38,
    color: '#111827',
  },
  boldInline: {
    fontFamily: 'Helvetica-Bold',
    color: '#000000',
  },
});

async function resolveSafePhotoDataUrl(url?: string): Promise<string | undefined> {
  if (!url || !url.trim()) return undefined;
  if (url.startsWith('data:image/')) return url;
  try {
    const resp = await fetch(url, { mode: 'cors' });
    if (!resp.ok) return undefined;
    const blob = await resp.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Image conversion failed'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

export const AtsResumePdfDocument: React.FC<{ data: AtsResumeData; safePhotoDataUrl?: string }> = ({
  data,
  safePhotoDataUrl,
}) => {
  const cleanAddress = dedupeLocationParts([data.location]);
  const website = (data.linkedinUrl || data.portfolioUrl || '').trim();
  const showPhoto = Boolean(data.includePhoto && safePhotoDataUrl);

  const certItems = (data.certifications || [])
    .map((c) => {
      const meta = [c.issuer, c.date].filter(Boolean).join(', ');
      return meta ? `${c.name} (${meta})` : c.name;
    })
    .filter(Boolean);

  const awardsActivities = [
    ...(data.awards || []).map((a) =>
      [a.title, a.organization, a.date].filter(Boolean).join(' — ')
    ),
    ...(data.volunteer || []).map((v) =>
      [v.title, v.organization, v.description].filter(Boolean).join(' — ')
    ),
  ].filter(Boolean);

  const languages = (data.languages || []).filter(Boolean);
  const skills = (data.skills || []).filter(Boolean);
  const hasAdditionalInfo =
    skills.length > 0 ||
    languages.length > 0 ||
    certItems.length > 0 ||
    awardsActivities.length > 0;

  return (
    <Document title={`${(data.fullName || 'RESUME').toUpperCase()} - ATS Resume`}>
      <Page size="A4" style={styles.page}>
        {/* A. Header Block */}
        <View style={styles.headerRow}>
          {showPhoto && safePhotoDataUrl ? (
            <Image src={safePhotoDataUrl} style={styles.headerPhoto} />
          ) : null}
          <View style={styles.headerRight}>
            <Text style={styles.name}>{(data.fullName || '').toUpperCase()}</Text>
            {cleanAddress ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>Address:</Text>
                <Text style={styles.contactValue}>{cleanAddress}</Text>
              </View>
            ) : null}
            {data.phone ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>Phone:</Text>
                <Text style={styles.contactValue}>{data.phone}</Text>
              </View>
            ) : null}
            {data.email ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>Email:</Text>
                <Text style={styles.contactValue}>{data.email}</Text>
              </View>
            ) : null}
            {website ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>Website:</Text>
                <Text style={styles.contactValue}>{website}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* B. SUMMARY */}
        {data.summary && data.summary.trim().length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>SUMMARY</Text>
            <Text style={styles.paragraph}>{data.summary.trim()}</Text>
          </View>
        ) : null}

        {/* C. WORK EXPERIENCE */}
        {data.experience && data.experience.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>WORK EXPERIENCE</Text>
            {data.experience.map((exp) => {
              const dateRange = [exp.startDate, exp.current ? 'Present' : exp.endDate]
                .filter(Boolean)
                .join(' - ');
              return (
                <View key={exp.id} style={styles.entry} wrap={false}>
                  <View style={styles.entryHeaderRow}>
                    <Text style={styles.entryTitle}>
                      {[exp.jobTitle, exp.company].filter(Boolean).join(', ')}
                    </Text>
                    {dateRange ? <Text style={styles.entryDate}>{dateRange}</Text> : null}
                  </View>
                  {(exp.bullets || [])
                    .filter((b) => b.trim().length > 0)
                    .map((b, i) => (
                      <View key={i} style={styles.bulletRow}>
                        <Text style={styles.bulletGlyph}>•</Text>
                        <Text style={styles.bulletText}>{b.trim()}</Text>
                      </View>
                    ))}
                </View>
              );
            })}
          </View>
        ) : null}

        {/* D. PROJECTS */}
        {data.projects && data.projects.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>PROJECTS</Text>
            {data.projects.map((proj) => (
              <View key={proj.id} style={styles.entry} wrap={false}>
                <View style={styles.entryHeaderRow}>
                  <Text style={styles.entryTitle}>
                    {[proj.name, proj.role].filter(Boolean).join(', ')}
                  </Text>
                  {proj.dates ? <Text style={styles.entryDate}>{proj.dates}</Text> : null}
                </View>
                {proj.url ? <Text style={styles.schoolLine}>{proj.url}</Text> : null}
                {(proj.bullets || [])
                  .filter((b) => b.trim().length > 0)
                  .map((b, i) => (
                    <View key={i} style={styles.bulletRow}>
                      <Text style={styles.bulletGlyph}>•</Text>
                      <Text style={styles.bulletText}>{b.trim()}</Text>
                    </View>
                  ))}
              </View>
            ))}
          </View>
        ) : null}

        {/* E. EDUCATION */}
        {data.education && data.education.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>EDUCATION</Text>
            {data.education.map((edu) => {
              const eduDates = [edu.startDate, edu.graduationDate].filter(Boolean).join(' - ');
              return (
                <View key={edu.id} style={styles.entry} wrap={false}>
                  <View style={styles.entryHeaderRow}>
                    <Text style={styles.entryTitle}>{edu.degree}</Text>
                    {eduDates ? <Text style={styles.entryDate}>{eduDates}</Text> : null}
                  </View>
                  {edu.school ? <Text style={styles.schoolLine}>{edu.school}</Text> : null}
                  {edu.major ? (
                    <View style={styles.bulletRow}>
                      <Text style={styles.bulletGlyph}>•</Text>
                      <Text style={styles.bulletText}>Major in {edu.major}.</Text>
                    </View>
                  ) : null}
                  {edu.thesis ? (
                    <View style={styles.bulletRow}>
                      <Text style={styles.bulletGlyph}>•</Text>
                      <Text style={styles.bulletText}>Thesis on "{edu.thesis}".</Text>
                    </View>
                  ) : null}
                  {edu.coursework ? (
                    <View style={styles.bulletRow}>
                      <Text style={styles.bulletGlyph}>•</Text>
                      <Text style={styles.bulletText}>Relevant coursework in {edu.coursework}.</Text>
                    </View>
                  ) : null}
                  {edu.honors ? (
                    <View style={styles.bulletRow}>
                      <Text style={styles.bulletGlyph}>•</Text>
                      <Text style={styles.bulletText}>Honors: {edu.honors}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {/* F. ADDITIONAL INFORMATION */}
        {hasAdditionalInfo ? (
          <View style={styles.section} wrap={false}>
            <Text style={styles.sectionHeading}>ADDITIONAL INFORMATION</Text>
            {skills.length > 0 ? (
              <View style={styles.bulletRow}>
                <Text style={styles.bulletGlyph}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={styles.boldInline}>
                    {data.skillsLabel === 'Skills' ? 'Skills: ' : 'Technical Skills: '}
                  </Text>
                  {skills.join(', ')}
                </Text>
              </View>
            ) : null}
            {languages.length > 0 ? (
              <View style={styles.bulletRow}>
                <Text style={styles.bulletGlyph}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={styles.boldInline}>Languages: </Text>
                  {languages.join(', ')}
                </Text>
              </View>
            ) : null}
            {certItems.length > 0 ? (
              <View style={styles.bulletRow}>
                <Text style={styles.bulletGlyph}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={styles.boldInline}>Certifications: </Text>
                  {certItems.join(', ')}
                </Text>
              </View>
            ) : null}
            {awardsActivities.length > 0 ? (
              <View style={styles.bulletRow}>
                <Text style={styles.bulletGlyph}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={styles.boldInline}>Awards/Activities: </Text>
                  {awardsActivities.join('; ')}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </Page>
    </Document>
  );
};

export async function generateAtsResumePdfBlob(data: AtsResumeData): Promise<Blob> {
  const safePhotoDataUrl = data.includePhoto
    ? await resolveSafePhotoDataUrl(data.photoUrl)
    : undefined;
  return await pdf(
    <AtsResumePdfDocument data={data} safePhotoDataUrl={safePhotoDataUrl} />
  ).toBlob();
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
