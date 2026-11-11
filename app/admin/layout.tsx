import React from 'react';
import type { Metadata } from 'next';
import NexusPlatformBadge from '@/components/admin/NexusPlatformBadge';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Admin Portal',
  description: 'Storefront administration portal.',
  noindex: true,
  follow: false,
});

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <NexusPlatformBadge />
    </>
  );
}
