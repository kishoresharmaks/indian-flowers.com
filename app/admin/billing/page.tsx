'use client';

import React, { useState, useEffect } from 'react';
import { formatCurrency } from '@/lib/currency';
import Link from 'next/link';
import {
  FileText,
  ShoppingBag,
  Receipt,
  PieChart,
  ArrowLeft,
  RefreshCw,
  Plus,
  Users,
  Eye,
  EyeOff,
  Edit,
  Lock,
  ShieldCheck,
  ShieldAlert,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ADMIN_FORBIDDEN_EVENT,
  ADMIN_POS_UNLOCK_REQUIRED_EVENT,
  AdminForbiddenEventDetail,
  AdminSessionUser,
  adminFetch,
} from '@/lib/adminFetch';
import { AdminModuleKey, getFirstPermittedTab, hasModulePermission } from '@/lib/adminModules';
import AccessDeniedModal from '@/components/admin/AccessDeniedModal';
import SalesTabContainer from '@/components/billing/sales/SalesTabContainer';
import PurchaseTabContainer from '@/components/billing/purchase/PurchaseTabContainer';
import ExpenseTabContainer from '@/components/billing/expenses/ExpenseTabContainer';
import ReportsTabContainer from '@/components/billing/reports/ReportsTabContainer';
import PartyModal from '@/components/billing/shared/PartyModal';
import CustomerLedgerModal from '@/components/billing/parties/CustomerLedgerModal';

