import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectToDatabase from '@/lib/db';
import AdminUser from '@/models/AdminUser';
import { getClientIp, checkCompositeRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import {
  clearPosUnlockCookie,
  coalesceAdminUserRecord,
  getEnvCredentialFingerprint,
  getRootEnvAdminEmails,
  getRootEnvAdminPassword,
  setAdminAuthCookies,
  signAdminSessionToken,
} from '@/lib/authCheck';
import { ALL_ADMIN_MODULE_KEYS } from '@/lib/adminModules';
import { BCRYPT_COST, ENV_FALLBACK_SESSION_TTL } from '@/lib/adminConstants';
import { recordAdminAudit } from '@/lib/adminAudit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await request.json().catch(() => ({}));
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const { allowed, retryAfterSeconds } = checkCompositeRateLimit(
      'admin-login',
      ip,
      username || 'empty',
      5,
      30,
      60 * 1000
    );
    if (!allowed) {
      return rateLimitResponse(retryAfterSeconds);
    }

    if (!username || !password) {
      return NextResponse.json(
        { success: false, message: 'Please enter both username and password' },
        { status: 400 }
      );
    }

    const secret = process.env.AUTH_SECRET;
    if (!secret) {
      return NextResponse.json(
        { success: false, message: 'Authentication has not been configured.' },
        { status: 503 }
      );
    }

    // 1. Check if input credentials match configured .env root administrator credentials
    const rootEmails = getRootEnvAdminEmails();
    const envPass = getRootEnvAdminPassword();
    const isEnvMatch = Boolean(envPass && rootEmails.includes(username) && password === envPass);

    if (isEnvMatch) {
      let userId = 'admin-env';
      let userName = 'Store Owner';
      let tokenVersion = 0;
      let syncedToDb = false;

      try {
        await connectToDatabase();
        const existing: any = await AdminUser.findOne({ email: username })
          .select('+passwordHash name tokenVersion')
          .lean();

        let passwordHash = existing?.passwordHash || '';
        const hashMatches = passwordHash ? await bcrypt.compare(envPass, passwordHash) : false;
        if (!hashMatches) {
          const salt = await bcrypt.genSalt(BCRYPT_COST);
          passwordHash = await bcrypt.hash(envPass, salt);
        }

        const syncedUser: any = await AdminUser.findOneAndUpdate(
          { email: username },
          {
            $set: {
              email: username,
              passwordHash,
              role: 'admin',
              isActive: true,
              lastLoginAt: new Date(),
            },
            $setOnInsert: {
              name: 'Store Owner',
              permissions: [],
              tokenVersion: 0,
            },
          },
          { upsert: true, new: true }
        ).lean();

        if (syncedUser?._id) {
          userId = String(syncedUser._id);
          userName = syncedUser.name?.trim() || 'Store Owner';
          tokenVersion = typeof syncedUser.tokenVersion === 'number' ? syncedUser.tokenVersion : 0;
          syncedToDb = true;
        }
      } catch (dbError) {
        console.error('[Admin Auth] Warning: could not synchronize root admin user to MongoDB:', dbError);
      }

      const token = syncedToDb
        ? signAdminSessionToken(
            {
              sub: userId,
              email: username,
              name: userName,
              role: 'admin',
              tokenVersion,
              isRootAdmin: true,
            },
            '7d'
          )
        : signAdminSessionToken(
            {
              sub: 'admin-env',
              email: username,
              name: userName,
              role: 'admin',
              tokenVersion: 0,
              isRootAdmin: true,
              envFingerprint: getEnvCredentialFingerprint(),
            },
            ENV_FALLBACK_SESSION_TTL
          );

      const response = NextResponse.json(
        {
          success: true,
          message: 'Authentication successful',
          token,
          user: {
            id: userId,
            name: userName,
            email: username,
            role: 'admin',
            permissions: [...ALL_ADMIN_MODULE_KEYS],
            isRootAdmin: true,
          },
        },
        { status: 200 }
      );

      setAdminAuthCookies(response, token, request);
      clearPosUnlockCookie(response, request);
      return response;
    }

    // 2. Fallback: Authenticate against MongoDB AdminUser collection (db admins & staff)
    try {
      await connectToDatabase();
      const user: any = await AdminUser.findOne({ email: username })
        .select('+passwordHash name email role permissions isActive tokenVersion')
        .lean();

      if (user && user.passwordHash && (await bcrypt.compare(password, user.passwordHash))) {
        const normalized = coalesceAdminUserRecord(user);

        if (!normalized.isActive) {
          await recordAdminAudit({
            req: request,
            actor: {
              id: normalized.id,
              email: normalized.email,
              name: normalized.name,
              role: normalized.role,
            },
            action: 'auth.login_disabled',
            module: 'auth',
            targetId: normalized.id,
            summary: `Blocked login attempt for inactive account ${normalized.email}.`,
          });

          return NextResponse.json(
            { success: false, message: 'Invalid username or password' },
            { status: 401 }
          );
        }

        await AdminUser.updateOne(
          { _id: user._id },
          { $set: { lastLoginAt: new Date() } }
        ).catch(() => {});

        const token = signAdminSessionToken(
          {
            sub: normalized.id,
            email: normalized.email,
            name: normalized.name,
            role: normalized.role,
            tokenVersion: normalized.tokenVersion,
            isRootAdmin: normalized.isRootAdmin,
          },
          '7d'
        );

        const response = NextResponse.json(
          {
            success: true,
            message: 'Authentication successful',
            token,
            user: {
              id: normalized.id,
              name: normalized.name,
              email: normalized.email,
              role: normalized.role,
              permissions: normalized.permissions,
              isRootAdmin: normalized.isRootAdmin,
            },
          },
          { status: 200 }
        );

        setAdminAuthCookies(response, token, request);
        clearPosUnlockCookie(response, request);
        return response;
      }
    } catch (dbLookupError) {
      console.error('[Admin Auth] Database error during authentication:', dbLookupError);
      return NextResponse.json(
        { success: false, message: 'Authentication service temporarily unavailable.' },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { success: false, message: 'Invalid username or password' },
      { status: 401 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
