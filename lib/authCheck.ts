import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import connectToDatabase from '@/lib/db';
import AdminUser from '@/models/AdminUser';
import {
  ADMIN_MODULES,
  AdminModuleKey,
  AdminRole,
  ALL_ADMIN_MODULE_KEYS,
  hasAnyModulePermission,
  hasModulePermission,
  normalizeAssignablePermissions,
} from '@/lib/adminModules';
import {
  ADMIN_AUTH_ERROR_CODES,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  ADMIN_TOKEN_COOKIE,
  ENV_FALLBACK_SESSION_TTL,
  isRequestHttps,
  LEGACY_HOST_TOKEN_COOKIE,
  POS_UNLOCK_COOKIE,
  POS_UNLOCK_MAX_AGE_SECONDS,
  sanitizeRequestId,
} from '@/lib/adminConstants';

export interface AdminSessionActor {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: AdminModuleKey[];
  isActive: boolean;
  isRootAdmin: boolean;
  tokenVersion: number;
  requestId: string;
}

export interface AdminPermissionRule {
  module?: AdminModuleKey;
  anyOf?: readonly AdminModuleKey[];
  adminOnly?: boolean;
  requirePosUnlock?: boolean;
}

export type AdminAuthResult =
  | { ok: true; actor: AdminSessionActor; response?: undefined }
  | { ok: false; response: NextResponse; actor?: undefined };

export interface ResolvedAdminSession {
  ok: true;
  actor: AdminSessionActor;
  status?: undefined;
  code?: undefined;
  message?: undefined;
  requestId?: undefined;
}

export interface FailedAdminSession {
  ok: false;
  status: 401 | 503;
  code: string;
  message: string;
  requestId: string;
  actor?: undefined;
}

export function getRootEnvAdminEmails(): string[] {
  const candidates = [
    process.env.ADMIN_USERNAME,
    process.env.ADMIN_EMAIL,
    process.env.ADMIN_USER,
  ]
    .map((val) => (typeof val === 'string' ? val.trim().toLowerCase() : ''))
    .filter(Boolean);
  return Array.from(new Set(candidates));
}

export function getPrimaryRootEnvEmail(): string {
  return getRootEnvAdminEmails()[0] || '';
}

export function getRootEnvAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || process.env.ADMIN_PASS || '';
}

export function isRootOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return getRootEnvAdminEmails().includes(normalized);
}

export function getEnvCredentialFingerprint(): string {
  const primary = getPrimaryRootEnvEmail();
  const pass = getRootEnvAdminPassword();
  if (!primary || !pass) return '';
  return crypto
    .createHash('sha256')
    .update(`${primary}:${pass}`)
    .digest('hex')
    .slice(0, 16);
}

export function formatActorLabel(actor: Pick<AdminSessionActor, 'name' | 'email'>): string {
  const cleanName = actor.name?.trim();
  if (cleanName) return cleanName;
  const localPart = actor.email?.split('@')[0]?.trim();
  return localPart || 'Staff';
}

export function coalesceAdminUserRecord(doc: {
  _id?: unknown;
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  permissions?: unknown;
  isActive?: boolean;
  tokenVersion?: number;
}): {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: AdminModuleKey[];
  isActive: boolean;
  tokenVersion: number;
  isRootAdmin: boolean;
} {
  const id = String(doc._id || doc.id || '');
  const email = String(doc.email || '').trim().toLowerCase();
  const role: AdminRole = doc.role === 'staff' ? 'staff' : 'admin';
  const isActive = doc.isActive !== false;
  const tokenVersion = typeof doc.tokenVersion === 'number' && Number.isFinite(doc.tokenVersion)
    ? doc.tokenVersion
    : 0;
  const permissions: AdminModuleKey[] =
    role === 'admin'
      ? [...ALL_ADMIN_MODULE_KEYS]
      : normalizeAssignablePermissions(doc.permissions).valid;

  return {
    id,
    name: typeof doc.name === 'string' ? doc.name.trim() : '',
    email,
    role,
    permissions,
    isActive,
    tokenVersion,
    isRootAdmin: isRootOwnerEmail(email),
  };
}

