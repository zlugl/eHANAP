import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isSeekerProfileComplete } from '../../utils/routeGuards';
import { EducationRecord, WorkExperienceRecord, CertificationRecord, ResumeFile } from '../../types';
import { useSeekerProfileForm } from '../../hooks/useSeekerProfileForm';
import {
  SeekerPersonalInfoModal,
  EducationModal,
  ExperienceModal,
  CertificationModal,
  CertificateLightbox,
} from './components';
import { SeekerProfileSetupWizard } from './SeekerProfileSetupWizard';
import { ResumeUploadModal } from './ResumeUploadModal';
import { ResumePDFExportModal } from '../../components/ResumePDFExportModal';
import { ResumeBuilderModal } from '../../components/ResumeBuilderModal';
import { AtsResumeModal } from '../../components/AtsResumeModal';
import { ProfileHub } from '../../components/profile/ProfileHub';
import { DetailedProfileView } from '../../components/profile/DetailedProfileView';
import { SeekerYourProfileView } from './components/SeekerYourProfileView';
import { SeekerJobSeekingStatusView } from './components/SeekerJobSeekingStatusView';
import { SeekerHelpCenterView } from './components/SeekerHelpCenterView';
import { getJobSeekingStatusDisplay } from '../../utils/jobSeekingStatus';
import { supabase } from '../../lib/supabase';

export interface SeekerProfilePageProps {
  onNavigate?: (view: string, params?: any) => void;
  params?: any;
}

