import React, { useState, useEffect } from 'react';
import { User, FileText, Eye, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isSeekerProfileComplete } from '../../utils/routeGuards';
import { evaluateResumeForAts } from '../../utils/atsEngine';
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

export interface SeekerProfilePageProps {
  onNavigate?: (view: string, params?: any) => void;
  params?: any;
}

export const SeekerProfilePage: React.FC<SeekerProfilePageProps> = ({ onNavigate, params }) => {
  const { currentUser, currentSeekerProfile, updateJobSeekerProfile, logout, showToast } = useApp();
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const form = useSeekerProfileForm(currentSeekerProfile);

  const [profileView, setProfileView] = useState<'hub' | 'detail'>(
    params?.mode === 'detail' || params?.edit ? 'detail' : 'hub'
  );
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
  const [selectedAtsData, setSelectedAtsData] = useState<{ resume: any; atsResult: any } | null>(
    null
  );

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

  // Strict owner permission check
  const isOwner = Boolean(
    currentUser &&
      currentUser.role === 'job_seeker' &&
      (currentUser.id === currentSeekerProfile.userId || currentUser.id === currentSeekerProfile.id)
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

  const handleOpenAtsAudit = (res: ResumeFile) => {
    const atsResult =
      res.atsResult ||
      evaluateResumeForAts({
        ...currentSeekerProfile,
        fileName: res.fileName,
        extractedSkills: res.extractedSkills || currentSeekerProfile.technicalSkills,
        extractedDegree: res.extractedDegree || currentSeekerProfile.primaryDegree,
        extractedEducation: res.extractedEducation || currentSeekerProfile.educationalAttainment,
        extractedExperienceYears: res.extractedExperienceYears,
      });
    setSelectedAtsData({ resume: res, atsResult });
    setIsAtsModalOpen(true);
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
      {profileView === 'hub' ? (
        <ProfileHub
          role="job_seeker"
          displayName={fullName}
          email={emailText}
          photoUrl={photoUrl}
          onOpenDetailedProfile={() => setProfileView('detail')}
          onNavigateInterviews={() => onNavigate?.('seeker-interviews')}
          onLogout={() => {
            logout();
            onNavigate?.('landing');
          }}
        />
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
          onRemovePhoto={() => {
            if (!isOwner) return;
            form.setProfilePicture('');
            updateJobSeekerProfile(currentSeekerProfile.id, { profilePicture: '' });
          }}
          onUploadResume={() => setIsUploadModalOpen(true)}
          onViewResume={handleOpenAtsAudit}
          extraOwnerSections={
            <section className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-5 sm:p-6 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                Resume Tools
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsResumeBuilderOpen(true)}
                  className="px-4 py-3 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] hover:border-[#111111] text-xs font-semibold text-[#111111] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#6B7280]" />
                  <span>Resume Builder</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPDFModalOpen(true)}
                  className="px-4 py-3 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] hover:border-[#111111] text-xs font-semibold text-[#111111] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-[#6B7280]" />
                  <span>Preview Resume</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    currentSeekerProfile.resumes?.length
                      ? handleOpenAtsAudit(currentSeekerProfile.resumes[0])
                      : setIsUploadModalOpen(true)
                  }
                  className="px-4 py-3 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] hover:border-[#111111] text-xs font-semibold text-[#111111] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#6B7280]" />
                  <span>ATS Resume Check</span>
                </button>
              </div>
            </section>
          }
        />
      )}

      {/* Owner Edit Modals */}
      {isOwner && (
        <>
          <SeekerPersonalInfoModal
            isOpen={isPersonalModalOpen}
            onClose={() => setIsPersonalModalOpen(false)}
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
              profile={currentSeekerProfile}
            />
          )}
          {isResumeBuilderOpen && (
            <ResumeBuilderModal
              isOpen={isResumeBuilderOpen}
              onClose={() => setIsResumeBuilderOpen(false)}
              onSaved={() => {}}
            />
          )}
          {isAtsModalOpen && selectedAtsData && (
            <AtsResumeModal
              isOpen={isAtsModalOpen}
              onClose={() => {
                setIsAtsModalOpen(false);
                setSelectedAtsData(null);
              }}
              resume={selectedAtsData.resume}
              atsResult={selectedAtsData.atsResult}
              onUpdateResume={() => {}}
            />
          )}
        </>
      )}
    </>
  );
};
