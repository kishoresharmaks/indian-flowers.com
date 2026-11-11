import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'My Account',
  description: 'Manage your Indian-Flowers.com orders, addresses, and loyalty rewards.',
  noindex: true,
  follow: false,
});

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
