'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight, Sparkles, Leaf } from 'lucide-react';
import { sanitizeCategorySlug } from '@/lib/categoryHelpers';
import { DEFAULT_FLORAL_PLACEHOLDER } from '@/lib/placeholderImage';
import type { StorefrontCategory } from '../../../shared/contracts/storefront';

export interface DesktopNavProps {
  categories: StorefrontCategory[];
  selectedCategory?: string;
  selectedSubcategory?: string;
  onSelectCategory?: (category: string, subcategory?: string) => void;
}

export default function DesktopNav({
  categories,
  selectedCategory = 'All',
  selectedSubcategory = '',
  onSelectCategory,
}: DesktopNavProps) {
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdownKey(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdownKey(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleEscape);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const openMenu = (key: string) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setOpenDropdownKey(key);
  };

  const scheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdownKey(null);
    }, 180);
  };

  return (
    <nav
      ref={navRef}
      aria-label="Primary Storefront Navigation"
      className="hidden md:block w-full bg-[var(--sf-v2-ivory-soft)] border-b border-[var(--sf-v2-border-warm)]"
    >
      <div className="sf-v2-container">
        <ul className="flex items-center justify-center flex-wrap gap-x-1 lg:gap-x-2 py-2">
          <li className="shrink-0">
            <Link
              href="/"
              onClick={() => onSelectCategory?.('All')}
              className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide text-[var(--sf-v2-brand-900)] hover:bg-[var(--sf-v2-brand-100)] transition-colors"
            >
              Home
            </Link>
          </li>

          <li className="shrink-0">
            <Link
              href="/about"
              className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium tracking-wide text-[var(--sf-v2-text-muted)] hover:text-[var(--sf-v2-brand-900)] hover:bg-[var(--sf-v2-brand-100)]/60 transition-colors"
            >
              About Us
            </Link>
          </li>

          <li className="shrink-0">
            <Link
              href="/shop"
              onClick={() => onSelectCategory?.('all')}
              className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-brand-900)] hover:bg-[var(--sf-v2-brand-100)]/60 transition-colors"
            >
              Shop All
            </Link>
          </li>

          {categories.map((cat, catIdx) => {
            const hasSub = Array.isArray(cat.subcategories) && cat.subcategories.length > 0;
            const catSlug = cat.slug || sanitizeCategorySlug(cat.name);
            const normalizedSelected = selectedCategory.trim().toLowerCase();
            const isSelected =
              normalizedSelected === cat.name.trim().toLowerCase() ||
              Boolean(catSlug && normalizedSelected === catSlug.toLowerCase());
            const isOpen = openDropdownKey === cat.name;
            const alignRight = catIdx >= 2;

            return (
              <li
                key={catSlug || cat.name}
                className="relative shrink-0"
                onMouseEnter={() => hasSub && openMenu(cat.name)}
                onMouseLeave={hasSub ? scheduleClose : undefined}
              >
                <div className="inline-flex items-center">
                  <Link
                    href={`/product-category/${encodeURIComponent(catSlug)}`}
                    onClick={() => {
                      setOpenDropdownKey(null);
                      onSelectCategory?.(catSlug);
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[var(--sf-v2-brand-950)] text-white'
                        : isOpen
                        ? 'bg-[var(--sf-v2-brand-100)] text-[var(--sf-v2-brand-900)]'
                        : 'text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-brand-900)] hover:bg-[var(--sf-v2-brand-100)]/60'
                    }`}
                  >
                    <span>{cat.name}</span>
                  </Link>
                  {hasSub && (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                      aria-label={`Toggle ${cat.name} collections`}
                      onClick={() => setOpenDropdownKey(isOpen ? null : cat.name)}
                      className="min-w-[26px] min-h-[26px] inline-flex items-center justify-center rounded-full text-[var(--sf-v2-text-muted)] hover:text-[var(--sf-v2-brand-900)] hover:bg-[var(--sf-v2-brand-100)]/60 transition-colors cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>

                {hasSub && isOpen && (
                  <div
                    className={`absolute ${
                      alignRight ? 'right-0' : 'left-0'
                    } top-full mt-2 w-[620px] lg:w-[700px] max-w-[calc(100vw-32px)] rounded-[var(--sf-v2-radius-lg)] bg-[var(--sf-v2-surface)] border border-[var(--sf-v2-border-warm)] p-5 z-50`}
                    style={{ boxShadow: 'var(--sf-v2-shadow-floating)' }}
                  >
                    <div className="flex items-stretch gap-5">
                      {/* Subcategory Grid */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[var(--sf-v2-border)]">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--sf-v2-brand-900)]">
                            <Sparkles className="w-3.5 h-3.5 text-[var(--sf-v2-rose-600)]" aria-hidden="true" />
                            <span>{cat.name}</span>
                          </div>
                          <Link
                            href={`/product-category/${encodeURIComponent(catSlug)}`}
                            onClick={() => {
                              setOpenDropdownKey(null);
                              onSelectCategory?.(catSlug);
                            }}
                            className="text-xs font-semibold text-[var(--sf-v2-brand-700)] hover:text-[var(--sf-v2-brand-900)] inline-flex items-center gap-1"
                          >
                            <span>View All ({cat.subcategories!.length})</span>
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          {cat.subcategories!.map((sub) => {
                            const subSlug = sub.slug || sanitizeCategorySlug(sub.name);
                            const isSubSelected =
                              selectedSubcategory.trim().toLowerCase() === sub.name.trim().toLowerCase() ||
                              Boolean(subSlug && selectedSubcategory.trim().toLowerCase() === subSlug.toLowerCase());
                            const thumb = sub.image || cat.image || DEFAULT_FLORAL_PLACEHOLDER;

                            return (
                              <Link
                                key={subSlug || sub.name}
                                href={`/product-category/${encodeURIComponent(subSlug)}`}
                                onClick={() => {
                                  setOpenDropdownKey(null);
                                  onSelectCategory?.(catSlug, sub.name);
                                }}
                                className={`group flex items-center gap-3 p-2 rounded-xl border transition-colors ${
                                  isSubSelected
                                    ? 'bg-[var(--sf-v2-brand-100)] border-[var(--sf-v2-brand-700)] text-[var(--sf-v2-brand-950)]'
                                    : 'bg-[var(--sf-v2-surface)] border-[var(--sf-v2-border)] hover:bg-[var(--sf-v2-ivory-soft)] hover:border-[var(--sf-v2-border-botanical)]'
                                }`}
                              >
                                <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-[var(--sf-v2-border)] bg-[var(--sf-v2-ivory)]">
                                  <img
                                    src={thumb}
                                    alt={sub.name}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src = DEFAULT_FLORAL_PLACEHOLDER;
                                    }}
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-[var(--sf-v2-text)] truncate group-hover:text-[var(--sf-v2-brand-900)]">
                                    {sub.name}
                                  </p>
                                  <span className="text-[10.5px] font-medium text-[var(--sf-v2-brand-700)] inline-flex items-center gap-0.5 mt-0.5">
                                    <span>Explore</span>
                                    <ChevronRight className="w-2.5 h-2.5" aria-hidden="true" />
                                  </span>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>

                      {/* Editorial Preview Card */}
                      <div className="w-52 shrink-0 sf-v2-card-botanical p-3.5 flex flex-col justify-between">
                        <div>
                          <div className="relative w-full h-28 rounded-xl overflow-hidden mb-3 border border-[var(--sf-v2-border-botanical)]">
                            <img
                              src={cat.image || DEFAULT_FLORAL_PLACEHOLDER}
                              alt={cat.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = DEFAULT_FLORAL_PLACEHOLDER;
                              }}
                            />
                            <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-[var(--sf-v2-brand-950)]/90 text-white text-[9.5px] font-semibold uppercase tracking-wider px-2 py-0.5">
                              <Leaf className="w-2.5 h-2.5 text-emerald-300" aria-hidden="true" />
                              <span>Cold-Chain</span>
                            </span>
                          </div>
                          <p className="text-xs font-bold text-[var(--sf-v2-brand-950)] line-clamp-1">
                            {cat.name}
                          </p>
                          <p className="text-[11px] text-[var(--sf-v2-text-muted)] line-clamp-2 mt-1 leading-relaxed">
                            Handcrafted fresh florals shipped overnight across the United States.
                          </p>
                        </div>

                        <Link
                          href={`/product-category/${encodeURIComponent(catSlug)}`}
                          onClick={() => {
                            setOpenDropdownKey(null);
                            onSelectCategory?.(catSlug);
                          }}
                          className="mt-3 sf-v2-btn sf-v2-btn-deep px-3 py-2 text-xs w-full"
                        >
                          <span>Shop Collection</span>
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}

          <li className="shrink-0">
            <Link
              href="/blog"
              className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium tracking-wide text-[var(--sf-v2-text-muted)] hover:text-[var(--sf-v2-brand-900)] hover:bg-[var(--sf-v2-brand-100)]/60 transition-colors"
            >
              Blog
            </Link>
          </li>

          <li className="shrink-0">
            <Link
              href="/contact"
              className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium tracking-wide text-[var(--sf-v2-text-muted)] hover:text-[var(--sf-v2-brand-900)] hover:bg-[var(--sf-v2-brand-100)]/60 transition-colors"
            >
              Contact
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}
