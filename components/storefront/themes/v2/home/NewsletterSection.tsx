'use client';

import React from 'react';
import { Clock, Mail, Check, CheckCircle2, Loader2 } from 'lucide-react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';

export interface V2NewsletterSectionProps {
  email: string;
  onEmailChange: (email: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  loading: boolean;
  subscribed: boolean;
  message: string;
  status: 'idle' | 'success' | 'already' | 'error';
}

const FESTIVAL_TAGS = [
  'Diwali',
  'Varalakshmi Vratham',
  'Ganesh Chaturthi',
  'Navratri',
  'Wedding Muhurtham',
];

export default function NewsletterSection({
  email,
  onEmailChange,
  onSubmit,
  loading,
  subscribed,
  message,
  status,
}: V2NewsletterSectionProps) {
  return (
    <section
      aria-labelledby="v2-newsletter-heading"
      className="py-12 sm:py-16 bg-[var(--sf-v2-surface)] border-t border-[var(--sf-v2-border-warm)]"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 320px' }}
    >
      <div className="sf-v2-container">
        <div className="sf-v2-card-botanical p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center lg:text-left max-w-xl">
            <Badge variant="rose">
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>Auspicious Flight Cutoff Alerts</span>
            </Badge>
            <h2 id="v2-newsletter-heading" className="sf-v2-h2">
              Festival &amp; Wedding Delivery Reminders
            </h2>
            <p className="text-xs sm:text-sm text-[var(--sf-v2-text-muted)] leading-relaxed">
              Fresh flowers fly in specifically for major auspicious dates. Subscribe to receive timely reminder alerts 10 days before flight order cutoffs.
            </p>
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-1.5 pt-1">
              {FESTIVAL_TAGS.map((festival) => (
                <span
                  key={festival}
                  className="px-3 py-1 rounded-full bg-[var(--sf-v2-surface)] border border-[var(--sf-v2-border-botanical)] text-[11px] font-semibold text-[var(--sf-v2-brand-900)]"
                >
                  {festival}
                </span>
              ))}
            </div>
          </div>

          <div className="w-full max-w-md shrink-0 space-y-2.5">
            <form
              onSubmit={onSubmit}
              className="flex flex-col sm:flex-row items-stretch gap-2.5"
            >
              <div className="relative flex-1">
                <Mail
                  className="w-4 h-4 text-[var(--sf-v2-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="email"
                  required
                  disabled={loading}
                  aria-label="Email address for festival delivery reminders"
                  placeholder="Enter your email for reminders"
                  value={email}
                  onChange={(e) => onEmailChange(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-[var(--sf-v2-radius-sm)] border border-[var(--sf-v2-border)] bg-[var(--sf-v2-surface)] text-sm text-[var(--sf-v2-text)] placeholder:text-[var(--sf-v2-text-muted)] focus:outline-none focus:border-[var(--sf-v2-brand-700)] disabled:opacity-60"
                />
              </div>

              <Button
                type="submit"
                variant="deep"
                size="md"
                loading={loading}
                disabled={loading || subscribed}
                className="shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Saving...</span>
                  </>
                ) : subscribed ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                    <span>Subscribed</span>
                  </>
                ) : (
                  'Get Reminders'
                )}
              </Button>
            </form>

            {message && (
              <div
                role="status"
                className={`flex items-center gap-2 text-xs font-medium px-3.5 py-2.5 rounded-xl border ${
                  status === 'error'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-[var(--sf-v2-brand-100)] text-[var(--sf-v2-brand-950)] border-[var(--sf-v2-border-botanical)]'
                }`}
              >
                {status === 'error' ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--sf-v2-rose-700)] shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[var(--sf-v2-brand-700)] shrink-0" aria-hidden="true" />
                )}
                <span>{message}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
