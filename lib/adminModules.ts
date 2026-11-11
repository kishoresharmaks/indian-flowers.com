export type AdminRole = 'admin' | 'staff';

export type StaffAssignableModuleKey =
  | 'products'
  | 'categories'
  | 'orders'
  | 'customOrders'
  | 'customers'
  | 'mail'
  | 'banners'
  | 'subscribers'
  | 'policies'
  | 'cms'
  | 'blogs'
  | 'pos'
  | 'billing'
  | 'reports'
  | 'settings';

export type AdminOnlyModuleKey = 'staff' | 'subscription';

export type AdminModuleKey = StaffAssignableModuleKey | AdminOnlyModuleKey;

export interface AdminModuleMeta {
  key: AdminModuleKey;
  label: string;
  group: string;
  description: string;
  adminOnly?: boolean;
  highPrivilege?: boolean;
  secondaryUnlock?: boolean;
}

export const ADMIN_MODULES: readonly AdminModuleMeta[] = [
  {
    key: 'products',
    label: 'Products',
    group: 'Catalog & Inventory',
    description: 'Manage product catalog, pricing, variants, bulk import/export, and SEO pages.',
  },
  {
    key: 'categories',
    label: 'Categories',
    group: 'Catalog & Inventory',
    description: 'Manage storefront categories and subcategories.',
  },
  {
    key: 'orders',
    label: 'Orders',
    group: 'Order Fulfillment',
    description: 'Manage order fulfillment, packing lists, status updates, and refunds.',
  },
  {
    key: 'customOrders',
    label: 'Custom Orders',
    group: 'Order Fulfillment',
    description: 'Review bespoke wedding and event garland inquiries.',
  },
  {
    key: 'customers',
    label: 'Customer Accounts',
    group: 'Customers & Outreach',
    description: 'View customer profiles and issue loyalty point adjustments.',
  },
  {
    key: 'mail',
    label: 'Mail & Communications',
    group: 'Customers & Outreach',
    description: 'Manage customer inbox replies, logs, and email configuration.',
  },
  {
    key: 'banners',
    label: 'Hero Banners',
    group: 'Storefront & Content',
    description: 'Manage homepage desktop and mobile hero banners.',
  },
  {
    key: 'subscribers',
    label: 'Subscribers',
    group: 'Storefront & Content',
    description: 'View and manage newsletter email subscribers.',
  },
  {
    key: 'policies',
    label: 'Policies & Legal',
    group: 'Storefront & Content',
    description: 'Edit store privacy, shipping, and refund policy pages.',
  },
  {
    key: 'cms',
    label: 'CMS & Content',
    group: 'Storefront & Content',
    description: 'Manage featured customer reviews, local pickup hubs, and delivery modes.',
  },
  {
    key: 'blogs',
    label: 'Blog & Care Guides',
    group: 'Storefront & Content',
    description: 'Author and publish flower care articles and drafts.',
  },
  {
    key: 'pos',
    label: 'POS Counter',
    group: 'Sales & POS Terminal',
    description: 'Operate walk-in POS checkout (requires personal secondary password unlock).',
    secondaryUnlock: true,
  },
  {
    key: 'billing',
    label: 'Billing & Accounting',
    group: 'Sales & POS Terminal',
    description: 'Manage invoices, quotations, purchases, expenses, parties, and payments.',
    secondaryUnlock: true,
  },
  {
    key: 'reports',
    label: 'Reports & Exports',
    group: 'Operations & Finance',
    description: 'View analytics, P&L statements, and export financial Excel/PDF files.',
    highPrivilege: true,
  },
  {
    key: 'settings',
    label: 'Store Settings',
    group: 'System & Storefront',
    description: 'Configure store profile, payment gateways, tax IDs, bank info, and FedEx keys.',
    highPrivilege: true,
  },
  {
    key: 'staff',
    label: 'Staff Management',
    group: 'System & Storefront',
    description: 'Create staff accounts, assign module permissions, reset passwords, and inspect audit logs.',
    adminOnly: true,
  },
  {
    key: 'subscription',
    label: 'Plan & Subscription',
    group: 'System & Storefront',
    description: 'Manage platform subscription plan and license renewal.',
    adminOnly: true,
  },
] as const;

