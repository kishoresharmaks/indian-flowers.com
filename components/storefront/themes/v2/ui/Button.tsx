import React from 'react';
import Link from 'next/link';
import type { V2ButtonVariant } from '../styles/tokens';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: V2ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  href?: string;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-2 text-xs min-h-[34px]',
  md: 'px-5 py-2.5 text-sm min-h-[42px]',
  lg: 'px-6 py-3 text-sm sm:text-base min-h-[48px]',
};

const VARIANT_CLASSES: Record<V2ButtonVariant, string> = {
  primary: 'sf-v2-btn sf-v2-btn-primary',
  deep: 'sf-v2-btn sf-v2-btn-deep',
  secondary: 'sf-v2-btn sf-v2-btn-secondary',
  ghost: 'sf-v2-btn sf-v2-btn-ghost',
  rose: 'sf-v2-btn sf-v2-btn-rose',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  href,
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const classes = [
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth ? 'w-full' : '',
    'cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (href && !disabled && !loading) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...rest}
    >
      {children}
    </button>
  );
}
