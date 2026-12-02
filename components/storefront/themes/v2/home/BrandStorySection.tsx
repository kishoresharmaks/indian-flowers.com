'use client';

import React from 'react';
import { Flower2, Plane, Clock, Sparkles } from 'lucide-react';
import SectionHeading from '../ui/SectionHeading';
import Badge from '../ui/Badge';

interface StoryStep {
  number: string;
  tag: string;
  title: string;
  description: string;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STORY_STEPS: StoryStep[] = [
  {
    number: '01',
    tag: 'Origin Harvest',
    title: 'Dawn Hand-Picking',
    description:
      'Harvested at dawn from trusted floral farms across Madurai and Bengaluru while petals remain tight and dew-fresh.',
    detail: 'Madurai Malli, Rose Petals, Sacred Tulsi',
    icon: Flower2,
  },
  {
    number: '02',
    tag: 'Handcrafted',
    title: 'Artisan Garland Stringing',
    description:
      'Master garland artisans hand-string each Jai Mala and jasmine strand using traditional cotton twine for balanced drape.',
    detail: 'Balanced for wedding sherwanis & lehengas',
    icon: Sparkles,
  },
  {
    number: '03',
    tag: 'Temperature Monitored',
    title: 'Cold-Chain Air Cargo',
    description:
      'Packed into thermal-insulated containers with gel ice packs maintaining 38°F–42°F in pressurized aircraft cabins.',
    detail: 'FedEx Priority Overnight & Southwest Cargo',
    icon: Plane,
  },
  {
    number: '04',
    tag: 'Ceremony Arrival',
    title: 'Guaranteed On-Time Delivery',
    description:
      'Direct doorstep arrival to your home, banquet hall, or temple venue in time for your auspicious Muhurtham or morning puja.',
    detail: 'Arrives crisp, fragrant, and ceremonial-ready',
    icon: Clock,
  },
];

export default function BrandStorySection() {
  return (
    <section
      aria-labelledby="v2-brand-story-heading"
      className="py-12 sm:py-16 bg-[var(--sf-v2-ivory-soft)] border-b border-[var(--sf-v2-border-warm)]"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 540px' }}
    >
      <div className="sf-v2-container space-y-8 sm:space-y-10">
        <SectionHeading
          align="center"
          eyebrow="Our Cold-Chain Craftsmanship"
          title="From Dawn Farms to Your Sacred Celebration"
          subtitle="Every flower strand and wedding garland follows a temperature-controlled path from Indian floral farms to our Fontana, California HQ and Midwest hub."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {STORY_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <article
                key={step.number}
                className="sf-v2-card-product p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-10 h-10 rounded-xl bg-[var(--sf-v2-brand-100)] text-[var(--sf-v2-brand-950)] flex items-center justify-center border border-[var(--sf-v2-border-botanical)]">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-bold tracking-widest text-[var(--sf-v2-rose-700)] tabular-nums">
                      {step.number}
                    </span>
                  </div>
                  <Badge variant="ivory">{step.tag}</Badge>
                  <h3 className="text-base font-bold text-[var(--sf-v2-brand-950)] tracking-[-0.02em]">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[var(--sf-v2-text-muted)] leading-relaxed">
                    {step.description}
                  </p>
                </div>

                <p className="pt-3 border-t border-[var(--sf-v2-border)] text-[11px] font-semibold text-[var(--sf-v2-brand-700)]">
                  {step.detail}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
