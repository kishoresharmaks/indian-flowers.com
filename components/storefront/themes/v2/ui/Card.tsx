import React from 'react';
import type { V2CardVariant } from '../styles/tokens';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: V2CardVariant;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const VARIANT_CLASSES: Record<V2CardVariant, string> = {
  product: 'sf-v2-card-product',
  editorial: 'sf-v2-card-editorial',
  botanical: 'sf-v2-card-botanical',
};

const PADDING_CLASSES: Record<'none' | 'sm' | 'md' | 'lg', string> = {
  none: '',
  sm: 'p-3 sm:p-4',
  md: 'p-4 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export default function Card({
  variant = 'editorial',
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`${VARIANT_CLASSES[variant]} ${PADDING_CLASSES[padding]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}
