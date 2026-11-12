'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Lock, User, ArrowRight, ShieldCheck, RefreshCw, AlertCircle, Clock } from 'lucide-react';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawFrom = searchParams.get('from') || searchParams.get('returnUrl') || searchParams.get('redirect') || '';
  const isDisabled = searchParams.get('disabled') === 'true';
  const isUnauthorized = !isDisabled && (searchParams.get('unauthorized') === 'true' || Boolean(rawFrom));

  // Validate target redirect to prevent open redirect vulnerabilities
  const targetUrl =
    rawFrom && rawFrom.startsWith('/') && !rawFrom.startsWith('//')
      ? rawFrom
      : '/admin/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      setLoading(true);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (data.success) {
        router.push(targetUrl);
        router.refresh();
      } else {
        setError(data.message || 'Invalid email or password');
      }
    } catch (err: any) {
      setError('Connection error while logging in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white rounded-3xl border border-[#E5E7EB] p-8 shadow-2xl space-y-6 relative overflow-hidden">
      {/* Brand Accent Top Line */}
      <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-[#0B3B24] via-[#1C563F] to-[#C85A78]"></div>

      <div className="text-center space-y-3">
        <div className="flex justify-center">
          <img
            src="/the-indian-flowers-logo-opt.webp?v=9"
            alt="The Indian Flowers logo"
            className="h-16 w-auto object-contain aspect-[24/7]"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/the-indian-flowers-logo.webp?v=9';
            }}
          />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[#0B3B24] tracking-tight">Admin Portal</h2>
          <p className="text-xs text-[#6B7280] mt-1">
            Sign in with your administrator or staff credentials to access permitted modules
          </p>
        </div>
      </div>

      {isDisabled && !error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          <span>Your account has been suspended or disabled. Contact your store administrator.</span>
        </div>
      )}

      {isUnauthorized && !error && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
          <Clock className="w-4 h-4 flex-shrink-0 text-amber-600" />
          <span>Your admin session expired. Sign in to return directly to your work.</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-[#0B3B24] uppercase tracking-wider">
            Admin Email or Username
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#2F6B4F] text-[#111827] focus:ring-1 focus:ring-[#2F6B4F]"
              placeholder="admin@example.com"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-[#0B3B24] uppercase tracking-wider">
              Password
            </label>
            <Link
              href="/forgot-password?type=admin"
              className="text-[11px] font-semibold text-[#2F6B4F] hover:text-[#0B3B24] hover:underline"
            >
              Forgot Password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#2F6B4F] text-[#111827] focus:ring-1 focus:ring-[#2F6B4F]"
              placeholder="••••••••"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-2xl bg-[#0B3B24] hover:bg-[#1C563F] text-white font-semibold text-sm tracking-wider shadow-lg shadow-[#0B3B24]/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {loading ? (
            <RefreshCw className="w-5 h-5 animate-spin" />
          ) : (
            <>
              Sign In to Dashboard <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#6B7280]">
        <Link
          href="/"
          className="hover:text-[#0B3B24] font-semibold underline text-[11px]"
        >
          ← Return to Store
        </Link>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
          <span>The Indian Flowers Management Console</span>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen bg-[#FAF6F0] flex flex-col justify-center items-center p-4">
      <Suspense fallback={
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#E5E7EB] p-8 shadow-2xl flex items-center justify-center py-16">
          <RefreshCw className="w-6 h-6 animate-spin text-[#0B3B24]" />
        </div>
      }>
        <AdminLoginForm />
      </Suspense>

      <div className="mt-4 text-center text-xs text-slate-400 select-none">
        The Indian Flowers Commerce Platform • Secure Admin Gateway
      </div>
    </div>
  );
}
