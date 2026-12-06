import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Gift,
  Heart,
  Mail,
  MapPin,
  Minus,
  Plus,
  Rotate3d,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatPrice,
  type CartItem,
  type Product,
  type SectionId,
  type SocialReview,
} from '../data/catalog';
import { mountMysteryObjectScene } from '../scene/mysteryObjectScene';
import type { GiftOfferSelection } from './GiftExperienceSection';
import { ProductCard } from './ProductCard';

interface SectionHeaderProps {
  kicker: string;
  title: string;
  subtitle: string;
}

function SectionHeader({ kicker, title, subtitle }: SectionHeaderProps) {
  return (
    <div className="mb-8 sm:mb-10 max-w-3xl">
      <p className="font-luxury-sans text-[11px] tracking-[0.24em] uppercase text-[#edd5a5] mb-2">
        {kicker}
      </p>
      <h2 className="font-display-serif text-2xl sm:text-4xl font-semibold text-slate-100 tracking-wide uppercase">
        {title}
      </h2>
      <p className="mt-2.5 font-luxury-sans text-sm sm:text-base text-slate-300/85 leading-relaxed">
        {subtitle}
      </p>
    </div>
  );
}

/* ============================================================================
   1. PRODUCTS SECTION
   ============================================================================ */
interface ProductsSectionProps {
  products: Product[];
  wishlistIds: string[];
  recentlyAddedId: string | null;
  archiveJustUnlocked?: boolean;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product) => void;
  onInspect: (product: Product) => void;
}

export function ProductsSection({
  products,
  wishlistIds,
  recentlyAddedId,
  archiveJustUnlocked = false,
  onToggleWishlist,
  onAddToCart,
  onInspect,
}: ProductsSectionProps) {
  const mysteryMountRef = useRef<HTMLDivElement | null>(null);
  const [mysteryContextLost, setMysteryContextLost] = useState(false);

  useEffect(() => {
    const container = mysteryMountRef.current;
    if (!container) return;

    const mounted = mountMysteryObjectScene(
      container,
      () => setMysteryContextLost(true),
      () => setMysteryContextLost(false)
    );

    return () => {
      mounted.dispose();
    };
  }, []);

  return (
    <section className="relative max-w-[1320px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14">
      {/* Subtle Golden Ring Expansion Flash When Entering From The Golden Archive Unlock */}
      {archiveJustUnlocked && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0.45, scale: 0.72 }}
          animate={{ opacity: 0, scale: 1.35 }}
          transition={{ duration: 0.95, ease: 'easeOut' }}
          className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center"
        >
          <div className="w-[520px] h-[520px] rounded-full border border-[#F2CA74]/45 shadow-[0_0_90px_rgba(242,202,116,0.22)]" />
        </motion.div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 sm:mb-10">
        <div className="max-w-2xl">
          <p className="font-luxury-sans text-[11px] tracking-[0.24em] uppercase text-[#edd5a5] mb-2">
            The Permanent Archive
          </p>
          <h2 className="font-display-serif text-2xl sm:text-4xl font-semibold text-slate-100 tracking-wide uppercase">
            THINGS YOU NEVER KNEW YOU NEEDED
          </h2>
          <p className="mt-2.5 font-luxury-sans text-sm sm:text-base text-slate-300/85 leading-relaxed">
            Strangely fascinating. Completely unnecessary. Impossible to ignore.
          </p>
        </div>

        {/* Floating 3D Mystery Object with Glowing Orbital Animations */}
        <div className="relative w-full md:w-[270px] lg:w-[320px] h-[200px] sm:h-[220px] shrink-0 self-center md:self-auto">
          <div
            ref={mysteryMountRef}
            className="w-full h-full"
            aria-label="Floating 3D mystery artifact with glowing orbital rings"
          />
          {mysteryContextLost && (
            <div
              className="absolute inset-0 flex items-center justify-center border border-cyan-300/20 bg-[#05101c]/70"
              aria-hidden="true"
            >
              <span className="font-display-serif text-xs tracking-[0.2em] uppercase text-[#edd5a5]">
                Mystery Artifact
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
        {products.map((product, index) =>
          archiveJustUnlocked ? (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: 0.45,
                delay: Math.min(index, 9) * 0.055,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="relative"
            >
              <ProductCard
                product={product}
                isWishlisted={wishlistIds.includes(product.id)}
                justAdded={recentlyAddedId === product.id}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={onAddToCart}
                onInspect={onInspect}
              />
            </motion.div>
          ) : (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              justAdded={recentlyAddedId === product.id}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
              onInspect={onInspect}
            />
          )
        )}
      </div>
    </section>
  );
}

/* ============================================================================
   2. WISHLIST SECTION
   ============================================================================ */
interface WishlistSectionProps {
  products: Product[];
  wishlistIds: string[];
  recentlyAddedId: string | null;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product) => void;
  onInspect: (product: Product) => void;
  onNavigate: (section: SectionId) => void;
}

