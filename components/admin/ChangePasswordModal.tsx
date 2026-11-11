'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound, Eye, EyeOff, CheckCircle2, AlertTriangle, Info, X, Loader2 } from 'lucide-react';
import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH, validatePasswordStrength } from '@/lib/adminConstants';
import { adminFetch, AdminSessionUser } from '@/lib/adminFetch';

interface ChangePasswordModalProps {
  isOpen: boolean;
  user: AdminSessionUser | null;
  onClose: () => void;
}

export default function ChangePasswordModal({
  isOpen,
  user,
  onClose,
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setError('');
    setSuccessMsg('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const isRootOwner = Boolean(user?.isRootAdmin || user?.id === 'admin-env');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!currentPassword) {
      setError('Please enter your current password.');
      return;
    }

    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      setError(strength.message || `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
        suppressForbiddenEvent: true,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || 'Unable to change password.');
        return;
      }

      setSuccessMsg(
        data.message || 'Password updated. Other active sessions have been signed out.'
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setError('Network error while updating your password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      onClick={() => !submitting && onClose()}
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
              <h2 id="change-password-title" className="text-base font-bold text-brand-900">
                Change My Password
              </h2>
              {user?.email && (
                <p className="text-xs text-text-muted truncate max-w-[230px]">{user.email}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close password modal"
            className="rounded-lg p-1.5 text-text-muted hover:bg-gray-100 hover:text-text transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {isRootOwner ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-warning-bg p-4 text-sm text-warning">
                <Info className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Root Environment Administrator</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Your account credentials are anchored to the server&apos;s{' '}
                    <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px]">
                      ADMIN_PASSWORD
                    </code>{' '}
                    environment variable and cannot be modified from the dashboard UI.
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 transition-colors"
                >
                  Got It
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-error-bg p-3 text-xs font-medium text-error">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-success-bg p-3 text-xs font-medium text-success">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-text mb-1.5">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-border px-3.5 py-2.5 pr-10 text-sm text-text focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                    placeholder="Enter current password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((v) => !v)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-border px-3.5 py-2.5 pr-10 text-sm text-text focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                    placeholder={`Minimum ${PASSWORD_MIN_LENGTH} characters`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-text-muted">
                  Must be {PASSWORD_MIN_LENGTH}–{PASSWORD_MAX_BYTES} UTF-8 bytes. Re-locks POS/Billing until re-verified.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type={showNew ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={PASSWORD_MIN_LENGTH}
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm text-text focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                  placeholder="Re-enter new password"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-text hover:bg-gray-50 transition-colors"
                >
                  {successMsg ? 'Close' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60 transition-colors"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
