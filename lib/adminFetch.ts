import { ADMIN_AUTH_ERROR_CODES } from './adminConstants';
import { AdminModuleKey, AdminRole, StaffAssignableModuleKey } from './adminModules';

export interface AdminSessionUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: StaffAssignableModuleKey[];
  isActive: boolean;
  isRootAdmin?: boolean;
}

export interface AdminSessionPayload {
  authenticated: boolean;
  posUnlocked?: boolean;
  user?: AdminSessionUser;
  code?: string;
  message?: string;
}

export interface AdminForbiddenEventDetail {
  moduleKey?: AdminModuleKey | 'admin' | null;
  message?: string | null;
}

export const ADMIN_FORBIDDEN_EVENT = 'admin:forbidden';
export const ADMIN_POS_UNLOCK_REQUIRED_EVENT = 'admin:pos-unlock-required';

export interface AdminFetchOptions extends RequestInit {
  /** Skip broadcasting ADMIN_FORBIDDEN_EVENT on 403 when caller handles it inline. */
  suppressForbiddenEvent?: boolean;
  /** Skip automatic redirect on 401 when caller explicitly inspects session state. */
  suppressUnauthorizedRedirect?: boolean;
}

function redirectToAdminLogin(disabledAccount: boolean): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin/login')) return;
  const fromPath = `${window.location.pathname}${window.location.search}`;
  const params = new URLSearchParams();
  if (disabledAccount) {
    params.set('disabled', 'true');
  }
  if (fromPath && fromPath !== '/admin/login') {
    params.set('from', fromPath);
  }
  const qs = params.toString();
  window.location.assign(qs ? `/admin/login?${qs}` : '/admin/login');
}

export async function inspectAdminErrorResponse(
  res: Response,
  options: Pick<AdminFetchOptions, 'suppressForbiddenEvent' | 'suppressUnauthorizedRedirect'> = {}
): Promise<void> {
  if (res.status !== 401 && res.status !== 403) return;

  let data: any = null;
  try {
    data = await res.clone().json();
  } catch {
    data = null;
  }

  if (res.status === 401) {
    if (!options.suppressUnauthorizedRedirect) {
      const isDisabled = data?.code === ADMIN_AUTH_ERROR_CODES.ACCOUNT_DISABLED;
      redirectToAdminLogin(isDisabled);
    }
    return;
  }

  // HTTP 403 handling
  if (data?.code === ADMIN_AUTH_ERROR_CODES.INVALID_SECONDARY_PASSWORD) {
    // Password confirmation form handles wrong password inline.
    return;
  }

  if (typeof window === 'undefined') return;

  if (data?.code === ADMIN_AUTH_ERROR_CODES.POS_UNLOCK_REQUIRED) {
    window.dispatchEvent(
      new CustomEvent(ADMIN_POS_UNLOCK_REQUIRED_EVENT, {
        detail: { message: data?.message || 'Password verification required to unlock POS & Billing.' },
      })
    );
    return;
  }

  if (!options.suppressForbiddenEvent) {
    window.dispatchEvent(
      new CustomEvent<AdminForbiddenEventDetail>(ADMIN_FORBIDDEN_EVENT, {
        detail: {
          moduleKey: data?.requiredModule || null,
          message: data?.message || "You don't have permission to access this module.",
        },
      })
    );
  }
}

/**
 * Wrapper around fetch for admin dashboard and billing requests.
 * Non-destructively inspects cloned 401/403 responses to trigger session
 * expiry redirects, POS unlock reset, or the AccessDeniedModal without
 * consuming the caller's response stream.
 */
export async function adminFetch(
  input: RequestInfo | URL,
  options: AdminFetchOptions = {}
): Promise<Response> {
  const { suppressForbiddenEvent, suppressUnauthorizedRedirect, ...fetchInit } = options;
  const res = await fetch(input, fetchInit);
  if (res.status === 401 || res.status === 403) {
    await inspectAdminErrorResponse(res, {
      suppressForbiddenEvent,
      suppressUnauthorizedRedirect,
    });
  }
  return res;
}
