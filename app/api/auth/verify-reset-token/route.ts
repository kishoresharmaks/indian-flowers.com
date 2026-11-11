import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import AdminUser from '@/models/AdminUser';
import PasswordResetToken from '@/models/PasswordResetToken';
import { isRootOwnerEmail } from '@/lib/authCheck';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = (searchParams.get('token') || '').trim();
    const email = (searchParams.get('email') || '').trim().toLowerCase();
    const accountType = searchParams.get('type') === 'admin' ? 'admin' : 'customer';

    if (!token || !email) {
      return NextResponse.json(
        { success: false, valid: false, message: 'Token and email parameters are required' },
        { status: 400 }
      );
    }

    if (accountType === 'admin' && isRootOwnerEmail(email)) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          message: 'Password reset is unavailable for environment owner accounts.',
        },
        { status: 403 }
      );
    }

    await connectToDatabase();

    if (accountType === 'admin') {
      const admin: any = await AdminUser.findOne({ email }).select('isActive').lean();
      if (!admin || admin.isActive === false) {
        return NextResponse.json(
          {
            success: false,
            valid: false,
            message: 'Password reset is unavailable for this account.',
          },
          { status: 403 }
        );
      }
    }

    const record = await PasswordResetToken.findOne({
      token,
      email,
      accountType,
      used: false,
      expiresAt: { $gt: new Date() },
    }).lean();

    if (!record) {
      return NextResponse.json({
        success: false,
        valid: false,
        message: 'This password reset link has expired or has already been used.',
      });
    }

    return NextResponse.json({
      success: true,
      valid: true,
      message: 'Token is valid.',
    });
  } catch (error) {
    console.error('API /api/auth/verify-reset-token error:', error);
    return NextResponse.json(
      { success: false, valid: false, message: 'Server verification error' },
      { status: 500 }
    );
  }
}