export function evaluatePermissionRule(
  actor: AdminSessionActor,
  rule: AdminPermissionRule
): boolean {
  if (!actor || !actor.isActive) return false;
  if (rule.adminOnly && actor.role !== 'admin') return false;
  if (rule.module && !hasModulePermission(actor, rule.module)) return false;
  if (rule.anyOf && rule.anyOf.length > 0 && !hasAnyModulePermission(actor, rule.anyOf)) {
    return false;
  }
  return true;
}

function readCookieFromRequest(
  req: Request | NextRequest,
  cookieName: string
): string | undefined {
  if ('cookies' in req && req.cookies && typeof req.cookies.get === 'function') {
    const val = req.cookies.get(cookieName)?.value;
    if (val) return val;
  }
  const cookieHeader = req.headers.get('cookie');
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name === cookieName) {
      const rawVal = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return undefined;
}

export function extractAdminTokenFromRequest(req: Request | NextRequest): string | undefined {
  return (
    readCookieFromRequest(req, ADMIN_TOKEN_COOKIE) ||
    readCookieFromRequest(req, LEGACY_HOST_TOKEN_COOKIE) ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')?.trim() ||
    undefined
  );
}

export function signAdminSessionToken(
  payload: {
    sub: string;
    email: string;
    name: string;
    role: AdminRole;
    tokenVersion: number;
    isRootAdmin: boolean;
    envFingerprint?: string;
  },
  expiresIn: string = '7d'
): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error('AUTH_SECRET is not configured');
  }
  return jwt.sign(payload, secret, { expiresIn: expiresIn as jwt.SignOptions['expiresIn'] });
}

export function setAdminAuthCookies(
  response: NextResponse,
  token: string,
  req: Request | NextRequest
): NextResponse {
  const secure = isRequestHttps(req);
  response.cookies.set(ADMIN_TOKEN_COOKIE, token, {
    httpOnly: true,
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
    sameSite: 'lax',
    secure,
  });
  // Passive cleanup of any legacy `__Host-admin_token` cookie
  response.cookies.set(LEGACY_HOST_TOKEN_COOKIE, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
    sameSite: 'lax',
    secure: true,
  });
  return response;
}

export function signPosUnlockToken(actor: { id: string; tokenVersion: number }): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error('AUTH_SECRET is not configured');
  }
  return jwt.sign(
    {
      sub: actor.id,
      tokenVersion: actor.tokenVersion,
      purpose: 'pos_unlock',
    },
    secret,
    { expiresIn: POS_UNLOCK_MAX_AGE_SECONDS }
  );
}

export function setPosUnlockCookie(
  response: NextResponse,
  token: string,
  req: Request | NextRequest
): NextResponse {
  response.cookies.set(POS_UNLOCK_COOKIE, token, {
    httpOnly: true,
    path: '/',
    maxAge: POS_UNLOCK_MAX_AGE_SECONDS,
    sameSite: 'lax',
    secure: isRequestHttps(req),
  });
  return response;
}

export function clearPosUnlockCookie(
  response: NextResponse,
  req?: Request | NextRequest
): NextResponse {
  response.cookies.set(POS_UNLOCK_COOKIE, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
    sameSite: 'lax',
    secure: req ? isRequestHttps(req) : process.env.NODE_ENV === 'production',
  });
  return response;
}

export function clearAdminAuthCookies(
  response: NextResponse,
  req?: Request | NextRequest
): NextResponse {
  const secure = req ? isRequestHttps(req) : process.env.NODE_ENV === 'production';
  response.cookies.set(ADMIN_TOKEN_COOKIE, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
    sameSite: 'lax',
    secure,
  });
  response.cookies.set(LEGACY_HOST_TOKEN_COOKIE, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
    sameSite: 'lax',
    secure: true,
  });
  clearPosUnlockCookie(response, req);
  return response;
}

