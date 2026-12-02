import React from 'react';

export type BadgeVariant = 'botanical' | 'rose' | 'ivory' | 'deep' | 'soldout';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  botanical:
    'bg-[var(--sf-v2-brand-100)] text-[var(--sf-v2-brand-900)] border border-[var(--sf-v2-border-botanical)]',
  rose:
    'bg-[var(--sf-v2-rose-700)] text-white border border-transparent',
  ivory:
    'bg-[var(--sf-v2-ivory-soft)] text-[var(--sf-v2-brand-900)] border border-[var(--sf-v2-border-warm)]',
  deep:
    'bg-[var(--sf-v2-brand-950)] text-white border border-transparent',
  soldout:
    'bg-stone-900/85 text-white border border-transparent backdrop-blur-xs',
};

export default function Badge({
  variant = 'botanical',
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.08em] leading-tight whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
