import { NextRequest, NextResponse } from 'next/server';
import { clearAdminAuthCookies } from '@/lib/authCheck';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ success: true, message: 'Logged out' });
  clearAdminAuthCookies(response, request);
  return response;
}
