'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Phone,
  Mail,
  MapPin,
  Building2,
  Navigation,
  ShieldCheck,
  Truck,
  Clock,
  Facebook,
  Instagram,
  Youtube,
  ArrowRight,
  ChevronDown,
  MessageCircle,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { PinterestIcon } from '@/components/Footer';
import { sanitizeCategorySlug } from '@/lib/categoryHelpers';
import {
  CANONICAL_STOREFRONT_CATEGORIES,
  SOCIAL_LINKS_DEFAULT,
} from '@/lib/storefrontDefaults';
import type { IDeliveryMode, IPickupHub } from '@/lib/delivery';
import {
  adaptActivePickupHubs,
  adaptPickupLocations,
} from '../../../shared/data-adapters/catalogAdapter';
import type { StorefrontFooterProps } from '../../../shared/contracts/storefront';

const SOCIAL_ITEMS = [
  { name: 'Facebook', href: SOCIAL_LINKS_DEFAULT.facebook, icon: Facebook },
  { name: 'Instagram', href: SOCIAL_LINKS_DEFAULT.instagram, icon: Instagram },
  { name: 'YouTube', href: SOCIAL_LINKS_DEFAULT.youtube, icon: Youtube },
  { name: 'Pinterest', href: SOCIAL_LINKS_DEFAULT.pinterest, icon: PinterestIcon },
];

