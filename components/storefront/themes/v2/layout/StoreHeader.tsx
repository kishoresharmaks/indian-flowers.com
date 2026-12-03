'use client';

import React, { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  Menu,
  Heart,
  ShoppingBag,
  User,
  ChevronDown,
  LogOut,
  Package,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import PredictiveSearch from '@/components/search/PredictiveSearch';
import AnnouncementBar from './AnnouncementBar';
import DesktopNav from './DesktopNav';
import { adaptCategoriesForNav } from '../../../shared/data-adapters/catalogAdapter';
import type {
  StorefrontCategory,
  StorefrontCustomer,
  StorefrontHeaderProps,
} from '../../../shared/contracts/storefront';

const MobileNav = dynamic(() => import('./MobileNav'), { ssr: false });

export default function StoreHeader({
  cartItemCount,
  onCartClick,
  onTrackClick,
  wishlistCount,
  onWishlistClick,
  searchQuery,
  onSearchChange,
  categories,
  selectedCategory = 'All',
  selectedSubcategory = '',
  onSelectCategory,
  onMenuToggle,
  storeName = 'The Indian Flowers',
  storeTagline = 'Fresh Indian Flowers for Every Occasion',
  storePhone = '+1 (909) 379-3678',
  customer,
  onCustomerChange,
}: StorefrontHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const accountDropdownRef = useRef<HTMLDivElement>(null);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hasOpenedMobileMenu, setHasOpenedMobileMenu] = useState(false);
  const [isAccountDropdownOpen, setIsAccountDropdownOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const [internalCartCount, setInternalCartCount] = useState(0);
  const [internalWishlistCount, setInternalWishlistCount] = useState(0);
  const [internalSearch, setInternalSearch] = useState('');
  const [internalCategories, setInternalCategories] = useState<StorefrontCategory[]>([]);
  const [internalCustomer, setInternalCustomer] = useState<StorefrontCustomer | null>(null);

  useEffect(() => {
    if (!categories || categories.length === 0) {
      fetch('/api/categories')
        .then((res) => res.json())
        .then((data) => {
          if (data && data.success && Array.isArray(data.data) && data.data.length > 0) {
            setInternalCategories(data.data);
          }
        })
        .catch(() => {});
    }
  }, [categories]);

  useEffect(() => {
    const syncCounts = () => {
      if (cartItemCount === undefined && typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('cart') || localStorage.getItem('if_cart');
          const parsed = stored ? JSON.parse(stored) : [];
          setInternalCartCount(
            Array.isArray(parsed)
              ? parsed.reduce((sum: number, item: any) => sum + (Number(item.quantity) || 1), 0)
              : 0
          );
        } catch {
          setInternalCartCount(0);
        }
      }
      if (wishlistCount === undefined && typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('if_wishlist');
          const parsed = stored ? JSON.parse(stored) : [];
          setInternalWishlistCount(Array.isArray(parsed) ? parsed.length : 0);
        } catch {
          setInternalWishlistCount(0);
        }
      }
    };

    syncCounts();
    window.addEventListener('cart-updated', syncCounts);
    window.addEventListener('wishlist-updated', syncCounts);
    window.addEventListener('storage', syncCounts);
    return () => {
      window.removeEventListener('cart-updated', syncCounts);
      window.removeEventListener('wishlist-updated', syncCounts);
      window.removeEventListener('storage', syncCounts);
    };
  }, [cartItemCount, wishlistCount]);

  useEffect(() => {
    const loadCustomer = () => {
      if (customer === undefined) {
        fetch('/api/customer/me')
          .then((res) => res.json())
          .then((data) => {
            if (data && data.success) {
              setInternalCustomer(data.customer);
              onCustomerChange?.(data.customer);
            } else {
              setInternalCustomer(null);
            }
          })
          .catch(() => setInternalCustomer(null));
      }
    };

    loadCustomer();
    window.addEventListener('customer-auth-changed', loadCustomer);
    return () => window.removeEventListener('customer-auth-changed', loadCustomer);
  }, [customer, onCustomerChange, pathname]);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 16);
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (accountDropdownRef.current && !accountDropdownRef.current.contains(e.target as Node)) {
        setIsAccountDropdownOpen(false);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, []);

  const activeCategories = adaptCategoriesForNav(
    categories && categories.length > 0 ? categories : internalCategories
  );
  const activeCustomer = customer !== undefined ? customer : internalCustomer;
  const activeCartCount = cartItemCount !== undefined ? cartItemCount : internalCartCount;
  const activeWishlistCount = wishlistCount !== undefined ? wishlistCount : internalWishlistCount;
  const activeSearchQuery = searchQuery !== undefined ? searchQuery : internalSearch;

  const setMenuOpen = (open: boolean) => {
    if (open) {
      setHasOpenedMobileMenu(true);
    }
    setIsMobileMenuOpen(open);
    onMenuToggle?.(open);
  };

  const handleTrack = () => {
    if (onTrackClick) {
      onTrackClick();
    } else {
      router.push('/?action=track');
    }
  };

  const handleCart = () => {
    if (onCartClick) {
      onCartClick();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('open-cart'));
    }
  };

  const handleWishlist = () => {
    if (onWishlistClick) {
      onWishlistClick();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('open-wishlist'));
    }
  };

  const handleSearchChange = (val: string) => {
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setInternalSearch(val);
    }
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (activeSearchQuery.trim()) {
      router.push(`/shop?search=${encodeURIComponent(activeSearchQuery.trim())}`);
      setMenuOpen(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/customer/logout', { method: 'POST' });
    } finally {
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('if_customer');
          window.dispatchEvent(new Event('customer-auth-changed'));
        } catch {}
      }
      setInternalCustomer(null);
      onCustomerChange?.(null);
      setIsAccountDropdownOpen(false);
      window.location.href = '/';
    }
  };

  return (
    <>
      <header className="w-full sticky top-0 z-40 bg-[var(--sf-v2-surface)]">
        <AnnouncementBar storePhone={storePhone} onTrackClick={handleTrack} />

        {/* Main Header Bar */}
        <div
          className={`w-full border-b border-[var(--sf-v2-border-warm)] transition-all duration-200 ${
            isScrolled
              ? 'bg-[var(--sf-v2-surface)]/95 backdrop-blur-md shadow-xs'
              : 'bg-[var(--sf-v2-surface)]'
          }`}
        >
          <div className="sf-v2-container py-2 sm:py-3">
            <div className="flex items-center justify-between gap-2 sm:gap-6">
              {/* Mobile Menu Trigger */}
              <div className="flex items-center md:hidden shrink-0">
                <button
                  ref={menuTriggerRef}
                  type="button"
                  onClick={() => setMenuOpen(!isMobileMenuOpen)}
                  aria-label="Toggle navigation menu"
                  aria-expanded={isMobileMenuOpen}
                  className="inline-flex items-center gap-1 px-2 py-1.5 -ml-1 rounded-xl text-[var(--sf-v2-brand-950)] hover:bg-[var(--sf-v2-brand-100)] transition-colors cursor-pointer"
                >
                  <Menu className="w-5 h-5" aria-hidden="true" />
                  <span className="text-[11px] sm:text-xs font-bold tracking-wider uppercase">Menu</span>
                </button>
              </div>

              {/* Brand Logo */}
              <div className="flex flex-1 md:flex-initial justify-center md:justify-start items-center min-w-0">
                <BrandLogo
                  storeName={storeName}
                  storeTagline={storeTagline}
                  size="md"
                  showTagline={false}
                />
              </div>

              {/* Desktop Search */}
              <div className="hidden md:flex flex-1 max-w-lg xl:max-w-xl mx-4">
                <PredictiveSearch
                  initialQuery={activeSearchQuery}
                  onQueryChange={handleSearchChange}
                  placeholder="Search fresh flowers, garlands, pooja leaves..."
                />
              </div>

              {/* Right Utility Actions */}
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {/* Account Menu (Desktop) */}
                <div className="hidden sm:block relative" ref={accountDropdownRef}>
                  {activeCustomer ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsAccountDropdownOpen((prev) => !prev)}
                        aria-expanded={isAccountDropdownOpen}
                        aria-haspopup="menu"
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-full border border-[var(--sf-v2-border)] bg-[var(--sf-v2-ivory-soft)] hover:border-[var(--sf-v2-brand-700)] text-xs font-semibold text-[var(--sf-v2-brand-950)] transition-colors cursor-pointer"
                      >
                        <User className="w-4 h-4 text-[var(--sf-v2-brand-700)]" aria-hidden="true" />
                        <span className="max-w-[96px] truncate">
                          {activeCustomer.name?.split(' ')[0] || 'Account'}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--sf-v2-text-muted)]" aria-hidden="true" />
                      </button>

                      {isAccountDropdownOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-[var(--sf-v2-surface)] border border-[var(--sf-v2-border-warm)] p-2 z-50"
                          style={{ boxShadow: 'var(--sf-v2-shadow-floating)' }}
                        >
                          <Link
                            href="/account"
                            role="menuitem"
                            onClick={() => setIsAccountDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--sf-v2-text)] hover:bg-[var(--sf-v2-brand-100)] hover:text-[var(--sf-v2-brand-950)]"
                          >
                            <User className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>My Account &amp; Orders</span>
                          </Link>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setIsAccountDropdownOpen(false);
                              handleTrack();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--sf-v2-text)] hover:bg-[var(--sf-v2-brand-100)] hover:text-[var(--sf-v2-brand-950)] text-left cursor-pointer"
                          >
                            <Package className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Track Order</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleSignOut}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--sf-v2-rose-700)] hover:bg-[var(--sf-v2-rose-100)] text-left cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Sign Out</span>
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--sf-v2-border)] bg-[var(--sf-v2-ivory-soft)] hover:border-[var(--sf-v2-brand-700)] text-xs font-semibold text-[var(--sf-v2-brand-950)] transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-[var(--sf-v2-brand-700)]" aria-hidden="true" />
                      <span>Sign In</span>
                    </Link>
                  )}
                </div>

                {/* Wishlist */}
                <button
                  type="button"
                  onClick={handleWishlist}
                  aria-label={`Open wishlist (${activeWishlistCount} items)`}
                  className="relative inline-flex items-center justify-center w-10 h-10 rounded-full border border-[var(--sf-v2-border)] bg-[var(--sf-v2-surface)] hover:border-[var(--sf-v2-rose-600)] text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-rose-700)] transition-colors cursor-pointer"
                >
                  <Heart className="w-4.5 h-4.5" aria-hidden="true" />
                  {activeWishlistCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--sf-v2-rose-700)] text-white text-[10px] font-bold flex items-center justify-center">
                      {activeWishlistCount}
                    </span>
                  )}
                </button>

                {/* Cart Pill */}
                <button
                  type="button"
                  onClick={handleCart}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[var(--sf-v2-brand-950)] hover:bg-[var(--sf-v2-brand-900)] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Cart </span>
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--sf-v2-rose-700)] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {activeCartCount}
                  </span>
                  <span className="sr-only"> {activeCartCount === 1 ? 'item' : 'items'} in shopping cart</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <DesktopNav
          categories={activeCategories}
          selectedCategory={selectedCategory}
          selectedSubcategory={selectedSubcategory}
          onSelectCategory={onSelectCategory}
        />
      </header>

      {hasOpenedMobileMenu && (
        <MobileNav
          isOpen={isMobileMenuOpen}
          onClose={() => setMenuOpen(false)}
          triggerRef={menuTriggerRef}
          categories={activeCategories}
          customer={activeCustomer}
          storeName={storeName}
          storeTagline={storeTagline}
          storePhone={storePhone}
          searchQuery={activeSearchQuery}
          onSearchChange={handleSearchChange}
          onSearchSubmit={handleSearchSubmit}
          onSelectCategory={onSelectCategory}
          onTrackClick={handleTrack}
          onSignOut={handleSignOut}
        />
      )}
    </>
  );
}
