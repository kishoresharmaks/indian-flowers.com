'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Store, Heart, ShoppingBag, User } from 'lucide-react';
import { WhatsAppFloatingButton } from '@/components/MobileBottomNav';
import type { StorefrontMobileBottomNavProps } from '../../../shared/contracts/storefront';

export default function MobileBottomNav({
  cartCount = 0,
  wishlistCount = 0,
  onOpenCart,
  onOpenWishlist,
  onOpenShop,
  customer,
  whatsappPhone,
}: StorefrontMobileBottomNavProps) {
  const router = useRouter();
  const [isBouncing, setIsBouncing] = useState(false);
  const prevCountRef = useRef(cartCount);

  useEffect(() => {
    if (cartCount > prevCountRef.current) {
      setIsBouncing(true);
      const timer = setTimeout(() => setIsBouncing(false), 450);
      prevCountRef.current = cartCount;
      return () => clearTimeout(timer);
    }
    prevCountRef.current = cartCount;
  }, [cartCount]);

  return (
    <>
      <nav
        aria-label="Mobile Storefront Quick Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-[var(--sf-v2-surface)] border-t border-[var(--sf-v2-border-warm)] px-2 py-1.5 flex items-center justify-around h-15"
        style={{ boxShadow: '0 -4px 20px rgba(11, 59, 36, 0.08)' }}
      >
        <button
          type="button"
          onClick={() => (onOpenShop ? onOpenShop() : router.push('/#products-section'))}
          className="flex flex-col items-center justify-center flex-1 py-1 text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-brand-900)] cursor-pointer"
        >
          <Store className="w-4.5 h-4.5" aria-hidden="true" />
          <span className="text-[10.5px] font-semibold mt-0.5">Shop</span>
        </button>

        <button
          type="button"
          onClick={() => (onOpenWishlist ? onOpenWishlist() : router.push('/?action=wishlist'))}
          className="flex flex-col items-center justify-center flex-1 py-1 text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-rose-700)] relative cursor-pointer"
        >
          <div className="relative">
            <Heart className="w-4.5 h-4.5" aria-hidden="true" />
            {wishlistCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-[var(--sf-v2-rose-700)] text-white text-[9px] font-bold min-w-[15px] h-[15px] px-0.5 rounded-full flex items-center justify-center tabular-nums">
                {wishlistCount}
              </span>
            )}
          </div>
          <span className="text-[10.5px] font-semibold mt-0.5">Wishlist</span>
        </button>

        <button
          type="button"
          onClick={() => (onOpenCart ? onOpenCart() : router.push('/?action=cart'))}
          className="flex flex-col items-center justify-center flex-1 py-1 text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-brand-900)] relative cursor-pointer"
        >
          <div className="relative">
            <ShoppingBag className="w-4.5 h-4.5" aria-hidden="true" />
            <span
              className={`absolute -top-1.5 -right-2.5 bg-[var(--sf-v2-brand-950)] text-white text-[9px] font-bold min-w-[15px] h-[15px] px-0.5 rounded-full flex items-center justify-center tabular-nums transition-transform duration-300 ${
                isBouncing ? 'scale-125' : 'scale-100'
              }`}
            >
              {cartCount}
            </span>
          </div>
          <span className="text-[10.5px] font-semibold mt-0.5">Cart</span>
        </button>

        <button
          type="button"
          onClick={() => router.push(customer ? '/account' : '/login')}
          className="flex flex-col items-center justify-center flex-1 py-1 text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-brand-900)] cursor-pointer"
        >
          <User className="w-4.5 h-4.5" aria-hidden="true" />
          <span className="text-[10.5px] font-semibold mt-0.5">
            {customer ? 'Account' : 'Sign In'}
          </span>
        </button>
      </nav>

      <WhatsAppFloatingButton phone={whatsappPhone} />
    </>
  );
}
