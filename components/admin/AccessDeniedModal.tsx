'use client';

import React, { useEffect } from 'react';
import { ShieldAlert, Lock, ArrowRight, X } from 'lucide-react';
import { AdminModuleKey, MODULE_META_MAP } from '@/lib/adminModules';

interface AccessDeniedModalProps {
  isOpen: boolean;
  moduleKey?: AdminModuleKey | 'admin' | null;
  message?: string | null;
  onClose: () => void;
  onReturnToPermitted?: () => void;
  returnLabel?: string;
}

export default function AccessDeniedModal({
  isOpen,
  moduleKey,
  message,
  onClose,
  onReturnToPermitted,
  returnLabel = 'Go to Permitted Workspace',
}: AccessDeniedModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const moduleMeta =
    moduleKey && moduleKey !== 'admin' ? MODULE_META_MAP[moduleKey] : undefined;
  const moduleLabel =
    moduleMeta?.label ||
    (moduleKey === 'admin' ? 'Administrator Only Area' : 'Restricted Module');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="access-denied-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-border bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full bg-rose-600" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-text-muted hover:bg-gray-100 hover:text-text transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="p-6 sm:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-error-bg text-error border border-rose-100">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 pr-6">
              <span className="inline-flex items-center gap-1 rounded-full bg-error-bg px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-error">
                <Lock className="h-3 w-3" />
                Access Restricted
              </span>
              <h2
                id="access-denied-title"
                className="mt-2 font-heading text-xl font-bold tracking-tight text-brand-900"
              >
                You don&apos;t have access to this module
              </h2>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-border bg-ivory/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Requested Module
            </p>
            <p className="mt-1 text-sm font-bold text-text">{moduleLabel}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
              {message ||
                moduleMeta?.description ||
                'Your staff account does not include permission for this section.'}
            </p>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-text-muted">
            If you need access to <span className="font-semibold text-text">{moduleLabel}</span>{' '}
            for your work, ask your store administrator to enable it under{' '}
            <span className="font-semibold text-text">Staff Management</span>.
          </p>

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-text hover:bg-gray-50 transition-colors"
            >
              Close
            </button>
            {onReturnToPermitted && (
              <button
                type="button"
                onClick={() => {
                  onReturnToPermitted();
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 transition-colors"
              >
                {returnLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
