/**
 * Storefront V2 Design System Tokens
 *
 * Scoped design tokens for the isolated `.sf-v2` theme tree.
 * Reuses base spacing primitives from `@/lib/designTokens` while refining
 * the Warm Ivory + Botanical Green + Muted Floral Pink editorial palette.
 */

import { SPACING_TOKENS } from '@/lib/designTokens';

export const V2_COLORS = {
  brand: {
    950: '#0B3B24',
    900: '#134633',
    800: '#1C563F',
    700: '#2F6B4F',
    600: '#3F8061',
    100: '#EAF2EC',
    50: '#F4F8F4',
  },
  rose: {
    700: '#A83D5A',
    600: '#C85A78',
    100: '#FBECEF',
  },
  canvas: {
    ivory: '#FAF6F0',
    ivorySoft: '#FBF9F4',
    surface: '#FFFFFF',
    tinted: '#F4F8F4',
  },
  text: {
    primary: '#18231F',
    muted: '#525C56',
    subtle: '#5E6861',
    onDark: '#FFFFFF',
    onDarkMuted: '#D6E4DC',
  },
  border: {
    subtle: '#E5E7EB',
    warm: '#E6DFD3',
    strong: '#C6CEC6',
    botanical: '#D9E6DC',
  },
  semantic: {
    success: '#236B45',
    successBg: '#EAF5EE',
    warning: '#875500',
    warningBg: '#FFF4D9',
    error: '#B42332',
    errorBg: '#FFF0F0',
    sale: '#A83D5A',
    focus: '#2F6B4F',
  },
} as const;

export const V2_TYPOGRAPHY = {
  fontFamily: {
    sans: 'var(--font-plus-jakarta), system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
    heading: 'var(--font-plus-jakarta), system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  },
  scale: {
    displayHero: {
      fontSize: 'clamp(2rem, 4vw, 3.25rem)',
      fontWeight: 700,
      lineHeight: '1.12',
      letterSpacing: '-0.035em',
    },
    sectionHeading: {
      fontSize: 'clamp(1.5rem, 2.8vw, 2.25rem)',
      fontWeight: 700,
      lineHeight: '1.2',
      letterSpacing: '-0.03em',
    },
    editorialSubheading: {
      fontSize: 'clamp(1.25rem, 2vw, 1.75rem)',
      fontWeight: 700,
      lineHeight: '1.25',
      letterSpacing: '-0.025em',
    },
    productTitle: {
      fontSize: '0.9375rem',
      fontWeight: 600,
      lineHeight: '1.45',
      letterSpacing: '-0.015em',
    },
    productPrice: {
      fontSize: '1rem',
      fontWeight: 700,
      lineHeight: '1.2',
      fontVariantNumeric: 'tabular-nums',
    },
    body: {
      fontSize: '0.9375rem',
      fontWeight: 400,
      lineHeight: '1.65',
    },
    eyebrow: {
      fontSize: '0.75rem',
      fontWeight: 600,
      lineHeight: '1.2',
      letterSpacing: '0.12em',
      textTransform: 'uppercase' as const,
    },
    button: {
      fontSize: '0.875rem',
      fontWeight: 600,
      lineHeight: '1.2',
      letterSpacing: '0.015em',
    },
  },
} as const;

export const V2_SPACING = {
  ...SPACING_TOKENS,
  sectionY: {
    mobile: '48px',
    tablet: '64px',
    desktop: '80px',
  },
  containerGutter: {
    mobile: '16px',
    tablet: '24px',
    desktop: '32px',
  },
} as const;

export const V2_RADII = {
  xs: '6px',
  sm: '10px',
  md: '16px',
  lg: '24px',
  pill: '9999px',
} as const;

export const V2_SHADOWS = {
  card: '0 1px 3px rgba(11, 59, 36, 0.04), 0 1px 2px rgba(24, 35, 31, 0.04)',
  cardHover: '0 12px 28px -8px rgba(11, 59, 36, 0.12), 0 4px 12px -4px rgba(24, 35, 31, 0.06)',
  floating: '0 20px 44px -12px rgba(11, 59, 36, 0.16)',
  drawer: '-16px 0 48px rgba(11, 59, 36, 0.14)',
} as const;

export const V2_BREAKPOINTS = {
  xs: '360px',
  mobile: '390px',
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1440px',
  '3xl': '1920px',
} as const;

export const V2_CONTAINERS = {
  editorial: '680px',
  standard: '1280px',
  wide: '1400px',
  ultraWide: '1480px',
} as const;

export const V2_MOTION = {
  fast: '150ms',
  normal: '240ms',
  slow: '360ms',
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const V2_BUTTON_VARIANTS = {
  primary: {
    background: V2_COLORS.brand[700],
    hoverBackground: V2_COLORS.brand[800],
    text: V2_COLORS.text.onDark,
    border: 'transparent',
  },
  deep: {
    background: V2_COLORS.brand[950],
    hoverBackground: V2_COLORS.brand[900],
    text: V2_COLORS.text.onDark,
    border: 'transparent',
  },
  secondary: {
    background: V2_COLORS.canvas.surface,
    hoverBackground: V2_COLORS.canvas.tinted,
    text: V2_COLORS.brand[900],
    border: V2_COLORS.brand[700],
  },
  ghost: {
    background: 'transparent',
    hoverBackground: V2_COLORS.brand[100],
    text: V2_COLORS.brand[900],
    border: 'transparent',
  },
  rose: {
    background: V2_COLORS.rose[700],
    hoverBackground: V2_COLORS.rose[600],
    text: V2_COLORS.text.onDark,
    border: 'transparent',
  },
} as const;

export const V2_CARD_VARIANTS = {
  product: {
    background: V2_COLORS.canvas.surface,
    border: V2_COLORS.border.subtle,
    radius: V2_RADII.md,
    shadow: V2_SHADOWS.card,
    hoverShadow: V2_SHADOWS.cardHover,
  },
  editorial: {
    background: V2_COLORS.canvas.ivorySoft,
    border: V2_COLORS.border.warm,
    radius: V2_RADII.lg,
    shadow: V2_SHADOWS.card,
  },
  botanical: {
    background: V2_COLORS.canvas.tinted,
    border: V2_COLORS.border.botanical,
    radius: V2_RADII.lg,
    shadow: V2_SHADOWS.card,
  },
} as const;

export const V2_DESIGN_SYSTEM = {
  colors: V2_COLORS,
  typography: V2_TYPOGRAPHY,
  spacing: V2_SPACING,
  radii: V2_RADII,
  shadows: V2_SHADOWS,
  breakpoints: V2_BREAKPOINTS,
  containers: V2_CONTAINERS,
  motion: V2_MOTION,
  buttonVariants: V2_BUTTON_VARIANTS,
  cardVariants: V2_CARD_VARIANTS,
} as const;

export type V2DesignSystem = typeof V2_DESIGN_SYSTEM;
export type V2ButtonVariant = keyof typeof V2_BUTTON_VARIANTS;
export type V2CardVariant = keyof typeof V2_CARD_VARIANTS;
