import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
import { getSiteUrl } from '@/lib/siteUrl';

export function generateMetadata(): Metadata {
  const siteUrl = getSiteUrl();
  return buildMetadata({
    title: 'Contact Us',
    description:
      'Get in touch with Indian-Flowers.com for custom wedding garland consultations, Jai Mala orders, bulk pooja flower enquiries, and nationwide USA delivery support.',
    canonical: `${siteUrl}/contact`,
  });
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
