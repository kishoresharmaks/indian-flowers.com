import React from 'react';
import Button from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  eyebrow?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  className?: string;
}

export default function EmptyState({
  icon,
  eyebrow,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`sf-v2-card-editorial px-6 py-10 sm:py-14 text-center max-w-xl mx-auto ${className}`.trim()}
    >
      {icon && (
        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-[var(--sf-v2-brand-100)] text-[var(--sf-v2-brand-900)] flex items-center justify-center border border-[var(--sf-v2-border-botanical)]">
          {icon}
        </div>
      )}
      {eyebrow && (
        <span className="sf-v2-eyebrow block mb-1.5">{eyebrow}</span>
      )}
      <h3 className="sf-v2-h3 mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-[var(--sf-v2-text-muted)] max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && (actionHref || onAction) && (
        <div className="mt-6 flex justify-center">
          <Button
            variant="primary"
            size="md"
            href={actionHref}
            onClick={onAction}
          >
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
