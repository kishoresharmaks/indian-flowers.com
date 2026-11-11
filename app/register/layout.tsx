import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Create Account',
  description: 'Create an Indian-Flowers.com customer account for faster checkout and order tracking.',
  noindex: true,
  follow: false,
});

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