export function verifyPosUnlockForActor(
  req: Request | NextRequest,
  actor: Pick<AdminSessionActor, 'id' | 'tokenVersion'>
): boolean {
  const secret = process.env.AUTH_SECRET;
  const unlockToken = readCookieFromRequest(req, POS_UNLOCK_COOKIE);
  if (!secret || !unlockToken) return false;
  try {
    const decoded = jwt.verify(unlockToken, secret) as any;
    return (
      decoded &&
      decoded.purpose === 'pos_unlock' &&
      String(decoded.sub) === actor.id &&
      Number(decoded.tokenVersion) === actor.tokenVersion
    );
  } catch {
    return false;
  }
}

export async function resolveAdminSession(
  req: Request | NextRequest
): Promise<ResolvedAdminSession | FailedAdminSession> {
  const requestId = sanitizeRequestId(req.headers.get('x-request-id'));
  const secret = process.env.AUTH_SECRET;
  const adminToken = extractAdminTokenFromRequest(req);

  if (!adminToken || !secret) {
    return {
      ok: false,
      status: 401,
      code: ADMIN_AUTH_ERROR_CODES.REQUIRED,
      message: 'Unauthorized. Admin session required.',
      requestId,
    };
  }

  let decoded: any;
  try {
    decoded = jwt.verify(adminToken, secret);
  } catch (err: any) {
    const isExpired = err && err.name === 'TokenExpiredError';
    return {
      ok: false,
      status: 401,
      code: isExpired ? ADMIN_AUTH_ERROR_CODES.TOKEN_EXPIRED : ADMIN_AUTH_ERROR_CODES.REQUIRED,
      message: isExpired ? 'Your session has expired. Please sign in again.' : 'Invalid session token.',
      requestId,
    };
  }

  const sub = typeof decoded?.sub === 'string' ? decoded.sub : '';
  if (!sub) {
    return {
      ok: false,
      status: 401,
      code: ADMIN_AUTH_ERROR_CODES.TOKEN_OUTDATED,
      message: 'Outdated session format. Please sign in again.',
      requestId,
    };
  }

  // Fallback root session when DB sync was temporarily unavailable at login
  if (sub === 'admin-env') {
    const expectedFingerprint = getEnvCredentialFingerprint();
    if (!expectedFingerprint || decoded.envFingerprint !== expectedFingerprint) {
      return {
        ok: false,
        status: 401,
        code: ADMIN_AUTH_ERROR_CODES.ENV_ROTATED,
        message: 'Root credentials rotated or unavailable. Please sign in again.',
        requestId,
      };
    }
    const envEmail = getPrimaryRootEnvEmail() || String(decoded.email || 'admin@local').toLowerCase();
    return {
      ok: true,
      actor: {
        id: 'admin-env',
        name: 'Store Owner',
        email: envEmail,
        role: 'admin',
        permissions: [...ALL_ADMIN_MODULE_KEYS],
        isActive: true,
        isRootAdmin: true,
        tokenVersion: 0,
        requestId,
      },
    };
  }

  if (typeof decoded.tokenVersion !== 'number') {
    return {
      ok: false,
      status: 401,
      code: ADMIN_AUTH_ERROR_CODES.TOKEN_OUTDATED,
      message: 'Session security upgrade requires signing in again.',
      requestId,
    };
  }

  let dbUser: any;
  try {
    await connectToDatabase();
    dbUser = await AdminUser.findById(sub)
      .select('name email role permissions isActive tokenVersion')
      .lean();
  } catch (err) {
    console.error('[Auth] Database lookup failed while verifying admin session:', err);
    return {
      ok: false,
      status: 503,
      code: 'AUTH_SERVICE_UNAVAILABLE',
      message: 'Authentication database temporarily unavailable.',
      requestId,
    };
  }

  if (!dbUser) {
    return {
      ok: false,
      status: 401,
      code: ADMIN_AUTH_ERROR_CODES.REQUIRED,
      message: 'Account no longer exists. Please sign in again.',
      requestId,
    };
  }

  const normalized = coalesceAdminUserRecord(dbUser);
  if (!normalized.isActive) {
    return {
      ok: false,
      status: 401,
      code: ADMIN_AUTH_ERROR_CODES.ACCOUNT_DISABLED,
      message: 'This account has been deactivated by an administrator.',
      requestId,
    };
  }

  if (decoded.tokenVersion !== normalized.tokenVersion) {
    return {
      ok: false,
      status: 401,
      code: ADMIN_AUTH_ERROR_CODES.SESSION_REVOKED,
      message: 'Session was revoked after a security update. Please sign in again.',
      requestId,
    };
  }

  return {
    ok: true,
    actor: {
      id: normalized.id,
      name: normalized.name,
      email: normalized.email,
      role: normalized.role,
      permissions: normalized.permissions,
      isActive: true,
      isRootAdmin: normalized.isRootAdmin,
      tokenVersion: normalized.tokenVersion,
      requestId,
    },
  };
}

