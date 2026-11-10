'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import LotusLoader from './LotusLoader';

export default function GlobalPageLoader() {
  const pathname = usePathname();
  const isAdmin = Boolean(pathname && (pathname.startsWith('/admin') || pathname.startsWith('/setup')));

  const [visible, setVisible] = useState(true);
  const [isFading, setIsFading] = useState(false);
  const prevPathRef = useRef(pathname);
  const safetyTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const clearSafetyTimeout = () => {
    if (safetyTimeoutRef.current) {
      clearTimeout(safetyTimeoutRef.current);
      safetyTimeoutRef.current = null;
    }
  };

  // 1. Initial Page Load Entrance Animation
  useEffect(() => {
    if (isAdmin) {
      setVisible(false);
      return;
    }

    const timer = setTimeout(() => {
      setIsFading(true);
      const hideTimer = setTimeout(() => {
        setVisible(false);
      }, 450);
      return () => clearTimeout(hideTimer);
    }, 750);

    return () => clearTimeout(timer);
  }, [isAdmin]);

  // 2. Route Transition Detection (when pathname updates)
  useEffect(() => {
    if (isAdmin) return;

    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      clearSafetyTimeout();

      setVisible(true);
      setIsFading(false);

      const timer = setTimeout(() => {
        setIsFading(true);
        const hideTimer = setTimeout(() => {
          setVisible(false);
        }, 450);
        return () => clearTimeout(hideTimer);
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [pathname, isAdmin]);

  // 3. Instant Link Click Interceptor for Client Navigation
  useEffect(() => {
    if (isAdmin) return;

    const handleLinkClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = (e.target as HTMLElement)?.closest('a');
      if (!target) return;

      // Skip elements and containers that trigger in-page modals, popups, or opt out of global page loader
      if (
        target.hasAttribute('data-no-loader') ||
        target.getAttribute('data-no-loader') === 'true' ||
        target.closest('[data-no-loader="true"]') ||
        target.closest('[data-no-loader]') ||
        target.hasAttribute('data-quick-view') ||
        target.closest('[data-quick-view]')
      ) {
        return;
      }

      const href = target.getAttribute('href');

      if (
        href &&
        href.startsWith('/') &&
        !href.startsWith('/#') &&
        !href.startsWith('//') &&
        !href.startsWith('/admin') &&
        !href.startsWith('/setup') &&
        !href.startsWith('/api') &&
        target.target !== '_blank' &&
        !target.hasAttribute('download')
      ) {
        const currentPath = window.location.pathname;
        const targetPath = href.split('?')[0].split('#')[0];
        if (targetPath !== currentPath) {
          clearSafetyTimeout();
          setVisible(true);
          setIsFading(false);

          // Failsafe: hide loader after 3.5s if route transition doesn't complete
          safetyTimeoutRef.current = setTimeout(() => {
            setIsFading(true);
            setTimeout(() => setVisible(false), 450);
          }, 3500);
        }
      }
    };

    document.addEventListener('click', handleLinkClick, { capture: true });
    return () => {
      document.removeEventListener('click', handleLinkClick, { capture: true });
      clearSafetyTimeout();
    };
  }, [isAdmin]);

  // 4. Custom Window Events for Manual Triggering
  useEffect(() => {
    const handleShow = () => {
      clearSafetyTimeout();
      setIsFading(false);
      setVisible(true);
    };

    const handleHide = () => {
      clearSafetyTimeout();
      setIsFading(true);
      setTimeout(() => setVisible(false), 450);
    };

    window.addEventListener('show-lotus-loader', handleShow);
    window.addEventListener('hide-lotus-loader', handleHide);

    return () => {
      window.removeEventListener('show-lotus-loader', handleShow);
      window.removeEventListener('hide-lotus-loader', handleHide);
    };
  }, []);

  if (isAdmin || !visible) return null;

  const label = pathname?.startsWith('/account')
    ? 'Loading your account'
    : 'Loading fresh flowers';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[999999]"
      style={{
        transition: 'opacity 450ms cubic-bezier(0.4, 0, 0.2, 1)',
        opacity: isFading ? 0 : 1,
        pointerEvents: isFading ? 'none' : 'auto',
      }}
    >
      <LotusLoader label={label} fullScreen={true} />
    </div>
  );
}
