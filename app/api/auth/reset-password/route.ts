import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectToDatabase from '@/lib/db';
import Customer from '@/models/Customer';
import AdminUser from '@/models/AdminUser';
import PasswordResetToken from '@/models/PasswordResetToken';
import { sendPasswordResetSuccessEmail } from '@/lib/passwordResetEmail';
import { getClientIp, checkCompositeRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { isRootOwnerEmail } from '@/lib/authCheck';
import { BCRYPT_COST, validatePasswordStrength } from '@/lib/adminConstants';
import { recordAdminAudit } from '@/lib/adminAudit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await request.json().catch(() => ({}));
    const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const accountType = body.accountType === 'admin' ? 'admin' : 'customer';

    const { allowed, retryAfterSeconds } = checkCompositeRateLimit(
      'reset-password',
      ip,
      rawEmail || 'empty',
      5,
      25,
      10 * 60 * 1000
    );
    if (!allowed) {
      return rateLimitResponse(retryAfterSeconds);
    }

    if (!rawEmail) {
      return NextResponse.json(
        { success: false, message: 'Email address is required.' },
        { status: 400 }
      );
    }

    if (accountType === 'admin' && isRootOwnerEmail(rawEmail)) {
      return NextResponse.json(
        {
          success: false,
          message:
            'The root environment administrator password cannot be reset online. Update ADMIN_PASSWORD in environment variables.',
        },
        { status: 403 }
      );
    }

    if (!token && !otp) {
      return NextResponse.json(
        { success: false, message: 'Please provide either the reset link token or the 6-digit verification code.' },
        { status: 400 }
      );
    }

    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      return NextResponse.json(
        { success: false, message: strength.message },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Query for valid unexpired token
    const query: Record<string, unknown> = {
      email: rawEmail,
      accountType,
      used: false,
      expiresAt: { $gt: new Date() },
    };

    if (token) {
      query.token = token;
    } else if (otp) {
      query.otp = otp;
    }

    const resetRecord = await PasswordResetToken.findOne(query);

    if (!resetRecord) {
      return NextResponse.json(
        {
          success: false,
          message: 'The password reset link or verification code is invalid or has expired. Please request a new one.',
        },
        { status: 400 }
      );
    }

    const salt = await bcrypt.genSalt(BCRYPT_COST);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    let recipientName = 'Customer';

    if (accountType === 'admin') {
      const admin = await AdminUser.findOne({ email: rawEmail });
      if (!admin) {
        return NextResponse.json(
          { success: false, message: 'Admin account not found.' },
          { status: 404 }
        );
      }
      if (admin.isActive === false) {
        return NextResponse.json(
          { success: false, message: 'Account is disabled and cannot be reset.' },
          { status: 403 }
        );
      }

      admin.passwordHash = passwordHash;
      admin.tokenVersion = (typeof admin.tokenVersion === 'number' ? admin.tokenVersion : 0) + 1;
      await admin.save();

      recipientName = admin.name?.trim() || 'Team Member';

      await recordAdminAudit({
        req: request,
        actor: {
          id: String(admin._id),
          email: admin.email,
          name: recipientName,
          role: admin.role === 'staff' ? 'staff' : 'admin',
        },
        action: 'auth.password_reset',
        module: 'auth',
        targetId: String(admin._id),
        summary: `Completed email password reset for ${admin.email}; tokenVersion incremented to ${admin.tokenVersion}.`,
      });
    } else {
      const customer = await Customer.findOne({ email: rawEmail });
      if (!customer) {
        return NextResponse.json(
          { success: false, message: 'Customer account not found.' },
          { status: 404 }
        );
      }
      customer.passwordHash = passwordHash;
      await customer.save();
      recipientName = customer.name || 'Valued Customer';
    }

    // Mark reset record as used
    resetRecord.used = true;
    await resetRecord.save();

    // Invalidate all remaining tokens for this email
    await PasswordResetToken.deleteMany({ email: rawEmail, accountType, _id: { $ne: resetRecord._id } });

    try {
      await sendPasswordResetSuccessEmail({
        toEmail: rawEmail,
        recipientName,
      });
    } catch (confErr) {
      console.warn('Failed to send password reset confirmation email:', confErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Password has been successfully updated! You can now sign in with your new password.',
    });
  } catch (error) {
    console.error('API /api/auth/reset-password error:', error);
    return NextResponse.json(
      { success: false, message: 'An error occurred while resetting your password. Please try again.' },
      { status: 500 }
    );
  }
}
