import React from 'react';

export interface ProductSkeletonProps {
  count?: number;
  layout?: 'grid' | 'row';
  className?: string;
}

export default function ProductSkeleton({
  count = 4,
  layout = 'grid',
  className = '',
}: ProductSkeletonProps) {
  const items = Array.from({ length: count }, (_, idx) => idx);

  const containerClass =
    layout === 'row'
      ? 'flex gap-3 sm:gap-4 lg:gap-5 overflow-hidden'
      : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5';

  return (
    <div
      aria-busy="true"
      aria-label="Loading products"
      className={`${containerClass} ${className}`.trim()}
    >
      {items.map((idx) => (
        <div
          key={idx}
          className={`${
            layout === 'row'
              ? 'w-[calc(50%-6px)] md:w-[calc(33.333%-14px)] lg:w-[calc(25%-15px)] shrink-0'
              : ''
          } sf-v2-card-product overflow-hidden animate-pulse`}
        >
          <div className="aspect-square w-full bg-[var(--sf-v2-ivory)]" />
          <div className="p-3 sm:p-4 space-y-2.5">
            <div className="h-2.5 w-20 rounded bg-[var(--sf-v2-border-warm)]" />
            <div className="h-4 w-4/5 rounded bg-[var(--sf-v2-border-warm)]" />
            <div className="h-4 w-3/5 rounded bg-[var(--sf-v2-border-warm)]" />
            <div className="pt-2 border-t border-[var(--sf-v2-border)] flex items-center justify-between">
              <div className="h-4 w-16 rounded bg-[var(--sf-v2-border-warm)]" />
              <div className="h-8 w-8 rounded-full bg-[var(--sf-v2-brand-100)]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
