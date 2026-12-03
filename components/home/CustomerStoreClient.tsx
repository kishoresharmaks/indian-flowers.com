'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { dispatchItemAdded } from '@/components/ItemAddedNotification';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatCurrency } from '@/lib/currency';
import { US_STATES, validateZipForState } from '@/lib/tax';
import { validateCheckoutForm } from '@/lib/checkoutValidation';
import type { HeroSlide } from '@/components/HeroSection';
import { getLocalTodayString, getMinDeliveryDateString, formatReadableDate, MIN_DELIVERY_LEAD_DAYS } from '@/lib/dateUtils';
import '@/components/storefront/themes/v2/styles/v2-theme.css';
import StoreHeader from '@/components/storefront/themes/v2/layout/StoreHeader';
import HeroSection from '@/components/storefront/themes/v2/home/HeroSection';
import FeaturedCategories from '@/components/storefront/themes/v2/home/FeaturedCategories';
import FeaturedProductsSection from '@/components/storefront/themes/v2/home/FeaturedProductsSection';
import type { CategoryItem } from '@/components/home/CategoryCarousel';
import type { Product, ProductVariant } from '@/components/ProductCard';
import { IDeliveryMode, DEFAULT_DELIVERY_MODES } from '@/lib/delivery';
import FloatingCartBar from '@/components/FloatingCartBar';
import EventDeliveryChecker from '@/components/home/EventDeliveryChecker';
import type { ReviewItem } from '@/lib/defaultReviews';
import type { PublicStorefrontSettings } from '@/lib/storefrontData';

// Performance Code Splitting: Lazy-load off-screen drawers, modals and code-split below-the-fold sections (preserving SSR HTML)
const EditorialCollectionsSection = dynamic(() => import('@/components/storefront/themes/v2/home/EditorialCollectionsSection'), { ssr: true });
const OccasionShowcase = dynamic(() => import('@/components/storefront/themes/v2/home/OccasionShowcase'), { ssr: true });
const BrandStorySection = dynamic(() => import('@/components/storefront/themes/v2/home/BrandStorySection'), { ssr: true });
const ReviewsShowcase = dynamic(() => import('@/components/storefront/themes/v2/home/ReviewsShowcase'), { ssr: true });
const NewsletterSection = dynamic(() => import('@/components/storefront/themes/v2/home/NewsletterSection'), { ssr: true });
const StoreFooter = dynamic(() => import('@/components/storefront/themes/v2/layout/StoreFooter'), { ssr: true });
const GeoFaqAndComparisonSection = dynamic(() => import('@/components/GeoFaqAndComparisonSection'), { ssr: true });
const ProductQuickViewModal = dynamic(() => import('@/components/ProductQuickViewModal'), { ssr: false });
const CartDrawer = dynamic(() => import('@/components/CartDrawer'), { ssr: false });
const WishlistDrawer = dynamic(() => import('@/components/WishlistDrawer'), { ssr: false });
const CustomOrderSection = dynamic(() => import('@/components/CustomOrderSection'), { ssr: true });
import {
  ShoppingBag,
  Search,
  CheckCircle2,
  Calendar,
  X,
  Truck,
  Clock,
  RefreshCw,
  PackageCheck,
  Plane,
  Store,
  Info,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Headphones,
  Heart,
  Flower2,
  Coins,
  Gift,
  Tag,
  Check,
  CreditCard,
  Lock,
  Wallet,
  DollarSign,
  Loader2,
  Award,
  AlertCircle,
} from 'lucide-react';

interface CartItem {
  product: Product;
  selectedVariant?: ProductVariant;
  quantity: number;
}

interface TrackedOrder {
  _id: string;
  orderId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  pincode: string;
  deliveryDate?: string;
  items: Array<{ name: string; price: number; quantity: number; image?: string }>;
  subtotal: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  createdAt: string;
}



interface CustomerStoreClientProps {
  initialBanners?: HeroSlide[];
  initialCategories?: CategoryItem[];
  initialProducts?: Product[];
  initialReviews?: ReviewItem[];
  initialSettings?: PublicStorefrontSettings | null;
}