export const SeekerProfilePage: React.FC<SeekerProfilePageProps> = ({ onNavigate, params }) => {
  const { currentUser, currentSeekerProfile, updateJobSeekerProfile, logout, showToast } = useApp();
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const form = useSeekerProfileForm(currentSeekerProfile);

  const [profileView, setProfileView] = useState<'hub' | 'detail' | 'your-profile' | 'job-status' | 'help-center'>(
    params?.mode === 'detail' || params?.edit ? 'your-profile' : 'hub'
  );
  const [isLogoutSheetOpen, setIsLogoutSheetOpen] = useState(false);
  const [liveJobSeekingStatus, setLiveJobSeekingStatus] = useState<string | null>(
    (currentSeekerProfile as any)?.jobSeekingStatus ?? null
  );

  useEffect(() => {
    if (!currentSeekerProfile?.id) return;
    let active = true;
    supabase
      .from('seeker_profiles')
      .select('job_seeking_status')
      .eq('id', currentSeekerProfile.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        if (data && 'job_seeking_status' in data) {
          setLiveJobSeekingStatus(data.job_seeking_status ?? null);
        }
      });
    return () => {
      active = false;
    };
  }, [currentSeekerProfile?.id]);
  const [isPersonalModalOpen, setIsPersonalModalOpen] = useState(Boolean(params?.edit));
  const [personalTab, setPersonalTab] = useState<
    'personal' | 'education' | 'experience' | 'skills' | 'certifications' | 'resumes'
  >('personal');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Document & builder modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isPDFModalOpen, setIsPDFModalOpen] = useState(false);
  const [isResumeBuilderOpen, setIsResumeBuilderOpen] = useState(false);
  const [isAtsModalOpen, setIsAtsModalOpen] = useState(false);
  const [selectedAtsResume, setSelectedAtsResume] = useState<ResumeFile | null>(null);

  // Record CRUD state
  const [isEduModalOpen, setIsEduModalOpen] = useState(false);
  const [editingEdu, setEditingEdu] = useState<EducationRecord | null>(null);
  const [isExpModalOpen, setIsExpModalOpen] = useState(false);
  const [editingExp, setEditingExp] = useState<WorkExperienceRecord | null>(null);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<CertificationRecord | null>(null);
  const [previewCertProof, setPreviewCertProof] = useState<{
    name: string;
    url: string;
    issuer?: string;
    date?: string;
  } | null>(null);

  useEffect(() => {
    if (params?.mode === 'detail') setProfileView('detail');
    if (params?.edit) {
      setProfileView('detail');
      setIsPersonalModalOpen(true);
    }
  }, [params?.mode, params?.edit]);

  if (!currentSeekerProfile) {
    return (
      <div className="min-h-screen bg-[#F7F7F8] flex items-center justify-center p-4 font-['Inter',sans-serif]">
        <div className="bg-[#FFFFFF] p-8 rounded-[20px] border border-[#EAEAEA] text-center max-w-md space-y-2">
          <User className="w-10 h-10 text-[#6B7280] mx-auto" />
          <h2 className="text-base font-semibold text-[#111111]">Job Seeker Profile Not Found</h2>
          <p className="text-xs text-[#6B7280]">
            Please sign in with a job seeker account to view your profile.
          </p>
        </div>
      </div>
    );
  }

  const isProfileSetupFinished = isSeekerProfileComplete(currentUser, currentSeekerProfile);
  if (!isProfileSetupFinished || showSetupWizard) {
    return (
      <SeekerProfileSetupWizard
        onComplete={(view) => {
          setShowSetupWizard(false);
          onNavigate?.(view || 'seeker-dashboard');
        }}
        onNavigate={(view) => {
          setShowSetupWizard(false);
          onNavigate?.(view);
        }}
      />
    );
  }

  // Strict owner permission check (matches by userId, profile id, or verified account email)
  const isOwner = Boolean(
    currentUser &&
      currentUser.role === 'job_seeker' &&
      (currentUser.id === currentSeekerProfile.userId ||
        currentUser.id === currentSeekerProfile.id ||
        (currentUser.email &&
          currentSeekerProfile.email &&
          currentUser.email.trim().toLowerCase() ===
            currentSeekerProfile.email.trim().toLowerCase()))
  );

  // Record CRUD Handlers
  const handleSaveEducation = (record: any, id?: string) => {
    if (!isOwner) return;
    let list = [...(currentSeekerProfile.education || [])];
    list = id
      ? list.map((item) => (item.id === id ? { ...item, ...record } : item))
      : [...list, { id: `edu-${Date.now()}`, ...record }];
    updateJobSeekerProfile(currentSeekerProfile.id, {
      education: list,
      primaryDegree: list[0]?.degreeCourse || currentSeekerProfile.primaryDegree,
      educationalAttainment:
        list[0]?.educationalAttainment || currentSeekerProfile.educationalAttainment,
    });
    setIsEduModalOpen(false);
    showToast({ title: 'Education Saved', message: 'Educational record updated.', type: 'success' });
  };

  const handleSaveExperience = (record: any, id?: string) => {
    if (!isOwner) return;
    let list = [...(currentSeekerProfile.workExperience || [])];
    list = id
      ? list.map((item) => (item.id === id ? { ...item, ...record } : item))
      : [...list, { id: `exp-${Date.now()}`, ...record }];
    updateJobSeekerProfile(currentSeekerProfile.id, { workExperience: list });
    setIsExpModalOpen(false);
    showToast({ title: 'Experience Saved', message: 'Work history updated.', type: 'success' });
  };

  const handleSaveCertification = (record: any, id?: string) => {
    if (!isOwner) return;
    let list = [...(currentSeekerProfile.certifications || [])];
    list = id
      ? list.map((item) => (item.id === id ? { ...item, ...record } : item))
      : [...list, { id: `cert-${Date.now()}`, ...record }];
    updateJobSeekerProfile(currentSeekerProfile.id, { certifications: list });
    setIsCertModalOpen(false);
    showToast({ title: 'Certificate Saved', message: 'Certification recorded.', type: 'success' });
  };

  const handleOpenAtsAudit = (res?: ResumeFile | null) => {
    setSelectedAtsResume(res || null);
    setIsAtsModalOpen(true);
  };

  const handleSaveCroppedPhotoBlob = async (blob: Blob) => {
    if (!isOwner || !currentSeekerProfile?.id) return;
    const ownerUuid = currentUser?.id || currentSeekerProfile.userId || currentSeekerProfile.id;
    const filePath = `${ownerUuid}/avatar-${Date.now()}.jpg`;

    let finalUrl = '';
    try {
      const { error: uploadErr } = await supabase.storage
        .from('resume-assets')
        .upload(filePath, blob, { contentType: 'image/jpeg', upsert: true });
      if (!uploadErr) {
        const { data: signed } = await supabase.storage
          .from('resume-assets')
          .createSignedUrl(filePath, 60 * 60 * 24 * 365);
        if (signed?.signedUrl) {
          finalUrl = signed.signedUrl;
        }
      }
    } catch {
      // Fallback below
    }

    if (!finalUrl) {
      finalUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read cropped image.'));
        reader.readAsDataURL(blob);
      });
    }

    form.setProfilePicture(finalUrl);
    await updateJobSeekerProfile(currentSeekerProfile.id, { profilePicture: finalUrl });
  };

  const handlePhotoFileUpload = (file: File) => {
    if (!isOwner) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast({
        title: 'Image Too Large',
        message: 'Please choose an image smaller than 5MB.',
        type: 'alert',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      form.setProfilePicture(dataUrl);
      updateJobSeekerProfile(currentSeekerProfile.id, { profilePicture: dataUrl });
      showToast({
        title: 'Profile Picture Updated',
        message: 'Your profile photo has been saved.',
        type: 'success',
      });
    };
    reader.readAsDataURL(file);
  };

  // Real user display strings (no template fallbacks)
  const candidateFirstName = (currentSeekerProfile.firstName || form.firstName || '').trim();
  const candidateLastName = (currentSeekerProfile.lastName || form.lastName || '').trim();
  const rawMiddle = (
    currentSeekerProfile.middleName ||
    form.middleName ||
    ''
  ).trim();
  const fullName = [
    candidateFirstName,
    rawMiddle ? `${rawMiddle[0].toUpperCase()}.` : '',
    candidateLastName,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();
  const emailText = currentSeekerProfile.email || currentUser?.email || '';
  const photoUrl = form.profilePicture || currentSeekerProfile.profilePicture || '';

  return (
    <>
      {!(isOwner && isPersonalModalOpen) && (profileView === 'hub' ? (
        <ProfileHub
          role="job_seeker"
          displayName={fullName}
          email={emailText}
          photoUrl={photoUrl}
          onOpenDetailedProfile={() => setProfileView('detailed')}
          onOpenManageProfile={() => {
            setPersonalTab('personal');
            setIsPersonalModalOpen(true);
          }}
          onOpenJobSeekingStatus={() => setProfileView('job-status')}
          jobSeekingStatusLabel={getJobSeekingStatusDisplay(liveJobSeekingStatus).label}
          jobSeekingStatusDotClass={getJobSeekingStatusDisplay(liveJobSeekingStatus).dotClass}
          onOpenNotificationsPage={() => onNavigate?.('seeker-notifications')}
          onOpenHelpCenterPage={() => setProfileView('help-center')}
          onNavigateInterviews={() => onNavigate?.('seeker-interviews')}
          onOpenResumeBuilder={() => onNavigate?.('seeker-resume-builder')}
          onOpenPreviewResume={() => onNavigate?.('seeker-resume-preview')}
          onOpenAtsCheck={() => onNavigate?.('seeker-ats-check')}
          onNavigateTerms={() => onNavigate?.('terms-of-use')}
          onNavigatePrivacy={() => onNavigate?.('privacy-policy')}
          onLogout={() => setIsLogoutSheetOpen(true)}
        />
      ) : profileView === 'your-profile' ? (
        <SeekerYourProfileView
          profile={{ ...currentSeekerProfile, profilePicture: photoUrl }}
          onBack={() => setProfileView('hub')}
          onEditContact={() => {
            setPersonalTab('personal');
            setIsPersonalModalOpen(true);
          }}
          onEditAbout={() => {
            setPersonalTab('personal');
            setIsPersonalModalOpen(true);
          }}
          onAddExperience={() => {
            setEditingExp(null);
            setIsExpModalOpen(true);
          }}
          onAddEducation={() => {
            setEditingEdu(null);
            setIsEduModalOpen(true);
          }}
          onAddCertificate={() => {
            setEditingCert(null);
            setIsCertModalOpen(true);
          }}
          onEditSkills={() => {
            setPersonalTab('skills');
            setIsPersonalModalOpen(true);
          }}
          onUploadResume={() => setIsUploadModalOpen(true)}
          onOpenResumeBuilder={() => setIsResumeBuilderOpen(true)}
          onOpenAtsCheck={() => handleOpenAtsAudit(null)}
        />
      ) : profileView === 'job-status' ? (
        <SeekerJobSeekingStatusView
          seekerId={currentSeekerProfile.id}
          onBack={() => setProfileView('hub')}
          onSaved={(newStatus) => {
            setLiveJobSeekingStatus(newStatus);
            updateJobSeekerProfile(currentSeekerProfile.id, {
              jobSeekingStatus: newStatus,
            } as any);
            showToast({
              title: 'Status Updated',
              message: `Job seeking status updated to ${getJobSeekingStatusDisplay(newStatus).label}.`,
              type: 'status',
            });
          }}
        />
      ) : profileView === 'help-center' ? (
        <SeekerHelpCenterView onBack={() => setProfileView('hub')} />
      ) : (
        <DetailedProfileView
          profileType="job_seeker"
          seekerProfile={{
            ...currentSeekerProfile,
            profilePicture: photoUrl,
          }}
          isOwner={isOwner}
          onBack={() => setProfileView('hub')}
          backLabel="Profile"
          onEditInfo={() => {
            setPersonalTab('personal');
            setIsPersonalModalOpen(true);
          }}
          onUploadPhotoFile={handlePhotoFileUpload}
          onSaveCroppedPhotoBlob={handleSaveCroppedPhotoBlob}
          onRemovePhoto={async () => {
            if (!isOwner) return;
            form.setProfilePicture('');
            await updateJobSeekerProfile(currentSeekerProfile.id, { profilePicture: '' });
          }}
          onUploadResume={() => setIsUploadModalOpen(true)}
          onViewResume={handleOpenAtsAudit}
          jobSeekingStatus={liveJobSeekingStatus}
          onOpenJobSeekingStatus={() => setProfileView('job-status')}
        />
      ))}

      {/* Logout Confirmation Bottom Sheet */}
      {isLogoutSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsLogoutSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-4 shadow-2xl"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto sm:hidden" />
            <h3 className="text-base font-bold text-center text-slate-900 dark:text-white">Logout</h3>
            <div className="border-t border-slate-100 dark:border-white/10 pt-3 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Are you sure you want to log out?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setIsLogoutSheetOpen(false)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogoutSheetOpen(false);
                  logout();
                  onNavigate?.('landing');
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
              >
                Yes, Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Owner Edit Modals */}
      {isOwner && (
        <>
          <SeekerPersonalInfoModal
            isOpen={isPersonalModalOpen}
            onClose={() => setIsPersonalModalOpen(false)}
            seekerId={currentSeekerProfile.id}
            activeTab={personalTab}
            onTabChange={setPersonalTab}
            saveSuccessMsg={saveSuccessMsg}
            bioProps={{
              firstName: form.firstName,
              setFirstName: form.setFirstName,
              middleName: form.middleName,
              setMiddleName: form.setMiddleName,
              lastName: form.lastName,
              setLastName: form.setLastName,
              dateOfBirth: form.dateOfBirth,
              setDateOfBirth: form.setDateOfBirth,
              age: form.age,
              setAge: form.setAge,
              civilStatus: form.civilStatus,
              setCivilStatus: form.setCivilStatus,
              sex: form.sex,
              setSex: form.setSex,
              barangay: form.barangay,
              setBarangay: form.setBarangay,
              municipality: form.municipality,
              setMunicipality: form.setMunicipality,
              address: form.address,
              setAddress: form.setAddress,
              contactNumber: form.contactNumber,
              setContactNumber: form.setContactNumber,
              primaryDegree: form.primaryDegree,
              setPrimaryDegree: form.setPrimaryDegree,
              summary: form.summary,
              setSummary: form.setSummary,
              profilePicture: form.profilePicture,
              setProfilePicture: form.setProfilePicture,
              onAvatarUpload: form.handleAvatarFileUpload,
              onRemoveAvatar: () => {
                form.setProfilePicture('');
                updateJobSeekerProfile(currentSeekerProfile.id, { profilePicture: '' });
              },
              onSubmit: (e) => {
                e.preventDefault();
                form.handleSavePersonalInfo();
                setSaveSuccessMsg('Profile updated successfully!');
                setTimeout(() => setSaveSuccessMsg(''), 3500);
              },
            }}
            educationList={currentSeekerProfile.education || []}
            onOpenAddEdu={() => {
              setEditingEdu(null);
              setIsEduModalOpen(true);
            }}
            onOpenEditEdu={(edu) => {
              setEditingEdu(edu);
              setIsEduModalOpen(true);
            }}
            onDeleteEdu={(id) =>
              updateJobSeekerProfile(currentSeekerProfile.id, {
                education: (currentSeekerProfile.education || []).filter((e) => e.id !== id),
              })
            }
            experienceList={currentSeekerProfile.workExperience || []}
            onOpenAddExp={() => {
              setEditingExp(null);
              setIsExpModalOpen(true);
            }}
            onOpenEditExp={(exp) => {
              setEditingExp(exp);
              setIsExpModalOpen(true);
            }}
            onDeleteExp={(id) =>
              updateJobSeekerProfile(currentSeekerProfile.id, {
                workExperience: (currentSeekerProfile.workExperience || []).filter(
                  (e) => e.id !== id
                ),
              })
            }
            technicalSkills={currentSeekerProfile.technicalSkills || []}
            softSkills={currentSeekerProfile.softSkills || []}
            onAddTechnicalSkill={(skill) => {
              if (skill && !(currentSeekerProfile.technicalSkills || []).includes(skill)) {
                updateJobSeekerProfile(currentSeekerProfile.id, {
                  technicalSkills: [...(currentSeekerProfile.technicalSkills || []), skill],
                });
              }
            }}
            onRemoveTechnicalSkill={(skill) =>
              updateJobSeekerProfile(currentSeekerProfile.id, {
                technicalSkills: (currentSeekerProfile.technicalSkills || []).filter(
                  (s) => s !== skill
                ),
              })
            }
            onRemoveSoftSkill={(skill) =>
              updateJobSeekerProfile(currentSeekerProfile.id, {
                softSkills: (currentSeekerProfile.softSkills || []).filter((s) => s !== skill),
              })
            }
            certificationsList={currentSeekerProfile.certifications || []}
            onOpenAddCert={() => {
              setEditingCert(null);
              setIsCertModalOpen(true);
            }}
            onOpenEditCert={(cert) => {
              setEditingCert(cert);
              setIsCertModalOpen(true);
            }}
            onPreviewProof={setPreviewCertProof}
            resumesList={currentSeekerProfile.resumes || []}
            activeResumeId={currentSeekerProfile.resumes?.find((r) => r.isDefault)?.id}
            onOpenResumeBuilder={() => setIsResumeBuilderOpen(true)}
            onOpenUploadCV={() => setIsUploadModalOpen(true)}
            onOpenAtsAudit={handleOpenAtsAudit}
            onSetActiveResume={(resId) =>
              updateJobSeekerProfile(currentSeekerProfile.id, {
                resumes: (currentSeekerProfile.resumes || []).map((r) => ({
                  ...r,
                  isDefault: r.id === resId,
                })),
              })
            }
          />

          <EducationModal
            isOpen={isEduModalOpen}
            onClose={() => setIsEduModalOpen(false)}
            initialRecord={editingEdu}
            onSave={handleSaveEducation}
          />
          <ExperienceModal
            isOpen={isExpModalOpen}
            onClose={() => setIsExpModalOpen(false)}
            initialRecord={editingExp}
            onSave={handleSaveExperience}
          />
          <CertificationModal
            isOpen={isCertModalOpen}
            onClose={() => setIsCertModalOpen(false)}
            initialRecord={editingCert}
            onSave={handleSaveCertification}
          />
          <CertificateLightbox proof={previewCertProof} onClose={() => setPreviewCertProof(null)} />

          {isUploadModalOpen && (
            <ResumeUploadModal
              isOpen={isUploadModalOpen}
              onClose={() => setIsUploadModalOpen(false)}
              onSuccess={() => {}}
            />
          )}
          {isPDFModalOpen && (
            <ResumePDFExportModal
              isOpen={isPDFModalOpen}
              onClose={() => setIsPDFModalOpen(false)}
              seeker={currentSeekerProfile}
              onOpenResumeBuilder={() => setIsResumeBuilderOpen(true)}
              onOpenUploadResume={() => setIsUploadModalOpen(true)}
            />
          )}
          {isResumeBuilderOpen && (
            <ResumeBuilderModal
              isOpen={isResumeBuilderOpen}
              seeker={currentSeekerProfile}
              onClose={() => setIsResumeBuilderOpen(false)}
            />
          )}
          {isAtsModalOpen && (
            <AtsResumeModal
              isOpen={isAtsModalOpen}
              onClose={() => {
                setIsAtsModalOpen(false);
                setSelectedAtsResume(null);
              }}
              candidateName={fullName || emailText}
              seeker={currentSeekerProfile}
              initialResume={selectedAtsResume}
              onOpenResumeBuilder={() => setIsResumeBuilderOpen(true)}
              onOpenUploadResume={() => setIsUploadModalOpen(true)}
            />
          )}
        </>
      )}
    </>
  );
};
