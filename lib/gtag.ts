// Google Analytics 4 (GA4) gtag.js Integration Helper
// Measurement ID default and environment-based fallback

export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-SBXHZ889KH';

/**
 * Track route / page changes in single-page apps (SPA)
 */
export const pageview = (url: string, gaId: string = GA_MEASUREMENT_ID) => {
  if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
    (window as any).gtag('config', gaId, {
      page_path: url,
    });
  }
};

/**
 * Track generic custom events
 */
export const event = (action: string, params: Record<string, any> = {}) => {
  if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
    (window as any).gtag('event', action, params);
  }
};

/**
 * Live Google Consent Mode v2 update based on user selections
 */
export const updateConsent = (categories: { analytics: boolean; marketing: boolean }) => {
  if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
    (window as any).gtag('consent', 'update', {
      analytics_storage: categories.analytics ? 'granted' : 'denied',
      ad_storage: categories.marketing ? 'granted' : 'denied',
      ad_user_data: categories.marketing ? 'granted' : 'denied',
      ad_personalization: categories.marketing ? 'granted' : 'denied',
    });
  }
};

export interface GAOrderItem {
  productId: string;
  name: string;
  variantName?: string;
  price: number;
  quantity: number;
}

export interface GAOrderPurchasePayload {
  orderId: string;
  totalAmount: number;
  taxAmount?: number;
  shippingFee?: number;
  items?: GAOrderItem[];
}

/**
 * Standard GA4 Ecommerce Purchase Event
 */
export const trackPurchase = (order: GAOrderPurchasePayload) => {
  if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
    (window as any).gtag('event', 'purchase', {
      transaction_id: order.orderId,
      value: order.totalAmount,
      currency: 'USD',
      tax: order.taxAmount || 0,
      shipping: order.shippingFee || 0,
      items: (order.items || []).map((item, idx) => ({
        item_id: item.productId,
        item_name: item.name,
        item_variant: item.variantName || undefined,
        price: item.price,
        quantity: item.quantity,
        index: idx + 1,
      })),
    });
  }
};