export default function CustomerStoreClient({
  initialBanners = [],
  initialCategories = [],
  initialProducts = [],
  initialReviews,
  initialSettings = null,
}: CustomerStoreClientProps) {
  const router = useRouter();
  const [customer, setCustomer] = useState<any | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('if_customer');
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return null;
  });

  const normalizedInitialSettings = useMemo(() => {
    if (!initialSettings) return null;
    const modes: IDeliveryMode[] =
      Array.isArray(initialSettings.deliveryModes) && initialSettings.deliveryModes.length > 0
        ? initialSettings.deliveryModes
        : DEFAULT_DELIVERY_MODES;
    return { ...initialSettings, deliveryModes: modes };
  }, [initialSettings]);

  const initialDefaultDeliveryMode: IDeliveryMode | null = useMemo(() => {
    if (!normalizedInitialSettings?.deliveryModes?.length) return null;
    return (
      normalizedInitialSettings.deliveryModes.find((m) => m.active !== false) ||
      normalizedInitialSettings.deliveryModes[0] ||
      null
    );
  }, [normalizedInitialSettings]);

  const hasInitialProducts = Boolean(initialProducts && initialProducts.length > 0);
  const hasInitialCategories = Boolean(initialCategories && initialCategories.length > 0);

  // Dynamic State sourced 100% from MongoDB (hydrated via SSR when available)
  const [products, setProducts] = useState<Product[]>(hasInitialProducts ? initialProducts : []);
  const [categories, setCategories] = useState<CategoryItem[]>(hasInitialCategories ? initialCategories : []);
  const [banners, setBanners] = useState<HeroSlide[]>(initialBanners && initialBanners.length > 0 ? initialBanners : []);
  const [storeSettings, setStoreSettings] = useState<any>(normalizedInitialSettings);

  // Loading States
  const [loadingProducts, setLoadingProducts] = useState(!hasInitialProducts);
  const [loadingCategories, setLoadingCategories] = useState(!hasInitialCategories);
  const [loadingBanners, setLoadingBanners] = useState(!initialBanners || initialBanners.length === 0);
  const skipInitialProductsFetchRef = useRef(hasInitialProducts);

  // Filter & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');

  // Modals & Drawers State
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const handleOpenProductModal = useCallback((prod: Product) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('hide-lotus-loader'));
    }
    setSelectedProduct(prod);
  }, []);

  // Preload ProductQuickViewModal after initial idle window so quick view popup opens with minimal latency
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const preloadModal = () => {
        import('@/components/ProductQuickViewModal');
      };
      if ('requestIdleCallback' in window) {
        (window as any).requestIdleCallback(preloadModal, { timeout: 4000 });
      } else {
        setTimeout(preloadModal, 3500);
      }
    }
  }, []);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<any | null>(null);

  // Order Tracking Modal State
  const [isTrackModalOpen, setIsTrackModalOpen] = useState(false);
  const [trackQuery, setTrackQuery] = useState('');
  const [trackedOrders, setTrackedOrders] = useState<TrackedOrder[]>([]);
  const [isSearchingOrders, setIsSearchingOrders] = useState(false);
  const [trackSearched, setTrackSearched] = useState(false);

  // Checkout Form State (Dynamic Backend Payment Methods)
  const [checkoutForm, setCheckoutForm] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    streetAddress: '',
    aptSuite: '',
    city: '',
    state: 'CA',
    zipCode: '',
    country: 'US',
    shippingAddress: '',
    pincode: '',
    paymentMethod:
      initialSettings?.activePaymentGateway === 'razorpay'
        ? 'Razorpay'
        : initialSettings?.activePaymentGateway === 'stripe' || initialSettings?.enableRazorpay !== false
        ? 'Stripe'
        : initialSettings?.enableCOD !== false
        ? 'COD'
        : 'Stripe',
    transactionId: '',
    notes: '',
    deliveryDate: '',
    acknowledgedDeliveryTimeframe: false,
  });
  // Delivery Mode State (Configured dynamically via Admin Settings)
  const [selectedDeliveryMode, setSelectedDeliveryMode] = useState<IDeliveryMode | null>(initialDefaultDeliveryMode);
  const [checkoutTaxResult, setCheckoutTaxResult] = useState<any>(null);
  const [checkoutTaxAmount, setCheckoutTaxAmount] = useState<number>(0);
  const [calculatingTax, setCalculatingTax] = useState<boolean>(false);
  const [fedexShippingQuote, setFedexShippingQuote] = useState<any>(null);
  const [fedexFetchFailed, setFedexFetchFailed] = useState<boolean>(false);
  const [calculatingFedexRates, setCalculatingFedexRates] = useState<boolean>(false);

  // Loyalty Points State
  const [redeemPoints, setRedeemPoints] = useState<number>(0);
  const [pointsDiscount, setPointsDiscount] = useState<number>(0);
  const [estimatedPointsEarned, setEstimatedPointsEarned] = useState<number>(0);
  const [loyaltyConfig, setLoyaltyConfig] = useState<any>(null);
  const [isApplyingPoints, setIsApplyingPoints] = useState<boolean>(false);

  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [zipStateSuggestion, setZipStateSuggestion] = useState<{ code: string; name: string } | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterMessage, setNewsletterMessage] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'success' | 'already' | 'error'>('idle');

  const isCartMountedRef = useRef(false);
  const lastSavedCartRef = useRef<string>('');

  // Restore Cart on Mount (supports both 'cart' and 'if_cart')
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem('cart') || localStorage.getItem('if_cart');
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed) && parsed.length > 0) {
          lastSavedCartRef.current = savedCart;
          setCart(parsed);
        }
      }
    } catch (err) {
      console.error('Failed to parse cart:', err);
    }
  }, []);

  // Listen for Cart Updates from Global Nav, Cart Drawer, or other tabs (synced)
  useEffect(() => {
    const handleCartSync = (e?: Event) => {
      // Ignore broadcasts dispatched by CustomerStore itself to prevent infinite loops
      if ((e as CustomEvent)?.detail?.source === 'CustomerStore') {
        return;
      }
      try {
        const raw = localStorage.getItem('cart') || localStorage.getItem('if_cart') || '';
        if (raw === lastSavedCartRef.current) {
          return;
        }
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            lastSavedCartRef.current = raw;
            setCart(parsed);
            return;
          }
        }
        if (lastSavedCartRef.current !== '') {
          lastSavedCartRef.current = '';
          setCart([]);
        }
      } catch { }
    };

    window.addEventListener('cart-updated', handleCartSync as EventListener);
    window.addEventListener('storage', handleCartSync);
    return () => {
      window.removeEventListener('cart-updated', handleCartSync as EventListener);
      window.removeEventListener('storage', handleCartSync);
    };
  }, []);

  // Save Cart on Change and broadcast with source marker
  useEffect(() => {
    if (!isCartMountedRef.current) {
      isCartMountedRef.current = true;
      return;
    }
    try {
      const json = cart.length > 0 ? JSON.stringify(cart) : '';
      if (json === lastSavedCartRef.current) {
        return;
      }
      lastSavedCartRef.current = json;

      if (json) {
        localStorage.setItem('cart', json);
        localStorage.setItem('if_cart', json);
      } else {
        localStorage.removeItem('cart');
        localStorage.removeItem('if_cart');
      }
      window.dispatchEvent(
        new CustomEvent('cart-updated', { detail: { source: 'CustomerStore' } })
      );
    } catch (err) {
      console.error('Failed to persist cart:', err);
    }
  }, [cart]);

  // Restore Wishlist on Mount
  useEffect(() => {
    try {
      const savedWishlist = localStorage.getItem('if_wishlist');
      if (savedWishlist) {
        const parsed = JSON.parse(savedWishlist);
        if (Array.isArray(parsed)) {
          setWishlist(parsed);
        }
      }
    } catch (err) {
      console.error('Failed to parse wishlist:', err);
    }
  }, []);

  // Save Wishlist on Change
  useEffect(() => {
    try {
      if (wishlist.length > 0) {
        localStorage.setItem('if_wishlist', JSON.stringify(wishlist));
      } else {
        localStorage.removeItem('if_wishlist');
      }
    } catch (err) {
      console.error('Failed to persist wishlist:', err);
    }
  }, [wishlist]);

  // Wishlist Handlers
  const handleToggleWishlist = (product: Product) => {
    setWishlist((prev) => {
      const exists = prev.some((p) => p._id === product._id);
      if (exists) {
        return prev.filter((p) => p._id !== product._id);
      } else {
        return [...prev, product];
      }
    });
  };

  const handleRemoveFromWishlist = (productId: string) => {
    setWishlist((prev) => prev.filter((p) => p._id !== productId));
  };

  const handleClearWishlist = () => {
    setWishlist([]);
  };

  // Fetch active customer session & handle auto-opening checkout if redirected back
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const actionParam = params.get('action');
      const categoryParam = params.get('category');
      const subcategoryParam = params.get('subcategory');
      const searchParam = params.get('search');
      if (actionParam === 'cart') setIsCartOpen(true);
      if (actionParam === 'track') setIsTrackModalOpen(true);
      if (actionParam === 'wishlist') setIsWishlistOpen(true);
      if (categoryParam) setSelectedCategory(categoryParam);
      if (subcategoryParam) setSelectedSubcategory(subcategoryParam);
      if (searchParam) setSearchQuery(searchParam);
    }

    const isCheckoutRedirect =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('checkout') === 'true';

    // 1. Immediately hydrate from localStorage if available
    let initialCustomer = customer;
    if (!initialCustomer && typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('if_customer');
        if (saved) {
          initialCustomer = JSON.parse(saved);
          setCustomer(initialCustomer);
        }
      } catch {}
    }

    if (initialCustomer) {
      setCheckoutForm((prev) => ({
        ...prev,
        customerName: initialCustomer.name || prev.customerName,
        customerPhone: initialCustomer.phone || prev.customerPhone,
        customerEmail: initialCustomer.email || prev.customerEmail,
        streetAddress: initialCustomer.address || prev.streetAddress,
        aptSuite: initialCustomer.aptSuite || prev.aptSuite,
        city: initialCustomer.district || initialCustomer.city || prev.city,
        state: initialCustomer.state || prev.state,
        zipCode: initialCustomer.zipCode || prev.zipCode,
      }));
      if (isCheckoutRedirect) {
        setIsCheckoutOpen(true);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }

    // 2. Fresh session verification from server
    fetch('/api/customer/me', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success && data.customer) {
          setCustomer(data.customer);
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('if_customer', JSON.stringify(data.customer));
            } catch {}
          }
          if (data.loyaltyConfig) {
            setLoyaltyConfig(data.loyaltyConfig);
          }
          setCheckoutForm((prev) => ({
            ...prev,
            customerName: data.customer.name || prev.customerName,
            customerPhone: data.customer.phone || prev.customerPhone,
            customerEmail: data.customer.email || prev.customerEmail,
            streetAddress: data.customer.address || prev.streetAddress,
            aptSuite: data.customer.aptSuite || prev.aptSuite,
            city: data.customer.district || data.customer.city || prev.city,
            state: data.customer.state || prev.state,
            zipCode: data.customer.zipCode || prev.zipCode,
          }));
          if (isCheckoutRedirect) {
            setIsCheckoutOpen(true);
            window.history.replaceState({}, '', window.location.pathname);
          }
        } else if (data && !data.success) {
          // Only clear if server explicitly confirms not authenticated AND no local cache
          if (!initialCustomer) {
            setCustomer(null);
            if (isCheckoutRedirect) {
              setIsCheckoutOpen(false);
              window.history.replaceState({}, '', window.location.pathname);
              router.push('/login?redirect=checkout');
            }
          }
        }
      })
      .catch(() => {
        if (!initialCustomer && isCheckoutRedirect) {
          setIsCheckoutOpen(false);
          window.history.replaceState({}, '', window.location.pathname);
          router.push('/login?redirect=checkout');
        }
      });

    // 3. Listen for auth changes across components
    const handleAuthChanged = () => {
      fetch('/api/customer/me', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (d && d.success && d.customer) {
            setCustomer(d.customer);
            try {
              localStorage.setItem('if_customer', JSON.stringify(d.customer));
            } catch {}
          } else if (d && !d.success) {
            setCustomer(null);
            try {
              localStorage.removeItem('if_customer');
            } catch {}
          }
        })
        .catch(() => {});
    };
    window.addEventListener('customer-auth-changed', handleAuthChanged);
    return () => {
      window.removeEventListener('customer-auth-changed', handleAuthChanged);
    };
  }, [router]);

  const handleInitiateCheckout = async () => {
    setIsCartOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('close-cart'));
    }

    let activeCustomer = customer;
    if (!activeCustomer && typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('if_customer');
        if (saved) activeCustomer = JSON.parse(saved);
      } catch {}
    }

    if (!activeCustomer) {
      try {
        const res = await fetch('/api/customer/me', { cache: 'no-store' });
        const data = await res.json();
        if (data && data.success && data.customer) {
          activeCustomer = data.customer;
          setCustomer(data.customer);
          try {
            localStorage.setItem('if_customer', JSON.stringify(data.customer));
          } catch {}
          if (data.loyaltyConfig) {
            setLoyaltyConfig(data.loyaltyConfig);
          }
        }
      } catch {}
    }

    if (!activeCustomer) {
      router.push('/login?redirect=checkout');
      return;
    }
    setCheckoutForm((prev) => ({
      ...prev,
      customerName: prev.customerName || activeCustomer.name || '',
      customerPhone: prev.customerPhone || activeCustomer.phone || '',
      customerEmail: prev.customerEmail || activeCustomer.email || '',
      streetAddress: prev.streetAddress || activeCustomer.address || '',
      aptSuite: prev.aptSuite || activeCustomer.aptSuite || '',
      city: prev.city || activeCustomer.district || activeCustomer.city || '',
      state: prev.state || activeCustomer.state || 'CA',
      zipCode: prev.zipCode || activeCustomer.zipCode || '',
    }));
    setIsCheckoutOpen(true);
  };

  // Listen for open-cart, close-cart, and wishlist events from global navigation
  useEffect(() => {
    const handleOpenCart = () => setIsCartOpen(true);
    const handleCloseCart = () => setIsCartOpen(false);
    const handleOpenWishlist = () => setIsWishlistOpen(true);
    const handleCloseWishlist = () => setIsWishlistOpen(false);
    const handleAuthChanged = () => {
      fetch('/api/customer/me')
        .then((res) => res.json())
        .then((data) => {
          if (data && data.success && data.customer) {
            setCustomer(data.customer);
            if (data.loyaltyConfig) setLoyaltyConfig(data.loyaltyConfig);
          }
        })
        .catch(() => {});
    };

    window.addEventListener('open-cart', handleOpenCart);
    window.addEventListener('close-cart', handleCloseCart);
    window.addEventListener('open-wishlist', handleOpenWishlist);
    window.addEventListener('close-wishlist', handleCloseWishlist);
    window.addEventListener('customer-auth-changed', handleAuthChanged);

    return () => {
      window.removeEventListener('open-cart', handleOpenCart);
      window.removeEventListener('close-cart', handleCloseCart);
      window.removeEventListener('open-wishlist', handleOpenWishlist);
      window.removeEventListener('close-wishlist', handleCloseWishlist);
      window.removeEventListener('customer-auth-changed', handleAuthChanged);
    };
  }, []);

  // 1. Fetch Store Settings (skip if hydrated via SSR)
  useEffect(() => {
    if (normalizedInitialSettings) {
      setStoreSettings(normalizedInitialSettings);
      setSelectedDeliveryMode((current) => current || initialDefaultDeliveryMode);
      return;
    }
    const fetchSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        const data = await res.json();
        if (data.success && data.data) {
          const modes: IDeliveryMode[] = Array.isArray(data.data.deliveryModes) && data.data.deliveryModes.length > 0
            ? data.data.deliveryModes
            : DEFAULT_DELIVERY_MODES;
          setStoreSettings({ ...data.data, deliveryModes: modes });
          setSelectedDeliveryMode((current) => current || modes.find((m: any) => m.active !== false) || modes[0]);
          if (data.data.activePaymentGateway === 'razorpay') {
            setCheckoutForm((prev) => ({ ...prev, paymentMethod: 'Razorpay' }));
          } else if (data.data.activePaymentGateway === 'stripe' || data.data.enableRazorpay !== false) {
            setCheckoutForm((prev) => ({ ...prev, paymentMethod: 'Stripe' }));
          } else if (data.data.enableCOD !== false) {
            setCheckoutForm((prev) => ({ ...prev, paymentMethod: 'COD' }));
          }
        }
      } catch (err) {
        console.error('Failed to fetch settings from DB:', err);
      }
    };
    fetchSettings();
  }, [normalizedInitialSettings, initialDefaultDeliveryMode]);

  // Check for Stripe Checkout cancellation return
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('checkout_cancelled') === '1') {
        setIsCartOpen(true);
        setFormError('Your Stripe checkout was cancelled. Your items are still saved in your cart.');
        const newUrl = window.location.pathname;
        window.history.replaceState({}, '', newUrl);
      }
    }
  }, []);

  // 2. Fetch Categories directly from DB (skip if hydrated via SSR)
  useEffect(() => {
    if (initialCategories && initialCategories.length > 0) {
      setCategories(initialCategories);
      setLoadingCategories(false);
      return;
    }
    const fetchCategories = async () => {
      try {
        setLoadingCategories(true);
        const res = await fetch(`/api/categories?t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setCategories(data.data);
        } else {
          setCategories([]);
        }
      } catch (err) {
        console.error('Failed to fetch categories from DB:', err);
        setCategories([]);
      } finally {
        setLoadingCategories(false);
      }
    };
    fetchCategories();
  }, [initialCategories]);

  // 3. Fetch Banners/Hero Slides from DB (skip if provided via SSR)
  useEffect(() => {
    if (initialBanners && initialBanners.length > 0) {
      setBanners(initialBanners);
      setLoadingBanners(false);
      return;
    }
    const fetchBanners = async () => {
      try {
        setLoadingBanners(true);
        const res = await fetch('/api/banners');
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setBanners(data.data);
        } else {
          setBanners([]);
        }
      } catch (err) {
        console.error('Failed to fetch banners from DB:', err);
        setBanners([]);
      } finally {
        setLoadingBanners(false);
      }
    };
    fetchBanners();
  }, [initialBanners]);

  // 4. Fetch Dynamic Products directly from MongoDB based on Search Query
  const fetchProducts = async () => {
    try {
      setLoadingProducts(true);
      const url = new URL('/api/products', window.location.origin);
      url.searchParams.append('forHome', 'true');
      url.searchParams.append('excludeSeo', 'true');
      if (searchQuery.trim()) url.searchParams.append('search', searchQuery.trim());

      const res = await fetch(url.toString(), { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setProducts(data.data);
      } else {
        setProducts([]);
      }
    } catch (err) {
      console.error('Failed to fetch products from DB:', err);
      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    if (!searchQuery.trim()) {
      if (skipInitialProductsFetchRef.current) {
        skipInitialProductsFetchRef.current = false;
        setLoadingProducts(false);
        return;
      }
      if (initialProducts && initialProducts.length > 0) {
        setProducts(initialProducts);
        setLoadingProducts(false);
        return;
      }
    }
    fetchProducts();
  }, [searchQuery, initialProducts]);

  const displayedCategories = categories;

  const productsByCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      // Exclude state/city SEO landing pages from homepage showcases
      if (p.isSeoLanding || p.hideFromHome) continue;

      const keys = new Set<string>();
      if (p.category) keys.add(p.category.trim().toLowerCase());
      if (p.categorySlug) {
        keys.add(p.categorySlug.trim().toLowerCase());
        keys.add(p.categorySlug.trim().toLowerCase().replace(/-/g, ' '));
        keys.add(p.categorySlug.trim().toLowerCase().replace(/-/g, ' & '));
      }
      if (p.parentCategorySlug) {
        keys.add(p.parentCategorySlug.trim().toLowerCase());
        keys.add(p.parentCategorySlug.trim().toLowerCase().replace(/-/g, ' '));
        keys.add(p.parentCategorySlug.trim().toLowerCase().replace(/-/g, ' & '));
      }

      for (const k of keys) {
        const existing = map.get(k) || [];
        if (!existing.some((item) => item._id === p._id)) {
          existing.push(p);
          map.set(k, existing);
        }
      }
    }
    return map;
  }, [products]);

  const getProductsForCategory = useCallback(
    (categoryName: string) => {
      const catLower = categoryName.trim().toLowerCase();
      const prods = productsByCategory.get(catLower) || [];
      if (
        selectedSubcategory &&
        selectedCategory.trim().toLowerCase() === catLower
      ) {
        const subLower = selectedSubcategory.trim().toLowerCase();
        const filtered = prods.filter(
          (p: any) =>
            (p.subcategory && p.subcategory.trim().toLowerCase() === subLower) ||
            p.name.toLowerCase().includes(subLower.replace(/garlands?/i, '').trim())
        );
        return filtered.length > 0 ? filtered : prods;
      }
      return prods;
    },
    [productsByCategory, selectedCategory, selectedSubcategory]
  );

  const getCategoryMeta = (catName: string) => {
    const lower = catName.trim().toLowerCase();
    if (lower.includes('string') || lower.includes('leaves')) {
      return {
        eyebrow: 'FRESH JASMINE STRINGS & SACRED LEAVES',
        title: 'Strings & Auspicious Leaves',
        description:
          'Authentic Madurai Mallipoo, Tuberose strands, and sacred puja leaves delivered fresh across all 50 US States',
      };
    }
    if (lower.includes('wedding')) {
      return {
        eyebrow: 'FRESH INDIAN WEDDING GARLANDS',
        title: 'Handcrafted Varmala & Vivaha Garlands',
        description:
          'Exquisite Rose Petal, Button Rose, Carnation, and Exchange garlands crafted with pride for your sacred moments',
      };
    }
    if (lower.includes('house warming')) {
      return {
        eyebrow: 'AUSPICIOUS GRIHAPRAVESAM GARLANDS',
        title: 'House Warming Garlands & Festive Torans',
        description:
          'Traditional doorway entrance garlands, mango leaf thoranams, and blessing strands for a prosperous new home',
      };
    }
    if (lower.includes('temple')) {
      return {
        eyebrow: 'SACRED TEMPLE & DEITY OFFERINGS',
        title: 'Temple & Pooja Deity Garlands',
        description:
          'Reverent Bilva/Vilvam, Vadamalli, Marigold, and sacred foliage garlands for home shrines and temple rituals',
      };
    }
    return {
      eyebrow: 'FRESH INDIAN FLOWERS',
      title: catName,
      description: 'Handcrafted with reverence and flown fresh across the USA',
    };
  };

  const handleSelectCategory = (catName: string, subName?: string) => {
    setSelectedCategory(catName);
    setSelectedSubcategory(subName || '');
    if (catName === 'All') {
      const el = document.getElementById('products-section');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const el = document.getElementById(`category-${slug}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      const fallbackEl = document.getElementById('products-section');
      if (fallbackEl) fallbackEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const filteredSearchProducts = searchQuery.trim()
    ? products.filter(
      (p) =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()))
    )
    : [];

  // Cart Management
  const addToCart = (product: Product, variant?: ProductVariant, quantity: number = 1) => {
    const effectiveVariant =
      variant ||
      (product.variants && product.variants.length > 0 ? product.variants[0] : undefined);

    setCart((prevCart) => {
      const existingIdx = prevCart.findIndex(
        (it) =>
          it.product._id === product._id &&
          ((!it.selectedVariant && !effectiveVariant) ||
            it.selectedVariant?.name === effectiveVariant?.name)
      );

      let updated: CartItem[];
      if (existingIdx > -1) {
        updated = [...prevCart];
        updated[existingIdx].quantity += quantity;
      } else {
        updated = [...prevCart, { product, selectedVariant: effectiveVariant, quantity }];
      }
      return updated;
    });

    const unitPrice = effectiveVariant ? effectiveVariant.price : product.price;
    dispatchItemAdded({
      product: {
        _id: product._id,
        name: product.name,
        image: product.image,
        price: unitPrice,
      },
      variant: effectiveVariant ? { name: effectiveVariant.name, price: effectiveVariant.price } : undefined,
      quantity,
    });
  };

  const updateCartQty = (productId: string, variantName: string | undefined, newQty: number) => {
    if (newQty <= 0) {
      removeFromCart(productId, variantName);
      return;
    }
    setCart((prevCart) => {
      const updated = prevCart.map((item) => {
        if (item.product._id === productId && item.selectedVariant?.name === variantName) {
          return { ...item, quantity: newQty };
        }
        return item;
      });
      return updated;
    });
  };

  const removeFromCart = (productId: string, variantName?: string) => {
    setCart((prevCart) => {
      const updated = prevCart.filter(
        (item) => !(item.product._id === productId && item.selectedVariant?.name === variantName)
      );
      return updated;
    });
  };

  const cartSubtotal = cart.reduce(
    (sum, item) =>
      sum + (item.selectedVariant ? item.selectedVariant.price : item.product.price) * item.quantity,
    0
  );
  const effectivePointsDiscount = isApplyingPoints ? pointsDiscount : 0;
  const isZipValidForState = useMemo(() => {
    if (!checkoutForm.zipCode) return false;
    return validateZipForState(checkoutForm.zipCode, checkoutForm.state).isValid;
  }, [checkoutForm.zipCode, checkoutForm.state]);
  const hasZipEntered = Boolean(checkoutForm.zipCode && isZipValidForState);
  const isFedEx = selectedDeliveryMode?.id === 'fedex-shipping';

  // For FedEx: do NOT show or charge default pricing until zip code is entered.
  // If failure in fetching, fallback to default stored in DB.
  let deliveryFee = Number(selectedDeliveryMode?.price || 0);
  if (isFedEx) {
    if (hasZipEntered) {
      if (fedexShippingQuote?.recommendedRate?.amount) {
        deliveryFee = fedexShippingQuote.recommendedRate.amount;
      } else if (fedexFetchFailed) {
        const dbDefaultMode = (storeSettings?.deliveryModes || DEFAULT_DELIVERY_MODES).find((m: any) => m.id === 'fedex-shipping');
        deliveryFee = Number(dbDefaultMode?.price || 48.0);
      } else {
        deliveryFee = 0;
      }
    } else {
      deliveryFee = 0;
    }
  }

  const cartGrandTotal = Number(
    Math.max(0, cartSubtotal - effectivePointsDiscount + (checkoutTaxAmount || 0) + deliveryFee).toFixed(2)
  );
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Recalculate US Sales Tax dynamically whenever destination state, zip, cart items, or points change
  useEffect(() => {
    if (!isCheckoutOpen || cart.length === 0) {
      setCheckoutTaxResult(null);
      setCheckoutTaxAmount(0);
      setPointsDiscount(0);
      setEstimatedPointsEarned(0);
      return;
    }

    // Lazy-load payment gateway only when checkout drawer is open
    if (typeof (window as any).Razorpay === 'undefined') {
      const rzpScript = document.createElement('script');
      rzpScript.src = 'https://checkout.razorpay.com/v1/checkout.js';
      rzpScript.async = true;
      document.body.appendChild(rzpScript);
    }

    const controller = new AbortController();
    const calculateTaxAsync = async () => {
      try {
        setCalculatingTax(true);
        setCalculatingFedexRates(true);
        const res = await fetch('/api/checkout/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shippingAddress: {
              streetAddress: checkoutForm.streetAddress || 'General Delivery',
              aptSuite: checkoutForm.aptSuite || '',
              city: checkoutForm.city || '',
              state: checkoutForm.state || 'CA',
              zipCode: checkoutForm.zipCode ? checkoutForm.zipCode.trim() : '',
              country: 'US',
            },
            items: cart.map((item) => ({
              productId: item.product._id,
              name: item.selectedVariant
                ? `${item.product.name} (${item.selectedVariant.name})`
                : item.product.name,
              variantName: item.selectedVariant?.name || '',
              price: item.selectedVariant ? item.selectedVariant.price : item.product.price,
              quantity: item.quantity,
              isTaxable: item.product.isTaxable !== false,
            })),
            discountAmount: 0,
            shippingFee: selectedDeliveryMode?.price || 0,
            deliveryModeId: selectedDeliveryMode?.id || 'fedex-shipping',
            deliveryMode: selectedDeliveryMode,
            redeemPoints: isApplyingPoints ? redeemPoints : 0,
            customerId: customer?._id || customer?.id || undefined,
            customerPointsBalance: customer?.pointsBalance || 0,
          }),
          signal: controller.signal,
        });

        const data = await res.json();
        if (data.success && data.data) {
          setCheckoutTaxResult(data.data.taxSnapshot);
          setCheckoutTaxAmount(Number(data.data.taxAmount) || 0);
          setPointsDiscount(Number(data.data.pointsDiscount) || 0);
          setEstimatedPointsEarned(Number(data.data.estimatedPointsEarned) || 0);
          if (data.data.loyaltyConfig) {
            setLoyaltyConfig(data.data.loyaltyConfig);
          }

          // Handle Location-Based FedEx Shipping Rates
          if (data.data.fedexRates && data.data.fedexRates.recommendedRate) {
            const rec = data.data.fedexRates.recommendedRate;
            setFedexShippingQuote(data.data.fedexRates);
            setFedexFetchFailed(false);

            setStoreSettings((prev: any) => {
              if (!prev || !Array.isArray(prev.deliveryModes)) return prev;
              const updatedModes = prev.deliveryModes.map((dm: IDeliveryMode) => {
                if (dm.id === 'fedex-shipping') {
                  return {
                    ...dm,
                    price: rec.amount,
                    description: `Doorstep delivery: ${rec.zoneDescription} • Insulated thermal box with ice packs.`,
                    estimatedDays: rec.estimatedTransitDays || 'Next-Day Delivery',
                  };
                }
                return dm;
              });
              return { ...prev, deliveryModes: updatedModes };
            });

            setSelectedDeliveryMode((current: any) => {
              if (current && current.id === 'fedex-shipping') {
                return {
                  ...current,
                  price: rec.amount,
                  description: `Doorstep delivery: ${rec.zoneDescription} • Insulated thermal box with ice packs.`,
                  estimatedDays: rec.estimatedTransitDays || 'Next-Day Delivery',
                };
              }
              return current;
            });
          } else if (data.data.fedexFetchFailed) {
            setFedexShippingQuote(null);
            setFedexFetchFailed(true);
            const dbDefaultMode = (storeSettings?.deliveryModes || DEFAULT_DELIVERY_MODES).find((m: any) => m.id === 'fedex-shipping');
            const fallbackPrice = Number(dbDefaultMode?.price || 48.0);
            setSelectedDeliveryMode((current: any) => {
              if (current && current.id === 'fedex-shipping') {
                return {
                  ...current,
                  price: fallbackPrice,
                  description: 'Standard flat rate delivery in insulated thermal box with ice packs.',
                };
              }
              return current;
            });
          } else if (!hasZipEntered) {
            setFedexShippingQuote(null);
            setFedexFetchFailed(false);
          }
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Tax & Shipping calculation error:', err);
        }
      } finally {
        setCalculatingTax(false);
        setCalculatingFedexRates(false);
      }
    };

    const timeoutId = setTimeout(calculateTaxAsync, 250);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    isCheckoutOpen,
    cart,
    checkoutForm.state,
    checkoutForm.zipCode,
    checkoutForm.city,
    selectedDeliveryMode?.id,
    isApplyingPoints,
    redeemPoints,
    customer,
  ]);

  // Search tracking
  const handleSearchTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackQuery.trim()) return;

    try {
      setIsSearchingOrders(true);
      setTrackSearched(true);
      const res = await fetch(`/api/orders/track?query=${encodeURIComponent(trackQuery.trim())}`);
      const data = await res.json();
      if (data.success && data.data) {
        setTrackedOrders(data.data);
      } else {
        setTrackedOrders([]);
      }
    } catch (err) {
      console.error('Track error:', err);
      setTrackedOrders([]);
    } finally {
      setIsSearchingOrders(false);
    }
  };

  const streetAddressValid = (addr: string) => Boolean(addr && addr.trim().length >= 3);

  // Place Order into MongoDB
  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    // Enforce Customer Authentication: Only logged-in customers can place orders
    if (!customer) {
      setFormError('Authentication required. Please sign in or register to complete your order.');
      setTimeout(() => {
        setIsCheckoutOpen(false);
        router.push('/login?redirect=checkout');
      }, 700);
      return;
    }

    // 1. Pre-flight Form Validation — Strictly verify all filled form details before initializing Razorpay

    const validation = validateCheckoutForm(checkoutForm, cart.length, selectedDeliveryMode?.type || 'shipping');
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      setFormError(
        validation.firstErrorMessage ||
        'Please verify all highlighted form fields before proceeding.'
      );
      if (validation.firstErrorField) {
        const el = document.getElementById(`checkout-${validation.firstErrorField}`);
        if (el) {
          el.focus();
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      return;
    }

    const isCodActive = storeSettings ? storeSettings.enableCOD !== false : true;
    const activeGateway = storeSettings?.activePaymentGateway || 'stripe';
    const isStripeActive = activeGateway === 'stripe';
    const isRazorpayActive = activeGateway === 'razorpay' && (storeSettings ? storeSettings.enableRazorpay !== false : true);

    if (!isCodActive && !isStripeActive && !isRazorpayActive) {
      setFormError('Online checkout is currently paused by store administration.');
      return;
    }

    const currentMethod =
      checkoutForm.paymentMethod === 'Stripe' && isStripeActive
        ? 'Stripe'
        : checkoutForm.paymentMethod === 'Razorpay' && isRazorpayActive
          ? 'Razorpay'
          : isCodActive
            ? 'COD'
            : isStripeActive
              ? 'Stripe'
              : 'Razorpay';

    try {
      setSubmittingOrder(true);
      const fullShippingAddress = `${checkoutForm.streetAddress}${checkoutForm.aptSuite ? ', ' + checkoutForm.aptSuite : ''
        }, ${checkoutForm.city}, ${checkoutForm.state} ${checkoutForm.zipCode}`;

      const payload = {
        customerId: customer._id || customer.id,
        customerName: checkoutForm.customerName.trim(),
        customerPhone: checkoutForm.customerPhone.trim(),
        customerEmail: checkoutForm.customerEmail.trim(),
        streetAddress: checkoutForm.streetAddress.trim(),
        aptSuite: (checkoutForm.aptSuite || '').trim(),
        city: checkoutForm.city.trim(),
        district: checkoutForm.city.trim(),
        state: checkoutForm.state.trim().toUpperCase(),
        zipCode: checkoutForm.zipCode.trim(),
        country: 'US',
        shippingAddress: fullShippingAddress,
        pincode: checkoutForm.zipCode.trim(),
        paymentMethod: currentMethod,
        transactionId: '',
        redeemPoints: isApplyingPoints ? redeemPoints : 0,
        shippingFee: deliveryFee,
        deliveryDate: checkoutForm.deliveryDate.trim(),
        acknowledgedDeliveryTimeframe: checkoutForm.acknowledgedDeliveryTimeframe,
        deliveryMode: selectedDeliveryMode ? {
          id: selectedDeliveryMode.id,
          name: selectedDeliveryMode.name,
          type: selectedDeliveryMode.type,
          price: selectedDeliveryMode.price,
          description: selectedDeliveryMode.description || '',
          pickupLocation: selectedDeliveryMode.pickupLocation || '',
          estimatedDays: selectedDeliveryMode.estimatedDays || '',
        } : null,
        items: cart.map((item) => ({
          productId: item.product._id,
          name: item.selectedVariant
            ? `${item.product.name} (${item.selectedVariant.name})`
            : item.product.name,
          variantName: item.selectedVariant?.name || '',
          price: item.selectedVariant ? item.selectedVariant.price : item.product.price,
          quantity: item.quantity,
          isTaxable: item.product.isTaxable !== false,
          image: item.product.image,
        })),
        totalAmount: cartGrandTotal,
      };

      const refreshCustomerAccount = () => {
        fetch('/api/customer/me')
          .then((res) => res.json())
          .then((data) => {
            if (data && data.success && data.customer) {
              setCustomer(data.customer);
            }
          })
          .catch(() => { });
        setIsApplyingPoints(false);
        setRedeemPoints(0);
      };

      if (currentMethod === 'Stripe') {
        const stripeRes = await fetch('/api/checkout/stripe/create-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: payload.items,
            customerName: payload.customerName,
            streetAddress: payload.streetAddress,
            aptSuite: payload.aptSuite,
            city: payload.city,
            state: payload.state,
            zipCode: payload.zipCode,
            customerEmail: payload.customerEmail,
            customerPhone: payload.customerPhone,
            customerId: customer?._id || customer?.id || undefined,
            redeemPoints: isApplyingPoints ? redeemPoints : 0,
            shippingFee: deliveryFee,
            deliveryDate: checkoutForm.deliveryDate.trim(),
            acknowledgedDeliveryTimeframe: checkoutForm.acknowledgedDeliveryTimeframe,
            deliveryMode: payload.deliveryMode,
          }),
        });

        const stripeData = await stripeRes.json();
        if (!stripeData.success || !stripeData.url) {
          if (stripeData.errors) {
            setFieldErrors(stripeData.errors);
          }
          setFormError(
            stripeData.message ||
            'Unable to initialize secure Stripe checkout. Please try again or select Cash on Delivery.'
          );
          setSubmittingOrder(false);
          return;
        }

        // Redirect customer to Stripe Hosted Checkout
        window.location.href = stripeData.url;
        return;
      }

      if (currentMethod === 'Razorpay') {
        const rzpOrderRes = await fetch('/api/checkout/razorpay/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: payload.items,
            customerName: payload.customerName,
            streetAddress: payload.streetAddress,
            aptSuite: payload.aptSuite,
            city: payload.city,
            state: payload.state,
            zipCode: payload.zipCode,
            customerEmail: payload.customerEmail,
            customerPhone: payload.customerPhone,
            customerId: customer?._id || customer?.id || undefined,
            redeemPoints: isApplyingPoints ? redeemPoints : 0,
            shippingFee: deliveryFee,
            deliveryDate: checkoutForm.deliveryDate.trim(),
        acknowledgedDeliveryTimeframe: checkoutForm.acknowledgedDeliveryTimeframe,
          }),
        });

        const rzpOrderData = await rzpOrderRes.json();
        if (!rzpOrderData.success) {
          if (rzpOrderData.errors) {
            setFieldErrors(rzpOrderData.errors);
          }
          const rawMsg = rzpOrderData.message || '';
          const isDevMsg =
            rawMsg.toLowerCase().includes('razorpay') ||
            rawMsg.toLowerCase().includes('dashboard') ||
            rawMsg.toLowerCase().includes('key') ||
            rawMsg.toLowerCase().includes('secret') ||
            rawMsg.toLowerCase().includes('gateway') ||
            rawMsg.toLowerCase().includes('internal');
          setFormError(
            isDevMsg
              ? 'Unable to initialize card payment at this time. Please try another card or select Cash on Delivery.'
              : rawMsg || 'Failed to initialize payment gateway. Please choose Cash on Delivery.'
          );
          setSubmittingOrder(false);
          return;
        }

        // Mock / Development Sandbox flow
        if (rzpOrderData.isMock) {
          const verifyRes = await fetch('/api/checkout/razorpay/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: rzpOrderData.orderId,
              razorpay_payment_id: `pay_mock_${Date.now()}`,
              razorpay_signature: `mock_sig_${Date.now()}`,
              orderDetails: payload,
            }),
          });
          const verifyData = await verifyRes.json();
          if (verifyData.success && verifyData.data) {
            setOrderSuccess(verifyData.data);
            setCart([]);
            setIsCheckoutOpen(false);
            setIsCartOpen(false);
            localStorage.removeItem('cart');
            localStorage.removeItem('if_cart');
            window.dispatchEvent(new Event('cart-updated'));
            refreshCustomerAccount();
          } else {
            setFormError(verifyData.message || 'Payment verification failed.');
          }
          setSubmittingOrder(false);
          return;
        }

        // Standard Razorpay Modal Flow with automatic script loader
        if (typeof (window as any).Razorpay === 'undefined') {
          await new Promise<void>((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve();
            script.onerror = () => resolve();
            document.body.appendChild(script);
          });
        }

        if (typeof (window as any).Razorpay === 'undefined') {
          setFormError('Unable to load payment gateway. Please choose Cash on Delivery or check your connection.');
          setSubmittingOrder(false);
          return;
        }

        const options = {
          key: rzpOrderData.keyId,
          amount: rzpOrderData.amount,
          currency: rzpOrderData.currency,
          name: storeSettings?.siteName || 'Indian-Flowers.com',
          description: 'Authentic Indian Flowers Delivery',
          order_id: rzpOrderData.orderId,
          handler: async function (response: any) {
            setSubmittingOrder(true);
            try {
              const verifyRes = await fetch('/api/checkout/razorpay/verify-payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  orderDetails: payload,
                }),
              });
              const verifyData = await verifyRes.json();
              if (verifyData.success && verifyData.data) {
                setOrderSuccess(verifyData.data);
                setCart([]);
                setIsCheckoutOpen(false);
                setIsCartOpen(false);
                localStorage.removeItem('cart');
                localStorage.removeItem('if_cart');
                window.dispatchEvent(new Event('cart-updated'));
                refreshCustomerAccount();
              } else {
                setFormError(verifyData.message || 'Payment verification failed. If your card was charged, please contact customer support.');
              }
            } catch (vErr) {
              setFormError('Connection error verifying payment with server. If your card was charged, please contact customer support.');
            } finally {
              setSubmittingOrder(false);
            }
          },
          prefill: {
            name: checkoutForm.customerName,
            email: checkoutForm.customerEmail,
            contact: checkoutForm.customerPhone,
          },
          theme: {
            color: '#0B3B24',
          },
          modal: {
            ondismiss: function () {
              setSubmittingOrder(false);
            },
          },
        };

        const rzpInstance = new (window as any).Razorpay(options);
        rzpInstance.on('payment.failed', function (resp: any) {
          const rawError = resp.error?.description || 'Payment was unsuccessful.';
          const lower = rawError.toLowerCase();
          if (
            lower.includes('international') ||
            lower.includes('card') ||
            lower.includes('dashboard') ||
            lower.includes('gateway') ||
            lower.includes('not enabled') ||
            lower.includes('merchant') ||
            lower.includes('razorpay') ||
            lower.includes('account & settings') ||
            lower.includes('payment method')
          ) {
            setFormError(
              'This card payment could not be processed at this time. Please try a different card or select Cash on Delivery to complete your order.'
            );
          } else {
            setFormError(rawError || 'Payment was unsuccessful. Please try again or select Cash on Delivery.');
          }
          setSubmittingOrder(false);
        });
        rzpInstance.open();
        return;
      }

      // COD Order flow
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success && data.data) {
        setOrderSuccess(data.data);
        setCart([]);
        setIsCheckoutOpen(false);
        setIsCartOpen(false);
        localStorage.removeItem('cart');
        localStorage.removeItem('if_cart');
        window.dispatchEvent(new Event('cart-updated'));
        refreshCustomerAccount();
      } else {
        setFormError(data.message || 'Unable to place order. Please check details and try again.');
      }
    } catch (err: any) {
      console.error('Order creation error:', err);
      setFormError('Connection error while placing order. Please try again.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = (newsletterEmail || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setNewsletterStatus('error');
      setNewsletterMessage('Please enter a valid email address.');
      return;
    }

    setNewsletterLoading(true);
    setNewsletterMessage('');
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, source: 'storefront_footer' }),
      });
      const data = await res.json();
      if (data.success) {
        setNewsletterStatus(data.alreadySubscribed ? 'already' : 'success');
        setNewsletterMessage(data.message || 'Thank you for subscribing!');
        setNewsletterSubscribed(true);
        setTimeout(() => {
          setNewsletterEmail('');
          setNewsletterSubscribed(false);
          setNewsletterStatus('idle');
          setNewsletterMessage('');
        }, 4500);
      } else {
        setNewsletterStatus('error');
        setNewsletterMessage(data.message || 'Unable to subscribe right now. Please try again.');
      }
    } catch (err) {
      console.error('Newsletter error:', err);
      setNewsletterStatus('error');
      setNewsletterMessage('Network error. Please check your internet connection.');
    } finally {
      setNewsletterLoading(false);
    }
  };

  const contactPhone = storeSettings?.contactPhone || '+1 (909) 379-3678';
  const contactEmail = storeSettings?.contactEmail || 'indianflowersorder@gmail.com';

  // Dynamic Backend Payment Options (Real Settings from MongoDB)
  const isCodActive = storeSettings ? storeSettings.enableCOD !== false : true;
  const activeGateway = storeSettings?.activePaymentGateway || 'stripe';
  const isStripeActive = activeGateway === 'stripe';
  const isRazorpayActive = activeGateway === 'razorpay' && (storeSettings ? storeSettings.enableRazorpay !== false : true);
  const isDigitalPaymentActive = isStripeActive || isRazorpayActive;

  const weddingCategory = categories.find((c) =>
    c.name.toLowerCase().includes('wedding')
  );
  const poojaCategory = categories.find(
    (c) => c.name.toLowerCase().includes('loose') || c.name.toLowerCase().includes('pooja')
  );

  return (
    <div className="sf-v2 min-h-[100dvh] flex flex-col justify-between bg-[var(--sf-v2-ivory)] text-[var(--sf-v2-text)] font-sans pb-16 md:pb-0">
      {/* 1. V2 STOREFRONT HEADER & ANNOUNCEMENT BAR */}
      <StoreHeader
        cartItemCount={cartItemCount}
        onCartClick={() => setIsCartOpen(true)}
        wishlistCount={wishlist.length}
        onWishlistClick={() => setIsWishlistOpen(true)}
        onTrackClick={() => setIsTrackModalOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        categories={categories}
        selectedCategory={selectedCategory}
        selectedSubcategory={selectedSubcategory}
        onMenuToggle={setIsMobileNavOpen}
        storeName={storeSettings?.siteName || 'The Indian Flowers'}
        storeTagline={storeSettings?.tagline || 'Fresh Indian Flowers for Every Occasion'}
        storePhone={contactPhone}
        storeEmail={contactEmail}
        customer={customer}
        onCustomerChange={setCustomer}
      />

      <main id="main-content" className="flex-1">
        {/* 2. V2 HERO & EDITORIAL PROMOTIONAL BANNER */}
        <HeroSection
          slides={banners}
          loading={loadingBanners}
          onShopClick={() => handleSelectCategory('All')}
        />

        {/* 3. EVENT DATE & US ZIP FAST-CHECKER (Preserved Delivery Validation Logic) */}
        <EventDeliveryChecker
          onCheckSuccess={(date, zip) => {
            const minDate = getMinDeliveryDateString(MIN_DELIVERY_LEAD_DAYS);
            const validDate = date && date >= minDate ? date : '';
            if (validDate || zip) {
              setCheckoutForm((prev) => ({
                ...prev,
                ...(validDate ? { deliveryDate: validDate } : {}),
                ...(zip ? { zipCode: zip } : {}),
              }));
            }
            const el = document.getElementById('products-section');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />

        {/* 4. CATALOG DISCOVERY: CATEGORIES, FEATURED PICKS & EDITORIAL COLLECTIONS */}
        <div id="products-section">
          <FeaturedCategories
            categories={categories}
            loading={loadingCategories}
            onSelectCategory={(catName, slug) => {
              const targetSlug =
                slug ||
                catName
                  .toLowerCase()
                  .trim()
                  .replace(/[^\w\s-]/g, '')
                  .replace(/[\s_-]+/g, '-');
              router.push(`/product-category/${encodeURIComponent(targetSlug)}`);
            }}
          />

          <FeaturedProductsSection
            products={products}
            searchQuery={searchQuery}
            filteredSearchProducts={filteredSearchProducts}
            onClearSearch={() => setSearchQuery('')}
            wishlist={wishlist}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(prod, v) => addToCart(prod, v, 1)}
            onProductClick={handleOpenProductModal}
          />

          {!searchQuery.trim() && (
            <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 1400px' }}>
              <EditorialCollectionsSection
                categories={categories}
                loadingProducts={loadingProducts}
                getProductsForCategory={getProductsForCategory}
                getCategoryMeta={getCategoryMeta}
                wishlist={wishlist}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={(prod, v) => addToCart(prod, v, 1)}
                onProductClick={handleOpenProductModal}
              />
            </div>
          )}
        </div>

        {/* 5. OCCASION & SEASONAL COLLECTIONS */}
        <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 520px' }}>
          <OccasionShowcase
            weddingCategory={weddingCategory}
            poojaCategory={poojaCategory}
            onSelectCategory={(catName) => handleSelectCategory(catName)}
          />
        </div>

        {/* 6. BRAND STORY (COLD-CHAIN CRAFTSMANSHIP) */}
        <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 460px' }}>
          <BrandStorySection />
        </div>

        {/* 7. BESPOKE & BULK CUSTOM ORDERS FORM (Preserved Logic) */}
        <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 600px' }}>
          <CustomOrderSection />
        </div>

        {/* 8. NEWSLETTER & FESTIVAL CUTOFF REMINDERS (Preserved Handler) */}
        <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 320px' }}>
          <NewsletterSection
            email={newsletterEmail}
            onEmailChange={setNewsletterEmail}
            onSubmit={handleNewsletterSubmit}
            loading={newsletterLoading}
            subscribed={newsletterSubscribed}
            message={newsletterMessage}
            status={newsletterStatus}
          />
        </div>

        {/* 9. VERIFIED CUSTOMER REVIEWS */}
        <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 480px' }}>
          <ReviewsShowcase initialReviews={initialReviews} />
        </div>

        {/* 10. COLD-CHAIN COMPARISON TABLES & ANSWER-FIRST FAQs (Preserved SEO/JSON-LD Parity) */}
        <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 640px' }}>
          <GeoFaqAndComparisonSection variant="home" contactPhone={contactPhone} />
        </div>
      </main>

      {/* 11. V2 STOREFRONT FOOTER */}
      <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 520px' }}>
        <StoreFooter
          categories={categories}
          onTrackOrderClick={() => setIsTrackModalOpen(true)}
          contactPhone={contactPhone}
          contactEmail={contactEmail}
          deliveryModes={storeSettings?.deliveryModes}
          pickupHubs={storeSettings?.pickupHubs}
        />
      </div>

      {/* CART DRAWER */}
      {isCartOpen && (
        <CartDrawer
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          items={cart as any}
          subtotal={cartSubtotal}
          gstTotal={0}
          grandTotal={cartGrandTotal}
          onUpdateQuantity={updateCartQty}
          onRemove={removeFromCart}
          onCheckout={handleInitiateCheckout}
          deliveryModes={storeSettings?.deliveryModes && storeSettings.deliveryModes.length > 0 ? storeSettings.deliveryModes : DEFAULT_DELIVERY_MODES}
          selectedDeliveryMode={selectedDeliveryMode}
          onSelectDeliveryMode={setSelectedDeliveryMode}
        />
      )}

      {/* WISHLIST DRAWER */}
      {isWishlistOpen && (
        <WishlistDrawer
          isOpen={isWishlistOpen}
          onClose={() => setIsWishlistOpen(false)}
          items={wishlist}
          cartProductIds={cart.map((it) => it.product._id)}
          onRemoveFromWishlist={handleRemoveFromWishlist}
          onClearWishlist={handleClearWishlist}
          onAddToCart={(prod, variant) => {
            addToCart(prod, variant, 1);
          }}
          onProductClick={(prod) => {
            handleOpenProductModal(prod);
            setIsWishlistOpen(false);
          }}
        />
      )}

      {/* QUICK VIEW PRODUCT DETAIL MODAL (WITH DYNAMIC VARIANT PICKER & QUANTITY) */}
      {Boolean(selectedProduct) && (
        <ProductQuickViewModal
          isOpen={Boolean(selectedProduct)}
          onClose={() => setSelectedProduct(null)}
          product={selectedProduct}
          isWishlisted={selectedProduct ? wishlist.some((w) => w._id === selectedProduct._id) : false}
          onToggleWishlist={handleToggleWishlist}
          onAddToCart={(prod, v, qty) => addToCart(prod, v, qty || 1)}
        />
      )}

      {/* ORDER TRACKING MODAL */}
      {isTrackModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto border border-gray-200 shadow-2xl p-6 sm:p-8 relative">
            <button
              onClick={() => {
                setIsTrackModalOpen(false);
                setTrackedOrders([]);
                setTrackSearched(false);
                setTrackQuery('');
              }}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 text-gray-500"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-5">
              <div>
                <p className="text-xl font-bold tracking-tight text-[#0B3B24]">Track Your Order</p>
                <p className="text-xs text-gray-500 mt-1 font-normal">
                  Enter your order number (e.g. ORD-1001) or phone number to check live status.
                </p>
              </div>

              <form onSubmit={handleSearchTracking} className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="e.g. ORD-1001 or +1 510..."
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:border-[#0B3B24] font-normal"
                />
                <button
                  type="submit"
                  disabled={isSearchingOrders}
                  className="px-5 py-2.5 rounded-xl bg-[#0B3B24] text-white font-medium text-xs transition-colors shrink-0 flex items-center gap-1.5"
                >
                  {isSearchingOrders ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Track'}
                </button>
              </form>

              {trackSearched && trackedOrders.length === 0 && (
                <div className="py-8 text-center text-xs text-gray-500 font-normal">
                  No active orders found matching your search.
                </div>
              )}

              {trackedOrders.length > 0 && (
                <div className="space-y-3 pt-2">
                  {trackedOrders.map((ord) => (
                    <div
                      key={ord._id}
                      className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-2 text-xs"
                    >
                      <div className="flex justify-between items-center font-semibold">
                        <span>{ord.orderId}</span>
                        <span className="text-[#0B3B24]">{ord.status}</span>
                      </div>
                      <div className="text-gray-600 font-normal">
                        Total Amount: <strong className="font-semibold">{formatCurrency(ord.totalAmount)}</strong>
                      </div>
                      {ord.deliveryDate && (
                        <div className="text-emerald-800 font-semibold flex items-center gap-1 pt-0.5">
                          <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span>Delivery Date: {ord.deliveryDate}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CHECKOUT MODAL (US DOLLAR ECOMMERCE) */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] border border-gray-200 shadow-2xl overflow-y-auto p-6 sm:p-8 relative">
            <button
              onClick={() => setIsCheckoutOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 text-gray-500"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-5">
              <div>
                <p className="text-2xl font-bold tracking-tight text-[#0B3B24]">Checkout</p>
                <p className="text-xs text-gray-500 mt-1 font-normal">
                  Deliver fresh Indian flowers to your doorstep in the United States.
                </p>
              </div>

              {customer && (
                <div className="p-3 bg-emerald-50/80 border border-emerald-200/90 rounded-xl flex items-start gap-2.5 text-xs text-[#0B3B24]">
                  <CheckCircle2 className="w-4 h-4 text-[#0B3B24] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block text-emerald-950">
                      Logged in as {customer.name} ({customer.email})
                    </span>
                    <span className="text-gray-600">
                      US delivery address pre-filled from your account. You can edit any details below for this shipment.
                    </span>
                  </div>
                </div>
              )}

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-normal">
                  {formError}
                </div>
              )}

              {!customer ? (
                <div className="p-6 text-center space-y-4 bg-stone-50 rounded-2xl border border-stone-200">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#0B3B24] flex items-center justify-center mx-auto">
                    <Lock className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-base font-bold text-gray-900">Sign In Required to Checkout</p>
                    <p className="text-xs text-gray-600 max-w-sm mx-auto leading-relaxed font-normal">
                      Only verified accounts can complete flower orders for guaranteed cold-chain arrival. Your shopping cart items are securely saved.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCheckoutOpen(false);
                        router.push('/login?redirect=checkout');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#0B3B24] hover:bg-[#134633] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm cursor-pointer"
                    >
                      Sign In to Checkout
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCheckoutOpen(false);
                        router.push('/register?redirect=checkout');
                      }}
                      className="px-5 py-2.5 rounded-xl border border-stone-300 hover:border-stone-400 bg-white text-stone-700 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Create Account
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handlePlaceOrder} className="space-y-3.5">
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">
                    Full Name *
                  </label>
                  <input
                    id="checkout-customerName"
                    type="text"
                    required
                    placeholder="e.g. Priya Sharma"
                    value={checkoutForm.customerName}
                    onChange={(e) => {
                      setCheckoutForm({ ...checkoutForm, customerName: e.target.value });
                      if (fieldErrors.customerName) {
                        setFieldErrors((prev) => ({ ...prev, customerName: '' }));
                      }
                    }}
                    className={`w-full px-3.5 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none font-normal transition-colors ${fieldErrors.customerName
                        ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                        : 'border-gray-200 focus:border-[#0B3B24]'
                      }`}
                  />
                  {fieldErrors.customerName && (
                    <p className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      {fieldErrors.customerName}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-gray-700 block mb-1">
                      Phone Number *
                    </label>
                    <input
                      id="checkout-customerPhone"
                      type="tel"
                      required
                      placeholder="+1 (510) 555-0123"
                      value={checkoutForm.customerPhone}
                      onChange={(e) => {
                        setCheckoutForm({ ...checkoutForm, customerPhone: e.target.value });
                        if (fieldErrors.customerPhone) {
                          setFieldErrors((prev) => ({ ...prev, customerPhone: '' }));
                        }
                      }}
                      className={`w-full px-3.5 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none font-normal transition-colors ${fieldErrors.customerPhone
                          ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                          : 'border-gray-200 focus:border-[#0B3B24]'
                        }`}
                    />
                    {fieldErrors.customerPhone && (
                      <p className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        {fieldErrors.customerPhone}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-700 block mb-1">
                      Email Address *
                    </label>
                    <input
                      id="checkout-customerEmail"
                      type="email"
                      required
                      placeholder="priya@example.com"
                      value={checkoutForm.customerEmail}
                      onChange={(e) => {
                        setCheckoutForm({ ...checkoutForm, customerEmail: e.target.value });
                        if (fieldErrors.customerEmail) {
                          setFieldErrors((prev) => ({ ...prev, customerEmail: '' }));
                        }
                      }}
                      className={`w-full px-3.5 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none font-normal transition-colors ${fieldErrors.customerEmail
                          ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                          : 'border-gray-200 focus:border-[#0B3B24]'
                        }`}
                    />
                    {fieldErrors.customerEmail && (
                      <p className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        {fieldErrors.customerEmail}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">
                    Street Address *
                  </label>
                  <input
                    id="checkout-streetAddress"
                    type="text"
                    required
                    placeholder="e.g. 123 Mission Blvd"
                    value={checkoutForm.streetAddress}
                    onChange={(e) => {
                      setCheckoutForm({ ...checkoutForm, streetAddress: e.target.value });
                      if (fieldErrors.streetAddress) {
                        setFieldErrors((prev) => ({ ...prev, streetAddress: '' }));
                      }
                    }}
                    className={`w-full px-3.5 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none font-normal transition-colors ${fieldErrors.streetAddress
                        ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                        : 'border-gray-200 focus:border-[#0B3B24]'
                      }`}
                  />
                  {fieldErrors.streetAddress && (
                    <p className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      {fieldErrors.streetAddress}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">
                    Apartment, Suite, Unit (Optional)
                  </label>
                  <input
                    id="checkout-aptSuite"
                    type="text"
                    placeholder="Apt 4B, Suite 200, etc."
                    value={checkoutForm.aptSuite}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, aptSuite: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-gray-200 text-xs sm:text-sm focus:outline-none focus:border-[#0B3B24] font-normal"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-gray-700 block mb-1">
                      City *
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      required
                      placeholder="e.g. Fremont"
                      value={checkoutForm.city}
                      onChange={(e) => {
                        setCheckoutForm({ ...checkoutForm, city: e.target.value });
                        if (fieldErrors.city) {
                          setFieldErrors((prev) => ({ ...prev, city: '' }));
                        }
                      }}
                      className={`w-full px-3.5 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none font-normal transition-colors ${fieldErrors.city
                          ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                          : 'border-gray-200 focus:border-[#0B3B24]'
                        }`}
                    />
                    {fieldErrors.city && (
                      <p className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        {fieldErrors.city}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-700 block mb-1">
                      State *
                    </label>
                    <select
                      id="checkout-state"
                      required
                      value={checkoutForm.state}
                      onChange={(e) => {
                        const newState = e.target.value;
                        setCheckoutForm({ ...checkoutForm, state: newState });
                        if (fieldErrors.state) {
                          setFieldErrors((prev) => ({ ...prev, state: '' }));
                        }
                        if (checkoutForm.zipCode && checkoutForm.zipCode.trim().length >= 5) {
                          const check = validateZipForState(checkoutForm.zipCode, newState);
                          if (!check.isValid) {
                            setFieldErrors((prev) => ({ ...prev, zipCode: check.error || 'Invalid ZIP code for selected state' }));
                            if (check.suggestedState && check.detectedStateName) {
                              setZipStateSuggestion({ code: check.suggestedState, name: check.detectedStateName });
                            } else {
                              setZipStateSuggestion(null);
                            }
                          } else {
                            setFieldErrors((prev) => ({ ...prev, zipCode: '' }));
                            setZipStateSuggestion(null);
                          }
                        }
                      }}
                      className={`w-full px-3.5 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none font-normal bg-white transition-colors ${fieldErrors.state
                          ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                          : 'border-gray-200 focus:border-[#0B3B24]'
                        }`}
                    >
                      {Object.entries(US_STATES).map(([code, name]) => (
                        <option key={code} value={code}>
                          {code} — {name}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.state && (
                      <p className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        {fieldErrors.state}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-gray-700 block mb-1">
                      ZIP Code *
                    </label>
                    <input
                      id="checkout-zipCode"
                      type="text"
                      required
                      maxLength={10}
                      placeholder="e.g. 94538"
                      value={checkoutForm.zipCode}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCheckoutForm({ ...checkoutForm, zipCode: val });
                        const clean = val.trim();
                        const digits = clean.replace(/\D/g, '');

                        if (!clean) {
                          setFieldErrors((prev) => ({ ...prev, zipCode: '' }));
                          setZipStateSuggestion(null);
                          return;
                        }

                        // Immediate validation when 5 or more characters entered
                        if (digits.length >= 5) {
                          const check = validateZipForState(clean, checkoutForm.state);
                          if (!check.isValid) {
                            setFieldErrors((prev) => ({ ...prev, zipCode: check.error || 'Please enter a valid 5-digit US ZIP code.' }));
                            if (check.suggestedState && check.detectedStateName) {
                              setZipStateSuggestion({ code: check.suggestedState, name: check.detectedStateName });
                            } else {
                              setZipStateSuggestion(null);
                            }
                          } else {
                            setFieldErrors((prev) => ({ ...prev, zipCode: '' }));
                            setZipStateSuggestion(null);
                          }
                        } else {
                          // While typing digits 1-4, clear error to avoid interrupting input
                          if (fieldErrors.zipCode) {
                            setFieldErrors((prev) => ({ ...prev, zipCode: '' }));
                          }
                          setZipStateSuggestion(null);
                        }
                      }}
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val) {
                          const check = validateZipForState(val, checkoutForm.state);
                          if (!check.isValid) {
                            setFieldErrors((prev) => ({ ...prev, zipCode: check.error || 'Please enter a valid 5-digit US ZIP code.' }));
                            if (check.suggestedState && check.detectedStateName) {
                              setZipStateSuggestion({ code: check.suggestedState, name: check.detectedStateName });
                            }
                          }
                        }
                      }}
                      className={`w-full px-3.5 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none font-normal transition-colors ${fieldErrors.zipCode
                          ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                          : 'border-gray-200 focus:border-[#0B3B24]'
                        }`}
                    />
                    {fieldErrors.zipCode && (
                      <div className="mt-1.5 space-y-1.5">
                        <p className="text-[11px] text-rose-600 font-medium flex items-start gap-1 leading-snug">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                          <span>{fieldErrors.zipCode}</span>
                        </p>
                        {zipStateSuggestion && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetCode = zipStateSuggestion.code;
                              setCheckoutForm((prev) => ({ ...prev, state: targetCode }));
                              setZipStateSuggestion(null);
                              setFieldErrors((prev) => ({ ...prev, zipCode: '' }));
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-md transition-colors cursor-pointer shadow-2xs"
                          >
                            <span>Switch state to {zipStateSuggestion.name} ({zipStateSuggestion.code})</span>
                            <ArrowRight className="w-3 h-3 text-emerald-700" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-700 block mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      disabled
                      value="United States (US)"
                      className="w-full px-3.5 py-2 rounded-lg border border-gray-200 text-xs sm:text-sm bg-gray-50 text-gray-600 font-normal cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* REQUESTED EVENT / PREFERRED DELIVERY DATE */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#F4F8F4] to-[#FAF6F0] border border-emerald-200/80 space-y-3 shadow-2xs">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#0B3B24] text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      <Calendar className="w-4 h-4 text-emerald-100" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <label htmlFor="checkout-deliveryDate" className="text-xs font-bold text-[#0B3B24] uppercase tracking-wider block">
                          {selectedDeliveryMode?.type === 'pickup'
                            ? 'Event / Scheduled Pickup Date *'
                            : 'Event / Preferred Delivery Date *'}
                        </label>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold tracking-wider uppercase border border-emerald-200/60">
                          🌿 USA Cold-Chain
                        </span>
                      </div>
                      <p className="text-[11.5px] text-stone-600 font-normal leading-relaxed mt-0.5">
                        All fresh Indian floral garlands and loose blossoms are harvested &amp; dispatched via refrigerated express to arrive fresh for your event date.
                      </p>
                    </div>
                  </div>

                  <div>
                    <input
                      id="checkout-deliveryDate"
                      type="date"
                      required
                      min={getMinDeliveryDateString(MIN_DELIVERY_LEAD_DAYS)}
                      value={checkoutForm.deliveryDate}
                      onChange={(e) => {
                        const chosen = e.target.value;
                        const minDate = getMinDeliveryDateString(MIN_DELIVERY_LEAD_DAYS);
                        if (chosen && chosen < minDate) {
                          setCheckoutForm({ ...checkoutForm, deliveryDate: '' });
                          setFieldErrors((prev) => ({
                            ...prev,
                            deliveryDate: `Orders require a minimum ${MIN_DELIVERY_LEAD_DAYS}-day advance notice for floral harvesting and cold-chain air dispatch. Earliest available date is ${formatReadableDate(minDate)}.`,
                          }));
                          return;
                        }
                        setCheckoutForm({ ...checkoutForm, deliveryDate: chosen });
                        if (fieldErrors.deliveryDate) {
                          setFieldErrors((prev) => ({ ...prev, deliveryDate: '' }));
                        }
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all bg-white cursor-pointer focus:outline-none ${
                        fieldErrors.deliveryDate
                          ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                          : 'border-stone-300 text-stone-900 focus:border-[#0B3B24] focus:ring-2 focus:ring-[#0B3B24]/15'
                      }`}
                    />
                    <p className="text-[11px] text-stone-500 font-medium mt-1">
                      Earliest available delivery date: <span className="font-bold text-[#0B3B24]">{formatReadableDate(getMinDeliveryDateString(MIN_DELIVERY_LEAD_DAYS))}</span> ({MIN_DELIVERY_LEAD_DAYS}-day cold-chain lead time)
                    </p>
                    {fieldErrors.deliveryDate && (
                      <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                        <span>{fieldErrors.deliveryDate}</span>
                      </p>
                    )}
                  </div>

                  {/* 10-DAY DELIVERY NOTICE & MANDATORY CONFIRMATION CHECKBOX */}
                  <div className="pt-2.5 border-t border-emerald-200/70 space-y-2.5">
                    <div className="flex items-start gap-2.5 text-stone-700 bg-amber-50/80 p-3 rounded-xl border border-amber-200/80">
                      <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div className="text-[11.5px] leading-relaxed text-amber-950">
                        <strong className="text-amber-900 font-bold block uppercase tracking-wider text-[10.5px]">
                          10-Day Advance Delivery Notice
                        </strong>
                        All fresh Indian floral garlands and loose puja blossoms are handcrafted to order and transported via priority cold-chain air cargo (FedEx / Southwest). A minimum 10-day preparation and dispatch timeframe is required for all orders. Earliest selectable delivery date is <strong>{formatReadableDate(getMinDeliveryDateString(MIN_DELIVERY_LEAD_DAYS))}</strong>.
                      </div>
                    </div>

                    <label
                      htmlFor="checkout-acknowledgedDeliveryTimeframe"
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none transition-all ${
                        fieldErrors.acknowledgedDeliveryTimeframe
                          ? 'border-rose-400 bg-rose-50/50 text-rose-950 ring-1 ring-rose-400'
                          : checkoutForm.acknowledgedDeliveryTimeframe
                          ? 'border-emerald-400 bg-emerald-100/60 text-[#0B3B24]'
                          : 'border-stone-200 bg-white hover:bg-stone-50 text-stone-800'
                      }`}
                    >
                      <input
                        id="checkout-acknowledgedDeliveryTimeframe"
                        type="checkbox"
                        required
                        checked={checkoutForm.acknowledgedDeliveryTimeframe}
                        onChange={(e) => {
                          setCheckoutForm({
                            ...checkoutForm,
                            acknowledgedDeliveryTimeframe: e.target.checked,
                          });
                          if (fieldErrors.acknowledgedDeliveryTimeframe) {
                            setFieldErrors((prev) => ({ ...prev, acknowledgedDeliveryTimeframe: '' }));
                          }
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#0B3B24] focus:ring-[#0B3B24] accent-[#0B3B24] cursor-pointer shrink-0"
                      />
                      <span className="text-xs font-semibold leading-snug">
                        I confirm that I have reviewed and acknowledge that my order requires at least 10-day advance preparation &amp; cold-chain delivery. *
                      </span>
                    </label>

                    {fieldErrors.acknowledgedDeliveryTimeframe && (
                      <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                        <span>{fieldErrors.acknowledgedDeliveryTimeframe}</span>
                      </p>
                    )}
                  </div>
                </div>


                {/* CUSTOMER LOYALTY REWARDS & POINTS REDEMPTION */}
                {customer && loyaltyConfig?.enabled !== false && (
                  <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50/90 via-orange-50/50 to-yellow-50/40 border border-amber-200/90 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs">
                          <Gift className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#0B3B24] uppercase tracking-wider">
                            Customer Loyalty Rewards
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Your balance: <strong className="text-amber-800 font-bold inline-flex items-center gap-1"><Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" /> {customer.pointsBalance || 0} pts</strong>
                            {customer.pointsBalance ? ` (≈ ${formatCurrency((customer.pointsBalance || 0) / (loyaltyConfig?.pointsPerDollar || 10))} value)` : ''}
                          </p>
                        </div>
                      </div>

                      {estimatedPointsEarned > 0 && (
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-full border border-emerald-200 shrink-0 inline-flex items-center gap-1">
                          <Coins className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>+{estimatedPointsEarned} pts on this order</span>
                        </span>
                      )}
                    </div>

                    {/* Redemption Controls */}
                    {loyaltyConfig?.redemptionEnabled !== false && (customer.pointsBalance || 0) > 0 ? (
                      <div className="pt-2 border-t border-amber-200/60 space-y-2">
                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isApplyingPoints}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setIsApplyingPoints(checked);
                              if (checked && redeemPoints === 0) {
                                const ptsPerDollar = loyaltyConfig?.pointsPerDollar || 10;
                                const maxOrderPts = Math.floor(cartSubtotal * ptsPerDollar);
                                const available = customer.pointsBalance || 0;
                                const defaultPts = Math.min(available, maxOrderPts);
                                setRedeemPoints(defaultPts);
                              }
                            }}
                            className="mt-0.5 w-4 h-4 rounded text-amber-600 focus:ring-amber-500 accent-amber-600 cursor-pointer"
                          />
                          <div className="text-xs">
                            <span className="font-bold text-[#0B3B24]">
                              Redeem Loyalty Points for an instant discount
                            </span>
                            <p className="text-[11px] text-[#64748B]">
                              Apply your points towards this order ({loyaltyConfig?.pointsPerDollar || 10} pts = $1.00 USD).
                            </p>
                          </div>
                        </label>

                        {isApplyingPoints && (
                          <div className="pl-6 pt-1 space-y-2">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={loyaltyConfig?.minPointsToRedeem || 1}
                                max={customer.pointsBalance || 0}
                                step="1"
                                value={redeemPoints || ''}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                  const max = customer.pointsBalance || 0;
                                  setRedeemPoints(Math.min(val, max));
                                }}
                                className="w-28 px-3 py-1.5 rounded-lg border border-amber-300 text-xs font-bold text-amber-900 focus:outline-none focus:border-amber-500 bg-white"
                                placeholder="Points"
                              />
                              <span className="text-xs text-[#64748B]">pts</span>

                              <button
                                type="button"
                                onClick={() => {
                                  const ptsPerDollar = loyaltyConfig?.pointsPerDollar || 10;
                                  const maxOrderPts = Math.floor(cartSubtotal * ptsPerDollar);
                                  const maxAllowed = Math.min(customer.pointsBalance || 0, maxOrderPts);
                                  setRedeemPoints(maxAllowed);
                                }}
                                className="text-[11px] font-bold text-amber-700 hover:text-amber-800 underline ml-2 cursor-pointer"
                              >
                                Use Max Points
                              </button>
                            </div>

                            {effectivePointsDiscount > 0 && (
                              <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                Instant discount applied: -{formatCurrency(effectivePointsDiscount)}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#64748B] pt-1">
                        {loyaltyConfig?.redemptionEnabled === false
                          ? 'Points redemption is currently disabled by store administration.'
                          : `Earn reward points on every order! (${loyaltyConfig?.pointsEarned || 10} pts for every $${loyaltyConfig?.spendAmount || 100} spent)`}
                      </div>
                    )}
                  </div>
                )}

                                {/* DYNAMIC DELIVERY MODES SELECTION (CONFIGURED IN ADMIN SETTINGS) */}
                <div className="pt-2 border-t border-gray-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-gray-800 tracking-wide uppercase flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#0B3B24]" />
                      <span>Delivery Mode / Shipment *</span>
                    </label>
                    {selectedDeliveryMode && (
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
                        {selectedDeliveryMode.id === 'fedex-shipping'
                          ? hasZipEntered && (fedexShippingQuote?.recommendedRate || fedexFetchFailed)
                            ? formatCurrency(deliveryFee)
                            : 'Calculated by ZIP'
                          : selectedDeliveryMode.price > 0
                          ? formatCurrency(selectedDeliveryMode.price)
                          : 'Local Pickup'}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {((storeSettings?.deliveryModes && storeSettings.deliveryModes.length > 0)
                      ? storeSettings.deliveryModes
                      : DEFAULT_DELIVERY_MODES
                    )
                      .filter((m: any) => m.active !== false)
                      .map((mode: any) => {
                        const isSelected = selectedDeliveryMode?.id === mode.id;
                        const isPickup = mode.type === 'pickup';
                        const isFedExMode = mode.id === 'fedex-shipping';

                        return (
                          <label
                            key={mode.id}
                            onClick={() => setSelectedDeliveryMode(mode)}
                            className={`block p-3 rounded-xl border cursor-pointer transition-all ${
                              isSelected
                                ? 'border-[#0B3B24] bg-emerald-50/40 ring-1 ring-[#0B3B24]'
                                : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                type="radio"
                                name="checkoutDeliveryMode"
                                checked={isSelected}
                                onChange={() => setSelectedDeliveryMode(mode)}
                                className="mt-0.5 w-4 h-4 text-[#0B3B24] focus:ring-[#0B3B24] accent-[#0B3B24] cursor-pointer"
                              />

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-gray-900 truncate flex items-center gap-1.5">
                                    {isPickup ? (
                                      <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    ) : mode.name.toLowerCase().includes('air') || mode.name.toLowerCase().includes('south') ? (
                                      <Plane className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                    ) : (
                                      <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    )}
                                    <span className="truncate">{mode.name}</span>
                                  </span>
                                  <span className="text-xs font-bold text-[#0B3B24] shrink-0 tabular-nums">
                                    {isFedExMode ? (
                                      hasZipEntered && fedexShippingQuote?.recommendedRate ? (
                                        formatCurrency(fedexShippingQuote.recommendedRate.amount)
                                      ) : hasZipEntered && fedexFetchFailed ? (
                                        formatCurrency(mode.price > 0 ? mode.price : 48.0)
                                      ) : (
                                        <span className="text-[11px] font-bold text-purple-800 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                                          Enter ZIP to calculate
                                        </span>
                                      )
                                    ) : mode.price > 0 ? (
                                      formatCurrency(mode.price)
                                    ) : (
                                      '$0.00'
                                    )}
                                  </span>
                                </div>

                                {mode.description && (
                                  <p className={`text-[11px] mt-0.5 line-clamp-2 leading-relaxed ${
                                    isPickup ? 'text-amber-700 font-medium' : 'text-gray-500'
                                  }`}>
                                    {mode.description}
                                  </p>
                                )}

                                {isFedExMode && (
                                  <div className="mt-1">
                                    {hasZipEntered && fedexShippingQuote?.destination?.zoneName ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-800 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                                        📍 Location Rated: {fedexShippingQuote.destination.zoneName}
                                      </span>
                                    ) : hasZipEntered && fedexFetchFailed ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                        ⚠️ Standard flat rate applied (carrier server fallback)
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-purple-700 bg-purple-50/70 px-2 py-0.5 rounded-md border border-purple-100">
                                        📍 Enter destination ZIP code below to calculate live delivery fee
                                      </span>
                                    )}
                                  </div>
                                )}

                                {isPickup && mode.pickupLocation && (
                                  <p className="text-[10px] text-stone-500 font-normal mt-0.5">
                                    Pickup Hub: {mode.pickupLocation}
                                  </p>
                                )}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                  </div>

                  {selectedDeliveryMode?.id === 'fedex-shipping' && (
                    <div className="p-2.5 rounded-xl bg-purple-50/80 border border-purple-200 text-[11px] text-purple-950 flex items-start gap-2">
                      <Truck className="w-4 h-4 text-purple-700 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-semibold block">FedEx Priority Direct Doorstep Delivery</strong>
                        <span>
                          {hasZipEntered && fedexShippingQuote?.destination?.zoneName ? (
                            `Packed fresh in insulated thermal cartons with cold ice packs from Fontana, CA. Accurate location-based rate of ${formatCurrency(deliveryFee)} applied for ${fedexShippingQuote.destination.zoneName}.`
                          ) : hasZipEntered && fedexFetchFailed ? (
                            `Packed fresh in insulated thermal cartons with cold ice packs from Fontana, CA. Standard flat shipping fee of ${formatCurrency(deliveryFee)} applied.`
                          ) : (
                            `Packed fresh in insulated thermal cartons with cold ice packs from Fontana, CA. Enter your destination ZIP code below to calculate your dynamic carrier delivery fee.`
                          )}
                        </span>
                      </div>
                    </div>
                  )}

                  {selectedDeliveryMode?.type === 'pickup' && (
                    <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-semibold block">In-Person Regional Collection Selected</strong>
                        <span>Your fresh blooms will be prepared for collection at {selectedDeliveryMode.pickupLocation || selectedDeliveryMode.name}. A few dollars are applicable during local pickup.</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* REAL BACKEND PAYMENT OPTIONS (SOURCED DIRECTLY FROM DATABASE SETTINGS) */}
                <div className="pt-2 border-t border-gray-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-gray-800 tracking-wide uppercase">
                      Payment Method *
                    </label>
                    <span className="text-[11px] text-emerald-800 font-medium bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-emerald-700" /> SSL Protected
                    </span>
                  </div>

                  {!isCodActive && !isDigitalPaymentActive ? (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-normal">
                      Online checkout is temporarily paused by the store administration. Please contact support.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {/* Stripe Hosted Checkout — Credit / Debit Cards, Apple Pay, Google Pay */}
                      {isStripeActive && (
                        <label
                          className={`block p-3.5 rounded-xl border cursor-pointer transition-all ${checkoutForm.paymentMethod === 'Stripe'
                              ? 'border-[#0B3B24] bg-emerald-50/40 ring-1 ring-[#0B3B24]'
                              : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <input
                                type="radio"
                                name="paymentMethod"
                                value="Stripe"
                                checked={checkoutForm.paymentMethod === 'Stripe'}
                                onChange={() => setCheckoutForm({ ...checkoutForm, paymentMethod: 'Stripe' })}
                                className="w-4 h-4 text-[#0B3B24] focus:ring-[#0B3B24] accent-[#0B3B24]"
                              />
                              <div>
                                <div className="text-xs sm:text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                                  <CreditCard className="w-4 h-4 text-[#0B3B24]" />
                                  Credit / Debit Card, Apple Pay & Google Pay
                                </div>
                                <p className="text-[11px] text-gray-500 mt-0.5 font-normal">
                                  Pay securely with Visa, Mastercard, AMEX, Discover, Apple Pay & Google Pay in USD.
                                </p>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                              Active
                            </span>
                          </div>
                        </label>
                      )}

                      {/* Razorpay Online Payment — US Credit/Debit Cards, NetBanking */}
                      {isRazorpayActive && (
                        <label
                          className={`block p-3.5 rounded-xl border cursor-pointer transition-all ${checkoutForm.paymentMethod === 'Razorpay'
                              ? 'border-[#0B3B24] bg-emerald-50/40 ring-1 ring-[#0B3B24]'
                              : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <input
                                type="radio"
                                name="paymentMethod"
                                value="Razorpay"
                                checked={checkoutForm.paymentMethod === 'Razorpay'}
                                onChange={() => setCheckoutForm({ ...checkoutForm, paymentMethod: 'Razorpay' })}
                                className="w-4 h-4 text-[#0B3B24] focus:ring-[#0B3B24] accent-[#0B3B24]"
                              />
                              <div>
                                <div className="text-xs sm:text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                                  <CreditCard className="w-4 h-4 text-[#0B3B24]" />
                                  Credit or Debit Card (Secure Checkout)
                                </div>
                                <p className="text-[11px] text-gray-500 mt-0.5 font-normal">
                                  Pay securely with US Credit Cards, Debit Cards, and NetBanking in USD.
                                </p>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                              Active
                            </span>
                          </div>
                        </label>
                      )}

                      {/* Cash on Delivery (COD) — Real Backend Option */}
                      {isCodActive && (
                        <label
                          className={`block p-3.5 rounded-xl border cursor-pointer transition-all ${checkoutForm.paymentMethod === 'COD'
                              ? 'border-[#0B3B24] bg-emerald-50/40 ring-1 ring-[#0B3B24]'
                              : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <input
                                type="radio"
                                name="paymentMethod"
                                value="COD"
                                checked={checkoutForm.paymentMethod === 'COD'}
                                onChange={() => setCheckoutForm({ ...checkoutForm, paymentMethod: 'COD' })}
                                className="w-4 h-4 text-[#0B3B24] focus:ring-[#0B3B24] accent-[#0B3B24]"
                              />
                              <div>
                                <div className="text-xs sm:text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                                  <DollarSign className="w-4 h-4 text-[#0B3B24]" />
                                  Cash on Delivery (COD)
                                </div>
                                <p className="text-[11px] text-gray-500 mt-0.5 font-normal">
                                  Allows customers to pay in cash upon receiving their order package at their address.
                                </p>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                              Active
                            </span>
                          </div>
                        </label>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-gray-100 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-gray-600 font-normal">
                    <span>Subtotal:</span>
                    <span className="tabular-nums font-medium text-gray-900">{formatCurrency(cartSubtotal)}</span>
                  </div>
                  {selectedDeliveryMode && (
                    <div className="flex justify-between items-center text-gray-600 font-normal">
                      <span className="truncate pr-2">
                        Shipment ({selectedDeliveryMode.name}):
                      </span>
                      <span className="tabular-nums font-semibold text-emerald-800 shrink-0">
                        {isFedEx && !hasZipEntered ? (
                          <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                            Enter ZIP below
                          </span>
                        ) : deliveryFee > 0 ? (
                          formatCurrency(deliveryFee)
                        ) : (
                          '$0.00 (Pay at Pickup)'
                        )}
                      </span>
                    </div>
                  )}
                  {effectivePointsDiscount > 0 && (
                    <div className="flex justify-between items-center text-purple-700 font-semibold bg-purple-50 px-2.5 py-1.5 rounded-xl border border-purple-100">
                      <span className="flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-purple-600" />
                        <span>Loyalty Points Discount ({redeemPoints} pts):</span>
                      </span>
                      <span className="tabular-nums">-{formatCurrency(effectivePointsDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-gray-600 font-normal">
                    <span>
                      Estimated Sales Tax{checkoutTaxResult?.effectiveRate ? ` (${(checkoutTaxResult.effectiveRate * 100).toFixed(1)}%)` : ''}:
                    </span>
                    <span className="tabular-nums font-medium text-gray-900">
                      {calculatingTax ? 'Calculating...' : formatCurrency(checkoutTaxAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-1.5 border-t border-gray-100">
                    <span className="text-gray-700 font-semibold">Order Total (USD):</span>
                    <span className="text-lg font-bold text-[#0B3B24] tabular-nums">{formatCurrency(cartGrandTotal)}</span>
                  </div>
                  {isFedEx && !hasZipEntered && (
                    <p className="text-[10px] text-purple-700 font-medium text-right mt-0.5">
                      + FedEx delivery fee will calculate and add once your destination ZIP is entered
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submittingOrder || (!isCodActive && !isDigitalPaymentActive)}
                  className="w-full py-3 rounded-xl bg-[#0B3B24] hover:bg-[#134633] text-white font-medium text-xs uppercase tracking-wider transition-colors shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {submittingOrder
                    ? 'Processing...'
                    : checkoutForm.paymentMethod === 'Stripe' || checkoutForm.paymentMethod === 'Razorpay'
                      ? `Pay with Card — ${formatCurrency(cartGrandTotal)}`
                      : `Place Order — ${formatCurrency(cartGrandTotal)}`}
                </button>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-gray-500 pt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  <span>256-Bit SSL Encrypted & Protected US Checkout</span>
                </div>
              </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ORDER SUCCESS MODAL */}
      {orderSuccess && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-8 text-center space-y-4 shadow-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#0B3B24] flex items-center justify-center mx-auto border border-emerald-100">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <p className="text-2xl font-bold tracking-tight text-gray-900">
              Order Confirmed!
            </p>
            <p className="text-xs text-gray-600 font-normal">
              Thank you, <strong className="font-semibold">{orderSuccess.customerName}</strong>! Your order{' '}
              <strong className="text-[#0B3B24] font-semibold">{orderSuccess.orderId}</strong> has been received and is being prepared with fresh blossoms.
            </p>

            <div className="p-3.5 rounded-xl bg-gray-50 text-xs text-gray-700 text-left space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Order Total:</span>
                <strong className="font-semibold text-gray-900">{formatCurrency(orderSuccess.totalAmount)}</strong>
              </div>
              {orderSuccess.deliveryDate && (
                <div className="flex justify-between items-center text-[11px] bg-emerald-50/80 p-2 rounded-lg border border-emerald-200/80 text-emerald-900 font-semibold">
                  <span className="flex items-center gap-1 text-emerald-800">
                    <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Requested Delivery Date:</span>
                  </span>
                  <span>{orderSuccess.deliveryDate}</span>
                </div>
              )}
              {orderSuccess.deliveryMode && (
                <div className="flex justify-between items-center text-[11px] bg-stone-100 p-2 rounded-lg border border-stone-200">
                  <span className="text-gray-600 font-medium flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-[#0B3B24]" />
                    <span>Delivery Mode:</span>
                  </span>
                  <strong className="font-semibold text-gray-900">{orderSuccess.deliveryMode.name}</strong>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Payment:</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-100">
                  <Check className="w-3 h-3 text-emerald-600" />
                  {orderSuccess.paymentMethod === 'Stripe' || orderSuccess.paymentMethod === 'Razorpay' || orderSuccess.paymentMethod === 'CreditCard'
                    ? 'Paid Online (Card Verified)'
                    : 'Cash on Delivery (COD)'}
                </span>
              </div>
              {orderSuccess.transactionId && (
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-gray-500">
                    Payment Reference ID:
                  </span>
                  <code className="font-mono font-medium text-gray-800">{orderSuccess.transactionId}</code>
                </div>
              )}
              {orderSuccess.pointsEarned > 0 && (
                <div className="flex justify-between items-center text-[11px] bg-emerald-50 text-emerald-800 p-2 rounded-lg border border-emerald-100 font-semibold">
                  <span className="flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    <span>Loyalty Points:</span>
                  </span>
                  <span>+{orderSuccess.pointsEarned} pts (Credited upon delivery)</span>
                </div>
              )}
              {orderSuccess.pointsRedeemed > 0 && (
                <div className="flex justify-between items-center text-[11px] bg-purple-50 text-purple-800 p-2 rounded-lg border border-purple-100 font-semibold">
                  <span>Points Redeemed:</span>
                  <span>{orderSuccess.pointsRedeemed} pts (-{formatCurrency(orderSuccess.pointsDiscount || 0)})</span>
                </div>
              )}
              <div className="flex justify-between items-start pt-1 border-t border-gray-200/60">
                <span className="text-gray-500 shrink-0 mr-2">Deliver to:</span>
                <span className="font-medium text-gray-800 text-right text-[11px]">
                  {orderSuccess.shippingAddress}, {orderSuccess.pincode}
                </span>
              </div>
            </div>

            <button
              onClick={() => setOrderSuccess(null)}
              className="w-full py-2.5 rounded-xl bg-[#0B3B24] hover:bg-[#134633] text-white font-medium text-xs transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      )}

      {/* FLOATING CART BAR (WITH USER PROVIDED FLORAL BASKET ASSET) */}
      <FloatingCartBar
        cartItemCount={cartItemCount}
        cartGrandTotal={cartGrandTotal}
        onOpenCart={() => setIsCartOpen(true)}
        isCartOpen={isCartOpen}
        isCheckoutOpen={isCheckoutOpen}
        isMobileMenuOpen={isMobileNavOpen}
      />
    </div>
  );
}
