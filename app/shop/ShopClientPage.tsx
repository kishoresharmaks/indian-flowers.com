'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ProductCard, { Product, ProductVariant } from '@/components/ProductCard';
import FloatingCartBar from '@/components/FloatingCartBar';
import GeoFaqAndComparisonSection from '@/components/GeoFaqAndComparisonSection';
import { dispatchItemAdded } from '@/components/ItemAddedNotification';
import { PublicStorefrontSettings } from '@/lib/storefrontData';
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Filter,
  Sparkles,
  Search,
  ShoppingBag,
  X,
  RotateCcw,
} from 'lucide-react';

export interface SubcategoryItem {
  _id?: string;
  name: string;
  slug: string;
  image?: string;
  count?: number;
}

export interface MainCategoryItem {
  _id?: string;
  name: string;
  slug: string;
  count?: number;
  subcategories?: SubcategoryItem[];
}

interface Props {
  initialProducts: Product[];
  initialPage?: number;
  initialTotalPages?: number;
  initialTotalCount?: number;
  initialAllCount?: number;
  mainCategories: MainCategoryItem[];
  initialCategory?: string;
  initialSubcategory?: string;
  initialSearch?: string;
  initialSort?: 'featured' | 'price-asc' | 'price-desc' | 'name';
  storeSettings?: PublicStorefrontSettings | null;
}

