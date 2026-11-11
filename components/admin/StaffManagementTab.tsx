'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserPlus,
  Shield,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Search,
  Edit3,
  Power,
  RefreshCw,
  ClipboardList,
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
} from 'lucide-react';
import {
  ADMIN_MODULES,
  AdminModuleMeta,
  StaffAssignableModuleKey,
} from '@/lib/adminModules';
import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH, validatePasswordStrength } from '@/lib/adminConstants';
import { adminFetch, AdminSessionUser } from '@/lib/adminFetch';

interface StaffRecord {
  _id: string;
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'staff';
  permissions: StaffAssignableModuleKey[];
  isActive: boolean;
  tokenVersion: number;
  isRootAdmin: boolean;
  lastLoginAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

interface AuditLogRecord {
  _id: string;
  actorId: string;
  actorEmail: string;
  actorName: string;
  actorRole: 'admin' | 'staff';
  action: string;
  module: string;
  targetId?: string;
  summary: string;
  requestId: string;
  ip: string;
  createdAt: string;
}

interface StaffManagementTabProps {
  currentUser: AdminSessionUser | null;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const AUDIT_MODULE_FILTERS: readonly string[] = [
  'all',
  'staff',
  'products',
  'categories',
  'orders',
  'customOrders',
  'customers',
  'mail',
  'banners',
  'subscribers',
  'policies',
  'cms',
  'blogs',
  'pos',
  'billing',
  'reports',
  'settings',
  'auth',
  'system',
];

function generateRandomPassword(length = 14): string {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const array = new Uint32Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < length; i++) {
      array[i] = Math.floor(Math.random() * 100000);
    }
  }
  return Array.from(array, (n) => charset[n % charset.length]).join('');
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StaffManagementTab({
  currentUser,
  showToast,
}: StaffManagementTabProps) {
  const [subView, setSubView] = useState<'directory' | 'audit'>('directory');

  // Directory state
  const [staffList, setStaffList] = useState<StaffRecord[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'staff' | 'admin' | 'active' | 'inactive'>('all');

  // Create/Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffRecord | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formPermissions, setFormPermissions] = useState<StaffAssignableModuleKey[]>([]);
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState('');

  // Reset password modal state
  const [resetTarget, setResetTarget] = useState<StaffRecord | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [savingReset, setSavingReset] = useState(false);
  const [resetError, setResetError] = useState('');

  // Status toggle state
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Audit Log state
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditModuleFilter, setAuditModuleFilter] = useState('all');
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);

  const groupedAssignableModules = useMemo(() => {
    const groups = new Map<string, AdminModuleMeta[]>();
    for (const mod of ADMIN_MODULES) {
      if (mod.adminOnly) continue;
      const list = groups.get(mod.group) || [];
      list.push(mod);
      groups.set(mod.group, list);
    }
    return Array.from(groups.entries());
  }, []);

  const adminOnlyModules = useMemo(
    () => ADMIN_MODULES.filter((m) => m.adminOnly),
    []
  );

