import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { motion } from 'motion/react';
import { ShoppingBag } from 'lucide-react';
import type { SectionId } from '../data/catalog';

interface NavbarProps {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  wishlistCount: number;
  cartCount: number;
}

const PRIMARY_NAV_ITEMS: Array<{ id: SectionId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'products', label: 'Products' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'social', label: 'Social Star' },
  { id: 'gift', label: 'Gift' },
];

interface SparkPoint {
  angle: number;
  speed: number;
  size: number;
  bright: boolean;
  phase: number;
}

interface ProductsNavButtonProps {
  active: boolean;
  compact: boolean;
  reducedMotion: boolean;
  onActivate: (e: MouseEvent<HTMLButtonElement>) => void;
}

function ProductsNavButton({
  active,
  compact,
  reducedMotion,
  onActivate,
}: ProductsNavButtonProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = compact ? 74 : 94;
    const height = compact ? 36 : 42;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 80% tiny delicate sparks, 20% slightly brighter highlights
    const sparks: SparkPoint[] = [
      { angle: 0.2, speed: 0.55, size: 1.0, bright: false, phase: 0.4 },
      { angle: 1.1, speed: 0.42, size: 0.9, bright: false, phase: 1.6 },
      { angle: 2.0, speed: 0.62, size: 1.5, bright: true, phase: 2.5 },
      { angle: 2.9, speed: 0.48, size: 0.85, bright: false, phase: 3.7 },
      { angle: 3.8, speed: 0.52, size: 1.05, bright: false, phase: 4.3 },
      { angle: 4.9, speed: 0.44, size: 1.45, bright: true, phase: 5.1 },
      { angle: 5.6, speed: 0.58, size: 0.9, bright: false, phase: 0.9 },
    ];

    let rafId = 0;
    let lastTime = performance.now();
    let gatherBlend = 0;

    const drawFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const t = now * 0.001;

      const targetGather = hoveredRef.current ? 1 : 0;
      gatherBlend += (targetGather - gatherBlend) * Math.min(1, dt * 8);

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const rx = width * (0.43 - gatherBlend * 0.08);
      const ry = height * (0.39 - gatherBlend * 0.08);

      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        const theta = s.angle + (reducedMotion ? 0 : t * s.speed * (1 + gatherBlend * 0.35));
        const x = cx + Math.cos(theta) * rx;
        const y = cy + Math.sin(theta) * ry;
        const twinkle = reducedMotion ? 0.72 : 0.58 + 0.42 * Math.sin(t * 2.4 + s.phase);
        const alpha = (s.bright ? 0.88 : 0.6) * twinkle * (0.85 + gatherBlend * 0.25);

        const grad = ctx.createRadialGradient(x, y, 0, x, y, s.size * 3.1);
        grad.addColorStop(0, `rgba(255, 245, 214, ${alpha})`);
        grad.addColorStop(0.45, `rgba(242, 202, 116, ${alpha * 0.65})`);
        grad.addColorStop(1, 'rgba(212, 161, 62, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, s.size * 3.1, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(lastTime);
    return () => cancelAnimationFrame(rafId);
  }, [compact, reducedMotion]);

  return (
    <button
      type="button"
      onClick={onActivate}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      aria-current={active ? 'page' : undefined}
      className={`group relative overflow-visible ${
        compact ? 'py-1.5 px-2.5 text-[10px]' : 'py-1.5 px-3 text-[11px]'
      } font-luxury-sans font-medium tracking-[0.14em] uppercase transition-all duration-300 cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C58B] ${
        active
          ? 'bg-[#120D05]/90 border-[#E5C58B]/80 text-[#FFF5D6] shadow-[0_0_14px_rgba(229,197,139,0.22)]'
          : 'bg-[#090704]/70 border-[#E5C58B]/35 hover:border-[#FFE8A3]/75 text-[#F8EBCD] hover:text-[#FFF8DF] hover:shadow-[0_0_16px_rgba(229,197,139,0.18)]'
      }`}
    >
      {/* Orbiting Tiny Golden Sparks Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: compact ? 74 : 94,
          height: compact ? 36 : 42,
        }}
      />

      {/* Subtle Golden Border Shimmer Sweep */}
      {!reducedMotion && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <motion.span
            animate={{ x: ['-120%', '140%'] }}
            transition={{
              duration: 3.4,
              repeat: Infinity,
              repeatDelay: 1.6,
              ease: 'easeInOut',
            }}
            className="block h-full w-1/2 bg-gradient-to-r from-transparent via-[#FFE8A3]/22 to-transparent"
          />
        </span>
      )}

      <span className="relative z-10">Products</span>

      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-gradient-to-r from-[#C88E2B] via-[#FFF8DF] to-[#E5C58B]"
        />
      )}
    </button>
  );
}

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  bright: boolean;
  life: number;
  maxLife: number;
}

