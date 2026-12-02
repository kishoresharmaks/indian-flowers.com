import React from 'react';

export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  as?: 'h1' | 'h2' | 'h3';
  actions?: React.ReactNode;
  className?: string;
}

export default function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  as = 'h2',
  actions,
  className = '',
}: SectionHeadingProps) {
  const HeadingTag = as;
  const headingClass = as === 'h1' ? 'sf-v2-display' : as === 'h3' ? 'sf-v2-h3' : 'sf-v2-h2';
  const isCentered = align === 'center';

  return (
    <div
      className={`flex flex-col ${
        isCentered
          ? 'items-center text-center'
          : 'sm:flex-row sm:items-end sm:justify-between text-center sm:text-left'
      } gap-4 ${className}`}
    >
      <div className={`space-y-1.5 max-w-2xl ${isCentered ? 'mx-auto' : 'mx-auto sm:mx-0'}`}>
        {eyebrow && (
          <span className="sf-v2-eyebrow block">{eyebrow}</span>
        )}
        <HeadingTag className={headingClass}>{title}</HeadingTag>
        {subtitle && (
          <p className="text-xs sm:text-sm text-[var(--sf-v2-text-muted)] leading-relaxed font-normal">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className={`shrink-0 ${isCentered ? '' : 'self-stretch sm:self-end'}`}>
          {actions}
        </div>
      )}
    </div>
  );
}