export default function AdminBillingPage() {
  const [sessionUser, setSessionUser] = useState<AdminSessionUser | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [posUnlocked, setPosUnlocked] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [verifyingUnlock, setVerifyingUnlock] = useState(false);

  const [accessDenied, setAccessDenied] = useState<{
    open: boolean;
    moduleKey?: AdminModuleKey | 'admin' | null;
    message?: string | null;
  }>({ open: false });

  const [activeTab, setActiveTab] = useState<'sales' | 'purchase' | 'expenses' | 'reports' | 'parties'>('sales');
  const [partyFilter, setPartyFilter] = useState<'ALL' | 'CUSTOMER' | 'VENDOR'>('ALL');
  const [products, setProducts] = useState<any[]>([]);
  const [parties, setParties] = useState<any[]>([]);
  const [licenseState, setLicenseState] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [isPartyModalOpen, setIsPartyModalOpen] = useState(false);
  const [selectedPartyForLedger, setSelectedPartyForLedger] = useState<any>(null);
  const [editingParty, setEditingParty] = useState<any>(null);

  const canAccessBilling = hasModulePermission(sessionUser, 'billing');
  const canViewCustomers = hasModulePermission(sessionUser, 'customers');
  const canViewReports = hasModulePermission(sessionUser, 'reports');
  const firstPermittedTab = getFirstPermittedTab(sessionUser);

  const navigateToPermittedWorkspace = () => {
    const dest = firstPermittedTab
      ? `/admin/dashboard?tab=${encodeURIComponent(firstPermittedTab)}`
      : '/admin/dashboard';
    window.location.assign(dest);
  };

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const timestamp = Date.now();
      const [prodRes, partyRes] = await Promise.all([
        fetch(`/api/products?t=${timestamp}`, { cache: 'no-store' }),
        adminFetch(`/api/billing/parties?t=${timestamp}`, { cache: 'no-store' }),
      ]);

      const prodData = await prodRes.json().catch(() => ({}));
      const partyData = await partyRes.json().catch(() => ({}));

      if (prodData.success) setProducts(prodData.data);
      if (partyData.success) setParties(partyData.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const onForbidden = (ev: Event) => {
      const detail = (ev as CustomEvent<AdminForbiddenEventDetail>).detail || {};
      setAccessDenied({
        open: true,
        moduleKey: detail.moduleKey || 'billing',
        message: detail.message || null,
      });
    };
    const onUnlockRequired = () => {
      setPosUnlocked(false);
      setUnlockError('Your 4-hour verification window expired. Please verify your password again.');
    };

    window.addEventListener(ADMIN_FORBIDDEN_EVENT, onForbidden);
    window.addEventListener(ADMIN_POS_UNLOCK_REQUIRED_EVENT, onUnlockRequired);
    return () => {
      window.removeEventListener(ADMIN_FORBIDDEN_EVENT, onForbidden);
      window.removeEventListener(ADMIN_POS_UNLOCK_REQUIRED_EVENT, onUnlockRequired);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      try {
        setSessionLoading(true);
        const res = await adminFetch('/api/auth/session', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!active) return;

        if (!res.ok || !data.authenticated || !data.user) {
          window.location.assign('/admin/login?from=/admin/billing');
          return;
        }
        setSessionUser(data.user);
        setPosUnlocked(Boolean(data.posUnlocked));
      } catch {
        if (active) {
          window.location.assign('/admin/login?from=/admin/billing');
        }
      } finally {
        if (active) setSessionLoading(false);
      }
    };
    loadSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!canAccessBilling || !posUnlocked) return;
    fetchInitialData();
    fetch('/api/license/status')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setLicenseState(data.license);
      })
      .catch((err) => console.error(err));
  }, [canAccessBilling, posUnlocked]);

  useEffect(() => {
    if (activeTab === 'reports' && !canViewReports) {
      setActiveTab('sales');
    }
  }, [activeTab, canViewReports]);

  const handleVerifyUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    if (!unlockPassword) {
      setUnlockError('Please enter your password to unlock Billing.');
      return;
    }

    setVerifyingUnlock(true);
    try {
      const res = await adminFetch('/api/auth/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: unlockPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setPosUnlocked(true);
        setUnlockPassword('');
        setUnlockError('');
      } else {
        setUnlockError(data.message || 'Invalid password. Access denied.');
      }
    } catch {
      setUnlockError('Network error verifying password.');
    } finally {
      setVerifyingUnlock(false);
    }
  };

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-[#FFFCFB] flex flex-col items-center justify-center p-6 text-[#163B5C]">
        <RefreshCw className="w-8 h-8 text-[#ED3500] animate-spin mb-3" />
        <p className="text-sm font-bold">Checking billing access permissions...</p>
      </div>
    );
  }

  if (!canAccessBilling) {
    return (
      <div className="min-h-screen bg-[#FFFCFB] flex flex-col items-center justify-center p-6 text-center text-[#163B5C]">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E8EDF2] p-8 shadow-xl space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black">Billing Access Restricted</h1>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Your account does not have permission to open Billing &amp; Accounting.
          </p>
          <button
            type="button"
            onClick={navigateToPermittedWorkspace}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0B3B24] text-white text-xs font-bold hover:bg-[#1C563F] transition-colors"
          >
            Return to Permitted Workspace
          </button>
        </div>
        <AccessDeniedModal
          isOpen={true}
          moduleKey="billing"
          onClose={navigateToPermittedWorkspace}
          onReturnToPermitted={navigateToPermittedWorkspace}
        />
      </div>
    );
  }

  if (!posUnlocked) {
    return (
      <div className="min-h-screen bg-[#FFFCFB] text-[#163B5C] flex flex-col justify-between">
        <header className="bg-white border-b border-[#E8EDF2] h-20 flex items-center px-4 sm:px-8">
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-2 text-xs font-bold text-[#64748B] hover:text-[#163B5C]"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Admin Dashboard
          </Link>
        </header>
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-[#E8EDF2] shadow-xl p-7 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#0B3B24] text-white flex items-center justify-center">
                <ShieldCheck className="w-7 h-7 text-emerald-300" />
              </div>
              <h1 className="text-xl font-black text-[#0B3B24]">Verify Password to Unlock Billing</h1>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Enter your personal account password ({sessionUser?.email}) to unlock Billing &amp; Accounting for the next 4 hours.
              </p>
            </div>

            {unlockError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {unlockError}
              </div>
            )}

            <form onSubmit={handleVerifyUnlock} className="space-y-4">
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showUnlockPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  placeholder="Enter your login password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#0B3B24]"
                />
                <button
                  type="button"
                  onClick={() => setShowUnlockPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                >
                  {showUnlockPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={verifyingUnlock}
                className="w-full py-3 rounded-xl bg-[#0B3B24] hover:bg-[#1C563F] text-white font-bold text-xs uppercase tracking-wider disabled:opacity-60 transition-colors"
              >
                {verifyingUnlock ? 'Verifying...' : 'Unlock Billing & Accounting'}
              </button>
            </form>
          </div>
        </main>
        <AccessDeniedModal
          isOpen={accessDenied.open}
          moduleKey={accessDenied.moduleKey}
          message={accessDenied.message}
          onClose={() => setAccessDenied({ open: false })}
          onReturnToPermitted={navigateToPermittedWorkspace}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFCFB] text-[#163B5C] flex flex-col justify-between">
      {/* Billing Header Bar */}
      <header className="bg-white border-b border-[#E8EDF2] sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/dashboard"
              className="p-2 rounded-xl border border-[#E8EDF2] text-[#64748B] hover:text-[#ED3500] hover:bg-[#FFF8F5] transition-all"
              title="Return to Main Admin Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <img
              src="/the-indian-flowers-emblem.webp"
              alt="The Indian Flowers logo"
              className="w-9 h-9 object-contain rounded-xl border border-[#E8EDF2]"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/the-indian-flowers-emblem.png';
              }}
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-base sm:text-xl text-[#163B5C]">
                  Billing &amp; Accounting
                </h1>
              </div>
              <span className="text-xs text-[#64748B] hidden sm:block">
                Invoices, Purchases, Daily Expenses &amp; Profit &amp; Loss Statement
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={fetchInitialData}
              className="px-3 py-2 rounded-xl border border-[#E8EDF2] bg-white hover:bg-gray-50 text-[#163B5C] font-bold text-xs flex items-center gap-1.5 shadow-2xs"
              title="Refresh All Billing Data"
            >
              <RefreshCw className={`w-4 h-4 text-[#ED3500] ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh Data</span>
            </button>

            {canViewCustomers && (
              <Link
                href="/admin/dashboard?tab=customers"
                className="px-3 py-2 rounded-xl border border-[#E8EDF2] bg-white hover:bg-gray-50 text-[#163B5C] font-bold text-xs flex items-center gap-1.5 shadow-2xs"
              >
                <Users className="w-4 h-4 text-emerald-700" />
                <span className="hidden sm:inline">Store Customers</span>
              </Link>
            )}

            {canViewReports && (
              <Link
                href="/admin/dashboard?tab=reports"
                className="px-3 py-2 rounded-xl border border-[#E8EDF2] bg-white hover:bg-gray-50 text-[#163B5C] font-bold text-xs flex items-center gap-1.5 shadow-2xs"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                <span className="hidden sm:inline">Reports &amp; Excel ↗</span>
              </Link>
            )}

            <button
              onClick={() => setIsPartyModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#163B5C] hover:bg-[#0F2A42] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs"
            >
              <Users className="w-4 h-4" /> + Add Customer / Vendor Party
            </button>
          </div>
        </div>
      </header>

      {/* Main Billing Portal Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-8">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-[#E8EDF2] pb-1 overflow-x-auto scrollbar-none scroll-smooth">
          <button
            onClick={() => setActiveTab('sales')}
            className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 whitespace-nowrap transition-all ${
              activeTab === 'sales'
                ? 'border-[#ED3500] text-[#ED3500] bg-[#FFF8F5]'
                : 'border-transparent text-[#64748B] hover:text-[#163B5C]'
            }`}
          >
            <FileText className="w-4 h-4" /> 1. Sales Module
          </button>
          <button
            onClick={() => setActiveTab('purchase')}
            className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 whitespace-nowrap transition-all ${
              activeTab === 'purchase'
                ? 'border-[#ED3500] text-[#ED3500] bg-[#FFF8F5]'
                : 'border-transparent text-[#64748B] hover:text-[#163B5C]'
            }`}
          >
            <ShoppingBag className="w-4 h-4" /> 2. Purchase Module
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 whitespace-nowrap transition-all ${
              activeTab === 'expenses'
                ? 'border-[#ED3500] text-[#ED3500] bg-[#FFF8F5]'
                : 'border-transparent text-[#64748B] hover:text-[#163B5C]'
            }`}
          >
            <Receipt className="w-4 h-4" /> 3. Daily Expenses
          </button>
          {canViewReports && (
            <button
              onClick={() => setActiveTab('reports')}
              className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 whitespace-nowrap transition-all ${
                activeTab === 'reports'
                  ? 'border-[#ED3500] text-[#ED3500] bg-[#FFF8F5]'
                  : 'border-transparent text-[#64748B] hover:text-[#163B5C]'
              }`}
            >
              <PieChart className="w-4 h-4" /> 4. P&L & Tax Reports
            </button>
          )}
          <button
            onClick={() => setActiveTab('parties')}
            className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 whitespace-nowrap transition-all ${
              activeTab === 'parties'
                ? 'border-[#ED3500] text-[#ED3500] bg-[#FFF8F5]'
                : 'border-transparent text-[#64748B] hover:text-[#163B5C]'
            }`}
          >
            <Users className="w-4 h-4" /> 5. Parties Ledger ({parties.length})
          </button>
        </div>

        {/* Tab Views */}
        {loading ? (
          <div className="py-20 text-center">
            <RefreshCw className="w-8 h-8 text-[#ED3500] animate-spin mx-auto" />
          </div>
        ) : licenseState?.features?.invoicingEnabled === false ? (
          <div className="bg-slate-900 border border-slate-800 text-white rounded-3xl p-12 text-center max-w-xl mx-auto space-y-4 my-12 shadow-2xl">
            <div className="w-16 h-16 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-full flex items-center justify-center mx-auto">
              <Lock className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black">Billing & Invoicing Feature Locked</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              GST Invoicing & Accounting is not enabled in your current subscription plan ({licenseState?.planName || 'Current Plan'}).
            </p>
            <div className="pt-2">
              {sessionUser?.role === 'admin' ? (
                <Link
                  href="/admin/dashboard?tab=subscription"
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 transition inline-block"
                >
                  Return to Dashboard & Upgrade Plan ↗
                </Link>
              ) : (
                <p className="text-xs text-amber-300 font-semibold">
                  Ask your store administrator to enable Billing in Plan &amp; Subscription.
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'sales' && <SalesTabContainer products={products} />}
            {activeTab === 'purchase' && <PurchaseTabContainer products={products} />}
            {activeTab === 'expenses' && <ExpenseTabContainer />}
            {activeTab === 'reports' && canViewReports && (
              <ReportsTabContainer canViewReportsCenter={canViewReports} />
            )}
            {activeTab === 'parties' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-black text-lg text-[#163B5C]">Customers & Suppliers Directory</h3>
                    <p className="text-xs text-[#64748B]">Manage customer accounts, vendor ledgers, and balances</p>
                  </div>
                  <button
                    onClick={() => setIsPartyModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#163B5C] hover:bg-[#0F2A42] text-white font-bold text-xs uppercase shadow-xs"
                  >
                    + Add New Party
                  </button>
                </div>

                {/* Sub-Filter Tabs: All, Customers, Vendors */}
                <div className="flex items-center gap-2 border-b border-[#E8EDF2] pb-2 overflow-x-auto">
                  {[
                    { id: 'ALL', label: `All Parties (${parties.length})` },
                    {
                      id: 'CUSTOMER',
                      label: `Customers (${parties.filter((p) => p.partyType === 'CUSTOMER' || p.partyType === 'BOTH').length})`,
                    },
                    {
                      id: 'VENDOR',
                      label: `Vendors / Suppliers (${parties.filter((p) => p.partyType === 'VENDOR' || p.partyType === 'BOTH').length})`,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setPartyFilter(tab.id as any)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                        partyFilter === tab.id
                          ? 'bg-[#163B5C] text-white shadow-2xs'
                          : 'bg-white border border-[#E8EDF2] text-[#64748B] hover:text-[#163B5C]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="bg-white rounded-2xl border border-[#E8EDF2] overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#FFFCFB] border-b border-[#E8EDF2] text-[#64748B] font-bold uppercase">
                          <th className="p-4">Party Type</th>
                          <th className="p-4">Name</th>
                          <th className="p-4">Mobile Phone</th>
                          <th className="p-4">Tax ID / EIN</th>
                          <th className="p-4 text-right">Account Balance</th>
                          <th className="p-4 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8EDF2]">
                        {parties
                          .filter((p) => {
                            if (partyFilter === 'CUSTOMER') return p.partyType === 'CUSTOMER' || p.partyType === 'BOTH';
                            if (partyFilter === 'VENDOR') return p.partyType === 'VENDOR' || p.partyType === 'BOTH';
                            return true;
                          })
                          .map((p) => (
                            <tr key={p._id} className="hover:bg-[#FFFCFB]/80">
                              <td className="p-4">
                                <span
                                  className={`px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                    p.partyType === 'VENDOR'
                                      ? 'bg-amber-100 text-amber-800'
                                      : p.partyType === 'BOTH'
                                      ? 'bg-purple-100 text-purple-800'
                                      : 'bg-blue-100 text-blue-800'
                                  }`}
                                >
                                  {p.partyType}
                                </span>
                              </td>
                              <td className="p-4 font-bold text-[#163B5C]">{p.name}</td>
                              <td className="p-4 font-semibold text-gray-600">{p.phone}</td>
                              <td className="p-4 font-mono text-gray-500">{(p as any).taxId || p.gstin || 'None / Exempt'}</td>
                              <td className="p-4 text-right">
                                {p.currentBalance > 0 ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black bg-rose-50 text-rose-700 border border-rose-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                                    + {formatCurrency(p.currentBalance)} (To Receive)
                                  </span>
                                ) : p.currentBalance < 0 ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    - {formatCurrency(Math.abs(p.currentBalance))} (To Pay / Credit)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold bg-slate-100 text-slate-600 border border-slate-200">
                                    $0 (Settled)
                                  </span>
                                )}
                              </td>
                              <td className="p-4 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => setSelectedPartyForLedger(p)}
                                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#163B5C] hover:text-white text-[#163B5C] font-bold text-xs inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-[#ED3500]" /> View Orders
                                  </button>
                                  <button
                                    onClick={() => setEditingParty(p)}
                                    className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-blue-600 hover:text-white text-blue-700 font-bold text-xs inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                                    title="Edit Customer / Vendor Details"
                                  >
                                    <Edit className="w-3.5 h-3.5" /> Edit
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {isPartyModalOpen && (
        <PartyModal
          onClose={() => setIsPartyModalOpen(false)}
          onSuccess={() => fetchInitialData()}
        />
      )}

      {editingParty && (
        <PartyModal
          initialData={editingParty}
          onClose={() => setEditingParty(null)}
          onSuccess={() => fetchInitialData()}
        />
      )}

      {selectedPartyForLedger && (
        <CustomerLedgerModal
          party={selectedPartyForLedger}
          onClose={() => setSelectedPartyForLedger(null)}
        />
      )}

      <AccessDeniedModal
        isOpen={accessDenied.open}
        moduleKey={accessDenied.moduleKey}
        message={accessDenied.message}
        onClose={() => setAccessDenied({ open: false })}
        onReturnToPermitted={() => setActiveTab('sales')}
        returnLabel="Return to Sales Billing"
      />

      {/* Footer */}
      <footer className="bg-white border-t border-[#E8EDF2] py-3.5 px-6 text-xs text-[#64748B] flex items-center justify-center mt-auto">
        <p className="text-[11px] text-slate-500">
          &copy; {new Date().getFullYear()} The Indian Flowers. Storefront &amp; Order Management Console.
        </p>
      </footer>
    </div>
  );
}