  const moduleLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of ADMIN_MODULES) map[m.key] = m.label;
    return map;
  }, []);

  const fetchStaffDirectory = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await adminFetch('/api/admin/staff', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.data)) {
        setStaffList(data.data);
      } else if (res.status !== 401 && res.status !== 403) {
        showToast(data.message || 'Failed to load staff directory.', 'error');
      }
    } catch {
      showToast('Network error loading staff directory.', 'error');
    } finally {
      setLoadingList(false);
    }
  }, [showToast]);

  const fetchAuditLogs = useCallback(
    async (pageNum: number, modFilter: string) => {
      setLoadingAudit(true);
      try {
        const params = new URLSearchParams({
          page: String(pageNum),
          limit: '25',
        });
        if (modFilter !== 'all') {
          params.set('module', modFilter);
        }
        const res = await adminFetch(`/api/admin/staff/audit?${params.toString()}`, {
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          setAuditLogs(Array.isArray(data.data) ? data.data : []);
          setAuditTotalPages(data.pagination?.totalPages || 1);
          setAuditTotal(data.pagination?.total || 0);
        } else if (res.status !== 401 && res.status !== 403) {
          showToast(data.message || 'Failed to load audit logs.', 'error');
        }
      } catch {
        showToast('Network error loading audit logs.', 'error');
      } finally {
        setLoadingAudit(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchStaffDirectory();
  }, [fetchStaffDirectory]);

  useEffect(() => {
    if (subView === 'audit') {
      fetchAuditLogs(auditPage, auditModuleFilter);
    }
  }, [subView, auditPage, auditModuleFilter, fetchAuditLogs]);

  const stats = useMemo(() => {
    const total = staffList.length;
    const admins = staffList.filter((u) => u.role === 'admin').length;
    const activeStaff = staffList.filter((u) => u.role === 'staff' && u.isActive).length;
    const suspended = staffList.filter((u) => !u.isActive).length;
    return { total, admins, activeStaff, suspended };
  }, [staffList]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffList.filter((u) => {
      if (filterMode === 'staff' && u.role !== 'staff') return false;
      if (filterMode === 'admin' && u.role !== 'admin') return false;
      if (filterMode === 'active' && !u.isActive) return false;
      if (filterMode === 'inactive' && u.isActive) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [staffList, searchQuery, filterMode]);

  const openCreateModal = () => {
    setEditingStaff(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setShowFormPassword(false);
    setFormPermissions([]);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (member: StaffRecord) => {
    setEditingStaff(member);
    setFormName(member.name);
    setFormEmail(member.email);
    setFormPassword('');
    setFormPermissions([...member.permissions]);
    setFormError('');
    setFormOpen(true);
  };

  const togglePermission = (key: StaffAssignableModuleKey) => {
    setFormPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const selectAllAssignable = () => {
    const all = ADMIN_MODULES.filter((m) => !m.adminOnly).map(
      (m) => m.key as StaffAssignableModuleKey
    );
    setFormPermissions(all);
  };

  const clearAllAssignable = () => {
    setFormPermissions([]);
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = formName.trim();
    if (!cleanName) {
      setFormError('Staff full name is required.');
      return;
    }

    if (!editingStaff) {
      const cleanEmail = formEmail.trim().toLowerCase();
      if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
        setFormError('Please provide a valid email address.');
        return;
      }
      const strength = validatePasswordStrength(formPassword);
      if (!strength.valid) {
        setFormError(
          strength.message || `Initial password must be at least ${PASSWORD_MIN_LENGTH} characters.`
        );
        return;
      }

      setSavingForm(true);
      try {
        const res = await adminFetch('/api/admin/staff', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            email: cleanEmail,
            password: formPassword,
            permissions: formPermissions,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          setFormError(data.message || 'Failed to create staff account.');
          return;
        }
        showToast(`Created staff account for ${cleanEmail}`);
        setFormOpen(false);
        await fetchStaffDirectory();
      } catch {
        setFormError('Network error creating staff account.');
      } finally {
        setSavingForm(false);
      }
    } else {
      setSavingForm(true);
      try {
        const payload: Record<string, unknown> = { name: cleanName };
        if (editingStaff.role === 'staff') {
          payload.permissions = formPermissions;
        }
        const res = await adminFetch(`/api/admin/staff/${editingStaff.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          setFormError(data.message || 'Failed to update account.');
          return;
        }
        showToast(`Updated permissions for ${editingStaff.email}`);
        setFormOpen(false);
        await fetchStaffDirectory();
      } catch {
        setFormError('Network error updating account.');
      } finally {
        setSavingForm(false);
      }
    }
  };

  const handleToggleActive = async (member: StaffRecord) => {
    if (member.isRootAdmin || member.id === currentUser?.id) return;
    const nextActive = !member.isActive;
    const actionWord = nextActive ? 'reactivate' : 'suspend';
    if (
      !window.confirm(
        `Are you sure you want to ${actionWord} ${member.name || member.email}?${
          !nextActive ? ' They will be signed out immediately.' : ''
        }`
      )
    ) {
      return;
    }

    setTogglingId(member.id);
    try {
      const res = await adminFetch(`/api/admin/staff/${member.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast(data.message || `Failed to ${actionWord} account.`, 'error');
        return;
      }
      showToast(
        nextActive
          ? `Reactivated ${member.email}`
          : `Suspended ${member.email} and revoked active sessions`
      );
      await fetchStaffDirectory();
    } catch {
      showToast(`Network error trying to ${actionWord} account.`, 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const openResetPasswordModal = (member: StaffRecord) => {
    setResetTarget(member);
    setResetPassword('');
    setResetConfirm('');
    setShowResetPassword(false);
    setResetError('');
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError('');

    const strength = validatePasswordStrength(resetPassword);
    if (!strength.valid) {
      setResetError(
        strength.message || `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`
      );
      return;
    }
    if (resetPassword !== resetConfirm) {
      setResetError('Passwords do not match.');
      return;
    }

    setSavingReset(true);
    try {
      const res = await adminFetch(`/api/admin/staff/${resetTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: resetPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setResetError(data.message || 'Failed to reset password.');
        return;
      }
      showToast(`Password reset for ${resetTarget.email}. Active sessions revoked.`);
      setResetTarget(null);
      await fetchStaffDirectory();
    } catch {
      setResetError('Network error resetting password.');
    } finally {
      setSavingReset(false);
    }
  };

  const hasHighPrivilegeSelected = useMemo(
    () => formPermissions.includes('settings') || formPermissions.includes('reports'),
    [formPermissions]
  );

  return (
    <div className="space-y-6">
      {/* Header + View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-bold tracking-tight text-brand-900">
            Staff Management & Access Control
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Create staff accounts, grant module-level permissions, rotate passwords, and audit activity.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setSubView('directory')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              subView === 'directory'
                ? 'bg-brand-900 text-white shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Staff Directory
          </button>
          <button
            type="button"
            onClick={() => setSubView('audit')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              subView === 'audit'
                ? 'bg-brand-900 text-white shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            Activity Audit Log
          </button>
        </div>
      </div>

      {subView === 'directory' ? (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-border bg-white p-4">
              <p className="text-xs font-medium text-text-muted">Total Accounts</p>
              <p className="mt-1 text-2xl font-bold text-brand-900">{stats.total}</p>
            </div>
            <div className="rounded-2xl border border-border bg-white p-4">
              <p className="text-xs font-medium text-text-muted">Active Staff</p>
              <p className="mt-1 text-2xl font-bold text-success">{stats.activeStaff}</p>
            </div>
            <div className="rounded-2xl border border-border bg-white p-4">
              <p className="text-xs font-medium text-text-muted">Administrators</p>
              <p className="mt-1 text-2xl font-bold text-brand-700">{stats.admins}</p>
            </div>
            <div className="rounded-2xl border border-border bg-white p-4">
              <p className="text-xs font-medium text-text-muted">Suspended</p>
              <p className="mt-1 text-2xl font-bold text-rose-700">{stats.suspended}</p>
            </div>
          </div>

          {/* Search & Actions Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search staff by name or email..."
                  className="w-full rounded-xl border border-border pl-9 pr-3.5 py-2 text-sm text-text focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                />
              </div>

              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as any)}
                className="rounded-xl border border-border bg-white px-3 py-2 text-sm font-medium text-text focus:border-brand-700 focus:outline-none"
              >
                <option value="all">All Accounts</option>
                <option value="staff">Staff Only</option>
                <option value="admin">Administrators</option>
                <option value="active">Active Only</option>
                <option value="inactive">Suspended Only</option>
              </select>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={fetchStaffDirectory}
                disabled={loadingList}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-text hover:bg-gray-50 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 shadow-sm transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                Add Staff Member
              </button>
            </div>
          </div>

          {/* Directory Table */}
          <div className="rounded-2xl border border-border bg-white overflow-hidden">
            {loadingList ? (
              <div className="flex items-center justify-center py-16 text-text-muted gap-2 text-sm">
                <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
                Loading staff directory...
              </div>
            ) : filteredStaff.length === 0 ? (
              <div className="py-16 text-center px-6">
                <Users className="mx-auto h-10 w-10 text-text-subtle" />
                <p className="mt-3 text-sm font-semibold text-text">No accounts match your filter</p>
                <p className="mt-1 text-xs text-text-muted">
                  Try clearing your search query or create a new staff account.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-brand-50/50 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      <th className="px-5 py-3.5">Account</th>
                      <th className="px-4 py-3.5">Role</th>
                      <th className="px-4 py-3.5">Module Access</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Last Login</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm">
                    {filteredStaff.map((member) => {
                      const isSelf = member.id === currentUser?.id;
                      const isRoot = member.isRootAdmin;
                      const isAdminRole = member.role === 'admin';

                      return (
                        <tr key={member.id} className="hover:bg-ivory/40 transition-colors">
                          <td className="px-5 py-4 align-top">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-text">
                                {member.name || member.email}
                              </span>
                              {isSelf && (
                                <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-brand-900">
                                  You
                                </span>
                              )}
                              {isRoot && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                  <Lock className="h-2.5 w-2.5" />
                                  Root Owner
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-text-muted">{member.email}</p>
                          </td>

                          <td className="px-4 py-4 align-top">
                            {isAdminRole ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-900 px-2.5 py-1 text-xs font-semibold text-white">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Admin
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-100 px-2.5 py-1 text-xs font-semibold text-brand-800">
                                <Shield className="h-3.5 w-3.5" />
                                Staff
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-4 align-top max-w-xs">
                            {isAdminRole ? (
                              <span className="text-xs font-medium text-brand-800">
                                Full Access (All 17 Modules)
                              </span>
                            ) : member.permissions.length === 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Zero modules assigned
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {member.permissions.slice(0, 4).map((key) => (
                                  <span
                                    key={key}
                                    className="rounded-md border border-border bg-ivory px-2 py-0.5 text-[11px] font-medium text-text"
                                  >
                                    {moduleLabelMap[key] || key}
                                  </span>
                                ))}
                                {member.permissions.length > 4 && (
                                  <span className="rounded-md bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-900">
                                    +{member.permissions.length - 4} more
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-4 align-top">
                            {member.isActive ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success">
                                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-error-bg px-2.5 py-1 text-xs font-semibold text-error">
                                <span className="h-1.5 w-1.5 rounded-full bg-error" />
                                Suspended
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-4 align-top text-xs text-text-muted whitespace-nowrap">
                            {formatDateTime(member.lastLoginAt)}
                          </td>

                          <td className="px-5 py-4 align-top text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(member)}
                                disabled={isAdminRole}
                                title={
                                  isAdminRole
                                    ? 'Admin accounts always hold full access'
                                    : 'Edit name and module permissions'
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-text hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => openResetPasswordModal(member)}
                                disabled={isRoot}
                                title={
                                  isRoot
                                    ? 'Root administrator password is managed in environment config'
                                    : 'Reset password & revoke active sessions'
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-text hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                Password
                              </button>

                              <button
                                type="button"
                                onClick={() => handleToggleActive(member)}
                                disabled={isRoot || isSelf || togglingId === member.id}
                                title={
                                  isRoot
                                    ? 'Root owner cannot be suspended'
                                    : isSelf
                                    ? 'Cannot suspend your own active session'
                                    : member.isActive
                                    ? 'Suspend account & revoke sessions'
                                    : 'Reactivate account'
                                }
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                  member.isActive
                                    ? 'border-rose-200 bg-white text-error hover:bg-error-bg'
                                    : 'border-green-200 bg-white text-success hover:bg-success-bg'
                                }`}
                              >
                                {togglingId === member.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Power className="h-3.5 w-3.5" />
                                )}
                                {member.isActive ? 'Suspend' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        /* Audit Log Sub-view */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Filter Module:
              </label>
              <select
                value={auditModuleFilter}
                onChange={(e) => {
                  setAuditModuleFilter(e.target.value);
                  setAuditPage(1);
                }}
                className="rounded-xl border border-border bg-white px-3 py-2 text-sm font-medium text-text focus:border-brand-700 focus:outline-none"
              >
                {AUDIT_MODULE_FILTERS.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod === 'all' ? 'All Modules' : moduleLabelMap[mod] || mod}
                  </option>
                ))}
              </select>
              <span className="text-xs text-text-muted">
                {auditTotal} event{auditTotal === 1 ? '' : 's'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => fetchAuditLogs(auditPage, auditModuleFilter)}
              disabled={loadingAudit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-text hover:bg-gray-50 self-start sm:self-auto"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
              Refresh Logs
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-white overflow-hidden">
            {loadingAudit ? (
              <div className="flex items-center justify-center py-16 text-text-muted gap-2 text-sm">
                <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
                Loading activity audit trail...
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="py-16 text-center px-6">
                <ClipboardList className="mx-auto h-10 w-10 text-text-subtle" />
                <p className="mt-3 text-sm font-semibold text-text">No audit events recorded yet</p>
                <p className="mt-1 text-xs text-text-muted">
                  Staff logins, permission changes, refunds, settings saves, and POS sales appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-brand-50/50 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      <th className="px-5 py-3.5">Time</th>
                      <th className="px-4 py-3.5">Actor</th>
                      <th className="px-4 py-3.5">Module / Action</th>
                      <th className="px-4 py-3.5">Summary</th>
                      <th className="px-5 py-3.5">IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {auditLogs.map((log) => (
                      <tr key={log._id} className="hover:bg-ivory/40">
                        <td className="px-5 py-3.5 text-text-muted whitespace-nowrap align-top">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-semibold text-text">
                            {log.actorName || log.actorEmail}
                          </div>
                          <div className="text-[11px] text-text-muted flex items-center gap-1.5 mt-0.5">
                            <span>{log.actorEmail}</span>
                            <span className="rounded bg-brand-50 px-1.5 py-0.2 text-[10px] font-semibold uppercase text-brand-800">
                              {log.actorRole}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <span className="inline-block rounded-md bg-ivory border border-border px-2 py-0.5 font-semibold text-text">
                            {moduleLabelMap[log.module] || log.module}
                          </span>
                          <p className="mt-1 font-mono text-[11px] text-text-muted">{log.action}</p>
                        </td>
                        <td className="px-4 py-3.5 text-text leading-relaxed align-top max-w-md">
                          {log.summary}
                        </td>
                        <td className="px-5 py-3.5 text-text-muted font-mono align-top whitespace-nowrap">
                          {log.ip || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {auditTotalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-5 py-3 bg-gray-50/50 text-xs">
                <span className="text-text-muted">
                  Page {auditPage} of {auditTotalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={auditPage <= 1 || loadingAudit}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 font-semibold text-text hover:bg-gray-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={auditPage >= auditTotalPages || loadingAudit}
                    onClick={() => setAuditPage((p) => Math.min(auditTotalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 font-semibold text-text hover:bg-gray-50 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Staff Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !savingForm && setFormOpen(false)}
        >
          <div
            className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4 bg-brand-50/60">
              <div>
                <h3 className="text-lg font-bold text-brand-900">
                  {editingStaff ? `Edit Staff: ${editingStaff.name || editingStaff.email}` : 'Add New Staff Member'}
                </h3>
                <p className="text-xs text-text-muted">
                  {editingStaff
                    ? 'Adjust tab access permissions. Changes take effect on the staff member’s next action.'
                    : 'Set an initial password and choose exactly which dashboard modules this staff member can access.'}
                </p>
              </div>
              <button
                type="button"
                disabled={savingForm}
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-gray-100 hover:text-text"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="flex-1 overflow-y-auto p-6 space-y-5">
              {formError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-error-bg p-3.5 text-xs font-medium text-error">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-text mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g., Priya Nair"
                    className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm text-text focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text mb-1.5">
                    Email Address (Login Username)
                  </label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingStaff)}
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="priya@indian-flowers.com"
                    className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm text-text focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15 disabled:bg-gray-100 disabled:text-text-muted"
                  />
                </div>
              </div>

              {!editingStaff && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-text">
                      Initial Password (Admin-Assigned)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setFormPassword(generateRandomPassword());
                        setShowFormPassword(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Generate Strong Password
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showFormPassword ? 'text' : 'password'}
                      required
                      minLength={PASSWORD_MIN_LENGTH}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder={`Minimum ${PASSWORD_MIN_LENGTH} characters (max ${PASSWORD_MAX_BYTES} bytes)`}
                      className="w-full rounded-xl border border-border px-3.5 py-2.5 pr-10 text-sm text-text font-mono focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowFormPassword((v) => !v)}
                      aria-label={showFormPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                    >
                      {showFormPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-text-muted">
                    Share this temporary password securely with the staff member; they can update it afterward from their profile menu.
                  </p>
                </div>
              )}

              {/* Grouped Permissions Matrix */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-brand-900">
                      Allowed Modules ({formPermissions.length} of 15 selected)
                    </h4>
                    <p className="text-xs text-text-muted">
                      Unchecked tabs stay visible with a &quot;No Access&quot; lock and block direct API calls.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={selectAllAssignable}
                      className="rounded-lg border border-border bg-white px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                    >
                      Select All (15)
                    </button>
                    <button
                      type="button"
                      onClick={clearAllAssignable}
                      className="rounded-lg border border-border bg-white px-2.5 py-1 text-xs font-semibold text-text-muted hover:bg-gray-50"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                {hasHighPrivilegeSelected && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-warning-bg p-3 text-xs text-warning">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      You have selected a <strong>High-Privilege</strong> module (Reports or Store Settings). Store Settings lets staff view store configuration and configure non-secret storefront defaults; API secrets remain masked server-side.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {groupedAssignableModules.map(([groupName, mods]) => (
                    <div
                      key={groupName}
                      className="rounded-xl border border-border bg-ivory/40 p-3.5 space-y-2.5"
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-900">
                        {groupName}
                      </p>
                      <div className="space-y-2">
                        {mods.map((mod) => {
                          const key = mod.key as StaffAssignableModuleKey;
                          const checked = formPermissions.includes(key);
                          return (
                            <label
                              key={mod.key}
                              className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                                checked
                                  ? 'border-brand-700 bg-white shadow-xs'
                                  : 'border-transparent bg-white/70 hover:bg-white'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePermission(key)}
                                className="mt-0.5 h-4 w-4 rounded border-border-strong text-brand-700 focus:ring-brand-700"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-semibold text-text">
                                    {mod.label}
                                  </span>
                                  {mod.highPrivilege && (
                                    <span className="rounded bg-warning-bg px-1.5 py-0.5 text-[10px] font-semibold text-warning">
                                      Sensitive
                                    </span>
                                  )}
                                  {mod.secondaryUnlock && (
                                    <span className="rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-semibold text-brand-900">
                                      Password Unlock
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-[11px] leading-snug text-text-muted">
                                  {mod.description}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Locked Admin-Only Modules Notice */}
                <div className="rounded-xl border border-dashed border-border-strong bg-gray-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-text-muted">
                    <Lock className="h-3.5 w-3.5" />
                    Administrator-Only Modules (Never Assignable to Staff)
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {adminOnlyModules.map((mod) => (
                      <span
                        key={mod.key}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1 text-xs text-text-muted"
                      >
                        <Lock className="h-3 w-3" />
                        {mod.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
                <button
                  type="button"
                  disabled={savingForm}
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-text hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                >
                  {savingForm && <Loader2 className="h-4 w-4 animate-spin" />}
                  {savingForm
                    ? 'Saving...'
                    : editingStaff
                    ? 'Save Permissions'
                    : 'Create Staff Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Reset Staff Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !savingReset && setResetTarget(null)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl border border-border bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4 bg-brand-50/60">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-900 text-white">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-brand-900">Reset Account Password</h3>
                  <p className="text-xs text-text-muted">{resetTarget.email}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingReset}
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-gray-100 hover:text-text"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="p-6 space-y-4">
              {resetError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-error-bg p-3 text-xs font-medium text-error">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{resetError}</span>
                </div>
              )}

              <div className="rounded-xl border border-border bg-ivory/70 p-3 text-xs text-text-muted">
                Resetting the password for <strong className="text-text">{resetTarget.name || resetTarget.email}</strong> immediately invalidates all active browser sessions and POS unlock tokens for this account.
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-text">New Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      const generated = generateRandomPassword();
                      setResetPassword(generated);
                      setResetConfirm(generated);
                      setShowResetPassword(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder={`Minimum ${PASSWORD_MIN_LENGTH} characters`}
                    className="w-full rounded-xl border border-border px-3.5 py-2.5 pr-10 text-sm text-text font-mono focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                  >
                    {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  minLength={PASSWORD_MIN_LENGTH}
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm text-text font-mono focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={savingReset}
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-text hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReset}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                >
                  {savingReset && <Loader2 className="h-4 w-4 animate-spin" />}
                  {savingReset ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
