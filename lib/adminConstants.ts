export const ADMIN_TOKEN_COOKIE = 'admin_token';
export const LEGACY_HOST_TOKEN_COOKIE = '__Host-admin_token';
export const POS_UNLOCK_COOKIE = 'admin_pos_unlocked';

export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const ENV_FALLBACK_SESSION_TTL = '30m';
export const POS_UNLOCK_MAX_AGE_SECONDS = 60 * 60 * 4; // 4 hours

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;
export const BCRYPT_COST = 12;

export const REQUEST_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

export const ADMIN_AUTH_ERROR_CODES = {
  REQUIRED: 'AUTH_REQUIRED',
  TOKEN_EXPIRED: 'AUTH_TOKEN_EXPIRED',
  SESSION_REVOKED: 'AUTH_SESSION_REVOKED',
  ACCOUNT_DISABLED: 'AUTH_ACCOUNT_DISABLED',
  TOKEN_OUTDATED: 'AUTH_TOKEN_OUTDATED',
  ENV_ROTATED: 'AUTH_ENV_ROTATED',
  FORBIDDEN_MODULE: 'RBAC_FORBIDDEN_MODULE',
  FORBIDDEN_ROOT_OWNER: 'RBAC_FORBIDDEN_ROOT_OWNER',
  POS_UNLOCK_REQUIRED: 'POS_UNLOCK_REQUIRED',
  INVALID_SECONDARY_PASSWORD: 'INVALID_SECONDARY_PASSWORD',
} as const;

export function sanitizeRequestId(rawHeader: string | null | undefined): string {
  if (typeof rawHeader === 'string' && REQUEST_ID_REGEX.test(rawHeader.trim())) {
    return rawHeader.trim();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function isRequestHttps(req: {
  url?: string;
  headers: { get(name: string): string | null };
}): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const host = (req.headers.get('host') || '').toLowerCase();
  const isLocal = host.includes('localhost') || host.startsWith('127.0.0.1');
  if (forwardedProto) {
    return forwardedProto === 'https';
  }
  if (typeof req.url === 'string' && req.url.startsWith('https://')) {
    return true;
  }
  return process.env.NODE_ENV === 'production' && !isLocal;
}

export function validatePasswordStrength(password: unknown): {
  valid: boolean;
  message?: string;
} {
  if (typeof password !== 'string') {
    return { valid: false, message: 'Password must be a string.' };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return {
      valid: false,
      message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`,
    };
  }
  const byteLength = new TextEncoder().encode(password).length;
  if (byteLength > PASSWORD_MAX_BYTES) {
    return {
      valid: false,
      message: `Password cannot exceed ${PASSWORD_MAX_BYTES} UTF-8 bytes.`,
    };
  }
  return { valid: true };
}
