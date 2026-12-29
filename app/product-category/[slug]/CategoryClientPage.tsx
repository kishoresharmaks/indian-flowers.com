'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header, { HeaderCategoryItem } from '@/components/Header';
import Footer from '@/components/Footer';
import ProductCard, { Product, ProductVariant } from '@/components/ProductCard';
import FloatingCartBar from '@/components/FloatingCartBar';
import GeoFaqAndComparisonSection from '@/components/GeoFaqAndComparisonSection';
import { dispatchItemAdded } from '@/components/ItemAddedNotification';
import { PublicStorefrontSettings } from '@/lib/storefrontData';
import { ChevronLeft, ChevronRight, ArrowUpDown, Sparkles, ShoppingBag, MessageCircle } from 'lucide-react';

export interface SubcategoryItemWithCount {
  name: string;
  slug: string;
  image?: string;
  count: number;
}

interface Props {
  categorySlug: string;
  categoryName: string;
  categoryDescription?: string;
  initialProducts: Product[];
  initialPage?: number;
  initialTotalPages?: number;
  initialTotalCount?: number;
  initialSort?: 'featured' | 'price-asc' | 'price-desc' | 'name';
  isSubcategory?: boolean;
  subcategoryName?: string;
  currentSlug?: string;
  parentCategory?: {
    name: string;
    slug: string;
    totalCount?: number;
  };
  subcategories?: SubcategoryItemWithCount[];
  categories?: HeaderCategoryItem[];
  storeSettings?: PublicStorefrontSettings | null;
}

