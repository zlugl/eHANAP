import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useViewportMode } from '../../hooks/useViewportMode';
import { EmployerStatus, EmployerVerificationDocument } from '../../types';
import { PESO_EMPLOYER_REQUIREMENTS } from '../../data/pesoEmployerRequirements';
import { SecureDocumentViewer } from '../../components/SecureDocumentViewer';
import { 
  Building2, 
  ShieldCheck, 
  ShieldAlert, 
  FileText, 
  Check,
  X,
  FileCheck,
  Eye,
  AlertCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface AdminVerificationsPageProps {
  initialEmployerId?: string;
  onNavigate: (view: string, params?: any) => void;
}

export const AdminVerificationsPage: React.FC<AdminVerificationsPageProps> = ({ initialEmployerId }) => {
  const { employers, verifyEmployer, showToast } = useApp();
  const { isMobile } = useViewportMode();
  const [filter, setFilter] = useState<'all' | 'pending_verification' | 'for_compliance' | 'verified' | 'rejected' | 'incomplete'>('all');
  const [selectedEmployerId, setSelectedEmployerId] = useState<string | null>(initialEmployerId || null);
  const [expandedMobileEmpId, setExpandedMobileEmpId] = useState<string | null>(initialEmployerId || null);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [previewDoc, setPreviewDoc] = useState<EmployerVerificationDocument | null>(null);

  const filteredEmployers = employers.filter(e => {
    if (filter === 'all') return true;
    if (filter === 'pending_verification') {
      return e.status === 'pending_verification' || e.status === 'pending';
    }
    return e.status === filter;
  });

  const selectedEmployer = employers.find(e => e.id === selectedEmployerId) || filteredEmployers[0];

  const selectedEmployerDocs: EmployerVerificationDocument[] = selectedEmployer?.documents || [];

  const isSelectedEmployerProfileComplete = Boolean(
    selectedEmployer &&
    selectedEmployer.isProfileCompleted &&
    selectedEmployer.companyName?.trim() &&
    selectedEmployer.representativeName?.trim() &&
    selectedEmployer.contactNumber?.trim() &&
    selectedEmployer.address?.trim()
  );

  const canVerifySelectedEmployer = Boolean(
    isSelectedEmployerProfileComplete && selectedEmployerDocs.length > 0
  );

  const handleStatusUpdate = (status: EmployerStatus) => {
    if (!selectedEmployer) return;
    if (status === 'verified' && !canVerifySelectedEmployer) {
      showToast({
        type: 'alert',
        title: 'Cannot Verify Employer Yet',
        message: 'This employer cannot be verified because their company profile is incomplete or they have zero uploaded verification documents.'
      });
      return;
    }
    verifyEmployer(selectedEmployer.id, status, verificationNotes);
    setVerificationNotes('');
  };

  const pendingCount = employers.filter(e => e.status === 'pending_verification' || e.status === 'pending').length;
  const incompleteCount = employers.filter(e => e.status === 'incomplete').length;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 font-sans">
      
      {/* Header Bar */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Employer Business Verification Console
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Inspect real uploaded employer verification documents (DTI/SEC, Mayor&apos;s Permit, BIR 2303, Clearances) before approving PESO accreditation.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${filter === 'all' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            All (<span className="tabular-nums">{employers.length}</span>)
          </button>
          <button
            onClick={() => setFilter('pending_verification')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${filter === 'pending_verification' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Pending Review (<span className="tabular-nums">{pendingCount}</span>)
          </button>
          <button
            onClick={() => setFilter('incomplete')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${filter === 'incomplete' ? 'bg-slate-700 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Incomplete (<span className="tabular-nums">{incompleteCount}</span>)
          </button>
          <button
            onClick={() => setFilter('for_compliance')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${filter === 'for_compliance' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            For Compliance (<span className="tabular-nums">{employers.filter(e => e.status === 'for_compliance').length}</span>)
          </button>
          <button
            onClick={() => setFilter('verified')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${filter === 'verified' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Verified (<span className="tabular-nums">{employers.filter(e => e.status === 'verified').length}</span>)
          </button>
        </div>
      </div>

      {/* Main Grid: List + Detail Inspector */}
      {filteredEmployers.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 space-y-3">
          <ShieldCheck className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Employer Records</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {filter !== 'all' 
              ? `There are currently no employers with "${filter.replace(/_/g, ' ')}" status.`
              : 'There are currently no employers registered in the system.'}
          </p>
        </div>
      ) : isMobile ? (
        /* Mobile Single-Column Expandable Employer Verification Queue */
        <div className="space-y-3">
          {filteredEmployers.map((emp) => {
            const isExpanded = expandedMobileEmpId === emp.id;
            const docs = emp.documents || [];
            const isEmpComplete = Boolean(
              emp.isProfileCompleted &&
                emp.companyName?.trim() &&
                emp.representativeName?.trim() &&
                emp.contactNumber?.trim() &&
                emp.address?.trim()
            );
            const canVerifyEmp = Boolean(isEmpComplete && docs.length > 0);

            return (
              <article
                key={emp.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpandedMobileEmpId(isExpanded ? null : emp.id);
                    setSelectedEmployerId(emp.id);
                  }}
                  aria-expanded={isExpanded}
                  className="w-full min-h-[64px] p-4 flex items-center justify-between gap-3 text-left cursor-pointer touch-manipulation"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {emp.companyName || 'Unnamed Employer'}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0 border ${
                          emp.status === 'verified'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : emp.status === 'pending_verification' || emp.status === 'pending'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : emp.status === 'for_compliance'
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-slate-100 text-slate-700 border-slate-300'
                        }`}
                      >
                        {emp.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {emp.municipality || 'Roxas'} · {docs.length} file{docs.length === 1 ? '' : 's'} uploaded
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-slate-100 bg-slate-50/70 space-y-4">
                    <div className="grid grid-cols-1 gap-2 text-xs bg-white p-3.5 rounded-xl border border-slate-200/80">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Representative</span>
                        <span className="font-semibold text-slate-800">{emp.representativeName || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Email &amp; Contact</span>
                        <span className="font-semibold text-slate-800">
                          {emp.email || 'Not provided'} · {emp.contactNumber || 'No phone'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Permits / DTI / BIR</span>
                        <span className="font-mono text-[11px] font-semibold text-slate-800">
                          {emp.businessPermitNo || 'No permit #'} · {emp.dtiSecRegistration || 'No DTI/SEC'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-900">
                        Uploaded Verification Documents ({docs.length})
                      </p>
                      {docs.length === 0 ? (
                        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                          No documents uploaded yet. Approval unlocks after documents are uploaded.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {docs.map((doc, idx) => (
                            <button
                              key={doc.id || idx}
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="w-full min-h-[48px] p-3 rounded-xl border border-emerald-200 bg-white flex items-center justify-between gap-2 text-left cursor-pointer touch-manipulation"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {doc.requirementTitle || 'Verification Document'}
                                </p>
                                <p className="text-[11px] font-mono text-indigo-700 truncate">
                                  {doc.fileName}
                                </p>
                              </div>
                              <span className="px-3 py-1.5 rounded-full bg-[#111111] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0">
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Inspect</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-slate-200">
                      <textarea
                        rows={2}
                        value={verificationNotes}
                        onChange={(e) => setVerificationNotes(e.target.value)}
                        placeholder="Verification notes or compliance remarks..."
                        className="w-full px-3 py-2.5 text-base border border-slate-300 rounded-xl bg-white"
                      />
                      <div className="grid grid-cols-1 gap-2">
                        <button
                          type="button"
                          disabled={!canVerifyEmp}
                          onClick={() => {
                            verifyEmployer(emp.id, 'verified', verificationNotes);
                            setVerificationNotes('');
                          }}
                          className="w-full min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Approve &amp; Verify Employer</span>
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const notes =
                                verificationNotes ||
                                "Please submit a clear copy of your updated Mayor's Business Permit and valid BIR 2303 Certificate.";
                              verifyEmployer(emp.id, 'for_compliance', notes);
                              setVerificationNotes('');
                            }}
                            className="min-h-[44px] px-3 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1 cursor-pointer touch-manipulation"
                          >
                            <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Compliance</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              verifyEmployer(emp.id, 'rejected', verificationNotes);
                              setVerificationNotes('');
                            }}
                            className="min-h-[44px] px-3 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1 cursor-pointer touch-manipulation"
                          >
                            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left List */}
          <div className="lg:col-span-5 space-y-3">
            {filteredEmployers.map(emp => {
              const isSelected = selectedEmployer?.id === emp.id;
              const docCount = emp.documents?.length || 0;
              return (
                <div
                  key={emp.id}
                  onClick={() => setSelectedEmployerId(emp.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    isSelected 
                      ? 'bg-indigo-50/60 border-indigo-400 shadow-sm' 
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {emp.logoUrl ? (
                        <img
                          src={emp.logoUrl}
                          alt={emp.companyName}
                          className="w-10 h-10 rounded-lg object-cover ring-1 ring-slate-200 shrink-0"
                        loading="lazy" decoding="async"/>
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-slate-900 truncate">{emp.companyName || 'Unnamed Employer'}</h3>
                        <p className="text-[11px] text-slate-500 truncate">
                          {emp.municipality} • {docCount} file{docCount === 1 ? '' : 's'} uploaded
                        </p>
                      </div>
                    </div>

                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0 border ${
                      emp.status === 'verified' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      emp.status === 'pending_verification' || emp.status === 'pending' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      emp.status === 'incomplete' ? 'bg-slate-100 text-slate-700 border-slate-300' :
                      emp.status === 'for_compliance' ? 'bg-amber-50 text-amber-800 border-amber-300' :
                      'bg-rose-50 text-rose-700 border-rose-200'
                    }`}>
                      {emp.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

        {/* Right Detail Inspector */}
        <div className="lg:col-span-7">
          {selectedEmployer ? (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-4">
                  {selectedEmployer.logoUrl ? (
                    <img
                      src={selectedEmployer.logoUrl}
                      alt={selectedEmployer.companyName}
                      className="w-14 h-14 rounded-xl object-cover ring-2 ring-indigo-500/20"
                    loading="lazy" decoding="async"/>
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-slate-50 border border-slate-200 shrink-0" />
                  )}
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{selectedEmployer.companyName || 'Unnamed Employer'}</h2>
                    <p className="text-xs text-slate-500">{selectedEmployer.industry || 'Industry not specified'} • {selectedEmployer.municipality}, Oriental Mindoro</p>
                  </div>
                </div>

                <span className={`text-xs font-bold px-3 py-1 rounded-lg uppercase border ${
                  selectedEmployer.status === 'verified' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                  selectedEmployer.status === 'for_compliance' ? 'bg-amber-50 text-amber-800 border-amber-300' :
                  selectedEmployer.status === 'pending_verification' || selectedEmployer.status === 'pending' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                  selectedEmployer.status === 'incomplete' ? 'bg-slate-100 text-slate-700 border-slate-300' :
                  selectedEmployer.status === 'suspended' ? 'bg-slate-100 text-slate-700 border-slate-300' :
                  'bg-rose-50 text-rose-700 border-rose-200'
                }`}>
                  {selectedEmployer.status.replace(/_/g, ' ')}
                </span>
              </div>

              {/* Company Details & Compliance Grid (Zero Fake Fallback Numbers) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Representative</p>
                  <p className="font-semibold text-slate-800">{selectedEmployer.representativeName || 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Contact Email</p>
                  <p className="font-semibold text-slate-800">{selectedEmployer.email || 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Contact Number</p>
                  <p className="font-semibold text-slate-800">{selectedEmployer.contactNumber || 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Business Permit No.</p>
                  <p className="font-mono font-semibold text-slate-800">{selectedEmployer.businessPermitNo || 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">DTI / SEC Registration</p>
                  <p className="font-mono font-semibold text-slate-800">{selectedEmployer.dtiSecRegistration || 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">BIR Form 2303 (TIN)</p>
                  <p className="font-mono font-semibold text-slate-800">{selectedEmployer.bir2303No || 'Not provided'}</p>
                </div>
              </div>

              {/* Employer-Uploaded Verification Documents (Clickable & Inspectable) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4 text-indigo-600" />
                    <span>Employer-Uploaded Verification Documents ({selectedEmployerDocs.length})</span>
                  </p>
                  <span className="text-[10px] text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md font-bold">
                    Click any file to inspect securely in-app
                  </span>
                </div>

                {selectedEmployerDocs.length === 0 ? (
                  <div className="p-6 bg-amber-50/70 border border-amber-200 rounded-2xl text-center space-y-1.5">
                    <ShieldAlert className="w-7 h-7 text-amber-600 mx-auto" />
                    <p className="text-xs font-bold text-amber-950">No documents uploaded yet</p>
                    <p className="text-[11px] text-amber-800 max-w-md mx-auto">
                      This employer has not uploaded any business verification documents yet. Approval is locked until the employer uploads their documents and completes their profile.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {selectedEmployerDocs.map((doc, idx) => {
                      const reqMeta = PESO_EMPLOYER_REQUIREMENTS.find(r => r.id === doc.requirementId);
                      return (
                        <div
                          key={doc.id || idx}
                          onClick={() => setPreviewDoc(doc)}
                          className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/80 hover:border-emerald-400 transition-all cursor-pointer flex items-start justify-between gap-2.5 group"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <p className="font-bold text-slate-900 text-xs truncate">
                                {doc.requirementTitle || reqMeta?.title || 'Business Verification Document'}
                              </p>
                            </div>
                            <p className="text-[11px] font-mono font-semibold text-indigo-700 group-hover:underline truncate pl-6">
                              📄 {doc.fileName}
                            </p>
                            <p className="text-[10px] text-slate-500 pl-6">
                              {doc.fileSize} • Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                setPreviewDoc(doc);
                              }}
                              className="px-3 py-1.5 bg-[#111111] hover:bg-[#262626] text-white font-semibold text-[10px] rounded-full flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View In-App</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Remarks History if any */}
              {(selectedEmployer.complianceRemarks || selectedEmployer.verificationNotes) && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs space-y-1">
                  <p className="font-bold text-amber-900">Current PESO Remarks / Requirements:</p>
                  <p className="text-amber-800">{selectedEmployer.complianceRemarks || selectedEmployer.verificationNotes}</p>
                </div>
              )}

              {/* Description */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-1">Company Profile Description</p>
                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg leading-relaxed">
                  {selectedEmployer.companyDescription || 'No company description provided yet.'}
                </p>
              </div>

              {/* Verification Decision Controls */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900">PESO Officer Verification Action</p>
                  {!canVerifySelectedEmployer && (
                    <span className="text-[11px] font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-lg flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>
                        Approval disabled: {!isSelectedEmployerProfileComplete ? 'Incomplete profile details' : 'Zero documents uploaded'}
                      </span>
                    </span>
                  )}
                </div>

                <textarea
                  rows={2}
                  value={verificationNotes}
                  onChange={e => setVerificationNotes(e.target.value)}
                  placeholder="Enter specific verification notes or compliance instructions for the employer..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!canVerifySelectedEmployer}
                    title={
                      !canVerifySelectedEmployer
                        ? 'Cannot approve: Employer must complete profile details and upload at least 1 verification document.'
                        : 'Approve & Verify Employer'
                    }
                    onClick={() => handleStatusUpdate('verified')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-600 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Approve &amp; Verify Employer
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedEmployer) return;
                      const notes = verificationNotes || "Please submit a clear copy of your updated Mayor's Business Permit and valid BIR 2303 Certificate.";
                      verifyEmployer(selectedEmployer.id, 'for_compliance', notes);
                      setVerificationNotes('');
                    }}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-amber-500 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    Return for Compliance
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStatusUpdate('rejected')}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-rose-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    Reject Registration
                  </button>

                  {selectedEmployer.status === 'verified' && (
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate('suspended')}
                      className="px-3.5 py-2 bg-slate-700 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-700 cursor-pointer"
                    >
                      Suspend Account
                    </button>
                  )}
                </div>
              </div>

            </div>
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">Select an employer record to inspect</p>
            </div>
          )}
        </div>

      </div>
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

    </div>
  );
};
