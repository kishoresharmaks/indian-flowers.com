import { NextResponse } from 'next/server';
import crypto from 'crypto';
import connectToDatabase from '@/lib/db';
import Customer from '@/models/Customer';
import AdminUser from '@/models/AdminUser';
import PasswordResetToken from '@/models/PasswordResetToken';
import { sendPasswordResetEmail } from '@/lib/passwordResetEmail';
import { getSiteUrl } from '@/lib/siteUrl';
import { getClientIp, checkCompositeRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { isRootOwnerEmail } from '@/lib/authCheck';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await request.json().catch(() => ({}));
    const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const accountType = body.accountType === 'admin' ? 'admin' : 'customer';

    const { allowed, retryAfterSeconds } = checkCompositeRateLimit(
      'forgot-password',
      ip,
      rawEmail || 'invalid',
      4,
      25,
      15 * 60 * 1000
    );
    if (!allowed) {
      return rateLimitResponse(retryAfterSeconds);
    }

    if (!rawEmail || !rawEmail.includes('@')) {
      return NextResponse.json(
        { success: false, message: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    // Generic response message to prevent email enumeration attacks
    const successResponse = NextResponse.json({
      success: true,
      message: 'If an account matches this email, a reset link and 6-digit code has been sent.',
    });

    // Root .env administrator accounts cannot be reset via email tokens; return anti-enumeration 200 without dispatching mail
    if (accountType === 'admin' && isRootOwnerEmail(rawEmail)) {
      return successResponse;
    }

    await connectToDatabase();

    let userFound = false;
    let userName = 'Customer';

    if (accountType === 'admin') {
      const admin: any = await AdminUser.findOne({ email: rawEmail })
        .select('name isActive')
        .lean();
      if (admin && admin.isActive !== false) {
        userFound = true;
        userName = admin.name?.trim() || 'Team Member';
      }
    } else {
      const customer: any = await Customer.findOne({ email: rawEmail }).lean();
      if (customer) {
        userFound = true;
        userName = customer.name || 'Valued Customer';
      }
    }

    if (!userFound) {
      return successResponse;
    }

    // Invalidate any existing unused tokens for this email & accountType
    await PasswordResetToken.deleteMany({ email: rawEmail, accountType });

    // Generate secure token & 6-digit OTP
    const token = crypto.randomBytes(32).toString('hex');
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes validity

    await PasswordResetToken.create({
      email: rawEmail,
      token,
      otp,
      accountType,
      expiresAt,
      used: false,
    });

    const siteUrl = getSiteUrl();
    const resetUrl = `${siteUrl}/forgot-password/reset?token=${token}&email=${encodeURIComponent(rawEmail)}${
      accountType === 'admin' ? '&type=admin' : ''
    }`;

    try {
      await sendPasswordResetEmail({
        toEmail: rawEmail,
        recipientName: userName,
        resetUrl,
        otpCode: otp,
        accountType,
      });
    } catch (emailErr) {
      console.error('Failed to dispatch password reset email:', emailErr);
    }

    return successResponse;
  } catch (error) {
    console.error('API /api/auth/forgot-password error:', error);
    return NextResponse.json(
      { success: false, message: 'Unable to process password reset request. Please try again.' },
      { status: 500 }
    );
  }
}
