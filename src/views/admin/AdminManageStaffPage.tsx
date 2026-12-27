import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  RefreshCw,
  AlertCircle,
  X,
  Eye,
  EyeOff,
  Copy,
  Check,
  KeyRound,
  Pencil,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';
import { useApp } from '../../context/AppContext';

export type PesoWorkRole =
  | 'verification_staff'
  | 'intake_lra_staff'
  | 'reports_viewer'
  | 'custom'
  | 'peso_head';

export type PesoModuleKey =
  | 'overview'
  | 'verify_employers'
  | 'all_vacancies'
  | 'walk_ins'
  | 'lra_events'
  | 'job_matching'
  | 'reports';

export interface PesoStaffMember {
  user_id: string;
  full_name: string;
  email: string;
  role: 'peso_head' | 'peso_staff';
  work_role?: PesoWorkRole;
  assigned_modules?: PesoModuleKey[];
  must_change_password?: boolean;
  activated_at?: string | null;
  created_at: string;
}

const MODULE_OPTIONS: Array<{ key: PesoModuleKey; label: string }> = [
  { key: 'overview', label: 'Dashboard' },
  { key: 'verify_employers', label: 'Employers' },
  { key: 'all_vacancies', label: 'Vacancies' },
  { key: 'walk_ins', label: 'Seekers & Walk-Ins' },
  { key: 'lra_events', label: 'LRA & Bulletins' },
  { key: 'job_matching', label: 'Matching & Referrals' },
  { key: 'reports', label: 'Reports & Analytics' },
];

const WORK_ROLE_PRESETS: Record<Exclude<PesoWorkRole, 'custom' | 'peso_head'>, PesoModuleKey[]> = {
  verification_staff: ['overview', 'verify_employers', 'all_vacancies'],
  intake_lra_staff: ['overview', 'walk_ins', 'lra_events', 'job_matching'],
  reports_viewer: ['overview', 'job_matching', 'reports'],
};

const WORK_ROLE_LABELS: Record<PesoWorkRole, string> = {
  peso_head: 'Head Admin (Full Access)',
  verification_staff: 'Employer Verification Staff',
  intake_lra_staff: 'Walk-In & Recruitment Staff',
  reports_viewer: 'Monitoring & Reports Staff',
  custom: 'Custom Access',
};

function generateTemporaryPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?';
  const all = upper + lower + digits + symbols;
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];
  for (let i = 4; i < length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  return chars.join('');
}

function formatCreatedDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export const AdminManageStaffPage: React.FC = () => {
  const { showToast } = useApp();
  const [staff, setStaff] = useState<PesoStaffMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPesoHead, setIsPesoHead] = useState<boolean | null>(null);
  const [error, setError] = useState('');

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [workRole, setWorkRole] = useState<Exclude<PesoWorkRole, 'peso_head'>>('verification_staff');
  const [assignedModules, setAssignedModules] = useState<PesoModuleKey[]>(
    WORK_ROLE_PRESETS.verification_staff
  );
  const [tempPassword, setTempPassword] = useState('');
  const [confirmTempPassword, setConfirmTempPassword] = useState('');
  const [showTempPw, setShowTempPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [modalError, setModalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Modal State
  const [editingMember, setEditingMember] = useState<PesoStaffMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editWorkRole, setEditWorkRole] = useState<PesoWorkRole>('verification_staff');
  const [editModules, setEditModules] = useState<PesoModuleKey[]>([]);
  const [editNewTempPw, setEditNewTempPw] = useState('');
  const [editConfirmTempPw, setEditConfirmTempPw] = useState('');
  const [showEditTempPw, setShowEditTempPw] = useState(false);
  const [isReissueExpanded, setIsReissueExpanded] = useState(false);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // One-time shareable credentials panel (cleared immediately on close)
  const [oneTimeCredentials, setOneTimeCredentials] = useState<{
    title: string;
    email: string;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const getTokenAndRole = async () => {
    const { data } = await supabase.auth.getSession();
    const role = String(data?.session?.user?.app_metadata?.role || '').trim().toLowerCase();
    return {
      token: data?.session?.access_token || '',
      isHead: role === 'peso_head',
    };
  };

  const fetchStaff = async () => {
    setIsLoading(true);
    setError('');
    try {
      const { token, isHead } = await getTokenAndRole();
      setIsPesoHead(isHead);
      if (!isHead) {
        setError('This section is restricted to the Head Admin (peso_head).');
        return;
      }

      const res = await fetch(resolveApiUrl('/api/peso/staff'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setError(`HTTP ${res.status}: Unexpected non-JSON response from /api/peso/staff.`);
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Unable to load PESO staff accounts.');
        return;
      }
      setStaff(json.staff || []);
    } catch {
      setError('Unable to reach server to load PESO staff accounts.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const closeCreateModal = () => {
    setIsCreateOpen(false);
    setFullName('');
    setEmail('');
    setWorkRole('verification_staff');
    setAssignedModules(WORK_ROLE_PRESETS.verification_staff);
    setTempPassword('');
    setConfirmTempPassword('');
    setShowTempPw(false);
    setShowConfirmPw(false);
    setModalError('');
    setOneTimeCredentials(null);
    setCopiedCreds(false);
  };

  const openEditModal = (m: PesoStaffMember) => {
    setEditingMember(m);
    setEditName(m.full_name);
    setEditEmail(m.email);
    setEditWorkRole(m.role === 'peso_head' ? 'peso_head' : m.work_role || 'custom');
    setEditModules(m.assigned_modules || []);
    setEditNewTempPw('');
    setEditConfirmTempPw('');
    setShowEditTempPw(false);
    setIsReissueExpanded(false);
    setEditError('');
    setOneTimeCredentials(null);
    setCopiedCreds(false);
  };

  const closeEditModal = () => {
    setEditingMember(null);
    setEditNewTempPw('');
    setEditConfirmTempPw('');
    setIsReissueExpanded(false);
    setEditError('');
    setOneTimeCredentials(null);
    setCopiedCreds(false);
  };

  const handleCopyCredentials = async () => {
    if (!oneTimeCredentials) return;
    const text = `Municipal PESO Portal: ${window.location.origin}/peso-portal\nEmail: ${oneTimeCredentials.email}\nTemporary Password: ${oneTimeCredentials.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      window.setTimeout(() => setCopiedCreds(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    const cleanName = fullName.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || cleanName.length < 3) {
      setModalError('Please enter the staff officer full name (at least 3 characters).');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setModalError('Please enter a valid email address.');
      return;
    }
    const [localPart, domainPart] = cleanEmail.split('@');
    if (domainPart === 'gmail.com' && localPart.includes('_')) {
      setModalError('Gmail addresses cannot contain underscores (_) in the username.');
      return;
    }
    if (tempPassword.trim().length < 8) {
      setModalError('Temporary password must be at least 8 characters.');
      return;
    }
    if (tempPassword !== confirmTempPassword) {
      setModalError('Temporary password and confirmation do not match.');
      return;
    }
    if (workRole === 'custom' && assignedModules.length === 0) {
      setModalError('Please select at least one assigned module.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { token } = await getTokenAndRole();
      const res = await fetch(resolveApiUrl('/api/peso/staff'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: cleanName,
          email: cleanEmail,
          work_role: workRole,
          assigned_modules: assignedModules,
          temporary_password: tempPassword,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setModalError(`HTTP ${res.status}: Unexpected non-JSON server response.`);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json?.success) {
        setModalError(`HTTP ${res.status}: ${json?.error || 'Could not create staff account.'}`);
        return;
      }

      setOneTimeCredentials({
        title: 'Account Created — Share Privately',
        email: cleanEmail,
        password: tempPassword,
      });
      setTempPassword('');
      setConfirmTempPassword('');
      showToast({
        title: 'Staff Account Created',
        message: `${cleanName} created as Pending Activation.`,
        type: 'status',
      });
      await fetchStaff();
    } catch (err: any) {
      setModalError(err?.message || 'Network error while reaching /api/peso/staff.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setEditError('');

    if (editNewTempPw) {
      if (editNewTempPw.trim().length < 8) {
        setEditError('New temporary password must be at least 8 characters.');
        return;
      }
      if (editNewTempPw !== editConfirmTempPw) {
        setEditError('New temporary password and confirmation do not match.');
        return;
      }
    }

    setIsSavingEdit(true);
    try {
      const { token } = await getTokenAndRole();
      const body: Record<string, unknown> = {
        full_name: editName.trim().toUpperCase(),
        email: editEmail.trim().toLowerCase(),
      };
      if (editingMember.role !== 'peso_head') {
        body.work_role = editWorkRole;
        body.assigned_modules = editModules;
        if (editNewTempPw) {
          body.new_temporary_password = editNewTempPw;
        }
      }

      const res = await fetch(resolveApiUrl(`/api/peso/staff/${editingMember.user_id}`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setEditError(`HTTP ${res.status}: Unexpected non-JSON server response.`);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json?.success) {
        setEditError(`HTTP ${res.status}: ${json?.error || 'Could not update staff account.'}`);
        return;
      }

      await fetchStaff();
      if (editNewTempPw) {
        setOneTimeCredentials({
          title: 'Temporary Password Issued — Share Privately',
          email: editEmail.trim().toLowerCase(),
          password: editNewTempPw,
        });
        setEditNewTempPw('');
        setEditConfirmTempPw('');
      } else {
        showToast({
          title: 'Staff Account Updated',
          message: `${editName.trim().toUpperCase()} saved successfully.`,
          type: 'status',
        });
        closeEditModal();
      }
    } catch (err: any) {
      setEditError(err?.message || 'Network error while updating staff account.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  if (isPesoHead === false) {
    return (
      <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] py-8 px-4 max-w-3xl mx-auto font-body">
        <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Staff Accounts management is restricted to the Head Admin (peso_head).</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6 font-body">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-rule)]">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0B5FFF] dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[10px] font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Head Admin Only
          </span>
          <h1 className="font-display text-2xl font-bold text-[var(--color-ink)] mt-1">
            Staff Accounts
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-muted)]">
            Create and manage Municipal PESO staff accounts and their assigned module access.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchStaff}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] hover:bg-[var(--color-paper-3)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalError('');
              setOneTimeCredentials(null);
              setIsCreateOpen(true);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>Create Staff Account</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="p-8 rounded-2xl bg-[var(--color-paper-2)] border border-[var(--color-rule)] text-center text-xs text-[var(--color-muted)]">
          Loading PESO staff accounts...
        </div>
      ) : (
        <div className="bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--color-paper)] border-b border-[var(--color-rule)] text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Full Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Assigned Work</th>
                  <th className="px-4 py-3 font-semibold">Module Access</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Date Created</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-rule)]">
                {staff.map((m) => {
                  const wr: PesoWorkRole =
                    m.role === 'peso_head' ? 'peso_head' : m.work_role || 'custom';
                  const mods = m.assigned_modules || [];
                  const isPending = m.role === 'peso_staff' && Boolean(m.must_change_password);
                  return (
                    <tr key={m.user_id} className="hover:bg-[var(--color-paper)]/60">
                      <td className="px-4 py-3.5 font-bold text-[var(--color-ink)]">{m.full_name}</td>
                      <td className="px-4 py-3.5 text-[var(--color-muted)]">{m.email}</td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0B5FFF] dark:text-blue-300 font-semibold text-[11px] whitespace-nowrap">
                          {WORK_ROLE_LABELS[wr] || wr}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {mods.map((k) => (
                            <span
                              key={k}
                              className="px-2 py-0.5 rounded-md bg-[var(--color-paper)] border border-[var(--color-rule)] text-[10px] font-medium text-[var(--color-ink)]"
                            >
                              {MODULE_OPTIONS.find((o) => o.key === k)?.label || k}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {isPending ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-blue-200 border border-slate-200 dark:border-slate-700 font-semibold text-[11px]">
                            Pending Activation
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-emerald-300 font-semibold text-[11px]">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[var(--color-muted)] tabular-nums whitespace-nowrap">
                        {formatCreatedDate(m.created_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="min-h-[36px] px-3 py-1 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] hover:border-[#0B5FFF] hover:text-[#0B5FFF] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE STAFF ACCOUNT MODAL */}
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeCreateModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Create Staff Account"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--color-paper-2)] border border-[var(--color-rule)] rounded-2xl shadow-2xl p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--color-ink)]">Create Staff Account</h2>
              <button
                type="button"
                onClick={closeCreateModal}
                aria-label="Close modal"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--color-muted)] hover:bg-[var(--color-paper-3)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {oneTimeCredentials ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-2.5">
                  <p className="text-xs font-bold text-[#0B5FFF] dark:text-blue-300">
                    {oneTimeCredentials.title}
                  </p>
                  <div className="space-y-1 text-xs">
                    <p>
                      <span className="text-[var(--color-muted)]">Email: </span>
                      <strong className="text-[var(--color-ink)] select-all">{oneTimeCredentials.email}</strong>
                    </p>
                    <p>
                      <span className="text-[var(--color-muted)]">Temporary Password: </span>
                      <strong className="font-mono text-[var(--color-ink)] select-all">
                        {oneTimeCredentials.password}
                      </strong>
                    </p>
                  </div>
                  <p className="text-[11px] text-[var(--color-muted)] leading-relaxed">
                    This temporary password is shown only once. The staff member must change it upon first login to activate their account.
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCredentials}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] hover:border-[#0B5FFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCreds ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCreds ? 'Copied!' : 'Copy Login Details'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeCreateModal}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <>
                {modalError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    <span className="break-words">{modalError}</span>
                  </div>
                )}

                <form onSubmit={handleCreateStaff} className="space-y-3.5">
                  <div className="space-y-1">
                    <label htmlFor="staff-full-name" className="block text-xs font-semibold text-[var(--color-ink)]">
                      Full Name
                    </label>
                    <input
                      id="staff-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value.toUpperCase())}
                      placeholder="JUAN DELA CRUZ"
                      className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 text-base text-[var(--color-ink)] uppercase"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="staff-email" className="block text-xs font-semibold text-[var(--color-ink)]">
                      Email Address
                    </label>
                    <input
                      id="staff-email"
                      type="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="officer@roxas.gov.ph"
                      className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 text-base text-[var(--color-ink)]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label htmlFor="staff-temp-password" className="block text-xs font-semibold text-[var(--color-ink)]">
                        Temporary Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const generated = generateTemporaryPassword(12);
                          setTempPassword(generated);
                          setConfirmTempPassword(generated);
                          setShowTempPw(true);
                          setShowConfirmPw(true);
                        }}
                        className="text-[11px] font-semibold text-[#0B5FFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3 h-3" aria-hidden="true" />
                        <span>Generate</span>
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="staff-temp-password"
                        type={showTempPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                        minLength={8}
                        value={tempPassword}
                        onChange={(e) => setTempPassword(e.target.value)}
                        placeholder="Min. 8 characters"
                        className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 pr-11 text-base text-[var(--color-ink)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTempPw((p) => !p)}
                        aria-label={showTempPw ? 'Hide temporary password' : 'Show temporary password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--color-muted)] cursor-pointer"
                      >
                        {showTempPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="staff-confirm-temp-password" className="block text-xs font-semibold text-[var(--color-ink)]">
                      Confirm Temporary Password
                    </label>
                    <div className="relative">
                      <input
                        id="staff-confirm-temp-password"
                        type={showConfirmPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                        minLength={8}
                        value={confirmTempPassword}
                        onChange={(e) => setConfirmTempPassword(e.target.value)}
                        placeholder="Re-enter temporary password"
                        className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 pr-11 text-base text-[var(--color-ink)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((p) => !p)}
                        aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--color-muted)] cursor-pointer"
                      >
                        {showConfirmPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="staff-work-role" className="block text-xs font-semibold text-[var(--color-ink)]">
                      Assigned Work
                    </label>
                    <select
                      id="staff-work-role"
                      value={workRole}
                      onChange={(e) => {
                        const next = e.target.value as Exclude<PesoWorkRole, 'peso_head'>;
                        setWorkRole(next);
                        if (next !== 'custom') setAssignedModules(WORK_ROLE_PRESETS[next]);
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 text-base text-[var(--color-ink)] cursor-pointer"
                    >
                      <option value="verification_staff">Employer Verification Staff</option>
                      <option value="intake_lra_staff">Walk-In &amp; Recruitment Staff</option>
                      <option value="reports_viewer">Monitoring &amp; Reports Staff (Read-Only)</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[var(--color-ink)]">Module Access</p>
                    <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)]">
                      {MODULE_OPTIONS.map((opt) => {
                        const checked = assignedModules.includes(opt.key);
                        const disabled = workRole !== 'custom';
                        return (
                          <label
                            key={opt.key}
                            className={`flex items-center gap-2 text-xs ${
                              disabled ? 'opacity-80 cursor-default' : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={disabled}
                              onChange={() =>
                                setAssignedModules((prev) =>
                                  prev.includes(opt.key)
                                    ? prev.filter((k) => k !== opt.key)
                                    : [...prev, opt.key]
                                )
                              }
                              className="rounded border-[var(--color-rule)] text-[#0B5FFF] focus:ring-[#0B5FFF]"
                            />
                            <span className="text-[var(--color-ink)]">{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      Staff Accounts &amp; Audit Logs remain Head Admin only.
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={closeCreateModal}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-rule)] text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-60 text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                    >
                      {isSubmitting ? 'Creating...' : 'Create Staff Account'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* EDIT STAFF ACCOUNT MODAL */}
      {editingMember && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeEditModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit Staff Account"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--color-paper-2)] border border-[var(--color-rule)] rounded-2xl shadow-2xl p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--color-ink)]">Edit Staff Account</h2>
              <button
                type="button"
                onClick={closeEditModal}
                aria-label="Close edit modal"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--color-muted)] hover:bg-[var(--color-paper-3)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {oneTimeCredentials ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-2.5">
                  <p className="text-xs font-bold text-[#0B5FFF] dark:text-blue-300">
                    {oneTimeCredentials.title}
                  </p>
                  <div className="space-y-1 text-xs">
                    <p>
                      <span className="text-[var(--color-muted)]">Email: </span>
                      <strong className="text-[var(--color-ink)] select-all">{oneTimeCredentials.email}</strong>
                    </p>
                    <p>
                      <span className="text-[var(--color-muted)]">Temporary Password: </span>
                      <strong className="font-mono text-[var(--color-ink)] select-all">
                        {oneTimeCredentials.password}
                      </strong>
                    </p>
                  </div>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    This temporary password is shown only once. The staff member must change it on their next login.
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCredentials}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCreds ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCreds ? 'Copied!' : 'Copy Login Details'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeEditModal}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <>
                {editError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{editError}</span>
                  </div>
                )}

                <form onSubmit={handleSaveEdit} className="space-y-3.5">
                  <div className="space-y-1">
                    <label htmlFor="edit-staff-name" className="block text-xs font-semibold text-[var(--color-ink)]">
                      Full Name
                    </label>
                    <input
                      id="edit-staff-name"
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value.toUpperCase())}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 text-base text-[var(--color-ink)] uppercase"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="edit-staff-email" className="block text-xs font-semibold text-[var(--color-ink)]">
                      Email Address
                    </label>
                    <input
                      id="edit-staff-email"
                      type="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 text-base text-[var(--color-ink)]"
                    />
                  </div>

                  {editingMember.role !== 'peso_head' && (
                    <>
                      <div className="space-y-1">
                        <label htmlFor="edit-work-role" className="block text-xs font-semibold text-[var(--color-ink)]">
                          Assigned Work
                        </label>
                        <select
                          id="edit-work-role"
                          value={editWorkRole}
                          onChange={(e) => {
                            const next = e.target.value as Exclude<PesoWorkRole, 'peso_head'>;
                            setEditWorkRole(next);
                            if (next !== 'custom') setEditModules(WORK_ROLE_PRESETS[next]);
                          }}
                          className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 text-base text-[var(--color-ink)] cursor-pointer"
                        >
                          <option value="verification_staff">Employer Verification Staff</option>
                          <option value="intake_lra_staff">Walk-In &amp; Recruitment Staff</option>
                          <option value="reports_viewer">Monitoring &amp; Reports Staff (Read-Only)</option>
                          <option value="custom">Custom</option>
                        </select>
                      </div>

                      <div className="p-3 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[11px] text-[var(--color-muted)] leading-relaxed">
                            {editingMember.must_change_password
                              ? 'An initial temporary password is already set. Waiting for the staff member to sign in and change it to activate their account.'
                              : 'Staff account is active with their own password.'}
                          </p>
                        </div>

                        {!isReissueExpanded ? (
                          <button
                            type="button"
                            onClick={() => setIsReissueExpanded(true)}
                            className="text-xs font-semibold text-[#0B5FFF] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reissue temporary password</span>
                          </button>
                        ) : (
                          <div className="space-y-2.5 pt-1 border-t border-[var(--color-rule)]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--color-ink)]">
                                New Temporary Password
                              </span>
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const generated = generateTemporaryPassword(12);
                                    setEditNewTempPw(generated);
                                    setEditConfirmTempPw(generated);
                                    setShowEditTempPw(true);
                                  }}
                                  className="text-[11px] font-semibold text-[#0B5FFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <KeyRound className="w-3 h-3" aria-hidden="true" />
                                  <span>Generate</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsReissueExpanded(false);
                                    setEditNewTempPw('');
                                    setEditConfirmTempPw('');
                                    setShowEditTempPw(false);
                                  }}
                                  className="text-[11px] font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                            <div className="relative">
                              <input
                                type={showEditTempPw ? 'text' : 'password'}
                                autoComplete="new-password"
                                autoCapitalize="none"
                                autoCorrect="off"
                                spellCheck={false}
                                value={editNewTempPw}
                                onChange={(e) => setEditNewTempPw(e.target.value)}
                                placeholder="Leave blank to keep current password"
                                className="w-full min-h-[42px] rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3 py-1.5 pr-10 text-base text-[var(--color-ink)]"
                              />
                              <button
                                type="button"
                                onClick={() => setShowEditTempPw((p) => !p)}
                                aria-label={showEditTempPw ? 'Hide password' : 'Show password'}
                                className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[var(--color-muted)] cursor-pointer"
                              >
                                {showEditTempPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                              </button>
                            </div>
                            {editNewTempPw && (
                              <input
                                type={showEditTempPw ? 'text' : 'password'}
                                autoComplete="new-password"
                                autoCapitalize="none"
                                autoCorrect="off"
                                spellCheck={false}
                                value={editConfirmTempPw}
                                onChange={(e) => setEditConfirmTempPw(e.target.value)}
                                placeholder="Confirm new temporary password"
                                className="w-full min-h-[42px] rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3 py-1.5 text-base text-[var(--color-ink)]"
                              />
                            )}
                            <p className="text-[11px] text-[var(--color-muted)]">
                              Leave blank to keep the current password. Reissuing resets the account to Pending Activation.
                            </p>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={closeEditModal}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-rule)] text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingEdit}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-60 text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                    >
                      {isSavingEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
