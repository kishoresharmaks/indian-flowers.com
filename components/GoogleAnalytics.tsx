'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import Script from 'next/script';
import { usePathname, useSearchParams } from 'next/navigation';
import { GA_MEASUREMENT_ID, pageview } from '@/lib/gtag';

declare global {
  interface Window {
    dataLayer: any[];
    gtag?: (...args: any[]) => void;
  }
}

interface GoogleAnalyticsProps {
  measurementId?: string;
}

function GoogleAnalyticsRouteTracker({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin') || pathname.startsWith('/setup')) {
      return;
    }

    // Skip the initial render since the gtag config handles the first page view
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const queryString = searchParams?.toString();
    const url = queryString ? `${pathname}?${queryString}` : pathname;

    pageview(url, gaId);
  }, [pathname, searchParams, gaId]);

  return null;
}

export default function GoogleAnalytics({
  measurementId: propMeasurementId,
}: GoogleAnalyticsProps) {
  const pathname = usePathname();
  const [gaId, setGaId] = useState(
    propMeasurementId || GA_MEASUREMENT_ID
  );
  const [enabled, setEnabled] = useState(true);

  // Dynamically sync with backend settings if modified in Admin dashboard
  useEffect(() => {
    let isMounted = true;
    fetch('/api/settings', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted || !data?.success || !data?.data) return;
        const s = data.data;
        if (s.gaMeasurementId) {
          setGaId(s.gaMeasurementId);
        }
        if (typeof s.gaEnabled === 'boolean') {
          setEnabled(s.gaEnabled);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  // Do not track internal admin/setup portals
  if (!enabled || !gaId || pathname?.startsWith('/admin') || pathname?.startsWith('/setup')) {
    return null;
  }

  return (
    <>
      <Script
        id="google-tag-manager-gtag"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <Script
        id="google-analytics-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = gtag;

            // Google Consent Mode v2 initialization
            try {
              var consentRaw = localStorage.getItem('if_cookie_consent_v1');
              var consent = consentRaw ? JSON.parse(consentRaw) : null;
              var isGpc = typeof navigator !== 'undefined' && Boolean(navigator.globalPrivacyControl);

              if (consent && consent.categories) {
                gtag('consent', 'default', {
                  'analytics_storage': consent.categories.analytics ? 'granted' : 'denied',
                  'ad_storage': consent.categories.marketing ? 'granted' : 'denied',
                  'ad_user_data': consent.categories.marketing ? 'granted' : 'denied',
                  'ad_personalization': consent.categories.marketing ? 'granted' : 'denied',
                });
              } else if (isGpc) {
                gtag('consent', 'default', {
                  'analytics_storage': 'denied',
                  'ad_storage': 'denied',
                  'ad_user_data': 'denied',
                  'ad_personalization': 'denied',
                });
              } else {
                gtag('consent', 'default', {
                  'analytics_storage': 'granted',
                  'ad_storage': 'denied',
                  'ad_user_data': 'denied',
                  'ad_personalization': 'denied',
                });
              }
            } catch(e) {
              gtag('consent', 'default', {
                'analytics_storage': 'granted',
                'ad_storage': 'denied',
                'ad_user_data': 'denied',
                'ad_personalization': 'denied',
              });
            }

            gtag('js', new Date());
            gtag('config', '${gaId}', {
              page_path: window.location.pathname,
              send_page_view: true
            });
          `,
        }}
      />
      <Suspense fallback={null}>
        <GoogleAnalyticsRouteTracker gaId={gaId} />
      </Suspense>
    </>
  );
}