export function Navbar({
  activeSection,
  onSelectSection,
  wishlistCount,
  cartCount,
}: NavbarProps) {
  const isHome = activeSection === 'home';
  const [reducedMotion, setReducedMotion] = useState(false);
  const [trailActive, setTrailActive] = useState(false);
  const trailCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailOriginRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!trailActive || reducedMotion) return;
    const canvas = trailCanvasRef.current;
    const origin = trailOriginRef.current;
    if (!canvas || !origin) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    canvas.width = vw * dpr;
    canvas.height = vh * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sparks: TrailSpark[] = Array.from({ length: 22 }, (_, i) => {
      const bright = i % 5 === 0; // 20% brighter golden sparks, 80% tiny delicate dust
      return {
        x: origin.x + (Math.random() - 0.5) * 44,
        y: origin.y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 90 + (vw * 0.5 - origin.x) * 0.32,
        vy: 190 + Math.random() * 270,
        size: bright ? 2.6 + Math.random() * 1.4 : 1.1 + Math.random() * 1.0,
        bright,
        life: 0,
        maxLife: 0.46 + Math.random() * 0.24,
      };
    });

    let rafId = 0;
    let last = performance.now();
    const start = last;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const elapsed = (now - start) / 1000;

      ctx.clearRect(0, 0, vw, vh);

      let anyAlive = false;
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) continue;
        anyAlive = true;

        s.vy += 120 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const p = s.life / s.maxLife;
        const alpha = (1 - p) * (s.bright ? 0.92 : 0.65);

        const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 3.4);
        grad.addColorStop(0, `rgba(255, 248, 223, ${alpha})`);
        grad.addColorStop(0.42, `rgba(242, 202, 116, ${alpha * 0.72})`);
        grad.addColorStop(1, 'rgba(200, 142, 43, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (anyAlive && elapsed < 0.75) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTrailActive(false);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [trailActive, reducedMotion]);

  const handleProductsActivate = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!reducedMotion) {
      trailOriginRef.current = {
        x: rect.left + rect.width * 0.5,
        y: rect.bottom,
      };
      setTrailActive(true);
    }
    onSelectSection('products');
  };

  const renderNavLinks = (compact = false) =>
    PRIMARY_NAV_ITEMS.map((item) => {
      const active = activeSection === item.id;
      if (item.id === 'products') {
        return (
          <ProductsNavButton
            key={item.id}
            active={active}
            compact={compact}
            reducedMotion={reducedMotion}
            onActivate={handleProductsActivate}
          />
        );
      }

      return (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelectSection(item.id)}
          aria-current={active ? 'page' : undefined}
          className={`relative ${
            compact ? 'py-2 px-1 text-[10px]' : 'py-2 text-[11px]'
          } font-luxury-sans font-medium tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 ${
            active
              ? 'text-cyan-200'
              : 'text-slate-300/80 hover:text-white'
          }`}
        >
          <span>
            {item.label}
            {item.id === 'wishlist' && wishlistCount > 0 ? (
              <span className="ml-1 text-[10px] text-[#edd5a5] tabular-nums">
                ({wishlistCount})
              </span>
            ) : null}
          </span>
          {active && (
            <span
              aria-hidden="true"
              className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-gradient-to-r from-cyan-300 via-white to-[#edd5a5]"
            />
          )}
        </button>
      );
    });

  return (
    <>
      <header
        className={`relative z-30 w-full shrink-0 transition-colors duration-300 ${
          isHome
            ? 'bg-[#020810]/45 border-b border-white/10'
            : 'bg-[#020810]/92 border-b border-white/15'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 h-14 md:h-16 flex items-center justify-between gap-4 lg:gap-6">
          {/* Brand Emblem & Wordmark */}
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className="flex items-center gap-2.5 sm:gap-3 text-left cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-slate-300/90"
            >
              <circle
                cx="18"
                cy="18"
                r="14"
                stroke="currentColor"
                strokeWidth="1.15"
                strokeOpacity="0.75"
              />
              <ellipse
                cx="18"
                cy="18"
                rx="15"
                ry="6.5"
                transform="rotate(-28 18 18)"
                stroke="currentColor"
                strokeWidth="1.15"
              />
              <circle cx="18" cy="18" r="2.2" fill="currentColor" />
            </svg>
            <span className="font-luxury-sans text-[10px] sm:text-[12px] font-medium tracking-[0.2em] text-slate-200 uppercase whitespace-nowrap">
              THE UNEXPECTED OBJECTS CO.™
            </span>
          </button>

          {/* Desktop Single-Row Top Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-5 lg:gap-7"
          >
            {renderNavLinks(false)}
          </nav>

          {/* Top Cart Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onSelectSection('cart')}
              aria-current={activeSection === 'cart' ? 'page' : undefined}
              className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 min-h-[38px] text-[11px] font-luxury-sans font-medium tracking-[0.14em] uppercase border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 ${
                activeSection === 'cart'
                  ? 'bg-[#092036] border-[#edd5a5]/70 text-[#edd5a5]'
                  : 'bg-[#040d18]/75 border-white/20 hover:border-cyan-300/55 text-slate-100 hover:text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#edd5a5] shrink-0" />
              <span>Cart</span>
              <span className="tabular-nums text-[#edd5a5]">({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Compact Top Sub-Strip for Narrow Screens (Always Visible, No Hamburger) */}
        <nav
          aria-label="Mobile top navigation"
          className="md:hidden border-t border-white/10 px-4 py-1 flex items-center justify-between sm:justify-center gap-4 overflow-x-auto"
        >
          {renderNavLinks(true)}
        </nav>
      </header>

      {/* Delicate Golden Sparkle Trail Falling Into Products Welcome Screen */}
      {trailActive && !reducedMotion && (
        <canvas
          ref={trailCanvasRef}
          aria-hidden="true"
          className="fixed inset-0 z-50 w-screen h-screen pointer-events-none"
        />
      )}
    </>
  );
}