export default function StoreFooter({
  categories = [],
  onSelectCategory,
  onTrackOrderClick,
  contactPhone = '+1 (909) 379-3678',
  contactEmail = 'indianflowersorder@gmail.com',
  deliveryModes,
  pickupHubs,
}: StorefrontFooterProps) {
  const displayCategories =
    categories && categories.length > 0
      ? categories
      : CANONICAL_STOREFRONT_CATEGORIES.map((c) => ({
          _id: c._id,
          name: c.name,
          slug: c.slug,
        }));

  const [dynamicDeliveryModes, setDynamicDeliveryModes] = useState<IDeliveryMode[] | undefined>(
    deliveryModes
  );
  const [dynamicPickupHubs, setDynamicPickupHubs] = useState<IPickupHub[] | undefined>(
    pickupHubs
  );
  const [openSections, setOpenSections] = useState({
    quickLinks: false,
    customerCare: false,
    locations: false,
  });

  useEffect(() => {
    if (deliveryModes && deliveryModes.length > 0) setDynamicDeliveryModes(deliveryModes);
  }, [deliveryModes]);

  useEffect(() => {
    if (pickupHubs && pickupHubs.length > 0) setDynamicPickupHubs(pickupHubs);
  }, [pickupHubs]);

  useEffect(() => {
    if (!deliveryModes || !pickupHubs) {
      fetch('/api/settings')
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.data) {
            if (!deliveryModes && Array.isArray(data.data.deliveryModes)) {
              setDynamicDeliveryModes(data.data.deliveryModes);
            }
            if (!pickupHubs && Array.isArray(data.data.pickupHubs)) {
              setDynamicPickupHubs(data.data.pickupHubs);
            }
          }
        })
        .catch(() => {});
    }
  }, [deliveryModes, pickupHubs]);

  const effectiveHubs = adaptActivePickupHubs(dynamicPickupHubs);
  const effectivePickupLocations = adaptPickupLocations(dynamicDeliveryModes);
  const phoneDigits = contactPhone.replace(/[^0-9+]/g, '');

  const handleCategoryClick = (catName: string) => {
    if (onSelectCategory) {
      onSelectCategory(catName);
      document.getElementById('products-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const toggleSection = (key: 'quickLinks' | 'customerCare' | 'locations') => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const policyLinks = [
    { href: '/policy/shipping-policy', label: 'USA Shipping & Overnight Delivery' },
    { href: '/policy/refund-policy', label: '24-Hour Freshness Guarantee' },
    { href: '/policy/privacy-policy', label: 'Privacy Policy (CCPA/CPRA)' },
    { href: '/policy/terms-and-conditions', label: 'Terms & Conditions' },
    { href: '/policy/disclaimer', label: 'Disclaimer & Disclosures' },
    { href: '/policy/cookie-policy', label: 'Cookie & Tracking Policy' },
  ];

  return (
    <footer className="bg-[var(--sf-v2-brand-950)] text-white pt-10 pb-8 border-t border-white/10">
      <div className="sf-v2-container space-y-8">
        {/* Desktop & Tablet Editorial Footer Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <BrandLogo variant="dark" size="md" />
            <p className="text-xs sm:text-[13px] text-white/80 leading-relaxed max-w-sm">
              Fresh Indian flowers, handcrafted Jai Mala garlands, Madurai jasmine strands, and sacred pooja leaves delivered across the United States via overnight cold-chain shipping.
            </p>
            <div className="space-y-1.5 text-xs text-white/85">
              <a
                href={`tel:${phoneDigits}`}
                className="flex items-center gap-2 hover:text-emerald-200 transition-colors py-0.5"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>{contactPhone}</span>
              </a>
              <a
                href="https://wa.me/19098341722"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 hover:text-emerald-200 transition-colors py-0.5"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>WhatsApp: +1 (909) 834-1722</span>
              </a>
              <a
                href={`mailto:${contactEmail}`}
                className="flex items-center gap-2 hover:text-emerald-200 transition-colors py-0.5"
              >
                <Mail className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                <span className="truncate">{contactEmail}</span>
              </a>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              {SOCIAL_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.name}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Follow The Indian Flowers on ${item.name}`}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Mobile Accordions / Desktop Columns */}
          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={() => toggleSection('quickLinks')}
              aria-expanded={openSections.quickLinks}
              className="lg:hidden w-full flex items-center justify-between py-2.5 border-b border-white/15 text-xs font-semibold uppercase tracking-wider text-emerald-200 cursor-pointer"
            >
              <span>Quick Links &amp; Shop</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  openSections.quickLinks ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <p className="hidden lg:block text-xs font-semibold uppercase tracking-[0.1em] text-emerald-200 mb-3">
              Shop &amp; Explore
            </p>
            <ul
              className={`${
                openSections.quickLinks ? 'block' : 'hidden'
              } lg:block space-y-1.5 pt-2 lg:pt-0 text-xs text-white/80`}
            >
              <li>
                <Link href="/about" className="hover:text-white inline-flex items-center gap-1 py-0.5">
                  <ArrowRight className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                  <span>About Our Story</span>
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white inline-flex items-center gap-1 py-0.5">
                  <ArrowRight className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                  <span>Contact Us</span>
                </Link>
              </li>
              <li>
                <Link href="/blog" className="hover:text-white inline-flex items-center gap-1 py-0.5">
                  <ArrowRight className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                  <span>Floral Blog &amp; Guides</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/shop"
                  onClick={() => handleCategoryClick('All')}
                  className="hover:text-white block py-0.5"
                >
                  All Fresh Flowers
                </Link>
              </li>
              {displayCategories.map((cat) => (
                <li key={cat._id || cat.slug || cat.name}>
                  <Link
                    href={`/product-category/${cat.slug || sanitizeCategorySlug(cat.name)}`}
                    onClick={() => handleCategoryClick(cat.name)}
                    className="hover:text-white block py-0.5"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/#custom-orders-section" className="hover:text-white block py-0.5">
                  Custom Wedding Orders
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={() => toggleSection('customerCare')}
              aria-expanded={openSections.customerCare}
              className="lg:hidden w-full flex items-center justify-between py-2.5 border-b border-white/15 text-xs font-semibold uppercase tracking-wider text-emerald-200 cursor-pointer"
            >
              <span>Customer Care &amp; Legal</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  openSections.customerCare ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <p className="hidden lg:block text-xs font-semibold uppercase tracking-[0.1em] text-emerald-200 mb-3">
              Customer Care &amp; Legal
            </p>
            <ul
              className={`${
                openSections.customerCare ? 'block' : 'hidden'
              } lg:block space-y-1.5 pt-2 lg:pt-0 text-xs text-white/80`}
            >
              <li>
                {onTrackOrderClick ? (
                  <button
                    type="button"
                    onClick={onTrackOrderClick}
                    className="hover:text-white text-left py-0.5 cursor-pointer"
                  >
                    Track Your Order
                  </button>
                ) : (
                  <Link href="/?action=track" className="hover:text-white block py-0.5">
                    Track Your Order
                  </Link>
                )}
              </li>
              {policyLinks.map((policy) => (
                <li key={policy.href}>
                  <Link href={policy.href} className="hover:text-white block py-0.5">
                    {policy.label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(new CustomEvent('open-cookie-preferences'));
                    }
                  }}
                  className="hover:text-white text-left py-0.5 cursor-pointer"
                >
                  Cookie Preferences
                </button>
              </li>
            </ul>
          </div>

          {/* Pickup Hubs */}
          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={() => toggleSection('locations')}
              aria-expanded={openSections.locations}
              className="lg:hidden w-full flex items-center justify-between py-2.5 border-b border-white/15 text-xs font-semibold uppercase tracking-wider text-emerald-200 cursor-pointer"
            >
              <span>Locations &amp; Pickup Hubs</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  openSections.locations ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <p className="hidden lg:flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-emerald-200 mb-3">
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Locations &amp; Pickup Hubs</span>
            </p>
            <div
              className={`${
                openSections.locations ? 'block' : 'hidden'
              } lg:block pt-2 lg:pt-0`}
            >
              <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 space-y-3 text-xs">
                {effectiveHubs.map((hub, idx) => (
                  <div
                    key={hub.id || idx}
                    className={idx > 0 ? 'border-t border-white/10 pt-3' : ''}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{hub.title}</span>
                    </p>
                    <p className="text-white/95 font-medium pl-5 mt-1 leading-snug">
                      {hub.address}
                    </p>
                    {hub.hours && (
                      <p className="text-[11px] text-white/75 pl-5 mt-1 flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                        <span>{hub.hours}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Local Pickup Strip */}
        <div className="rounded-2xl bg-white/[0.05] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white/90 inline-flex items-center gap-1.5 shrink-0">
              <Navigation className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              <span>Local Pickup Locations:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {effectivePickupLocations.map((loc) => (
                <span
                  key={loc}
                  className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-[11px] text-white/90 font-medium"
                >
                  {loc}
                </span>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-emerald-200/80">
            Local pickup available for custom wedding garlands and bulk orders.
          </p>
        </div>

        {/* Bottom Copyright */}
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/70">
          <p>
            Copyright &copy; 2026{' '}
            <Link href="/" className="text-white font-semibold hover:text-emerald-200">
              The Indian Flowers
            </Link>
            . All Rights Reserved.
          </p>
          <div className="flex items-center gap-4 text-[11px] text-emerald-200/85">
            <span className="inline-flex items-center gap-1">
              <Truck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Nationwide Overnight Cold-Chain Delivery</span>
            </span>
            <span aria-hidden="true">&bull;</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All Prices in USD ($)</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
