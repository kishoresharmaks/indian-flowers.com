import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Store Setup',
  description: 'Store configuration setup.',
  noindex: true,
  follow: false,
});

export default function SetupLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