export default function ShopClientPage({
  initialProducts = [],
  initialPage = 1,
  initialTotalPages = 1,
  initialTotalCount = 0,
  initialAllCount = 0,
  mainCategories = [],
  initialCategory = 'all',
  initialSubcategory = 'all',
  initialSearch = '',
  initialSort = 'featured',
  storeSettings = null,
}: Props) {
  const router = useRouter();

  // Storefront & Pagination State (synced from SSR on navigation)
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [page, setPage] = useState<number>(initialPage);
  const [totalPages, setTotalPages] = useState<number>(initialTotalPages);
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount);

  // Filters & Sorting State
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(initialSubcategory);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>(initialSort);

  // Sync SSR props on query/page navigation
  useEffect(() => {
    setProducts(initialProducts);
    setPage(initialPage);
    setTotalPages(initialTotalPages);
    setTotalCount(initialTotalCount);
    setSelectedCategory(initialCategory);
    setSelectedSubcategory(initialSubcategory);
    setSearchQuery(initialSearch);
    setSortBy(initialSort);
  }, [
    initialProducts,
    initialPage,
    initialTotalPages,
    initialTotalCount,
    initialCategory,
    initialSubcategory,
    initialSearch,
    initialSort,
  ]);

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // Cart & Wishlist State
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);

  // Sync Wishlist from localStorage
  const syncWishlist = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('if_wishlist') || localStorage.getItem('wishlist');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setWishlist(parsed);
          return;
        }
      }
      setWishlist([]);
    } catch {
      setWishlist([]);
    }
  }, []);

  // Sync Cart from localStorage
  const syncCart = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('cart') || localStorage.getItem('if_cart');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCartItems(parsed);
          return;
        }
      }
      setCartItems([]);
    } catch {
      setCartItems([]);
    }
  }, []);

  useEffect(() => {
    syncWishlist();
    syncCart();

    const handleWishlistUpdated = () => syncWishlist();
    const handleCartUpdated = () => syncCart();

    window.addEventListener('wishlist-updated', handleWishlistUpdated);
    window.addEventListener('cart-updated', handleCartUpdated);
    window.addEventListener('storage', handleWishlistUpdated);
    window.addEventListener('storage', handleCartUpdated);

    return () => {
      window.removeEventListener('wishlist-updated', handleWishlistUpdated);
      window.removeEventListener('cart-updated', handleCartUpdated);
      window.removeEventListener('storage', handleWishlistUpdated);
      window.removeEventListener('storage', handleCartUpdated);
    };
  }, [syncWishlist, syncCart]);

  // Handle Add to Cart
  const handleAddToCart = (targetProduct: Product, variant?: ProductVariant) => {
    try {
      const raw = localStorage.getItem('cart') || localStorage.getItem('if_cart');
      const currentCart = raw ? JSON.parse(raw) : [];
      const itemPrice = variant ? variant.price : targetProduct.price;

      const existingIndex = currentCart.findIndex(
        (i: any) =>
          i.product._id === targetProduct._id &&
          (variant ? i.selectedVariant?.name === variant.name : !i.selectedVariant)
      );

      let nextCart;
      if (existingIndex > -1) {
        nextCart = currentCart.map((item: any, idx: number) =>
          idx === existingIndex ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        nextCart = [
          ...currentCart,
          {
            product: {
              _id: targetProduct._id,
              name: targetProduct.name,
              image: targetProduct.image,
              price: itemPrice,
              gst: targetProduct.gst || 0,
            },
            selectedVariant: variant ? { name: variant.name, price: variant.price } : undefined,
            quantity: 1,
          },
        ];
      }
      const json = JSON.stringify(nextCart);
      localStorage.setItem('cart', json);
      localStorage.setItem('if_cart', json);
      setCartItems(nextCart);
      window.dispatchEvent(new Event('cart-updated'));

      dispatchItemAdded({
        product: {
          _id: targetProduct._id,
          name: targetProduct.name,
          image: targetProduct.image,
          price: itemPrice,
        },
        variant: variant ? { name: variant.name, price: variant.price } : undefined,
        quantity: 1,
      });
    } catch (err) {
      console.error('Failed to add to cart:', err);
    }
  };

  // Handle Wishlist Toggle
  const handleToggleWishlist = (targetProduct: Product) => {
    setWishlist((prev) => {
      const exists = prev.some((p) => p._id === targetProduct._id);
      const next = exists
        ? prev.filter((p) => p._id !== targetProduct._id)
        : [...prev, targetProduct];

      try {
        const json = JSON.stringify(next);
        localStorage.setItem('if_wishlist', json);
        localStorage.setItem('wishlist', json);
        window.dispatchEvent(new Event('wishlist-updated'));
      } catch (err) {
        console.error('Failed to persist wishlist:', err);
      }
      return next;
    });
  };

  // Core Cursor-Based Query Execution
  const buildShopHref = useCallback(
    ({
      category = selectedCategory,
      subcategory = selectedSubcategory,
      search = searchQuery.trim(),
      sort = sortBy,
      targetPage = 1,
    }: {
      category?: string;
      subcategory?: string;
      search?: string;
      sort?: 'featured' | 'price-asc' | 'price-desc' | 'name';
      targetPage?: number;
    }) => {
      const params = new URLSearchParams();
      if (category && category !== 'all') params.set('category', category);
      if (subcategory && subcategory !== 'all') params.set('subcategory', subcategory);
      if (search) params.set('search', search);
      if (sort && sort !== 'featured') params.set('sortBy', sort);
      if (targetPage > 1) params.set('page', String(targetPage));
      const queryStr = params.toString();
      return queryStr ? `/shop?${queryStr}` : '/shop';
    },
    [selectedCategory, selectedSubcategory, searchQuery, sortBy]
  );

  const handleSortChange = (newSort: 'featured' | 'price-asc' | 'price-desc' | 'name') => {
    setSortBy(newSort);
    router.push(buildShopHref({ sort: newSort, targetPage: 1 }));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(buildShopHref({ search: searchQuery.trim(), targetPage: 1 }));
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    router.push(buildShopHref({ search: '', targetPage: 1 }));
  };

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSelectedSubcategory('all');
    setSearchQuery('');
    setSortBy('featured');
    router.push('/shop');
  };

  // Cart Counts
  const cartItemCount = cartItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 1),
    0
  );

  const cartGrandTotal = cartItems.reduce(
    (sum, item) =>
      sum +
      Number(item.product?.price || item.selectedVariant?.price || 0) * (Number(item.quantity) || 1),
    0
  );

  // Active Main Category Object
  const activeMainCategory = mainCategories.find(
    (c) => c.slug.toLowerCase() === selectedCategory.toLowerCase()
  );

  // Subcategories to display on left sidebar
  const visibleSubcategories = activeMainCategory
    ? activeMainCategory.subcategories || []
    : mainCategories.flatMap((c) => c.subcategories || []);

  const progressPercent = Math.min(100, Math.round((page / Math.max(1, totalPages)) * 100));
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * 16 + 1;
  const rangeEnd = Math.min(page * 16, totalCount);

  const paginationItems = (() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = new Set<number>([1, totalPages, page - 1, page, page + 1]);
    const sorted = Array.from(pages)
      .filter((p) => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b);
    const result: Array<number | 'ellipsis'> = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
        result.push('ellipsis');
      }
      result.push(sorted[i]);
    }
    return result;
  })();

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col justify-between selection:bg-[#0B3B24] selection:text-white font-[family-name:var(--font-plus-jakarta)]">
      <Header
        cartItemCount={cartItemCount}
        wishlistCount={wishlist.length}
        onCartClick={() => window.dispatchEvent(new Event('open-cart'))}
        onWishlistClick={() => window.dispatchEvent(new Event('open-wishlist'))}
        onTrackClick={() => router.push('/?action=track')}
        selectedCategory={selectedCategory}
        selectedSubcategory={selectedSubcategory}
        categories={mainCategories as any}
        storeName={storeSettings?.siteName}
        storeTagline={storeSettings?.tagline}
        storePhone={storeSettings?.contactPhone}
        storeEmail={storeSettings?.contactEmail}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-4">
          <ol className="flex items-center space-x-2 text-xs sm:text-sm text-stone-500">
            <li>
              <Link href="/" className="hover:text-[#0B3B24] transition-colors">
                Home
              </Link>
            </li>
            <li>
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
            </li>
            <li>
              <Link
                href="/shop"
                className={`hover:text-[#0B3B24] transition-colors ${
                  selectedCategory === 'all' ? 'font-semibold text-[#0B3B24]' : ''
                }`}
              >
                Catalog
              </Link>
            </li>
            {activeMainCategory && (
              <>
                <li>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </li>
                <li
                  className={`truncate max-w-[200px] sm:max-w-none ${
                    selectedSubcategory === 'all' ? 'font-semibold text-[#0B3B24]' : ''
                  }`}
                >
                  {activeMainCategory.name}
                </li>
              </>
            )}
            {selectedSubcategory !== 'all' && (
              <>
                <li>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </li>
                <li className="font-semibold text-[#0B3B24] truncate max-w-[200px] sm:max-w-none">
                  {selectedSubcategory}
                </li>
              </>
            )}
          </ol>
        </nav>

        {/* Visible Storefront Catalog Title */}
        <div className="mb-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A78] mb-1">
            Direct US Cold-Chain Catalog
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-[-0.03em]">
            Shop Fresh Indian Flowers &amp; Garlands
          </h1>
        </div>

        {/* Search & Sort Hero Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          {/* Search Input Form */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-lg">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search garlands, flowers, pooja leaves..."
              className="w-full pl-10 pr-10 py-2.5 bg-white border border-stone-200 rounded-full text-xs sm:text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#0B3B24] focus:border-transparent transition-all shadow-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Sort Selector */}
          <div className="flex items-center gap-3 self-end md:self-auto">
            <label
              htmlFor="shop-sort"
              className="text-xs font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1 shrink-0"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              Sort:
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as any)}
              className="text-xs sm:text-sm font-medium bg-white border border-stone-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0B3B24] text-stone-800 shadow-sm"
            >
              <option value="featured">Featured / Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Product Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* PRIMARY CATEGORY SELECTOR (MAIN CATEGORIES ONLY) */}
        <div className="mb-8">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {/* All Flowers Pill */}
            <Link
              href="/shop"
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold tracking-tight transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                selectedCategory === 'all'
                  ? 'bg-[#0B3B24] text-white shadow-md ring-2 ring-[#0B3B24]/20'
                  : 'bg-white text-stone-700 border border-stone-200 hover:border-stone-300 hover:bg-stone-50'
              }`}
            >
              <span>All Flowers</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full font-semibold ${
                  selectedCategory === 'all' ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-500'
                }`}
              >
                {initialAllCount}
              </span>
            </Link>

            {/* Main Category Pills */}
            {mainCategories.map((cat) => {
              const isActive = selectedCategory.toLowerCase() === cat.slug.toLowerCase();
              return (
                <Link
                  key={cat.slug}
                  href={`/product-category/${encodeURIComponent(cat.slug)}`}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold tracking-tight uppercase transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#0B3B24] text-white shadow-md ring-2 ring-[#0B3B24]/20'
                      : 'bg-white text-stone-700 border border-stone-200 hover:border-stone-300 hover:bg-stone-50'
                  }`}
                >
                  <span>{cat.name}</span>
                  {typeof cat.count === 'number' && (
                    <span
                      className={`text-[11px] px-1.5 py-0.2 rounded-full font-semibold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {cat.count}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Mobile Subcategories Drawer Trigger */}
        <div className="lg:hidden mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(!isMobileDrawerOpen)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-800 shadow-sm"
          >
            <Filter className="w-3.5 h-3.5 text-[#0B3B24]" />
            <span>
              {selectedSubcategory === 'all'
                ? 'Filter by Subcategory'
                : `Subcategory: ${selectedSubcategory}`}
            </span>
          </button>

          {(selectedCategory !== 'all' || selectedSubcategory !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs text-rose-700 font-semibold hover:underline flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Filters
            </button>
          )}
        </div>

        {/* MAIN STOREFRONT 2-COLUMN LAYOUT */}
        <div className="flex flex-col lg:flex-row items-start gap-8 relative">
          {/* LEFT SIDEBAR: HALLMARK SUBCATEGORY NAVIGATION (FIXED/STICKY ON SCROLL) */}
          <aside
            className={`w-full lg:w-72 shrink-0 lg:sticky lg:top-[116px] lg:self-start z-30 ${
              isMobileDrawerOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="bg-white rounded-2xl border border-stone-200/90 p-5 shadow-sm max-h-[calc(100vh-8.5rem)] flex flex-col">
              {/* Sidebar Header */}
              <div className="pb-3.5 mb-3 border-b border-stone-100 flex items-center justify-between shrink-0">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-800 flex items-center gap-1 mb-1">
                    <Sparkles className="w-3 h-3 text-emerald-600" />
                    Handcrafted Floral
                  </span>
                  <h2 className="text-base font-bold text-[#0B3B24] tracking-tight">
                    {activeMainCategory ? activeMainCategory.name : 'Collections Directory'}
                  </h2>
                </div>
                {selectedSubcategory !== 'all' && (
                  <Link
                    href={buildShopHref({ subcategory: 'all', targetPage: 1 })}
                    className="text-[11px] text-rose-700 font-bold hover:underline"
                    title="Clear subcategory filter"
                  >
                    Clear
                  </Link>
                )}
              </div>

              {/* Subcategories List - Scrollable inside fixed card */}
              <div className="space-y-1.5 overflow-y-auto pr-1 flex-1 scrollbar-thin">
                {/* "All in Category" Option */}
                {activeMainCategory && (
                  <Link
                    href={`/product-category/${encodeURIComponent(activeMainCategory.slug)}`}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between ${
                      selectedSubcategory === 'all'
                        ? 'bg-[#F4F8F4] text-[#0B3B24] border-l-4 border-[#0B3B24] font-bold shadow-xs'
                        : 'text-stone-700 hover:bg-stone-50 hover:text-stone-900'
                    }`}
                  >
                    <span className="truncate">All {activeMainCategory.name}</span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                        selectedSubcategory === 'all'
                          ? 'bg-[#0B3B24] text-white'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {activeMainCategory.count}
                    </span>
                  </Link>
                )}

                {/* Subcategory Cards */}
                {visibleSubcategories.map((sub) => {
                  const isSubActive =
                    selectedSubcategory.toLowerCase() === sub.name.toLowerCase() ||
                    Boolean(sub.slug && selectedSubcategory.toLowerCase() === sub.slug.toLowerCase());
                  return (
                    <Link
                      key={sub.slug || sub.name}
                      href={`/product-category/${encodeURIComponent(sub.slug)}`}
                      onClick={() => setIsMobileDrawerOpen(false)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-between group ${
                        isSubActive
                          ? 'bg-[#F4F8F4] text-[#0B3B24] border-l-4 border-[#0B3B24] font-bold shadow-xs'
                          : 'text-stone-700 hover:bg-stone-50 hover:text-stone-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate mr-2">
                        {sub.image ? (
                          <div className="w-7 h-7 rounded-lg overflow-hidden bg-stone-100 shrink-0 relative border border-stone-200">
                            <Image
                              src={sub.image}
                              alt={sub.name}
                              fill
                              sizes="28px"
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-[#0B3B24] flex items-center justify-center shrink-0 text-xs">
                            🌸
                          </div>
                        )}
                        <span className="truncate">{sub.name}</span>
                      </div>

                      {typeof sub.count === 'number' && sub.count > 0 && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                            isSubActive
                              ? 'bg-[#0B3B24] text-white'
                              : 'bg-stone-100 text-stone-500 group-hover:bg-stone-200'
                          }`}
                        >
                          {sub.count}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>

              {/* Reset All Button */}
              {(selectedCategory !== 'all' || selectedSubcategory !== 'all' || searchQuery) && (
                <div className="mt-4 pt-3 border-t border-stone-100 shrink-0">
                  <Link
                    href="/shop"
                    className="w-full py-2 px-3 rounded-xl border border-stone-200 hover:border-stone-300 bg-stone-50 text-stone-600 text-xs font-bold hover:text-stone-900 flex items-center justify-center gap-1.5 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset All Filters</span>
                  </Link>
                </div>
              )}
            </div>
          </aside>

          {/* RIGHT PRODUCT GRID AREA */}
          <div className="flex-1 w-full min-w-0">
            {/* Active Filters Display & Progress Tracker */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 mb-6 border-b border-stone-200">
              <div>
                <div className="text-sm text-stone-600 font-medium">
                  {totalCount > 0 ? (
                    <>
                      Showing <span className="font-semibold text-stone-900">{rangeStart}–{rangeEnd}</span> of{' '}
                      <span className="font-semibold text-stone-900">{totalCount}</span> handcrafted designs
                      {totalPages > 1 ? ` (Page ${page} of ${totalPages})` : ''}
                    </>
                  ) : (
                    <>Showing <span className="font-semibold text-stone-900">0</span> designs</>
                  )}
                </div>
                <div className="w-48 sm:w-64 bg-stone-200 h-1.5 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="bg-gradient-to-r from-[#0B3B24] to-[#2F6B4F] h-full transition-all duration-500 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Active Filter Tags */}
              <div className="flex flex-wrap items-center gap-2">
                {selectedCategory !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F4F8F4] text-[#0B3B24] border border-emerald-200">
                    <span>{activeMainCategory?.name || selectedCategory}</span>
                    <Link
                      href={buildShopHref({ category: 'all', subcategory: 'all', targetPage: 1 })}
                      className="hover:text-rose-700 ml-0.5"
                      aria-label="Remove category filter"
                    >
                      <X className="w-3 h-3" />
                    </Link>
                  </span>
                )}
                {selectedSubcategory !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100/70 text-[#0B3B24] border border-emerald-300">
                    <span>{selectedSubcategory}</span>
                    <Link
                      href={buildShopHref({ subcategory: 'all', targetPage: 1 })}
                      className="hover:text-rose-700 ml-0.5"
                      aria-label="Remove subcategory filter"
                    >
                      <X className="w-3 h-3" />
                    </Link>
                  </span>
                )}
                {searchQuery && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-200">
                    <span>&quot;{searchQuery}&quot;</span>
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="hover:text-rose-700 ml-0.5"
                      aria-label="Clear search query"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>
            </div>

            {/* Product Grid */}
            {products.length > 0 ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
                  {products.map((prod) => (
                    <ProductCard
                      key={prod._id}
                      product={prod}
                      isWishlisted={wishlist.some((w) => w._id === prod._id)}
                      onToggleWishlist={handleToggleWishlist}
                      onAddToCart={handleAddToCart}
                    />
                  ))}
                </div>

                {/* CRAWLABLE ?page=N SSR PAGINATION */}
                {totalPages > 1 && (
                  <nav
                    aria-label="Pagination"
                    className="mt-10 sm:mt-14 flex flex-wrap items-center justify-center gap-2"
                  >
                    {page > 1 && (
                      <Link
                        href={buildShopHref({ targetPage: page - 1 })}
                        rel="prev"
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-xs sm:text-sm font-semibold text-stone-700 hover:border-[#0B3B24] hover:text-[#0B3B24] transition-colors shadow-2xs"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Previous</span>
                      </Link>
                    )}

                    {paginationItems.map((item, idx) =>
                      item === 'ellipsis' ? (
                        <span key={`ellipsis-${idx}`} className="px-2 text-stone-400 text-sm">
                          &hellip;
                        </span>
                      ) : (
                        <Link
                          key={item}
                          href={buildShopHref({ targetPage: item })}
                          aria-current={item === page ? 'page' : undefined}
                          className={`min-w-[38px] h-9 px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center transition-all border ${
                            item === page
                              ? 'bg-[#0B3B24] text-white border-[#0B3B24] shadow-sm'
                              : 'bg-white text-stone-700 border-stone-200 hover:border-[#0B3B24] hover:text-[#0B3B24]'
                          }`}
                        >
                          {item}
                        </Link>
                      )
                    )}

                    {page < totalPages && (
                      <Link
                        href={buildShopHref({ targetPage: page + 1 })}
                        rel="next"
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-xs sm:text-sm font-semibold text-stone-700 hover:border-[#0B3B24] hover:text-[#0B3B24] transition-colors shadow-2xs"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-4 h-4" />
                      </Link>
                    )}
                  </nav>
                )}
              </>
            ) : (
              <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center max-w-lg mx-auto my-12 shadow-sm">
                <div className="w-16 h-16 mx-auto mb-4 bg-emerald-50 text-[#0B3B24] rounded-full flex items-center justify-center">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h2 className="text-lg font-bold text-stone-900 mb-2">
                  No matching products found
                </h2>
                <p className="text-sm text-stone-500 mb-6">
                  Try adjusting your search or selecting a different floral collection.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center justify-center px-6 py-2.5 rounded-xl bg-[#0B3B24] text-white text-sm font-semibold hover:bg-[#1C563F] transition-all"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <GeoFaqAndComparisonSection
        variant="shop"
        contactPhone={storeSettings?.contactPhone}
      />

      <FloatingCartBar
        cartItemCount={cartItemCount}
        cartGrandTotal={cartGrandTotal}
        onOpenCart={() => window.dispatchEvent(new Event('open-cart'))}
      />
      <Footer
        categories={mainCategories}
        contactPhone={storeSettings?.contactPhone}
        contactEmail={storeSettings?.contactEmail}
        deliveryModes={storeSettings?.deliveryModes}
        pickupHubs={storeSettings?.pickupHubs}
      />
    </div>
  );
}
