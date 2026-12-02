/**
 * Authoritative Theme Manifest for Indian-Flowers.com Storefront V2.
 * Git release tags remain the single source of truth for release history.
 * Do not duplicate package.json version here or enable runtime theme switching.
 */

export type StorefrontThemeReleaseStatus = 'development' | 'rc' | 'released';

export interface StorefrontThemeManifest {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly releaseStatus: StorefrontThemeReleaseStatus;
  readonly majorVersion: number;
}

export const STOREFRONT_THEME_META: StorefrontThemeManifest = {
  id: 'indian-flowers-v2',
  name: 'Indian Flowers Storefront V2',
  version: '2.0.0',
  releaseStatus: 'development',
  majorVersion: 2,
} as const;

export default STOREFRONT_THEME_META;
