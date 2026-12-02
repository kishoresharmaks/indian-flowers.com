'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  X,
  ChevronDown,
  ChevronRight,
  User,
  LogOut,
  MapPin,
  Phone,
  Search,
  Sparkles,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { sanitizeCategorySlug } from '@/lib/categoryHelpers';
import type {
  StorefrontCategory,
  StorefrontCustomer,
} from '../../../shared/contracts/storefront';

export interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef?: React.RefObject<HTMLButtonElement>;
  categories: StorefrontCategory[];
  customer: StorefrontCustomer | null;
  storeName?: string;
  storeTagline?: string;
  storePhone?: string;
  searchQuery?: string;
  onSearchChange?: (val: string) => void;
  onSearchSubmit?: (e?: React.FormEvent) => void;
  onSelectCategory?: (category: string, subcategory?: string) => void;
  onTrackClick?: () => void;
  onSignOut?: () => void;
}

export default function MobileNav({
  isOpen,
  onClose,
  triggerRef,
  categories,
  customer,
  storeName = 'The Indian Flowers',
  storeTagline = 'Fresh Indian Flowers for Every Occasion',
  storePhone = '+1 (909) 379-3678',
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
  onSelectCategory,
  onTrackClick,
  onSignOut,
}: MobileNavProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const [expandedCatName, setExpandedCatName] = useState<string | null>(
    categories[1]?.name || categories[0]?.name || null
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
    } else {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      if (
        typeof document !== 'undefined' &&
        drawerRef.current?.contains(document.activeElement)
      ) {
        (document.activeElement as HTMLElement)?.blur();
        triggerRef?.current?.focus();
      }
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    };
  }, [isOpen, triggerRef]);

  return (
    <>
      <div
        className={`md:hidden fixed inset-0 z-[9998] bg-black/50 backdrop-blur-xs transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={drawerRef}
        role="dialog"
        aria-modal={isOpen ? 'true' : undefined}
        aria-label="Mobile Navigation Menu"
        className={`md:hidden fixed inset-y-0 left-0 z-[9999] w-[320px] max-w-[86vw] bg-[var(--sf-v2-ivory-soft)] shadow-2xl flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
        }`}
        style={{ minHeight: '100dvh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 bg-[var(--sf-v2-surface)] border-b border-[var(--sf-v2-border-warm)] shrink-0">
          <BrandLogo
            storeName={storeName}
            storeTagline={storeTagline}
            size="sm"
            showTagline={false}
            asLink={false}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="w-9 h-9 rounded-full border border-[var(--sf-v2-border)] bg-[var(--sf-v2-ivory-soft)] text-[var(--sf-v2-text)] flex items-center justify-center hover:bg-[var(--sf-v2-brand-100)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Form */}
        {onSearchSubmit && onSearchChange && (
          <form
            onSubmit={onSearchSubmit}
            className="px-4 py-3 bg-[var(--sf-v2-surface)] border-b border-[var(--sf-v2-border)] shrink-0"
          >
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-[var(--sf-v2-text-muted)] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search garlands, jasmine, pooja..."
                aria-label="Search storefront products"
                className="w-full pl-9 pr-16 py-2 text-sm rounded-xl border border-[var(--sf-v2-border)] bg-[var(--sf-v2-ivory-soft)] text-[var(--sf-v2-text)] placeholder:text-[var(--sf-v2-text-muted)] focus:outline-none focus:border-[var(--sf-v2-brand-700)]"
              />
              <button
                type="submit"
                className="absolute right-1.5 px-2.5 py-1 rounded-lg bg-[var(--sf-v2-brand-700)] text-white text-xs font-semibold cursor-pointer"
              >
                Go
              </button>
            </div>
          </form>
        )}

        {/* Scrollable Navigation Links */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* Account Card */}
          <div className="sf-v2-card-botanical p-3.5 !rounded-2xl">
            {customer ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[var(--sf-v2-brand-950)] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {(customer.name || 'C').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--sf-v2-brand-950)] truncate">
                      {customer.name || 'Customer'}
                    </p>
                    {customer.email && (
                      <p className="text-[11px] text-[var(--sf-v2-text-muted)] truncate">
                        {customer.email}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/account"
                    onClick={onClose}
                    className="flex-1 sf-v2-btn sf-v2-btn-primary px-3 py-1.5 text-xs"
                  >
                    <User className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>My Account</span>
                  </Link>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignOut();
                      }}
                      className="sf-v2-btn sf-v2-btn-secondary px-3 py-1.5 text-xs"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  onClick={onClose}
                  className="flex-1 sf-v2-btn sf-v2-btn-deep px-3 py-2 text-xs"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={onClose}
                  className="flex-1 sf-v2-btn sf-v2-btn-secondary px-3 py-2 text-xs"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Primary Links */}
          <div className="space-y-1">
            <p className="sf-v2-eyebrow px-1 mb-2">Explore Storefront</p>
            {[
              { label: 'Home', href: '/' },
              { label: 'Shop All Flowers & Garlands', href: '/shop' },
              { label: 'About Our Story', href: '/about' },
              { label: 'Floral Blog & Guides', href: '/blog' },
              { label: 'Contact Us', href: '/contact' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-[var(--sf-v2-text)] hover:bg-[var(--sf-v2-surface)] hover:text-[var(--sf-v2-brand-900)] transition-colors"
              >
                <span>{item.label}</span>
                <ChevronRight className="w-4 h-4 text-[var(--sf-v2-text-muted)]" aria-hidden="true" />
              </Link>
            ))}
          </div>

          {/* Categories Accordion */}
          <div className="space-y-1.5">
            <p className="sf-v2-eyebrow px-1 mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>Collections</span>
            </p>
            {categories.map((cat) => {
              const catSlug = cat.slug || sanitizeCategorySlug(cat.name);
              const hasSub = Array.isArray(cat.subcategories) && cat.subcategories.length > 0;
              const isExpanded = expandedCatName === cat.name;

              return (
                <div
                  key={catSlug || cat.name}
                  className="rounded-xl bg-[var(--sf-v2-surface)] border border-[var(--sf-v2-border)] overflow-hidden"
                >
                  <div className="flex items-center justify-between">
                    <Link
                      href={`/product-category/${encodeURIComponent(catSlug)}`}
                      onClick={() => {
                        onClose();
                        onSelectCategory?.(catSlug);
                      }}
                      className="flex-1 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wide text-[var(--sf-v2-brand-950)]"
                    >
                      {cat.name}
                    </Link>
                    {hasSub && (
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={`Expand ${cat.name}`}
                        onClick={() => setExpandedCatName(isExpanded ? null : cat.name)}
                        className="p-2.5 text-[var(--sf-v2-text-muted)] cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  {hasSub && isExpanded && (
                    <div className="px-3 pb-3 pt-1 border-t border-[var(--sf-v2-border)] space-y-1 bg-[var(--sf-v2-ivory-soft)]">
                      {cat.subcategories!.map((sub) => {
                        const subSlug = sub.slug || sanitizeCategorySlug(sub.name);
                        return (
                          <Link
                            key={subSlug || sub.name}
                            href={`/product-category/${encodeURIComponent(subSlug)}`}
                            onClick={() => {
                              onClose();
                              onSelectCategory?.(catSlug, sub.name);
                            }}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--sf-v2-text)] hover:bg-[var(--sf-v2-brand-100)] hover:text-[var(--sf-v2-brand-900)]"
                          >
                            <span>{sub.name}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-[var(--sf-v2-text-muted)]" aria-hidden="true" />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Support Actions */}
        <div className="p-4 bg-[var(--sf-v2-surface)] border-t border-[var(--sf-v2-border-warm)] space-y-2 shrink-0">
          {onTrackClick && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onTrackClick();
              }}
              className="w-full sf-v2-btn sf-v2-btn-secondary py-2 px-3 text-xs"
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Track Order</span>
            </button>
          )}
          <a
            href={`tel:${storePhone.replace(/[^0-9+]/g, '')}`}
            className="w-full sf-v2-btn sf-v2-btn-ghost py-2 px-3 text-xs"
          >
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Support: {storePhone}</span>
          </a>
        </div>
      </div>
    </>
  );
}
