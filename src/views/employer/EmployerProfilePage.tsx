import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { ORIENTAL_MINDORO_MUNICIPALITIES, JOB_CATEGORIES } from '../../constants';
import { PESO_EMPLOYER_REQUIREMENTS } from '../../data/pesoEmployerRequirements';
import { EmployerProfile, EmployerVerificationDocument } from '../../types';
import { ProfileHub } from '../../components/profile/ProfileHub';
import { DetailedProfileView } from '../../components/profile/DetailedProfileView';
import { SecureDocumentViewer } from '../../components/SecureDocumentViewer';
import { supabase } from '../../lib/supabase';
import {
  Building2,
  ShieldCheck,
  Save,
  Check,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  Eye,
  Trash2,
  X,
  Download,
  Loader2,
  RotateCcw,
} from 'lucide-react';

interface EmployerProfilePageProps {
  onNavigate?: (view: string, params?: any) => void;
  params?: {
    mode?: 'hub' | 'detail';
    edit?: boolean;
    section?: string;
    [key: string]: any;
  };
}

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const EmployerProfilePage: React.FC<EmployerProfilePageProps> = ({ onNavigate, params }) => {
  const {
    currentEmployerProfile,
    updateEmployerProfile,
    addNotification,
    showToast,
    currentUser,
    jobPosts,
    logout,
  } = useApp();

  const [profileView, setProfileView] = useState<'hub' | 'detail'>(
    params?.mode === 'detail' || params?.edit || params?.section === 'verification'
      ? 'detail'
      : 'hub'
  );
  const [isEditingInfo, setIsEditingInfo] = useState<boolean>(Boolean(params?.edit));

  const [companyName, setCompanyName] = useState(currentEmployerProfile?.companyName || '');
  const [representativeName, setRepresentativeName] = useState(
    currentEmployerProfile?.representativeName || ''
  );
  const [industry, setIndustry] = useState(currentEmployerProfile?.industry || '');
  const [municipality, setMunicipality] = useState(currentEmployerProfile?.municipality || '');
  const [address, setAddress] = useState(currentEmployerProfile?.address || '');
  const [contactNumber, setContactNumber] = useState(currentEmployerProfile?.contactNumber || '');
  const [email, setEmail] = useState(currentEmployerProfile?.email || '');
  const [website, setWebsite] = useState(currentEmployerProfile?.website || '');
  const [companyDescription, setCompanyDescription] = useState(
    currentEmployerProfile?.companyDescription || currentEmployerProfile?.description || ''
  );
  const [logoUrl, setLogoUrl] = useState(currentEmployerProfile?.logoUrl || '');
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);
  const [pendingLogoPreviewUrl, setPendingLogoPreviewUrl] = useState<string | null>(null);
  const [pendingRemoveLogo, setPendingRemoveLogo] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);

  const docInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const additionalDocInputRef = useRef<HTMLInputElement | null>(null);

  const [uploadedDocs, setUploadedDocs] = useState<EmployerVerificationDocument[]>(
    currentEmployerProfile?.documents || []
  );
  const uploadedDocsRef = useRef<EmployerVerificationDocument[]>(uploadedDocs);
  uploadedDocsRef.current = uploadedDocs;
  const [previewDoc, setPreviewDoc] = useState<EmployerVerificationDocument | null>(null);

  const [businessPermitNo, setBusinessPermitNo] = useState(
    currentEmployerProfile?.businessPermitNo || ''
  );
  const [dtiSecRegistration, setDtiSecRegistration] = useState(
    currentEmployerProfile?.dtiSecRegistration || ''
  );
  const [bir2303No, setBir2303No] = useState(currentEmployerProfile?.bir2303No || '');

  useEffect(() => {
    if (params?.mode === 'detail' || params?.section === 'verification') {
      setProfileView('detail');
    }
    if (params?.edit) {
      setProfileView('detail');
      setIsEditingInfo(true);
    }
  }, [params?.mode, params?.edit, params?.section]);

  if (!currentEmployerProfile) {
    return (
      <div className="min-h-screen bg-[#F7F7F8] flex items-center justify-center p-6 font-['Inter',sans-serif]">
        <div className="max-w-md w-full bg-[#FFFFFF] border border-[#EAEAEA] rounded-[20px] p-6 text-center space-y-3">
          <Building2 className="w-8 h-8 text-[#6B7280] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#111111]">Employer Profile Unavailable</h2>
          <p className="text-xs text-[#6B7280]">
            Your establishment profile is still loading or needs initial setup.
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('employer-profile-setup')}
              className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold cursor-pointer"
            >
              Go to Profile Setup
            </button>
          )}
        </div>
      </div>
    );
  }

  // Strict owner permission check
  const isOwner = Boolean(
    currentUser &&
      currentUser.role === 'employer' &&
      (currentUser.id === currentEmployerProfile.userId ||
        currentUser.id === currentEmployerProfile.id)
  );

  const myJobs = jobPosts.filter((j) => j.employerId === currentEmployerProfile.id);

  const handleLogoFile = (file: File) => {
    if (!isOwner) return;
    setSaveError(null);
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(file.type.toLowerCase())) {
      const msg = 'Please upload a PNG, JPG, or WEBP image file.';
      setSaveError(msg);
      showToast({ type: 'alert', title: 'Unsupported Image Format', message: msg });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = 'Please choose an image file under 5MB.';
      setSaveError(msg);
      showToast({ type: 'alert', title: 'Image File Too Large', message: msg });
      return;
    }
    if (pendingLogoPreviewUrl) {
      URL.revokeObjectURL(pendingLogoPreviewUrl);
    }
    const previewUrl = URL.createObjectURL(file);
    setPendingLogoFile(file);
    setPendingLogoPreviewUrl(previewUrl);
    setPendingRemoveLogo(false);
    setIsSaved(false);
  };

  const hasUnsavedChanges = Boolean(
    pendingLogoFile ||
      pendingRemoveLogo ||
      companyName !== (currentEmployerProfile.companyName || '') ||
      representativeName !== (currentEmployerProfile.representativeName || '') ||
      industry !== (currentEmployerProfile.industry || '') ||
      municipality !== (currentEmployerProfile.municipality || '') ||
      address !== (currentEmployerProfile.address || '') ||
      contactNumber !== (currentEmployerProfile.contactNumber || '') ||
      website !== (currentEmployerProfile.website || '') ||
      companyDescription !==
        (currentEmployerProfile.companyDescription || currentEmployerProfile.description || '')
  );

  const displayLogoUrl = pendingRemoveLogo ? '' : pendingLogoPreviewUrl || logoUrl;

  const handleDiscardChanges = () => {
    if (pendingLogoPreviewUrl) URL.revokeObjectURL(pendingLogoPreviewUrl);
    setPendingLogoFile(null);
    setPendingLogoPreviewUrl(null);
    setPendingRemoveLogo(false);
    setCompanyName(currentEmployerProfile.companyName || '');
    setRepresentativeName(currentEmployerProfile.representativeName || '');
    setIndustry(currentEmployerProfile.industry || '');
    setMunicipality(currentEmployerProfile.municipality || '');
    setAddress(currentEmployerProfile.address || '');
    setContactNumber(currentEmployerProfile.contactNumber || '');
    setWebsite(currentEmployerProfile.website || '');
    setCompanyDescription(
      currentEmployerProfile.companyDescription || currentEmployerProfile.description || ''
    );
    setLogoUrl(currentEmployerProfile.logoUrl || '');
    setSaveError(null);
    setIsEditingInfo(false);
  };

  const handleRealDocumentUpload = (
    reqId: string,
    reqTitle: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!isOwner) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast({
        type: 'alert',
        title: 'File Too Large',
        message: 'Please select a document smaller than 10MB.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const newDoc: EmployerVerificationDocument = {
        id: `doc-${reqId}-${Date.now()}`,
        requirementId: reqId,
        requirementTitle: reqTitle,
        fileName: file.name,
        fileSize: formatBytes(file.size),
        mimeType:
          file.type ||
          (file.name.toLowerCase().endsWith('.pdf')
            ? 'application/pdf'
            : 'application/octet-stream'),
        fileUrl: dataUrl,
        uploadedAt: new Date().toISOString(),
      };

      const next =
        reqId === 'additional'
          ? [...uploadedDocsRef.current, newDoc]
          : [...uploadedDocsRef.current.filter((d) => d.requirementId !== reqId), newDoc];
      uploadedDocsRef.current = next;
      setUploadedDocs(next);
      updateEmployerProfile({ documents: next });

      showToast({
        type: 'success',
        title: 'Verification Document Uploaded',
        message: `"${file.name}" has been attached to your verification record.`,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveDocument = (docId: string) => {
    if (!isOwner) return;
    const next = uploadedDocsRef.current.filter((d) => d.id !== docId);
    const nextStatus =
      next.length === 0 && currentEmployerProfile.status !== 'verified'
        ? 'incomplete'
        : currentEmployerProfile.status;
    uploadedDocsRef.current = next;
    setUploadedDocs(next);
    updateEmployerProfile({ documents: next, status: nextStatus });
    showToast({
      type: 'info',
      title: 'Document Removed',
      message: 'Verification document removed from your profile.',
    });
  };

  const isProfileDetailsComplete = Boolean(
    companyName.trim() &&
      representativeName.trim() &&
      industry.trim() &&
      municipality.trim() &&
      address.trim() &&
      contactNumber.trim() &&
      email.trim() &&
      companyDescription.trim()
  );

  const hasVerificationDocuments = uploadedDocs.length > 0;
  const canSubmitForVerification = isProfileDetailsComplete && hasVerificationDocuments;

  const isForCompliance = currentEmployerProfile.status === 'for_compliance';
  const isRejected = currentEmployerProfile.status === 'rejected';
  const isIncomplete =
    currentEmployerProfile.status === 'incomplete' ||
    !hasVerificationDocuments ||
    !isProfileDetailsComplete;
  const isPendingVerification =
    (currentEmployerProfile.status === 'pending_verification' ||
      currentEmployerProfile.status === 'pending') &&
    hasVerificationDocuments &&
    isProfileDetailsComplete;
  const isVerified = currentEmployerProfile.status === 'verified';

  const buildProfilePayload = (overrideStatus?: EmployerProfile['status']) => {
    const findFileName = (reqId: string) =>
      uploadedDocs.find((d) => d.requirementId === reqId)?.fileName || '';
    const submittedList = uploadedDocs.map((d) => d.requirementId || d.id);

    return {
      companyName: companyName.trim().toUpperCase(),
      representativeName: representativeName.trim().toUpperCase(),
      industry,
      municipality,
      address: address.trim().toUpperCase(),
      contactNumber: contactNumber.trim(),
      email: email.trim(),
      website: website.trim(),
      companyDescription: companyDescription.trim().toUpperCase(),
      description: companyDescription.trim().toUpperCase(),
      businessPermitNo: businessPermitNo.trim().toUpperCase(),
      dtiSecRegistration: dtiSecRegistration.trim().toUpperCase(),
      bir2303No: bir2303No.trim().toUpperCase(),
      documents: uploadedDocs,
      businessPermitFile: findFileName('mayors_permit'),
      mayorsPermitFile: findFileName('mayors_permit'),
      dtiSecFile: findFileName('dti_sec'),
      sanitaryPermitFile: findFileName('sanitary_permit'),
      letterOfIntentFile: findFileName('letter_of_intent'),
      aitrFile: findFileName('aitr'),
      sedulaFile: findFileName('sedula'),
      barangayClearanceFile: findFileName('brgy_clearance'),
      environmentCertFile: findFileName('environment_cert'),
      zoningClearanceFile: findFileName('zoning_clearance'),
      buildingPermitFile: findFileName('building_permit'),
      tourismClearanceFile: findFileName('tourism_clearance'),
      paymentReceiptFile: findFileName('payment_receipt'),
      fireSafetyFile: findFileName('fire_safety'),
      submittedRequirements: submittedList,
      requirementsSubmitted: uploadedDocs.length > 0,
      logoUrl,
      status:
        overrideStatus ||
        (uploadedDocs.length === 0 && !isVerified ? 'incomplete' : currentEmployerProfile.status),
      isProfileCompleted: true,
    };
  };

  const handleSaveChanges = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isOwner || isSaving) return;
    setSaveError(null);
    setIsSaving(true);

    try {
      let finalLogoUrl = pendingRemoveLogo ? '' : logoUrl;

      if (pendingLogoFile) {
        const { data: authData } = await supabase.auth.getUser();
        const uid = authData?.user?.id || currentUser?.id || currentEmployerProfile.userId;
        if (!uid) {
          throw new Error('Unable to verify your authenticated session. Please sign in again.');
        }
        const ext = (pendingLogoFile.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
        const objectPath = `${uid}/logo-${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('employer-logos')
          .upload(objectPath, pendingLogoFile, {
            cacheControl: '3600',
            upsert: true,
            contentType: pendingLogoFile.type || 'image/png',
          });
        if (uploadErr) {
          throw new Error(`Logo upload failed: ${uploadErr.message}`);
        }
        const { data: pubData } = supabase.storage.from('employer-logos').getPublicUrl(objectPath);
        if (!pubData?.publicUrl) {
          throw new Error('Failed to generate public logo URL.');
        }
        finalLogoUrl = pubData.publicUrl;
      }

      // Persist directly to public.employer_profiles (editable fields only)
      const { error: dbErr } = await supabase
        .from('employer_profiles')
        .update({
          company_name: companyName.trim().toUpperCase(),
          representative_name: representativeName.trim().toUpperCase(),
          industry,
          municipality,
          address: address.trim().toUpperCase(),
          contact_number: contactNumber.trim(),
          website: website.trim(),
          company_description: companyDescription.trim().toUpperCase(),
          description: companyDescription.trim().toUpperCase(),
          logo_url: finalLogoUrl || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', currentEmployerProfile.id);

      if (dbErr) {
        throw new Error(`Database save failed: ${dbErr.message}`);
      }

      const payload = { ...buildProfilePayload(), logoUrl: finalLogoUrl };
      updateEmployerProfile(payload);

      if (pendingLogoPreviewUrl) URL.revokeObjectURL(pendingLogoPreviewUrl);
      setLogoUrl(finalLogoUrl);
      setPendingLogoFile(null);
      setPendingLogoPreviewUrl(null);
      setPendingRemoveLogo(false);
      setIsSaved(true);
      setIsEditingInfo(false);

      showToast({
        title: 'Changes saved and synced.',
        message: 'Your company profile and logo are now live across eHANAP.',
        type: 'status',
      });
      setTimeout(() => setIsSaved(false), 3500);
    } catch (err: any) {
      const msg = err?.message || 'Unable to save changes. Please try again.';
      setSaveError(msg);
      showToast({ type: 'alert', title: 'Save Failed', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    void handleSaveChanges(e);
  };

  const handleSubmitForPesoVerification = () => {
    if (!isOwner) return;
    if (!isProfileDetailsComplete) {
      showToast({
        type: 'alert',
        title: 'Incomplete Profile Details',
        message:
          'Please complete all required Company & Business Details before submitting for verification.',
      });
      setIsEditingInfo(true);
      return;
    }
    if (!hasVerificationDocuments) {
      showToast({
        type: 'alert',
        title: 'Missing Verification Documents',
        message:
          'Please upload at least one official business verification document before submitting.',
      });
      return;
    }

    const payload = {
      ...buildProfilePayload('pending_verification'),
      accreditationSubmittedAt: new Date().toISOString(),
      complianceRemarks: '',
    };
    updateEmployerProfile(payload);

    if (typeof addNotification === 'function') {
      addNotification({
        recipientId: currentUser?.id || currentEmployerProfile.userId || currentEmployerProfile.id,
        recipientRole: 'employer',
        title: 'Submitted for PESO/LGU Verification',
        message: `Your company profile and ${uploadedDocs.length} verification document(s) have been submitted for accreditation review.`,
        type: 'info',
        actionUrl: 'employer-dashboard',
      });

      addNotification({
        recipientId: 'admin',
        recipientRole: 'admin',
        title: `Employer Verification Submitted: ${companyName.trim().toUpperCase()}`,
        message: `${companyName.trim().toUpperCase()} (${representativeName.trim().toUpperCase()}) uploaded ${uploadedDocs.length} business verification document(s).`,
        type: 'action',
        actionUrl: 'admin-verifications',
      });
    }

    setIsSaved(true);
    showToast({
      title: 'Submitted for PESO/LGU Verification',
      message: 'Your profile and documents are now queued for review.',
      type: 'success',
    });
    setTimeout(() => setIsSaved(false), 3000);
  };

  const statusBadge = isVerified ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
      <span>Verified Employer</span>
    </span>
  ) : isRejected || isForCompliance ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
      <AlertCircle className="w-3 h-3 text-rose-600" />
      <span>Verification Action Required</span>
    </span>
  ) : isIncomplete ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
      <span>Missing Verification Docs</span>
    </span>
  ) : isPendingVerification ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F7F7F8] text-[#111111] border border-[#EAEAEA] text-[10px] font-semibold">
      <span>Pending PESO Verification</span>
    </span>
  ) : null;

  return (
    <>
      {profileView === 'hub' ? (
        <ProfileHub
          role="employer"
          displayName={companyName}
          email={email || currentUser?.email || ''}
          photoUrl={logoUrl}
          subtitleBadge={statusBadge}
          onOpenDetailedProfile={() => setProfileView('detail')}
          onNavigateInterviews={() => onNavigate?.('employer-interviews')}
          onNavigateTerms={() => onNavigate?.('terms-of-use')}
          onNavigatePrivacy={() => onNavigate?.('privacy-policy')}
          onLogout={() => {
            logout();
            onNavigate?.('landing');
          }}
        />
      ) : isEditingInfo ? (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5">
          {/* Top Bar in Edit Mode */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                if (hasUnsavedChanges) {
                  if (window.confirm('Discard unsaved company profile changes?')) {
                    handleDiscardChanges();
                    setIsEditingInfo(false);
                  }
                } else {
                  setIsEditingInfo(false);
                }
              }}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>← Company Profile</span>
            </button>

            <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#0B5FFF] border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/30">
              Editing Mode
            </span>

            <button
              type="button"
              onClick={() => {
                if (hasUnsavedChanges) {
                  if (window.confirm('Discard unsaved company profile changes?')) {
                    handleDiscardChanges();
                    setIsEditingInfo(false);
                  }
                } else {
                  setIsEditingInfo(false);
                }
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {saveError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{saveError}</span>
            </div>
          )}

          {/* In-Place Top Edit Company Information Card */}
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-xs"
          >
            <div className="border-b border-slate-200 dark:border-white/10 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Edit Company Information
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Update your business details below, then click Save Changes to publish.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-medium uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Authorized Representative *
                </label>
                <input
                  type="text"
                  required
                  value={representativeName}
                  onChange={(e) => setRepresentativeName(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-medium uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Industry / Business Classification *
                </label>
                <input
                  type="text"
                  required
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-medium"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Contact Number *
                </label>
                <input
                  type="text"
                  required
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-medium"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-medium"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Business Address *
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-medium uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Website
                </label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://yourcompany.ph"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-medium"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Company Overview *
                </label>
                <textarea
                  rows={4}
                  required
                  value={companyDescription}
                  onChange={(e) => setCompanyDescription(e.target.value)}
                  className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-medium"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Business Permit No.
                </label>
                <input
                  type="text"
                  value={businessPermitNo}
                  onChange={(e) => setBusinessPermitNo(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  DTI / SEC Reg No.
                </label>
                <input
                  type="text"
                  value={dtiSecRegistration}
                  onChange={(e) => setDtiSecRegistration(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-mono uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  BIR Form 2303 (TIN)
                </label>
                <input
                  type="text"
                  value={bir2303No}
                  onChange={(e) => setBir2303No(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none font-mono uppercase"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  if (hasUnsavedChanges) {
                    if (window.confirm('Discard unsaved company profile changes?')) {
                      handleDiscardChanges();
                      setIsEditingInfo(false);
                    }
                  } else {
                    setIsEditingInfo(false);
                  }
                }}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <DetailedProfileView
          profileType="employer"
          employerProfile={{
            ...currentEmployerProfile,
            companyName,
            industry,
            municipality,
            address,
            contactNumber,
            email,
            website,
            companyDescription,
            logoUrl: displayLogoUrl,
          }}
          isOwner={isOwner}
          onBack={() => {
            setIsEditingInfo(false);
            setProfileView('hub');
          }}
          backLabel="Profile"
          onEditInfo={() => {
            setIsEditingInfo(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onUploadPhotoFile={handleLogoFile}
          onRemovePhoto={() => {
            if (!isOwner) return;
            if (pendingLogoPreviewUrl) URL.revokeObjectURL(pendingLogoPreviewUrl);
            setPendingLogoFile(null);
            setPendingLogoPreviewUrl(null);
            setPendingRemoveLogo(true);
            setIsSaved(false);
          }}
          employerJobs={myJobs}
          onSelectJob={(jobId) => onNavigate?.('job-detail', { jobId })}
          extraOwnerSections={
            <div className="space-y-5">
              {/* Show Save Changes Bar ONLY when an unsaved logo change exists */}
              {hasUnsavedChanges && (
                <div className="rounded-2xl border border-blue-200 dark:border-blue-400/30 bg-blue-50/50 dark:bg-blue-500/10 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-200">
                    Unsaved logo changes — click Save Changes to publish.
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleDiscardChanges}
                      disabled={isSaving}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Discard</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveChanges()}
                      disabled={isSaving}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" aria-hidden="true" />
                          <span>Save Changes</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {saveError && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{saveError}</span>
                </div>
              )}
              {/* Inline Edit Company Info Card (toggled via "Edit Info" pill button) */}
              {isEditingInfo && (
                <form
                  onSubmit={handleSave}
                  className="bg-[#FFFFFF] rounded-[20px] border border-[#111111] p-5 sm:p-6 space-y-5"
                >
                  <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
                    <h2 className="text-sm font-semibold text-[#111111]">
                      Edit Company Information
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsEditingInfo(false)}
                      className="text-xs font-medium text-[#6B7280] hover:text-[#111111] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    <div>
                      <label className="block font-medium text-[#6B7280] mb-1">
                        Company Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value.toUpperCase())}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium uppercase"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#6B7280] mb-1">
                        Authorized Representative *
                      </label>
                      <input
                        type="text"
                        required
                        value={representativeName}
                        onChange={(e) => setRepresentativeName(e.target.value.toUpperCase())}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium uppercase"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#6B7280] mb-1">Industry *</label>
                      <select
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium"
                      >
                        {JOB_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-[#6B7280] mb-1">
                        Municipality *
                      </label>
                      <select
                        value={municipality}
                        onChange={(e) => setMunicipality(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium"
                      >
                        {ORIENTAL_MINDORO_MUNICIPALITIES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-medium text-[#6B7280] mb-1">
                        Business Address *
                      </label>
                      <input
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value.toUpperCase())}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium uppercase"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#6B7280] mb-1">Phone *</label>
                      <input
                        type="text"
                        required
                        value={contactNumber}
                        onChange={(e) => setContactNumber(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#6B7280] mb-1">Email *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-medium text-[#6B7280] mb-1">Website</label>
                      <input
                        type="text"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://yourcompany.ph"
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-medium text-[#6B7280] mb-1">
                        Company Overview *
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={companyDescription}
                        onChange={(e) => setCompanyDescription(e.target.value.toUpperCase())}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-medium uppercase resize-none"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#6B7280] mb-1">
                        Business Permit No.
                      </label>
                      <input
                        type="text"
                        value={businessPermitNo}
                        onChange={(e) => setBusinessPermitNo(e.target.value.toUpperCase())}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-mono uppercase"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#6B7280] mb-1">
                        DTI / SEC Reg No.
                      </label>
                      <input
                        type="text"
                        value={dtiSecRegistration}
                        onChange={(e) => setDtiSecRegistration(e.target.value.toUpperCase())}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-mono uppercase"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-medium text-[#6B7280] mb-1">
                        BIR Form 2303 (TIN)
                      </label>
                      <input
                        type="text"
                        value={bir2303No}
                        onChange={(e) => setBir2303No(e.target.value.toUpperCase())}
                        className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none font-mono uppercase"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAEAEA]">
                    <button
                      type="button"
                      onClick={() => setIsEditingInfo(false)}
                      className="px-4 py-2.5 rounded-full border border-[#EAEAEA] text-xs font-semibold text-[#6B7280] hover:text-[#111111] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Business Verification & Documents Section (Owner-Only, Minimalist Card) */}
              <section className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#111111]">
                      Business Verification &amp; Documents
                    </h2>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {isVerified
                        ? 'Your business is verified by PESO/LGU. Job posting is unlocked.'
                        : isRejected || isForCompliance
                        ? currentEmployerProfile.complianceRemarks ||
                          currentEmployerProfile.verificationNotes ||
                          'Re-upload clear verification documents and resubmit for PESO/LGU approval.'
                        : isIncomplete
                        ? 'Upload real business verification files (.png, .jpg, .pdf, .docx) to submit for PESO/LGU approval.'
                        : 'Documents submitted and currently awaiting PESO/LGU verification.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {statusBadge}
                    {isSaved && (
                      <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Saved
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {PESO_EMPLOYER_REQUIREMENTS.map((req) => {
                    const attachedDoc = uploadedDocs.find((d) => d.requirementId === req.id);
                    return (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] space-y-2.5"
                      >
                        <input
                          ref={(el) => {
                            docInputRefs.current[req.id] = el;
                          }}
                          type="file"
                          accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                          className="hidden"
                          onChange={(e) => handleRealDocumentUpload(req.id, req.title, e)}
                        />

                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111111] truncate">{req.title}</p>
                            <p className="text-[11px] text-[#6B7280] truncate">
                              {req.issuingAgency}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${
                              attachedDoc
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-[#FFFFFF] text-[#6B7280] border-[#EAEAEA]'
                            }`}
                          >
                            {attachedDoc ? 'Uploaded' : 'Empty'}
                          </span>
                        </div>

                        {attachedDoc ? (
                          <div className="p-2 rounded-[10px] bg-[#FFFFFF] border border-[#EAEAEA] flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-[#111111] truncate">
                                {attachedDoc.fileName}
                              </p>
                              <p className="text-[10px] text-[#6B7280]">{attachedDoc.fileSize}</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewDoc(attachedDoc)}
                                className="px-2 py-1 rounded-full bg-[#F7F7F8] hover:border-[#111111] border border-[#EAEAEA] text-[10px] font-semibold text-[#111111] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>View</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveDocument(attachedDoc.id)}
                                className="p-1 rounded-full text-[#6B7280] hover:text-rose-600 cursor-pointer"
                                title="Remove document"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => docInputRefs.current[req.id]?.click()}
                            className="w-full py-2 px-3 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-[11px] font-semibold text-[#111111] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload File</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Additional Supporting Document Upload */}
                <div className="pt-2 border-t border-[#EAEAEA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      ref={additionalDocInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) =>
                        handleRealDocumentUpload('additional', 'Supporting Business Document', e)
                      }
                    />
                    <button
                      type="button"
                      onClick={() => additionalDocInputRef.current?.click()}
                      className="px-4 py-2 rounded-full border border-[#EAEAEA] bg-[#F7F7F8] hover:border-[#111111] text-xs font-semibold text-[#111111] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Additional Document</span>
                    </button>
                  </div>

                  {!isVerified && (
                    <button
                      type="button"
                      disabled={!canSubmitForVerification}
                      onClick={handleSubmitForPesoVerification}
                      className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-[#262626] disabled:bg-[#D1D5DB] disabled:text-[#6B7280] disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Submit for PESO/LGU Verification</span>
                    </button>
                  )}
                </div>

                {uploadedDocs.filter((d) => d.requirementId === 'additional').length > 0 && (
                  <div className="space-y-2 pt-1">
                    {uploadedDocs
                      .filter((d) => d.requirementId === 'additional')
                      .map((doc) => (
                        <div
                          key={doc.id}
                          className="p-3 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111111] truncate">{doc.fileName}</p>
                            <p className="text-[11px] text-[#6B7280]">{doc.fileSize}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-[11px] font-semibold text-[#111111] cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveDocument(doc.id)}
                              className="p-1 text-[#6B7280] hover:text-rose-600 cursor-pointer"
                              title="Remove document"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            </div>
          }
        />
      )}

      {/* Secure In-App Document Viewer (Watermarked, Zero Download/Print) */}
      <SecureDocumentViewer
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        file={
          previewDoc
            ? {
                fileName: previewDoc.fileName,
                fileUrl: previewDoc.fileUrl,
                mimeType: previewDoc.mimeType,
                fileSize: previewDoc.fileSize,
                documentType: previewDoc.requirementTitle || 'Verification Document',
              }
            : null
        }
      />
    </>
  );
};