export default function CategoryClientPage({
  categorySlug,
  categoryName,
  categoryDescription,
  initialProducts = [],
  initialPage = 1,
  initialTotalPages = 1,
  initialTotalCount = 0,
  initialSort = 'featured',
  isSubcategory = false,
  subcategoryName,
  currentSlug,
  parentCategory,
  subcategories = [],
  categories = [],
  storeSettings = null,
}: Props) {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [page, setPage] = useState<number>(initialPage);
  const [totalPages, setTotalPages] = useState<number>(initialTotalPages);
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>(initialSort);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);

  useEffect(() => {
    setProducts(initialProducts);
    setPage(initialPage);
    setTotalPages(initialTotalPages);
    setTotalCount(initialTotalCount);
    setSortBy(initialSort);
  }, [initialProducts, initialPage, initialTotalPages, initialTotalCount, initialSort]);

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

  const targetBasePath = `/product-category/${encodeURIComponent(currentSlug || categorySlug)}`;

  const buildCategoryHref = useCallback(
    (targetPage: number, sort: 'featured' | 'price-asc' | 'price-desc' | 'name' = sortBy) => {
      const params = new URLSearchParams();
      if (sort !== 'featured') params.set('sortBy', sort);
      if (targetPage > 1) params.set('page', String(targetPage));
      const qs = params.toString();
      return qs ? `${targetBasePath}?${qs}` : targetBasePath;
    },
    [targetBasePath, sortBy]
  );

  const handleSortChange = (newSort: 'featured' | 'price-asc' | 'price-desc' | 'name') => {
    setSortBy(newSort);
    router.push(buildCategoryHref(1, newSort));
  };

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
        selectedCategory={parentCategory ? parentCategory.slug : categorySlug}
        selectedSubcategory={subcategoryName}
        categories={categories}
        storeName={storeSettings?.siteName}
        storeTagline={storeSettings?.tagline}
        storePhone={storeSettings?.contactPhone}
        storeEmail={storeSettings?.contactEmail}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-6">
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
              <Link href="/shop" className="hover:text-[#0B3B24] transition-colors">
                Collections
              </Link>
            </li>
            {isSubcategory && parentCategory && (
              <>
                <li>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </li>
                <li>
                  <Link
                    href={`/product-category/${parentCategory.slug}`}
                    className="hover:text-[#0B3B24] transition-colors"
                  >
                    {parentCategory.name}
                  </Link>
                </li>
              </>
            )}
            <li>
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
            </li>
            <li className="font-semibold text-[#0B3B24] truncate max-w-[200px] sm:max-w-none">
              {categoryName}
            </li>
          </ol>
        </nav>

        {/* Hero Header */}
        <div className="relative rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0B3B24] via-[#134633] to-[#1C563F] text-white p-6 sm:p-10 lg:p-12 mb-6 sm:mb-8 overflow-hidden shadow-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(200,90,120,0.15),transparent_50%)] pointer-events-none" />
          <div className="relative z-10 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-white/10 text-emerald-200 border border-white/10 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              {isSubcategory && parentCategory
                ? `${parentCategory.name} • Handcrafted Floral`
                : 'Fresh Indian Floral Collection'}
            </span>
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white mb-3">
              {categoryName}
            </h1>
            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed font-normal">
              {categoryDescription ||
                (isSubcategory && parentCategory
                  ? `Explore our handcrafted collection of authentic ${categoryName.toLowerCase()} from our ${parentCategory.name.toLowerCase()} selection. Shipped fresh via priority cold-chain delivery nationwide across the United States.`
                  : `Explore our handcrafted collection of authentic ${categoryName.toLowerCase()}. Shipped fresh via priority cold-chain delivery nationwide across the United States.`)}
            </p>
            <div className="mt-4">
              <a
                href={`https://wa.me/19098341722?text=${encodeURIComponent(
                  `Namaste! I would like to talk to a wedding florist about ${categoryName}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-white text-[#0B3B24] border border-emerald-200/80 shadow-xs hover:bg-emerald-50 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-700" />
                <span>Talk to Wedding Florist</span>
              </a>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm text-emerald-200/80">
              <span>{totalCount} {totalCount === 1 ? 'Product Available' : 'Products Available'}</span>
              <span>•</span>
              <span>100% Guaranteed Freshness</span>
              <span>•</span>
              <span>USD ($) Direct Pricing</span>
            </div>
          </div>
        </div>

        {/* Interactive Subcategory Pills */}
        {subcategories && subcategories.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#0B3B24]" />
                Browse {parentCategory?.name || categoryName} Subcategories
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto pb-2 scrollbar-none -mx-1 px-1">
              {/* "All" Pill */}
              {parentCategory && (
                <Link
                  href={`/product-category/${parentCategory.slug}`}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                    !isSubcategory
                      ? 'bg-[#0B3B24] text-white shadow-sm ring-2 ring-[#0B3B24]/20'
                      : 'bg-white hover:bg-stone-50 text-stone-700 hover:text-[#0B3B24] border border-stone-200/90 shadow-2xs'
                  }`}
                >
                  <span>All {parentCategory.name}</span>
                  {typeof parentCategory.totalCount === 'number' && (
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-full font-bold ${
                        !isSubcategory
                          ? 'bg-white/20 text-white'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {parentCategory.totalCount}
                    </span>
                  )}
                </Link>
              )}

              {/* Individual Subcategory Pills */}
              {subcategories.map((sub) => {
                const isActive =
                  isSubcategory &&
                  (currentSlug?.toLowerCase() === sub.slug?.toLowerCase() ||
                    subcategoryName?.toLowerCase() === sub.name?.toLowerCase());

                return (
                  <Link
                    key={sub.slug || sub.name}
                    href={`/product-category/${sub.slug}`}
                    className={`group inline-flex items-center gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#0B3B24] text-white shadow-sm ring-2 ring-[#0B3B24]/20'
                        : 'bg-white hover:bg-emerald-50/70 text-stone-700 hover:text-[#0B3B24] border border-stone-200/90 shadow-2xs hover:border-emerald-300'
                    }`}
                  >
                    {sub.image && (
                      <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 border border-stone-200/80 bg-stone-100">
                        <img
                          src={sub.image}
                          alt={sub.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    )}
                    <span>{sub.name}</span>
                    {typeof sub.count === 'number' && (
                      <span
                        className={`text-[10.5px] px-1.5 py-0.5 rounded-full font-bold ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-stone-100 text-stone-600 group-hover:bg-emerald-100/70 group-hover:text-[#0B3B24]'
                        }`}
                      >
                        {sub.count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Controls Bar */}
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

          <div className="flex items-center gap-3">
            <label
              htmlFor="sort-select"
              className="text-xs font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              Sort:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as any)}
              className="text-xs sm:text-sm font-medium bg-white border border-stone-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0B3B24] text-stone-800"
            >
              <option value="featured">Featured / Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Product Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Product Grid */}
        {products.length > 0 ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
              {products.map((prod) => (
                <ProductCard
                  key={prod._id}
                  product={prod}
                  headingTag="h2"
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
                    href={buildCategoryHref(page - 1)}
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
                      href={buildCategoryHref(item)}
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
                    href={buildCategoryHref(page + 1)}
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
              Fresh Inventory Arriving Soon
            </h2>
            <p className="text-sm text-stone-500 mb-6">
              We are currently handcrafting new arrangements for {categoryName}. Check back shortly or browse our other festive collections.
            </p>
            <Link
              href="/shop"
              className="inline-flex items-center justify-center px-6 py-2.5 rounded-xl bg-[#0B3B24] text-white text-sm font-semibold hover:bg-[#1C563F] transition-all"
            >
              Browse All Collections
            </Link>
          </div>
        )}
      </main>

      <GeoFaqAndComparisonSection
        variant="category"
        categorySlug={currentSlug || categorySlug}
        categoryName={categoryName}
        contactPhone={storeSettings?.contactPhone}
      />

      <FloatingCartBar
        cartItemCount={cartItemCount}
        cartGrandTotal={cartGrandTotal}
        onOpenCart={() => window.dispatchEvent(new Event('open-cart'))}
      />
      <Footer
        categories={categories}
        contactPhone={storeSettings?.contactPhone}
        contactEmail={storeSettings?.contactEmail}
        deliveryModes={storeSettings?.deliveryModes}
        pickupHubs={storeSettings?.pickupHubs}
      />
    </div>
  );
}
