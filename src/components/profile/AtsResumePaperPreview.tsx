import React, { useEffect, useRef, useState } from 'react';
import { AtsResumeData, dedupeLocationParts } from '../../utils/atsResumeTypes';

export interface AtsResumePaperPreviewProps {
  data: AtsResumeData;
  onTogglePhoto?: (next: boolean) => void;
}

const A4_WIDTH_PX = 794;
const A4_MIN_HEIGHT_PX = 1123;

export const AtsResumePaperPreview: React.FC<AtsResumePaperPreviewProps> = ({
  data,
  onTogglePhoto,
}) => {
  const [photoErr, setPhotoErr] = useState(false);
  const [zoomMode, setZoomMode] = useState<'fit' | '100'>('fit');
  const [containerWidth, setContainerWidth] = useState<number>(A4_WIDTH_PX);
  const [paperHeight, setPaperHeight] = useState<number>(A4_MIN_HEIGHT_PX);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPhotoErr(false);
  }, [data.photoUrl]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 0) setContainerWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = paperRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const h = entries[0]?.contentRect?.height;
      if (h && h > 0) setPaperHeight(Math.max(A4_MIN_HEIGHT_PX, h));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale =
    zoomMode === 'fit'
      ? Math.min(1, Math.max(0.35, containerWidth / A4_WIDTH_PX))
      : 1;

  const hasUploadedPhoto = Boolean(data.photoUrl && !photoErr);
  const showPhoto = Boolean(data.includePhoto && hasUploadedPhoto);
  const cleanAddress = dedupeLocationParts([data.location]);
  const website = (data.linkedinUrl || data.portfolioUrl || '').trim();
  const fullNameUpper = (data.fullName || 'YOUR FULL NAME').toUpperCase();
  const isLongName = fullNameUpper.length > 26;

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
  const skillsLabel = data.skillsLabel === 'Skills' ? 'Skills' : 'Technical Skills';
  const hasAdditionalInfo =
    skills.length > 0 ||
    languages.length > 0 ||
    certItems.length > 0 ||
    awardsActivities.length > 0;

  return (
    <div className="space-y-2.5">
      {/* Slim Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        {onTogglePhoto ? (
          <label
            title="Toggle off for text-only ATS submission."
            className={`inline-flex items-center gap-2 text-xs font-medium select-none ${
              hasUploadedPhoto
                ? 'text-slate-700 dark:text-slate-300 cursor-pointer'
                : 'text-slate-400 dark:text-slate-500 cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(data.includePhoto && hasUploadedPhoto)}
              disabled={!hasUploadedPhoto}
              onChange={(e) => onTogglePhoto(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#0B5FFF]"
            />
            <span>Show 2×2 Photo</span>
          </label>
        ) : (
          <span className="text-xs font-semibold text-slate-400">A4 Preview</span>
        )}

        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setZoomMode('fit')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              zoomMode === 'fit'
                ? 'bg-[#0B5FFF] text-[#FFFFFF]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Fit
          </button>
          <button
            type="button"
            onClick={() => setZoomMode('100')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              zoomMode === '100'
                ? 'bg-[#0B5FFF] text-[#FFFFFF]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            100%
          </button>
        </div>
      </div>

      {/* Cool Neutral Slate Mat */}
      <div className="bg-slate-100 dark:bg-slate-900/70 p-3 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-sm overflow-x-auto">
        <div
          ref={stageRef}
          className="w-full flex justify-center"
          style={{
            height: `${Math.ceil(paperHeight * scale)}px`,
          }}
        >
          <div
            ref={paperRef}
            className="ats-resume-sheet bg-[#FFFFFF] text-[#1F2937] shadow-md shrink-0"
            style={{
              width: `${A4_WIDTH_PX}px`,
              minHeight: `${A4_MIN_HEIGHT_PX}px`,
              padding: '48px 52px',
              boxSizing: 'border-box',
              transform: `scale(${scale})`,
              transformOrigin: 'top center',
            }}
          >
            {/* A. Header Block */}
            <div
              style={{
                width: '100%',
                display: showPhoto ? 'flex' : 'block',
                alignItems: 'flex-start',
                gap: '24px',
                marginBottom: '20px',
              }}
            >
              {showPhoto && (
                <img
                  src={data.photoUrl}
                  alt={fullNameUpper}
                  onError={() => setPhotoErr(true)}
                  style={{
                    width: '100px',
                    height: '112px',
                    objectFit: 'cover',
                    flexShrink: 0,
                    display: 'block',
                  }}
                />
              )}

              <div style={{ flex: 1, minWidth: 0 }}>
                <h2
                  style={{
                    fontSize: isLongName ? '22px' : '26px',
                    fontWeight: 700,
                    lineHeight: 1.12,
                    color: '#000000',
                    margin: '0 0 8px 0',
                    textTransform: 'uppercase',
                  }}
                >
                  {fullNameUpper}
                </h2>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '68px 1fr',
                    rowGap: '2px',
                    fontSize: '13px',
                    lineHeight: 1.4,
                  }}
                >
                  {cleanAddress && (
                    <>
                      <span style={{ fontWeight: 700, color: '#111827' }}>Address:</span>
                      <span style={{ fontWeight: 400, color: '#1F2937' }}>{cleanAddress}</span>
                    </>
                  )}
                  {data.phone && (
                    <>
                      <span style={{ fontWeight: 700, color: '#111827' }}>Phone:</span>
                      <span style={{ fontWeight: 400, color: '#1F2937' }}>{data.phone}</span>
                    </>
                  )}
                  {data.email && (
                    <>
                      <span style={{ fontWeight: 700, color: '#111827' }}>Email:</span>
                      <span style={{ fontWeight: 400, color: '#1F2937', wordBreak: 'break-all' }}>
                        {data.email}
                      </span>
                    </>
                  )}
                  {website && (
                    <>
                      <span style={{ fontWeight: 700, color: '#111827' }}>Website:</span>
                      <span style={{ fontWeight: 400, color: '#1F2937', wordBreak: 'break-all' }}>
                        {website}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* B. SUMMARY */}
            {data.summary && data.summary.trim().length > 0 && (
              <section style={{ width: '100%', display: 'block', marginBottom: '18px' }}>
                <h3
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#000000',
                    letterSpacing: '0.015em',
                    textTransform: 'uppercase',
                    margin: 0,
                  }}
                >
                  SUMMARY
                </h3>
                <div
                  style={{
                    width: '100%',
                    borderBottom: '1px solid #52525B',
                    marginTop: '4px',
                    marginBottom: '8px',
                  }}
                />
                <p
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 400,
                    lineHeight: 1.45,
                    color: '#1F2937',
                    margin: 0,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {data.summary.trim()}
                </p>
              </section>
            )}

            {/* C. WORK EXPERIENCE */}
            {data.experience && data.experience.length > 0 && (
              <section style={{ width: '100%', display: 'block', marginBottom: '18px' }}>
                <h3
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#000000',
                    letterSpacing: '0.015em',
                    textTransform: 'uppercase',
                    margin: 0,
                  }}
                >
                  WORK EXPERIENCE
                </h3>
                <div
                  style={{
                    width: '100%',
                    borderBottom: '1px solid #52525B',
                    marginTop: '4px',
                    marginBottom: '8px',
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {data.experience.map((exp) => {
                    const dateRange = [exp.startDate, exp.current ? 'Present' : exp.endDate]
                      .filter(Boolean)
                      .join(' - ');
                    return (
                      <div key={exp.id} style={{ width: '100%' }}>
                        <div
                          style={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'baseline',
                            gap: '12px',
                          }}
                        >
                          <span style={{ fontSize: '13px', fontWeight: 700, color: '#111827' }}>
                            {[exp.jobTitle, exp.company].filter(Boolean).join(', ')}
                          </span>
                          {dateRange && (
                            <span
                              style={{
                                fontSize: '12.5px',
                                fontWeight: 700,
                                color: '#111827',
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                              }}
                            >
                              {dateRange}
                            </span>
                          )}
                        </div>
                        {(exp.bullets || []).filter((b) => b.trim()).length > 0 && (
                          <ul
                            style={{
                              listStyleType: 'disc',
                              paddingLeft: '18px',
                              margin: '4px 0 0 0',
                              fontSize: '12.5px',
                              fontWeight: 400,
                              lineHeight: 1.4,
                              color: '#1F2937',
                            }}
                          >
                            {exp.bullets
                              .filter((b) => b.trim())
                              .map((b, i) => (
                                <li key={i} style={{ marginBottom: '2px' }}>
                                  {b.trim()}
                                </li>
                              ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* D. PROJECTS */}
            {data.projects && data.projects.length > 0 && (
              <section style={{ width: '100%', display: 'block', marginBottom: '18px' }}>
                <h3
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#000000',
                    letterSpacing: '0.015em',
                    textTransform: 'uppercase',
                    margin: 0,
                  }}
                >
                  PROJECTS
                </h3>
                <div
                  style={{
                    width: '100%',
                    borderBottom: '1px solid #52525B',
                    marginTop: '4px',
                    marginBottom: '8px',
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {data.projects.map((proj) => (
                    <div key={proj.id} style={{ width: '100%' }}>
                      <div
                        style={{
                          width: '100%',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'baseline',
                          gap: '12px',
                        }}
                      >
                        <span style={{ fontSize: '13px', fontWeight: 700, color: '#111827' }}>
                          {[proj.name, proj.role].filter(Boolean).join(', ')}
                        </span>
                        {proj.dates && (
                          <span
                            style={{
                              fontSize: '12.5px',
                              fontWeight: 700,
                              color: '#111827',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                            }}
                          >
                            {proj.dates}
                          </span>
                        )}
                      </div>
                      {proj.url && (
                        <p style={{ fontSize: '12px', color: '#374151', margin: '2px 0 0 0' }}>
                          {proj.url}
                        </p>
                      )}
                      {(proj.bullets || []).filter((b) => b.trim()).length > 0 && (
                        <ul
                          style={{
                            listStyleType: 'disc',
                            paddingLeft: '18px',
                            margin: '4px 0 0 0',
                            fontSize: '12.5px',
                            fontWeight: 400,
                            lineHeight: 1.4,
                            color: '#1F2937',
                          }}
                        >
                          {proj.bullets
                            .filter((b) => b.trim())
                            .map((b, i) => (
                              <li key={i} style={{ marginBottom: '2px' }}>
                                {b.trim()}
                              </li>
                            ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* E. EDUCATION */}
            {data.education && data.education.length > 0 && (
              <section style={{ width: '100%', display: 'block', marginBottom: '18px' }}>
                <h3
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#000000',
                    letterSpacing: '0.015em',
                    textTransform: 'uppercase',
                    margin: 0,
                  }}
                >
                  EDUCATION
                </h3>
                <div
                  style={{
                    width: '100%',
                    borderBottom: '1px solid #52525B',
                    marginTop: '4px',
                    marginBottom: '8px',
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {data.education.map((edu) => {
                    const eduDates = [edu.startDate, edu.graduationDate].filter(Boolean).join(' - ');
                    const eduBullets = [
                      edu.major ? `Major in ${edu.major}.` : '',
                      edu.thesis ? `Thesis on "${edu.thesis}".` : '',
                      edu.coursework ? `Relevant coursework in ${edu.coursework}.` : '',
                      edu.honors ? `Honors: ${edu.honors}` : '',
                    ].filter(Boolean);
                    return (
                      <div key={edu.id} style={{ width: '100%' }}>
                        <div
                          style={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'baseline',
                            gap: '12px',
                          }}
                        >
                          <span style={{ fontSize: '13px', fontWeight: 700, color: '#111827' }}>
                            {edu.degree}
                          </span>
                          {eduDates && (
                            <span
                              style={{
                                fontSize: '12.5px',
                                fontWeight: 700,
                                color: '#111827',
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                              }}
                            >
                              {eduDates}
                            </span>
                          )}
                        </div>
                        {edu.school && (
                          <p style={{ fontSize: '12.5px', fontWeight: 400, color: '#1F2937', margin: '1px 0 0 0' }}>
                            {edu.school}
                          </p>
                        )}
                        {eduBullets.length > 0 && (
                          <ul
                            style={{
                              listStyleType: 'disc',
                              paddingLeft: '18px',
                              margin: '3px 0 0 0',
                              fontSize: '12.5px',
                              fontWeight: 400,
                              lineHeight: 1.4,
                              color: '#1F2937',
                            }}
                          >
                            {eduBullets.map((b, i) => (
                              <li key={i} style={{ marginBottom: '2px' }}>
                                {b}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* F. ADDITIONAL INFORMATION */}
            {hasAdditionalInfo && (
              <section style={{ width: '100%', display: 'block' }}>
                <h3
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#000000',
                    letterSpacing: '0.015em',
                    textTransform: 'uppercase',
                    margin: 0,
                  }}
                >
                  ADDITIONAL INFORMATION
                </h3>
                <div
                  style={{
                    width: '100%',
                    borderBottom: '1px solid #52525B',
                    marginTop: '4px',
                    marginBottom: '8px',
                  }}
                />
                <ul
                  style={{
                    listStyleType: 'disc',
                    paddingLeft: '18px',
                    margin: 0,
                    fontSize: '12.5px',
                    fontWeight: 400,
                    lineHeight: 1.45,
                    color: '#1F2937',
                  }}
                >
                  {skills.length > 0 && (
                    <li style={{ marginBottom: '3px' }}>
                      <span style={{ fontWeight: 700, color: '#111827' }}>{skillsLabel}:</span>{' '}
                      {skills.join(', ')}
                    </li>
                  )}
                  {languages.length > 0 && (
                    <li style={{ marginBottom: '3px' }}>
                      <span style={{ fontWeight: 700, color: '#111827' }}>Languages:</span>{' '}
                      {languages.join(', ')}
                    </li>
                  )}
                  {certItems.length > 0 && (
                    <li style={{ marginBottom: '3px' }}>
                      <span style={{ fontWeight: 700, color: '#111827' }}>Certifications:</span>{' '}
                      {certItems.join(', ')}
                    </li>
                  )}
                  {awardsActivities.length > 0 && (
                    <li style={{ marginBottom: '3px' }}>
                      <span style={{ fontWeight: 700, color: '#111827' }}>Awards/Activities:</span>{' '}
                      {awardsActivities.join('; ')}
                    </li>
                  )}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