export function WishlistSection({
  products,
  wishlistIds,
  recentlyAddedId,
  onToggleWishlist,
  onAddToCart,
  onInspect,
  onNavigate,
}: WishlistSectionProps) {
  const savedProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14">
      <SectionHeader
        kicker="Saved Artifacts"
        title="Your Private Wishlist"
        subtitle="Keep track of the unexpected objects catching your eye and move them seamlessly into your shopping bag whenever you are ready."
      />

      {savedProducts.length === 0 ? (
        <div className="bg-[#06121f]/90 border border-white/12 p-10 sm:p-14 text-center max-w-xl mx-auto">
          <Heart className="w-8 h-8 text-slate-500 mx-auto mb-4" />
          <h3 className="font-display-serif text-xl text-slate-100 uppercase tracking-wide mb-2">
            Your Wishlist Is Empty
          </h3>
          <p className="font-luxury-sans text-sm text-slate-400 mb-6">
            Explore our collection and tap the heart icon on any object to save it here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-2 px-6 py-3 text-xs font-luxury-sans font-medium tracking-[0.18em] uppercase bg-[#0a2238] hover:bg-[#103252] border border-cyan-300/45 text-slate-100 cursor-pointer transition-colors"
          >
            <span>Browse Collection</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {savedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={true}
              justAdded={recentlyAddedId === product.id}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
              onInspect={onInspect}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/* ============================================================================
   3. SOCIAL STAR SECTION (Reviews + Featured Products)
   ============================================================================ */
interface SocialStarSectionProps {
  products: Product[];
  reviews: SocialReview[];
  wishlistIds: string[];
  recentlyAddedId: string | null;
  onAddReview: (review: Omit<SocialReview, 'id' | 'date'>) => void;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product) => void;
  onInspect: (product: Product) => void;
}

export function SocialStarSection({
  products,
  reviews,
  wishlistIds,
  recentlyAddedId,
  onAddReview,
  onToggleWishlist,
  onAddToCart,
  onInspect,
}: SocialStarSectionProps) {
  const [author, setAuthor] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!author.trim() || !quote.trim()) return;
    onAddReview({
      author: author.trim(),
      role: role.trim() || 'Collector',
      location: location.trim() || 'Worldwide',
      rating,
      quote: quote.trim(),
      productId,
    });
    setAuthor('');
    setRole('');
    setLocation('');
    setQuote('');
    setRating(5);
    setSubmitted(true);
    window.setTimeout(() => setSubmitted(false), 3500);
  };

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14">
      <SectionHeader
        kicker="Social Star · Collector Community"
        title="Voices From The Unnecessary"
        subtitle="Real impressions from architects, industrial designers, and collectors who gave an unexpected object a permanent place on their desk."
      />

      {/* Collector Reviews Paired With Featured Objects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 mb-12">
        {reviews.map((rev) => {
          const featured = products.find((p) => p.id === rev.productId) ?? products[0];
          const isSaved = wishlistIds.includes(featured.id);
          const isAdded = recentlyAddedId === featured.id;
          return (
            <article
              key={rev.id}
              className="bg-[#06121f]/92 border border-white/12 p-6 flex flex-col justify-between gap-6"
            >
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-1 text-[#edd5a5]" aria-label={`${rev.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < rev.rating ? 'fill-current' : 'text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-luxury-sans text-slate-400">
                    {rev.date}
                  </span>
                </div>

                <blockquote className="font-editorial-italic italic text-xl sm:text-2xl text-slate-100 leading-snug mb-4">
                  &ldquo;{rev.quote}&rdquo;
                </blockquote>

                <div className="text-xs font-luxury-sans text-slate-300">
                  <span className="font-semibold text-white">{rev.author}</span>
                  <span aria-hidden="true" className="mx-2 text-slate-500">·</span>
                  <span className="text-slate-400">{rev.role}</span>
                  <span aria-hidden="true" className="mx-2 text-slate-500">/</span>
                  <span className="text-slate-400">{rev.location}</span>
                </div>
              </div>

              {/* Adjacent Featured Product Strip */}
              <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onInspect(featured)}
                  className="flex items-center gap-3.5 text-left cursor-pointer group"
                >
                  <img
                    src={featured.image}
                    alt={featured.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-12 object-cover border border-white/15 shrink-0"
                  />
                  <div>
                    <p className="font-display-serif text-sm text-slate-100 group-hover:text-cyan-200 transition-colors">
                      {featured.name}
                    </p>
                    <p className="text-xs font-luxury-sans text-[#edd5a5] tabular-nums">
                      {formatPrice(featured.price)}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(featured.id)}
                    aria-label={`Wishlist ${featured.name}`}
                    className={`w-9 h-9 flex items-center justify-center border cursor-pointer transition-colors ${
                      isSaved
                        ? 'bg-[#2a1219] border-[#f59784]/60 text-[#f59784]'
                        : 'bg-[#040d18] border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToCart(featured)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] text-[11px] font-luxury-sans font-medium tracking-[0.14em] uppercase border cursor-pointer transition-colors whitespace-nowrap ${
                      isAdded
                        ? 'bg-cyan-500/20 border-cyan-300/70 text-cyan-100'
                        : 'bg-[#081726] hover:bg-[#0e263d] border-white/20 text-slate-100'
                    }`}
                  >
                    {isAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5 text-cyan-300" />}
                    <span>{isAdded ? 'Added' : 'Add to Cart'}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Interactive Share Your Review Form */}
      <div className="bg-[#06121f]/92 border border-white/12 p-6 sm:p-8 max-w-3xl">
        <h3 className="font-display-serif text-lg sm:text-xl font-semibold text-slate-100 uppercase tracking-wide mb-1.5">
          Submit a Collector Impression
        </h3>
        <p className="font-luxury-sans text-xs sm:text-sm text-slate-400 mb-6">
          Own an unexpected object? Share how it lives in your space.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Your Name"
              className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/60"
            />
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Role (e.g. Architect)"
              className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/60"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City"
              className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/60"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              aria-label="Featured object"
              className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 focus:outline-none focus:border-cyan-300/60"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between px-3.5 py-2 bg-[#030a12] border border-white/15">
              <span className="text-xs font-luxury-sans text-slate-400 uppercase tracking-wider">
                Rating
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= rating
                          ? 'text-[#edd5a5] fill-current'
                          : 'text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <textarea
            required
            rows={3}
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder="Describe how your unexpected object fits into your studio or home..."
            className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/60"
          />

          <div className="flex items-center justify-between gap-4">
            <button
              type="submit"
              className="px-6 py-2.5 min-h-[42px] text-xs font-luxury-sans font-medium tracking-[0.18em] uppercase bg-[#0a2238] hover:bg-[#103252] border border-cyan-300/45 text-slate-100 cursor-pointer transition-colors"
            >
              Publish Review
            </button>
            {submitted && (
              <span className="text-xs font-luxury-sans text-cyan-300">
                Thank you — your review is now featured above.
              </span>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}

/* Old GiftSection replaced by dedicated GiftExperienceSection component */

/* ============================================================================
   5. ABOUT US SECTION
   ============================================================================ */
interface AboutSectionProps {
  onNavigate: (section: SectionId) => void;
}

export function AboutSection({ onNavigate }: AboutSectionProps) {
  const pillars = [
    {
      index: '01.',
      title: 'The Freedom From Utility',
      body: 'Modern objects compete endlessly for your attention with screens, alerts, and tasks. Every artifact we commission is liberated from usefulness so it can exist purely as form, weight, and light.',
    },
    {
      index: '02.',
      title: 'Horological & Optical Craft',
      body: 'We partner with independent Swiss metalworkers and European glasshouses to machine solid architectural brass, grade-5 titanium, and lead-free borosilicate crystal to sub-millimeter tolerances.',
    },
    {
      index: '03.',
      title: 'Numbered Studio Editions',
      body: 'Each piece is hand-inspected, individually weighed, and sealed in matte obsidian packaging with a solid brass provenance card before leaving our atelier.',
    },
  ];

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
      <div className="max-w-3xl mb-12">
        <p className="font-luxury-sans text-[11px] tracking-[0.26em] uppercase text-[#edd5a5] mb-3">
          Our Story · Est. Zurich &amp; Kyoto
        </p>
        <h2 className="font-display-serif text-3xl sm:text-5xl font-semibold text-slate-100 tracking-wide uppercase leading-tight">
          Expect Nothing. Discover Everything.
        </h2>
        <p className="mt-5 font-editorial-italic italic text-xl sm:text-2xl text-[#edd5a5]/95 leading-relaxed">
          Founded on a quiet rebellion against hyper-productivity, The Unexpected Objects Co.™ creates sculptural luxuries for people who already own everything practical.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 mb-12">
        {pillars.map((p) => (
          <div
            key={p.index}
            className="bg-[#06121f]/90 border border-white/12 p-6 sm:p-7 flex flex-col justify-between"
          >
            <div>
              <span className="font-luxury-sans text-xs tracking-[0.2em] text-cyan-300 block mb-3">
                {p.index}
              </span>
              <h3 className="font-display-serif text-lg font-semibold text-slate-100 uppercase tracking-wide mb-3">
                {p.title}
              </h3>
              <p className="font-luxury-sans text-sm text-slate-300/85 leading-relaxed">
                {p.body}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-white/15 pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="font-luxury-sans text-sm text-slate-400">
          Ready to explore our permanent collection of unnecessary luxuries?
        </p>
        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="inline-flex items-center gap-2 px-6 py-3 min-h-[42px] text-xs font-luxury-sans font-medium tracking-[0.18em] uppercase bg-[#0a2238] hover:bg-[#103252] border border-cyan-300/45 text-slate-100 cursor-pointer transition-colors self-start sm:self-auto"
        >
          <span>View All Objects</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
}

/* ============================================================================
   6. CONTACT SECTION
   ============================================================================ */
export function ContactSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Private Commission');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14">
      <SectionHeader
        kicker="Private Concierge"
        title="Contact The Atelier"
        subtitle="For corporate gifting, bespoke brass inscriptions, or private showroom viewings, reach our concierge directly."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-[#06121f]/90 border border-white/12 p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3.5">
            <Mail className="w-4 h-4 text-cyan-300 mt-1 shrink-0" />
            <div>
              <p className="text-xs font-luxury-sans uppercase tracking-[0.15em] text-slate-400 mb-1">
                Concierge Desk
              </p>
              <p className="text-sm font-luxury-sans text-slate-100">
                concierge@unexpectedobjects.co
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <MapPin className="w-4 h-4 text-[#edd5a5] mt-1 shrink-0" />
            <div>
              <p className="text-xs font-luxury-sans uppercase tracking-[0.15em] text-slate-400 mb-1">
                Showroom &amp; Archive
              </p>
              <p className="text-sm font-luxury-sans text-slate-200 leading-relaxed">
                Bahnhofstrasse 42, 8001 Zurich
                <br />
                Tuesday – Saturday · 11:00 – 19:00 CET
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10">
            <p className="text-xs font-luxury-sans text-slate-400 leading-relaxed">
              Insured DHL Express courier dispatch is complimentary worldwide on every order.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#06121f]/92 border border-white/12 p-6 sm:p-8">
          {sent ? (
            <div className="py-10 text-center">
              <div className="w-11 h-11 mx-auto mb-4 flex items-center justify-center border border-cyan-300/60 bg-cyan-500/15 text-cyan-200">
                <Check className="w-5 h-5" />
              </div>
              <h3 className="font-display-serif text-xl text-slate-100 uppercase tracking-wide mb-2">
                Inquiry Received
              </h3>
              <p className="font-luxury-sans text-sm text-slate-300 max-w-md mx-auto mb-6">
                Our studio concierge has logged your note and will reply within one business day.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="px-5 py-2.5 text-xs font-luxury-sans uppercase tracking-[0.16em] border border-white/25 text-slate-200 hover:text-white cursor-pointer"
              >
                Send Another Note
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-luxury-sans uppercase tracking-[0.15em] text-slate-400 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-300/60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-luxury-sans uppercase tracking-[0.15em] text-slate-400 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@studio.com"
                    className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-300/60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-luxury-sans uppercase tracking-[0.15em] text-slate-400 mb-1.5">
                  Topic
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 focus:outline-none focus:border-cyan-300/60"
                >
                  <option>Private Commission</option>
                  <option>Corporate &amp; Executive Gifting</option>
                  <option>Order &amp; Courier Concierge</option>
                  <option>Press &amp; Exhibition</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-luxury-sans uppercase tracking-[0.15em] text-slate-400 mb-1.5">
                  Message
                </label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us what caught your eye..."
                  className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-300/60"
                />
              </div>

              <button
                type="submit"
                className="px-6 py-3 min-h-[42px] text-xs font-luxury-sans font-medium tracking-[0.18em] uppercase bg-[#0a2238] hover:bg-[#103252] border border-cyan-300/45 text-slate-100 cursor-pointer transition-colors"
              >
                Send Inquiry
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   7. CART SECTION
   ============================================================================ */
interface CartSectionProps {
  items: CartItem[];
  appliedOffer: GiftOfferSelection | null;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onNavigate: (section: SectionId) => void;
}

export function CartSection({
  items,
  appliedOffer,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onNavigate,
}: CartSectionProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: string;
    originalTotal: number;
    discountPercent: number;
    discountAmount: number;
    total: number;
    recipient: string;
  } | null>(null);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [items]
  );

  const activeDiscountPercent =
    appliedOffer && appliedOffer.revealed && appliedOffer.appliedToCart
      ? appliedOffer.discountPercent
      : 0;
  const discountAmount = Math.round((subtotal * activeDiscountPercent) / 100);
  const finalTotal = Math.max(0, subtotal - discountAmount);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerEmail.trim() || !shippingAddress.trim() || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          shippingAddress: shippingAddress.trim(),
          items: items.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setConfirmedOrder({
          orderId: data.orderId,
          originalTotal: data.originalSubtotal,
          discountPercent: data.discountPercent,
          discountAmount: data.discountAmount,
          total: data.finalTotal,
          recipient: data.recipient,
        });
        onClearCart();
        return;
      }
    } catch {
      // Offline / static fallback preserves interactive flow
    } finally {
      setSubmitting(false);
    }

    const orderNum = `UOC-${Math.floor(4000 + Math.random() * 5000)}`;
    setConfirmedOrder({
      orderId: orderNum,
      originalTotal: subtotal,
      discountPercent: activeDiscountPercent,
      discountAmount,
      total: finalTotal,
      recipient: customerName.trim(),
    });
    onClearCart();
  };

  return (
    <section className="max-w-[1240px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14">
      <SectionHeader
        kicker="Shopping Bag"
        title="Your Curated Selection"
        subtitle="Every order ships with complimentary insured courier delivery and signature obsidian presentation packaging."
      />

      {confirmedOrder ? (
        <div className="bg-[#06121f]/95 border border-cyan-300/35 p-8 sm:p-12 max-w-xl mx-auto text-center">
          <div className="w-12 h-12 mx-auto mb-4 flex items-center justify-center border border-cyan-300/60 bg-cyan-500/15 text-cyan-200">
            <Check className="w-6 h-6" />
          </div>
          <p className="text-xs font-luxury-sans uppercase tracking-[0.2em] text-[#edd5a5] mb-2">
            Order #{confirmedOrder.orderId} Confirmed
          </p>
          <h3 className="font-display-serif text-2xl text-slate-100 uppercase tracking-wide mb-3">
            Preparing Your Dispatch
          </h3>
          <p className="font-luxury-sans text-sm text-slate-300 leading-relaxed mb-4">
            Thank you, {confirmedOrder.recipient}. Final amount charged:{' '}
            <span className="text-[#edd5a5] tabular-nums font-semibold">
              {formatPrice(confirmedOrder.total)}
            </span>
            {confirmedOrder.discountPercent > 0 && (
              <span className="block mt-1 text-xs text-cyan-300">
                Saved {formatPrice(confirmedOrder.discountAmount)} ({confirmedOrder.discountPercent}% Mystery Gift Offer applied from{' '}
                {formatPrice(confirmedOrder.originalTotal)}).
              </span>
            )}
          </p>
          <p className="font-luxury-sans text-xs text-slate-400 mb-6">
            Your atelier tracking dossier will arrive shortly.
          </p>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onNavigate('products');
            }}
            className="px-6 py-3 text-xs font-luxury-sans font-medium tracking-[0.18em] uppercase bg-[#0a2238] hover:bg-[#103252] border border-cyan-300/45 text-slate-100 cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-[#06121f]/90 border border-white/12 p-10 sm:p-14 text-center max-w-xl mx-auto">
          <ShoppingBag className="w-8 h-8 text-slate-500 mx-auto mb-4" />
          <h3 className="font-display-serif text-xl text-slate-100 uppercase tracking-wide mb-2">
            Your Shopping Bag Is Empty
          </h3>
          <p className="font-luxury-sans text-sm text-slate-400 mb-6">
            Discover something entirely unnecessary from our permanent collection.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-2 px-6 py-3 text-xs font-luxury-sans font-medium tracking-[0.18em] uppercase bg-[#0a2238] hover:bg-[#103252] border border-cyan-300/45 text-slate-100 cursor-pointer transition-colors"
          >
            <span>Explore Objects</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Line Items */}
          <div className="lg:col-span-7 space-y-4">
            {items.map((item) => (
              <div
                key={item.product.id}
                className="bg-[#06121f]/92 border border-white/12 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    referrerPolicy="no-referrer"
                    className="w-24 h-18 object-cover border border-white/15 shrink-0"
                  />
                  <div>
                    <p className="text-[11px] font-luxury-sans uppercase tracking-[0.12em] text-slate-400">
                      {item.product.category}
                    </p>
                    <h3 className="font-display-serif text-base text-slate-100">
                      {item.product.name}
                    </h3>
                    <p className="text-sm font-luxury-sans text-[#edd5a5] tabular-nums mt-0.5">
                      {formatPrice(item.product.price)}
                    </p>
                    {(item.giftWrap || item.engravingNote) && (
                      <p className="mt-1 text-[11px] font-luxury-sans text-cyan-300">
                        {item.giftWrap ? 'Obsidian Ribbon Seal' : ''}
                        {item.giftWrap && item.engravingNote ? ' · ' : ''}
                        {item.engravingNote ? `Plaque: "${item.engravingNote}"` : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="inline-flex items-center border border-white/15 bg-[#030a12]">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.product.id, -1)}
                      aria-label={`Decrease quantity of ${item.product.name}`}
                      className="w-9 h-9 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm font-luxury-sans tabular-nums text-slate-100">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.product.id, 1)}
                      aria-label={`Increase quantity of ${item.product.name}`}
                      className="w-9 h-9 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="min-w-[6.5rem] text-right text-sm font-luxury-sans font-medium text-slate-100 tabular-nums whitespace-nowrap">
                    {formatPrice(item.product.price * item.quantity)}
                  </span>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.product.id)}
                    aria-label={`Remove ${item.product.name}`}
                    className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="inline-flex items-center gap-2 text-xs font-luxury-sans uppercase tracking-[0.16em] text-cyan-300 hover:text-white cursor-pointer transition-colors"
              >
                <span>Continue Shopping</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Checkout Summary */}
          <form
            onSubmit={handleCheckout}
            className="lg:col-span-5 bg-[#06121f]/95 border border-white/15 p-6 space-y-5"
          >
            <h3 className="font-display-serif text-lg uppercase tracking-wide text-slate-100 border-b border-white/10 pb-3">
              Order Summary
            </h3>

            {activeDiscountPercent > 0 ? (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-[#0a1d34] border border-[#edd5a5]/45 text-xs font-luxury-sans text-[#edd5a5]">
                <Gift className="w-4 h-4 shrink-0" />
                <span>
                  Mystery Gift Applied: <strong>{activeDiscountPercent}% OFF</strong>
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('gift')}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#041020] hover:bg-[#091e38] border border-white/15 text-xs font-luxury-sans text-slate-300 hover:text-[#edd5a5] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Gift className="w-3.5 h-3.5 text-[#edd5a5]" />
                  <span>Have not opened your Mystery Gift yet?</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}

            <div className="space-y-2.5 text-sm font-luxury-sans">
              <div className="flex justify-between text-slate-300">
                <span>Original Price</span>
                <span
                  className={`tabular-nums ${
                    discountAmount > 0 ? 'line-through text-slate-500' : ''
                  }`}
                >
                  {formatPrice(subtotal)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-cyan-300">
                  <span>Mystery Reward ({activeDiscountPercent}% OFF)</span>
                  <span className="tabular-nums">-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-300">
                <span>Insured Global Courier</span>
                <span className="text-cyan-300">Complimentary</span>
              </div>
              <div className="pt-3 border-t border-white/10 flex justify-between text-base font-semibold text-white">
                <span>Final Price</span>
                <span className="text-[#edd5a5] tabular-nums">
                  {formatPrice(finalTotal)}
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Recipient Full Name"
                className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/60"
              />
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="Confirmation Email"
                className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/60"
              />
              <input
                type="text"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Shipping Address & Postal Code"
                className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#030a12] border border-white/15 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/60"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 text-xs font-luxury-sans font-medium tracking-[0.2em] uppercase bg-[#0b2640] hover:bg-[#12395e] border border-cyan-300/50 text-white cursor-pointer transition-colors disabled:opacity-60"
            >
              {submitting
                ? 'Validating Order...'
                : `Complete Order · ${formatPrice(finalTotal)}`}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

/* ============================================================================
   8. SEARCH SECTION
   ============================================================================ */
interface SearchSectionProps {
  products: Product[];
  wishlistIds: string[];
  recentlyAddedId: string | null;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product) => void;
  onInspect: (product: Product) => void;
}

export function SearchSection({
  products,
  wishlistIds,
  recentlyAddedId,
  onToggleWishlist,
  onAddToCart,
  onInspect,
}: SearchSectionProps) {
  const [query, setQuery] = useState('');
  const quickTerms = ['Crystal', 'Brass', 'Titanium', 'Gift', 'Amber'];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [products, query]);

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14">
      <SectionHeader
        kicker="Archive Search"
        title="Find An Unexpected Object"
        subtitle="Filter instantly by object name, material, finish, or aesthetic detail."
      />

      <div className="max-w-2xl mb-8">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-cyan-300 absolute left-4 pointer-events-none" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search crystal orb, brass monolith, titanium, gift..."
            className="w-full pl-11 pr-10 py-3.5 text-sm sm:text-base font-luxury-sans bg-[#05101d] border border-white/20 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-300/65"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-luxury-sans">
          <span className="text-slate-500 uppercase tracking-wider text-[10px]">
            Quick filters:
          </span>
          {quickTerms.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => setQuery(term)}
              className="px-2.5 py-1 bg-[#05101d] hover:bg-[#0b2136] border border-white/12 text-slate-300 hover:text-cyan-200 transition-colors cursor-pointer"
            >
              {term}
            </button>
          ))}
        </div>
      </div>

      {results.length === 0 ? (
        <div className="bg-[#06121f]/90 border border-white/12 p-10 text-center max-w-lg">
          <p className="font-display-serif text-lg text-slate-200 mb-2">
            No matching objects found for &ldquo;{query}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-3 px-4 py-2 text-xs font-luxury-sans uppercase tracking-[0.14em] border border-white/20 text-cyan-200 hover:text-white cursor-pointer"
          >
            Show All Objects
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {results.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              justAdded={recentlyAddedId === product.id}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
              onInspect={onInspect}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/* ============================================================================
   PRODUCT QUICK-VIEW MODAL
   ============================================================================ */
interface ProductQuickViewModalProps {
  product: Product | null;
  isWishlisted: boolean;
  justAdded: boolean;
  onClose: () => void;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onOpen3D: (product: Product) => void;
}

export function ProductQuickViewModal({
  product,
  isWishlisted,
  justAdded,
  onClose,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onOpen3D,
}: ProductQuickViewModalProps) {
  if (!product) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#01050b]/85 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-[#05101c] border border-white/20 shadow-2xl grid grid-cols-1 md:grid-cols-2 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product preview"
          className="absolute top-3 right-3 z-10 w-9 h-9 flex items-center justify-center bg-[#030a12]/90 border border-white/20 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="aspect-[4/3] md:aspect-auto bg-[#030a12]">
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <p className="text-[11px] font-luxury-sans uppercase tracking-[0.16em] text-cyan-300 mb-2">
              {product.category}
            </p>
            <h3 className="font-display-serif text-2xl font-semibold text-slate-100 uppercase tracking-wide">
              {product.name}
            </h3>
            <p className="text-lg font-luxury-sans text-[#edd5a5] tabular-nums mt-1">
              {formatPrice(product.price)}
            </p>
            <p className="mt-3 text-sm font-luxury-sans text-slate-300 leading-relaxed">
              {product.description}
            </p>

            <dl className="mt-5 pt-4 border-t border-white/10 space-y-2 text-xs font-luxury-sans">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Material</dt>
                <dd className="text-slate-200 text-right">{product.material}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Dimensions</dt>
                <dd className="text-slate-200 tabular-nums">{product.dimensions}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Mass</dt>
                <dd className="text-slate-200 tabular-nums">{product.weight}</dd>
              </div>
            </dl>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => onOpen3D(product)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] py-2.5 px-4 text-xs font-luxury-sans font-medium tracking-[0.16em] uppercase bg-[#081b2e] hover:bg-[#0e2a47] border border-[#edd5a5]/45 text-[#edd5a5] cursor-pointer transition-colors"
            >
              <Rotate3d className="w-4 h-4 shrink-0" />
              <span>Enter 3D Experience</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-3 text-xs font-luxury-sans font-medium tracking-[0.14em] uppercase bg-[#0a233a] hover:bg-[#11375a] border border-cyan-300/50 text-white cursor-pointer transition-colors whitespace-nowrap"
              >
                {justAdded ? <Check className="w-4 h-4 text-cyan-300 shrink-0" /> : <ShoppingBag className="w-4 h-4 text-cyan-300 shrink-0" />}
                <span>{justAdded ? 'Added' : 'Add to Cart'}</span>
              </button>

              <button
                type="button"
                onClick={() => onBuyNow(product)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 px-3 text-xs font-luxury-sans font-semibold tracking-[0.14em] uppercase bg-[#edd5a5] hover:bg-[#f6e2b8] text-[#040b14] cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>Buy Now</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`w-11 h-11 shrink-0 flex items-center justify-center border cursor-pointer transition-colors ${
                  isWishlisted
                    ? 'bg-[#2a1219] border-[#f59784]/60 text-[#f59784]'
                    : 'bg-[#030a12] border-white/20 text-slate-300 hover:text-white'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