export const ALL_ADMIN_MODULE_KEYS: readonly AdminModuleKey[] = ADMIN_MODULES.map((m) => m.key);

export const STAFF_ASSIGNABLE_MODULES: readonly StaffAssignableModuleKey[] = ADMIN_MODULES.filter(
  (m): m is AdminModuleMeta & { key: StaffAssignableModuleKey } => !m.adminOnly
).map((m) => m.key);

export const ADMIN_ONLY_MODULES: readonly AdminOnlyModuleKey[] = ['staff', 'subscription'];

export const UPLOAD_CAPABLE_MODULES: readonly StaffAssignableModuleKey[] = [
  'products',
  'categories',
  'banners',
  'cms',
  'blogs',
  'settings',
];

export const SIDEBAR_MODULE_ORDER: readonly AdminModuleKey[] = [
  'products',
  'categories',
  'orders',
  'customOrders',
  'customers',
  'mail',
  'banners',
  'subscribers',
  'policies',
  'cms',
  'blogs',
  'pos',
  'billing',
  'reports',
  'settings',
  'staff',
  'subscription',
];

export const MODULE_META_MAP: Record<AdminModuleKey, AdminModuleMeta> = ADMIN_MODULES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<AdminModuleKey, AdminModuleMeta>
);

const STAFF_ASSIGNABLE_SET = new Set<string>(STAFF_ASSIGNABLE_MODULES);
const ALL_MODULES_SET = new Set<string>(ALL_ADMIN_MODULE_KEYS);

export function isValidAdminModule(value: unknown): value is AdminModuleKey {
  return typeof value === 'string' && ALL_MODULES_SET.has(value);
}

export function isAssignableStaffModule(value: unknown): value is StaffAssignableModuleKey {
  return typeof value === 'string' && STAFF_ASSIGNABLE_SET.has(value);
}

export function normalizeAssignablePermissions(raw: unknown): {
  valid: StaffAssignableModuleKey[];
  invalid: string[];
} {
  if (!Array.isArray(raw)) {
    return { valid: [], invalid: ['permissions_must_be_array'] };
  }
  const seen = new Set<StaffAssignableModuleKey>();
  const invalid: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string' || !STAFF_ASSIGNABLE_SET.has(entry.trim())) {
      invalid.push(String(entry));
    } else {
      seen.add(entry.trim() as StaffAssignableModuleKey);
    }
  }
  return { valid: Array.from(seen), invalid };
}

export interface SessionPermissionSubject {
  role?: string | null;
  permissions?: readonly string[] | null;
  isActive?: boolean | null;
}

export function hasModulePermission(
  user: SessionPermissionSubject | null | undefined,
  moduleKey: AdminModuleKey
): boolean {
  if (!user || user.isActive === false) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'staff') return false;
  if (ADMIN_ONLY_MODULES.includes(moduleKey as AdminOnlyModuleKey)) return false;
  return Array.isArray(user.permissions) && user.permissions.includes(moduleKey);
}

export function hasAnyModulePermission(
  user: SessionPermissionSubject | null | undefined,
  moduleKeys: readonly AdminModuleKey[]
): boolean {
  if (!user || user.isActive === false) return false;
  if (user.role === 'admin') return true;
  if (!Array.isArray(moduleKeys) || moduleKeys.length === 0) return false;
  return moduleKeys.some((key) => hasModulePermission(user, key));
}

export function getFirstPermittedTab(
  user: SessionPermissionSubject | null | undefined
): AdminModuleKey | null {
  if (!user || user.isActive === false) return null;
  if (user.role === 'admin') return 'products';
  for (const key of SIDEBAR_MODULE_ORDER) {
    if (hasModulePermission(user, key)) {
      return key;
    }
  }
  return null;
}