/**
 * Returns the authenticated actor ONLY if an admin credential was presented.
 * Anonymous public route callers incur zero AdminUser database queries.
 */
export async function getOptionalAdminActor(
  req: Request | NextRequest
): Promise<AdminSessionActor | null> {
  if (!extractAdminTokenFromRequest(req)) {
    return null;
  }
  const result = await resolveAdminSession(req);
  return result.ok ? result.actor : null;
}

export function unauthenticatedResponse(
  message = 'Unauthorized. Admin session required.',
  code = ADMIN_AUTH_ERROR_CODES.REQUIRED,
  requestId?: string,
  req?: Request | NextRequest
) {
  const finalRequestId = requestId || sanitizeRequestId(req?.headers?.get('x-request-id'));
  const res = NextResponse.json(
    { success: false, code, message, requestId: finalRequestId },
    {
      status: 401,
      headers: {
        'Cache-Control': 'private, no-store',
        'x-request-id': finalRequestId,
      },
    }
  );
  clearAdminAuthCookies(res, req);
  return res;
}

export function forbiddenModuleResponse(
  requiredModule: AdminModuleKey | 'admin',
  requestId: string,
  customMessage?: string
) {
  const meta = requiredModule !== 'admin' ? ADMIN_MODULES.find((m) => m.key === requiredModule) : undefined;
  const label = meta ? meta.label : 'Administrator Only';
  return NextResponse.json(
    {
      success: false,
      code: ADMIN_AUTH_ERROR_CODES.FORBIDDEN_MODULE,
      message: customMessage || `You do not have permission to access ${label}.`,
      requiredModule,
      requestId,
    },
    {
      status: 403,
      headers: {
        'Cache-Control': 'private, no-store',
        'x-request-id': requestId,
      },
    }
  );
}

/**
 * Fail-closed async permission check.
 * Callers must check `if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();`
 */
export async function requireAdminPermission(
  req: Request | NextRequest,
  rule: AdminPermissionRule = {}
): Promise<AdminAuthResult> {
  const sessionResult = await resolveAdminSession(req);
  if (!sessionResult.ok) {
    if (sessionResult.status === 503) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            success: false,
            code: sessionResult.code,
            message: sessionResult.message,
            requestId: sessionResult.requestId,
          },
          {
            status: 503,
            headers: {
              'Cache-Control': 'private, no-store',
              'x-request-id': sessionResult.requestId,
            },
          }
        ),
      };
    }
    return {
      ok: false,
      response: unauthenticatedResponse(
        sessionResult.message,
        sessionResult.code as any,
        sessionResult.requestId,
        req
      ),
    };
  }

  const { actor } = sessionResult;

  if (!evaluatePermissionRule(actor, rule)) {
    const required = rule.adminOnly ? 'admin' : rule.module || rule.anyOf?.[0] || 'admin';
    return {
      ok: false,
      response: forbiddenModuleResponse(required, actor.requestId),
    };
  }

  if (rule.requirePosUnlock && !verifyPosUnlockForActor(req, actor)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          code: ADMIN_AUTH_ERROR_CODES.POS_UNLOCK_REQUIRED,
          message: 'Please verify your password to unlock POS and Billing actions.',
          requestId: actor.requestId,
        },
        {
          status: 403,
          headers: {
            'Cache-Control': 'private, no-store',
            'x-request-id': actor.requestId,
          },
        }
      ),
    };
  }

  return { ok: true, actor };
}

export { ENV_FALLBACK_SESSION_TTL };
