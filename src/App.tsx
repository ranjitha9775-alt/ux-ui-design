/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  GiftExperienceSection,
  type GiftCardId,
  type GiftOfferSelection,
} from './components/GiftExperienceSection';
import { GravityWellIntro } from './components/GravityWellIntro';
import { Navbar } from './components/Navbar';
import { Product3DExperienceOverlay } from './components/Product3DExperienceOverlay';
import { ProductsWelcomeOverlay } from './components/ProductsWelcomeOverlay';
import {
  CartSection,
  ProductsSection,
  ProductQuickViewModal,
  WishlistSection,
} from './components/Sections';
import { SiteFooter } from './components/SiteFooter';
import { SocialStarExperience } from './components/SocialStarExperience';
import {
  INITIAL_REVIEWS,
  PRODUCTS,
  type CartItem,
  type Product,
  type SectionId,
  type SocialReview,
} from './data/catalog';
import {
  applyLocalGiftOffer,
  getLocalGiftSelection,
  isJsonResponse,
  revealLocalGiftCard,
  selectLocalGiftCard,
} from './data/giftFallbackStore';
import { mountLuxuryOrbScene, type MountedScene } from './scene/createScene';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneHandleRef = useRef<MountedScene | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const addedTimerRef = useRef<number | null>(null);

  const [contextLost, setContextLost] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [introCycle, setIntroCycle] = useState(0);
  const [showProductsWelcome, setShowProductsWelcome] = useState(false);
  const [productsWelcomeCycle, setProductsWelcomeCycle] = useState(0);
  const [activeSection, setActiveSection] = useState<SectionId>('home');
  const [wishlistIds, setWishlistIds] = useState<string[]>([
    'pocket-sunset',
    'nacre-seashell',
  ]);
  const [cartItems, setCartItems] = useState<CartItem[]>([
    { product: PRODUCTS[0], quantity: 1 },
  ]);
  const [reviews, setReviews] = useState<SocialReview[]>(INITIAL_REVIEWS);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [archiveJustUnlocked, setArchiveJustUnlocked] = useState(false);
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [experienceProduct, setExperienceProduct] = useState<Product | null>(null);

  // Server-enforced one-time Gift Campaign state
  const [giftLoading, setGiftLoading] = useState(true);
  const [giftExpired, setGiftExpired] = useState(false);
  const [giftExpiresAt, setGiftExpiresAt] = useState('2026-12-31T23:59:59.000Z');
  const [giftSelection, setGiftSelection] = useState<GiftOfferSelection | null>(null);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [incomingReferralCode, setIncomingReferralCode] = useState<string | null>(null);

  // Mount the live 3D WebGL scene once and preserve it across all section switches
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const mounted = mountLuxuryOrbScene(
      container,
      () => setContextLost(true),
      () => setContextLost(false),
      true
    );
    sceneHandleRef.current = mounted;

    return () => {
      sceneHandleRef.current = null;
      mounted.dispose();
    };
  }, []);

  // Reset scroll position when switching SPA sections
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeSection]);

  // Close quick-view modal on Escape key
  useEffect(() => {
    if (!inspectedProduct) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedProduct(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inspectedProduct]);

  useEffect(() => {
    let active = true;
    fetch('/api/gift/status', { credentials: 'include' })
      .then((res) => (res.ok && isJsonResponse(res) ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) {
          setGiftExpiresAt(data.expiresAt ?? '2026-12-31T23:59:59.000Z');
          setGiftExpired(Boolean(data.expired));
          if (data.selection) {
            setGiftSelection(data.selection);
            return;
          }
        }
        const localSaved = getLocalGiftSelection();
        if (localSaved) {
          setGiftSelection(localSaved);
        }
      })
      .catch(() => {
        if (!active) return;
        const localSaved = getLocalGiftSelection();
        if (localSaved) {
          setGiftSelection(localSaved);
        }
      })
      .finally(() => {
        if (active) setGiftLoading(false);
      });

    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref')?.trim().toUpperCase() ?? '';
    if (/^UOC-[A-Z0-9]{4,10}$/.test(refParam)) {
      setIncomingReferralCode(refParam);
      fetch('/api/social-star/track-ref', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ code: refParam }),
      }).catch(() => {
        // Ignore transient tracking failures
      });
    }

    return () => {
      active = false;
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const flashAddedFeedback = (productId: string) => {
    setRecentlyAddedId(productId);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setRecentlyAddedId(null);
    }, 1500);
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleAddToCart = (product: Product) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    flashAddedFeedback(product.id);
  };

  const handleSelectGiftCard = async (cardId: GiftCardId) => {
    setGiftError(null);
    try {
      const res = await fetch('/api/gift/select', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ cardId }),
      });
      if (isJsonResponse(res)) {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          if (data?.selection) setGiftSelection(data.selection);
          setGiftError(data?.error ?? 'Only one card can be selected per campaign.');
          return;
        }
        if (data?.selection) {
          setGiftSelection(data.selection);
          return;
        }
      }
    } catch {
      // Static deploy / offline fallback handled below
    }

    const local = selectLocalGiftCard(cardId);
    setGiftSelection(local.selection);
    if (local.conflict) {
      setGiftError('Only one lucky card may be selected per promotional campaign.');
    }
  };

  const handleRevealGiftCard = async () => {
    setGiftError(null);
    try {
      const res = await fetch('/api/gift/reveal', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (isJsonResponse(res)) {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setGiftError(data?.error ?? 'Unable to verify reveal.');
          return;
        }
        if (data?.selection) {
          setGiftSelection(data.selection);
          return;
        }
      }
    } catch {
      // Static deploy / offline fallback handled below
    }

    const revealed = revealLocalGiftCard(giftSelection);
    if (revealed) {
      setGiftSelection(revealed);
    }
  };

  const handleApplyGiftOffer = async () => {
    setGiftError(null);
    try {
      const res = await fetch('/api/gift/apply', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (isJsonResponse(res)) {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setGiftError(data?.error ?? 'Unable to apply offer.');
          return;
        }
        if (data?.selection) {
          setGiftSelection(data.selection);
          return;
        }
      }
    } catch {
      // Static deploy / offline fallback handled below
    }

    const applied = applyLocalGiftOffer(giftSelection);
    if (applied) {
      setGiftSelection(applied);
    }
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const handleAddReview = (newReview: Omit<SocialReview, 'id' | 'date'>) => {
    const entry: SocialReview = {
      ...newReview,
      id: `rev-${Date.now()}`,
      date: 'Just now',
    };
    setReviews((prev) => [entry, ...prev]);
  };

  const handleNavigate = (section: SectionId) => {
    setInspectedProduct(null);
    setExperienceProduct(null);
    if (section === 'products') {
      setActiveSection('products');
      setArchiveJustUnlocked(false);
      sceneHandleRef.current?.setPaused(true);
      setProductsWelcomeCycle((c) => c + 1);
      setShowProductsWelcome(true);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
      }
      return;
    }
    setArchiveJustUnlocked(false);
    setShowProductsWelcome(false);
    setActiveSection(section);
    if (!showIntro) {
      sceneHandleRef.current?.setPaused(section === 'gift' || section === 'social');
    }
  };

  const handleOpen3DExperience = (product: Product) => {
    setInspectedProduct(null);
    setExperienceProduct(product);
    sceneHandleRef.current?.setPaused(true);
  };

  const handleClose3DExperience = () => {
    setExperienceProduct(null);
    if (!showIntro && !showProductsWelcome && activeSection !== 'gift' && activeSection !== 'social') {
      sceneHandleRef.current?.setPaused(false);
    }
  };

  const handleBuyNow = (product: Product) => {
    handleAddToCart(product);
    setInspectedProduct(null);
    setExperienceProduct(null);
    setShowProductsWelcome(false);
    setActiveSection('cart');
    if (!showIntro) {
      sceneHandleRef.current?.setPaused(false);
    }
  };

  const handleReplayIntro = () => {
    setShowProductsWelcome(false);
    setExperienceProduct(null);
    setActiveSection('home');
    setInspectedProduct(null);
    sceneHandleRef.current?.setPaused(true);
    setIntroCycle((c) => c + 1);
    setShowIntro(true);
  };

  const isHome = activeSection === 'home';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#020810] text-slate-100 flex flex-col">
      {/* Persistent Live 3D WebGL Scene */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full pointer-events-auto"
        aria-label="Animated 3D celestial glass orb and golden core scene"
      />

      {contextLost && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 76% 68%, rgba(14, 116, 144, 0.35), rgba(2, 8, 16, 0.96) 65%)',
          }}
        />
      )}

      {/* Subtle Readability Scrim for Non-Home Sections (No backdrop-blur over WebGL) */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 pointer-events-none transition-opacity duration-300 bg-[#020810]/82 ${
          isHome ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Persistent Single-Page Navigation Bar */}
      <Navbar
        activeSection={activeSection}
        onSelectSection={handleNavigate}
        wishlistCount={wishlistIds.length}
        cartCount={cartCount}
      />

      {/* Single-Page Active Section Stage */}
      <main
        ref={scrollContainerRef}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto pointer-events-auto"
      >
        <AnimatePresence mode="wait">
          {activeSection === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="relative w-full min-h-[calc(100dvh-5.75rem)] md:min-h-[calc(100dvh-4rem)] flex flex-col justify-between px-6 sm:px-12 lg:px-16 py-6 sm:py-9"
            >
              {/* Center-Left Hero Typography (Unchanged Homepage Design) */}
              <section className="my-auto max-w-[1280px]">
                {/* Eyebrow Capsule */}
                <div className="relative inline-flex items-center gap-3 px-4 py-1.5 rounded-full border border-white/25 bg-[#061320]/45 mb-6 sm:mb-8">
                  <span
                    aria-hidden="true"
                    className="absolute -left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(248, 133, 114, 0.38) 0%, rgba(248, 133, 114, 0) 70%)',
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="relative w-2 h-2 rounded-full bg-[#f59784] shadow-[0_0_8px_rgba(245,151,132,0.85)]"
                  />
                  <span className="relative font-luxury-sans text-[10px] sm:text-[11px] font-medium tracking-[0.23em] text-slate-200/90 uppercase whitespace-nowrap">
                    THE WORLD&apos;S MOST USELESS COMPANY
                  </span>
                </div>

                {/* Italic Serif Tagline */}
                <p className="font-editorial-italic italic text-[20px] sm:text-[26px] lg:text-[30px] text-[#edd5a5] tracking-[0.015em] mb-2 sm:mb-3 drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
                  Expect Nothing. Discover Everything.
                </p>

                {/* 3-Line Sculpted Display Headline */}
                <h1 className="font-display-serif font-semibold uppercase tracking-[0.025em] leading-[1.06] text-[clamp(1.85rem,5.2vw,5.15rem)] select-text">
                  {/* Line 1: Ice Cyan -> Pearlescent White + Cyan Anamorphic Flare */}
                  <span className="relative block whitespace-nowrap">
                    <span
                      className="bg-clip-text text-transparent"
                      style={{
                        backgroundImage:
                          'linear-gradient(92deg, #c9f6ff 0%, #99e9f5 38%, #e4fbff 70%, #8be4f5 100%)',
                        filter: 'drop-shadow(0 4px 18px rgba(0, 0, 0, 0.55))',
                      }}
                    >
                      YOU HAVE EVERYTHING.
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute left-[46%] -bottom-[3px] w-[19%] h-[4px] pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(ellipse at center, rgba(224,251,255,0.95) 0%, rgba(56,189,248,0.65) 38%, rgba(56,189,248,0) 75%)',
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-[53%] -bottom-[14px] w-7 h-7 rounded-full pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(165,243,252,0.85) 0%, rgba(34,211,238,0.28) 45%, rgba(34,211,238,0) 75%)',
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-[2%] -bottom-[2px] w-[10%] h-[3px] pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(ellipse at center, rgba(186,230,253,0.9) 0%, rgba(56,189,248,0) 75%)',
                      }}
                    />
                  </span>

                  {/* Line 2: Brushed Champagne Gold + Golden Anamorphic Flare */}
                  <span className="relative block whitespace-nowrap mt-1">
                    <span
                      className="bg-clip-text text-transparent"
                      style={{
                        backgroundImage:
                          'linear-gradient(180deg, #fae2b8 0%, #d8a556 52%, #a26e26 100%)',
                        filter: 'drop-shadow(0 4px 18px rgba(0, 0, 0, 0.6))',
                      }}
                    >
                      EXCEPT SOMETHING
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute left-[11%] -bottom-[3px] w-[18%] h-[4px] pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(ellipse at center, rgba(255,244,214,0.95) 0%, rgba(245,158,11,0.65) 40%, rgba(245,158,11,0) 75%)',
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-[18.5%] -bottom-[14px] w-7 h-7 rounded-full pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(254,240,199,0.85) 0%, rgba(245,158,11,0.25) 45%, rgba(245,158,11,0) 75%)',
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-[66.5%] -top-[10px] w-[2px] h-[34px] pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(253,230,138,0) 0%, rgba(253,230,138,0.85) 50%, rgba(253,230,138,0) 100%)',
                      }}
                    />
                  </span>

                  {/* Line 3: Gold transitioning smoothly to Pearlescent Silver-White */}
                  <span className="relative block whitespace-nowrap mt-1">
                    <span
                      className="bg-clip-text text-transparent"
                      style={{
                        backgroundImage:
                          'linear-gradient(90deg, #c89143 0%, #f1cc8b 24%, #deb268 42%, #f1f5f9 62%, #e2e8f0 100%)',
                        filter: 'drop-shadow(0 4px 18px rgba(0, 0, 0, 0.6))',
                      }}
                    >
                      YOU DON&apos;T NEED.
                    </span>
                  </span>
                </h1>
              </section>

              {/* Bottom Center CTA & Subtle Replay Option */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pb-1 sm:pb-3">
                <div className="sm:flex-1 flex justify-start">
                  <button
                    type="button"
                    onClick={handleReplayIntro}
                    className="pointer-events-auto inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 font-luxury-sans text-[10px] sm:text-[11px] font-medium tracking-[0.18em] uppercase text-slate-400/75 hover:text-[#edd5a5] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>Replay Intro</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleNavigate('products')}
                  className="pointer-events-auto font-luxury-sans text-[11px] sm:text-[12px] font-medium tracking-[0.28em] uppercase text-slate-300/85 hover:text-white border border-white/25 hover:border-cyan-300/60 bg-[#030b14]/45 hover:bg-[#071828]/70 px-7 sm:px-9 py-3.5 transition-colors duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
                >
                  EXPLORE THE ABSURD
                </button>

                <div className="hidden sm:block sm:flex-1" aria-hidden="true" />
              </div>

              {/* Subtle 4-Point Silver Sparkle near Lower-Right Pedestal */}
              <svg
                width="28"
                height="28"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
                className="absolute right-12 bottom-24 z-10 pointer-events-none text-slate-300/45"
              >
                <path
                  d="M14 0C14.8 9.2 18.8 13.2 28 14C18.8 14.8 14.8 18.8 14 28C13.2 18.8 9.2 14.8 0 14C9.2 13.2 13.2 9.2 14 0Z"
                  fill="currentColor"
                />
              </svg>
            </motion.div>
          )}

          {activeSection === 'products' && !showProductsWelcome && (
            <motion.div
              key="products"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            >
              <ProductsSection
                products={PRODUCTS}
                wishlistIds={wishlistIds}
                recentlyAddedId={recentlyAddedId}
                archiveJustUnlocked={archiveJustUnlocked}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
                onInspect={setInspectedProduct}
              />
            </motion.div>
          )}

          {activeSection === 'wishlist' && (
            <motion.div
              key="wishlist"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <WishlistSection
                products={PRODUCTS}
                wishlistIds={wishlistIds}
                recentlyAddedId={recentlyAddedId}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
                onInspect={setInspectedProduct}
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}

          {activeSection === 'social' && (
            <motion.div
              key="social"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <SocialStarExperience
                products={PRODUCTS}
                reviews={reviews}
                wishlistIds={wishlistIds}
                recentlyAddedId={recentlyAddedId}
                incomingReferralCode={incomingReferralCode}
                onAddReview={handleAddReview}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
                onInspect={setInspectedProduct}
              />
            </motion.div>
          )}

          {activeSection === 'gift' && (
            <motion.div
              key="gift"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <GiftExperienceSection
                campaignLoading={giftLoading}
                campaignExpired={giftExpired}
                expiresAt={giftExpiresAt}
                selection={giftSelection}
                errorMessage={giftError}
                onSelectCard={handleSelectGiftCard}
                onRevealCard={handleRevealGiftCard}
                onApplyOffer={handleApplyGiftOffer}
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}

          {activeSection === 'cart' && (
            <motion.div
              key="cart"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <CartSection
                items={cartItems}
                appliedOffer={
                  giftSelection && giftSelection.revealed && giftSelection.appliedToCart && !giftExpired
                    ? giftSelection
                    : null
                }
                onUpdateQty={handleUpdateQty}
                onRemoveItem={handleRemoveCartItem}
                onClearCart={handleClearCart}
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact Footer-Top Team Signature */}
        <div className="relative z-10 w-full px-6 pt-4 pb-7 text-center">
          <div
            aria-hidden="true"
            className="h-[1px] w-full max-w-xs mx-auto mb-5 bg-gradient-to-r from-transparent via-[#edd5a5]/45 to-transparent"
          />
          <p className="font-luxury-sans text-[10px] tracking-[0.28em] uppercase text-[#edd5a5]/75">
            A CREATIVE EXPERIENCE BY
          </p>
          <p className="mt-1 font-display-serif text-lg sm:text-xl font-semibold tracking-[0.16em] uppercase text-[#edd5a5]">
            THE CREATIVE CLASH
          </p>
          <p className="mt-1 font-luxury-sans text-[10px] sm:text-[11px] tracking-[0.24em] uppercase text-[#edd5a5]/65">
            TEAM ID · TEAM-26-0009
          </p>
        </div>

        {/* Existing Website Footer */}
        <SiteFooter onNavigate={handleNavigate} />
      </main>

      {/* Product Quick-View Modal */}
      <ProductQuickViewModal
        product={inspectedProduct}
        isWishlisted={
          inspectedProduct ? wishlistIds.includes(inspectedProduct.id) : false
        }
        justAdded={
          inspectedProduct ? recentlyAddedId === inspectedProduct.id : false
        }
        onClose={() => setInspectedProduct(null)}
        onToggleWishlist={handleToggleWishlist}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onOpen3D={handleOpen3DExperience}
      />

      {/* Dedicated Full-Screen 3D Experience for Selected Product */}
      <Product3DExperienceOverlay
        product={experienceProduct}
        justAdded={
          experienceProduct ? recentlyAddedId === experienceProduct.id : false
        }
        onClose={handleClose3DExperience}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      {/* Full-Screen 3D Welcome Reveal before Products */}
      {showProductsWelcome && activeSection === 'products' && !showIntro && (
        <ProductsWelcomeOverlay
          key={productsWelcomeCycle}
          onRevealed={(unlockedFromArchive) => {
            setArchiveJustUnlocked(Boolean(unlockedFromArchive));
            setShowProductsWelcome(false);
            if (!showIntro) {
              sceneHandleRef.current?.setPaused(false);
            }
          }}
        />
      )}

      {/* Full-Screen 3D Gravity Well Welcome Intro */}
      {showIntro && (
        <GravityWellIntro
          key={introCycle}
          onRevealStart={() => sceneHandleRef.current?.setPaused(false)}
          onComplete={() => setShowIntro(false)}
        />
      )}
    </div>
  );
}
