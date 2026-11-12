export interface IDeliveryMode {
  id: string;
  name: string;
  type: 'shipping' | 'pickup';
  price: number;
  description?: string;
  pickupLocation?: string;
  estimatedDays?: string;
  active: boolean;
  order: number;
}

export const DEFAULT_DELIVERY_MODES: IDeliveryMode[] = [
  {
    id: 'southwest-cargo',
    name: 'South West Airlines Priority Air Cargo',
    type: 'shipping',
    price: 55.0,
    description: 'Dewy fresh cold-chain priority air cargo to nearest Southwest Cargo airport facility.',
    estimatedDays: 'Same-Day / Next-Morning',
    active: true,
    order: 1,
  },
  {
    id: 'fedex-shipping',
    name: 'FedEx Priority Overnight',
    type: 'shipping',
    price: 48.0,
    description: 'Insulated thermal box with ice packs delivered directly to your doorstep.',
    estimatedDays: 'Next-Day Delivery',
    active: true,
    order: 2,
  },
  {
    id: 'pickup-houston',
    name: 'Local pickup (Houston)',
    type: 'pickup',
    price: 0.0,
    description: 'A few dollars are applicable during local pickup.',
    pickupLocation: 'Houston, TX',
    estimatedDays: 'Ready for Pickup',
    active: true,
    order: 3,
  },
  {
    id: 'pickup-tampa',
    name: 'Local pickup (Tampa)',
    type: 'pickup',
    price: 0.0,
    description: 'A few dollars are applicable during local pickup.',
    pickupLocation: 'Tampa, FL',
    estimatedDays: 'Ready for Pickup',
    active: true,
    order: 4,
  },
  {
    id: 'pickup-sacramento',
    name: 'Local pickup (Sacramento)',
    type: 'pickup',
    price: 0.0,
    description: 'A few dollars are applicable during local pickup.',
    pickupLocation: 'Sacramento, CA',
    estimatedDays: 'Ready for Pickup',
    active: true,
    order: 5,
  },
  {
    id: 'pickup-reminderville',
    name: 'Local pickup (Reminderville)',
    type: 'pickup',
    price: 0.0,
    description: 'A few dollars are applicable during local pickup.',
    pickupLocation: 'Reminderville, OH',
    estimatedDays: 'Ready for Pickup',
    active: true,
    order: 6,
  },
  {
    id: 'pickup-ohio',
    name: 'Local pickup (Ohio)',
    type: 'pickup',
    price: 0.0,
    description: 'A few dollars are applicable during local pickup.',
    pickupLocation: 'Ohio Hub, OH',
    estimatedDays: 'Ready for Pickup',
    active: true,
    order: 7,
  },
  {
    id: 'pickup-livermore',
    name: 'Local Pickup Livermore',
    type: 'pickup',
    price: 0.0,
    description: 'A few dollars are applicable during local pickup.',
    pickupLocation: 'Livermore, CA',
    estimatedDays: 'Ready for Pickup',
    active: true,
    order: 8,
  },
  {
    id: 'pickup-inver-grove',
    name: 'Local pickup- Inver Grove Heights, MN-55077',
    type: 'pickup',
    price: 0.0,
    description: 'A few dollars are applicable during local pickup.',
    pickupLocation: 'Inver Grove Heights, MN-55077',
    estimatedDays: 'Ready for Pickup',
    active: true,
    order: 9,
  },
];

export interface IPickupHub {
  id: string;
  title: string;
  address: string;
  hours?: string;
  active: boolean;
  order?: number;
}

export const DEFAULT_PICKUP_HUBS: IPickupHub[] = [
  {
    id: 'hub-main-hq',
    title: 'Main Location (HQ)',
    address: '14922 Bobcat lane, Fontana, CA 92336, USA',
    hours: 'Mon – Sun: 7:00 AM – 8:00 PM PST',
    active: true,
    order: 1,
  },
  {
    id: 'hub-branch-midwest',
    title: 'Branch Location (Midwest)',
    address: '6893 Alverno ln, Inver Grove Heights, MN 55077',
    hours: 'By Appointment / Event Scheduled',
    active: true,
    order: 2,
  },
];

export interface OrderDeliveryModeLike {
  id?: string;
  name?: string;
  type?: string;
  price?: number;
  description?: string;
  pickupLocation?: string;
  estimatedDays?: string;
}

export interface ResolvedOrderDeliveryInfo {
  label: string;
  hasExplicitMode: boolean;
  kind: 'pickup' | 'air' | 'shipping';
  fee: number;
  pickupLocation: string;
  estimatedDays: string;
}

/**
 * Resolves display metadata for an order's delivery mode, handling pickup modes
 * stored with a legacy `type: 'shipping'` flag (e.g. Stripe metadata hydration),
 * legacy `deliveryMethod` strings, and POS counter orders.
 */
export function resolveOrderDeliveryInfo(
  order:
    | {
        orderType?: string;
        deliveryMode?: OrderDeliveryModeLike | null;
        deliveryMethod?: string;
        shippingFee?: number | null;
      }
    | null
    | undefined
): ResolvedOrderDeliveryInfo {
  if (!order) {
    return {
      label: '',
      hasExplicitMode: false,
      kind: 'shipping',
      fee: 0,
      pickupLocation: '',
      estimatedDays: '',
    };
  }

  const rawName = order.deliveryMode?.name?.trim() || '';
  const rawId = order.deliveryMode?.id?.trim() || '';
  const rawType = order.deliveryMode?.type?.trim() || '';
  const fallbackMethod = order.deliveryMethod?.trim() || '';
  const hasExplicitMode = Boolean(
    rawName || rawId || rawType || fallbackMethod || order.orderType === 'POS'
  );

  const label = hasExplicitMode
    ? rawName ||
      fallbackMethod ||
      (rawType
        ? rawType.toLowerCase() === 'pickup'
          ? 'Local Pickup'
          : rawType
        : '') ||
      (order.orderType === 'POS' ? 'POS Counter Pickup' : rawId)
    : '';

  const normalized = `${rawId} ${label} ${rawType}`.toLowerCase();
  const isPickup =
    rawType.toLowerCase() === 'pickup' ||
    normalized.includes('pickup') ||
    (!order.deliveryMode && order.orderType === 'POS');
  const isAir =
    !isPickup &&
    (normalized.includes('cargo') ||
      normalized.includes('southwest') ||
      normalized.includes('air'));

  const fee =
    order.shippingFee !== undefined && order.shippingFee !== null
      ? Math.max(0, Number(order.shippingFee) || 0)
      : Math.max(0, Number(order.deliveryMode?.price) || 0);

  return {
    label,
    hasExplicitMode,
    kind: isPickup ? 'pickup' : isAir ? 'air' : 'shipping',
    fee,
    pickupLocation: order.deliveryMode?.pickupLocation?.trim() || '',
    estimatedDays: order.deliveryMode?.estimatedDays?.trim() || '',
  };
}


