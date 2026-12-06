import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Gift,
  Lock,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import type { SectionId } from '../data/catalog';
import {
  mountMysteryGiftBoxScene,
  type MountedMysteryGiftBox,
} from '../scene/mysteryGiftBoxScene';

export type GiftCardId = 'champagne-gold' | 'electric-blue' | 'royal-purple';

export interface GiftOfferSelection {
  cardId: GiftCardId;
  revealed: boolean;
  appliedToCart: boolean;
  discountPercent: number;
  expiresAt: string;
}

interface GiftExperienceSectionProps {
  campaignLoading: boolean;
  campaignExpired: boolean;
  expiresAt: string;
  selection: GiftOfferSelection | null;
  errorMessage: string | null;
  onSelectCard: (cardId: GiftCardId) => Promise<void>;
  onRevealCard: () => Promise<void>;
  onApplyOffer: () => Promise<void>;
  onNavigate: (section: SectionId) => void;
}

interface CardStyleConfig {
  id: GiftCardId;
  roman: string;
  label: string;
  subtitle: string;
  accentHex: string;
  foilStart: string;
  foilMid: string;
  foilEnd: string;
  borderClass: string;
  glowStyle: string;
  badgeTextClass: string;
}

const GIFT_CARDS: CardStyleConfig[] = [
  {
    id: 'champagne-gold',
    roman: 'I',
    label: 'Champagne Gold',
    subtitle: 'Aurum Mystery Seal',
    accentHex: '#edd5a5',
    foilStart: '#d9b56c',
    foilMid: '#f6e1b2',
    foilEnd: '#9a712b',
    borderClass: 'border-[#edd5a5]/55',
    glowStyle: '0 0 36px rgba(237, 213, 165, 0.22)',
    badgeTextClass: 'text-[#edd5a5]',
  },
  {
    id: 'electric-blue',
    roman: 'II',
    label: 'Electric Blue',
    subtitle: 'Cobalt Mystery Seal',
    accentHex: '#38bdf8',
    foilStart: '#0ea5e9',
    foilMid: '#7dd3fc',
    foilEnd: '#1d4ed8',
    borderClass: 'border-sky-400/55',
    glowStyle: '0 0 36px rgba(56, 189, 248, 0.25)',
    badgeTextClass: 'text-sky-300',
  },
  {
    id: 'royal-purple',
    roman: 'III',
    label: 'Royal Purple',
    subtitle: 'Imperial Violet Seal',
    accentHex: '#c084fc',
    foilStart: '#9333ea',
    foilMid: '#d8b4fe',
    foilEnd: '#581c87',
    borderClass: 'border-purple-400/55',
    glowStyle: '0 0 36px rgba(168, 85, 247, 0.28)',
    badgeTextClass: 'text-purple-300',
  },
];

function getRewardCopy(percent: number): { headline: string; body: string } {
  if (percent === 25) {
    return {
      headline: 'YOU WON 25% OFF!',
      body: "JACKPOT! You've unlocked our biggest surprise!",
    };
  }
  if (percent === 15) {
    return {
      headline: 'YOU WON 15% OFF!',
      body: 'A bigger surprise! Enjoy 15% off your purchase.',
    };
  }
  return {
    headline: 'YOU WON 10% OFF!',
    body: 'Your unexpected reward is here! Enjoy 10% off your purchase.',
  };
}

function formatExpiryDate(iso: string): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return 'Limited Promotional Campaign';
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(parsed));
}

/* ============================================================================
   GOLDEN CONFETTI & PARTICLE CELEBRATION OVERLAY
   ============================================================================ */
function CelebrationConfetti({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#edd5a5', '#fde68a', '#38bdf8', '#c084fc', '#ffffff'];
    const particles = Array.from({ length: 110 }, () => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.42 + (Math.random() - 0.5) * 80,
      vx: (Math.random() - 0.5) * 9.5,
      vy: -4.5 - Math.random() * 8.5,
      size: 4 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
    }));

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22; // gentle gravity
        p.vx *= 0.992;
        p.rot += p.vRot;
        p.alpha = Math.max(0, p.alpha - 0.0055);
        if (p.alpha > 0.02 && p.y < canvas.height + 40) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
          ctx.restore();
        }
      }
      if (alive) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-30"
    />
  );
}

/* ============================================================================
   INTERACTIVE METALLIC SCRATCH-OFF CANVAS
   ============================================================================ */
interface ScratchSurfaceCanvasProps {
  config: CardStyleConfig;
  revealed: boolean;
  disabled?: boolean;
  onBeforeScratch?: () => void;
  onScratchProgress: (pct: number) => void;
  onScratchComplete: () => void;
}

function ScratchSurfaceCanvas({
  config,
  revealed,
  disabled = false,
  onBeforeScratch,
  onScratchProgress,
  onScratchComplete,
}: ScratchSurfaceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const completedRef = useRef(revealed);
  const strokeCountRef = useRef(0);
  const onBeforeScratchRef = useRef(onBeforeScratch);
  const onProgressRef = useRef(onScratchProgress);
  const onCompleteRef = useRef(onScratchComplete);
  onBeforeScratchRef.current = onBeforeScratch;
  onProgressRef.current = onScratchProgress;
  onCompleteRef.current = onScratchComplete;

  useEffect(() => {
    completedRef.current = revealed;
  }, [revealed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const w = 320;
    const h = 210;
    canvas.width = w;
    canvas.height = h;
    strokeCountRef.current = 0;
    lastPointRef.current = null;

    if (revealed) {
      ctx.clearRect(0, 0, w, h);
      return;
    }

    // Paint rich brushed metallic foil matching card palette
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, config.foilStart);
    grad.addColorStop(0.45, config.foilMid);
    grad.addColorStop(1, config.foilEnd);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle luxury foil diagonal sheen lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    for (let i = -h; i < w + h; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h * 0.65, h);
      ctx.stroke();
    }

    // Inner filigree border
    ctx.strokeStyle = 'rgba(5, 12, 24, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Scratch prompt painted directly onto foil
    ctx.fillStyle = '#071122';
    ctx.textAlign = 'center';
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SCRATCH TO REVEAL', w / 2, h / 2 - 4);
    ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(7, 17, 34, 0.78)';
    ctx.fillText('DRAG MOUSE OR FINGER', w / 2, h / 2 + 18);
  }, [config.id, config.foilStart, config.foilMid, config.foilEnd]);

  const computeClearedRatio = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    // Measure inside the main scratchable region (excluding outer 16px frame)
    const padX = 16;
    const padY = 14;
    const sampleW = Math.max(1, w - padX * 2);
    const sampleH = Math.max(1, h - padY * 2);
    const imgData = ctx.getImageData(padX, padY, sampleW, sampleH).data;
    let cleared = 0;
    let total = 0;
    for (let i = 3; i < imgData.length; i += 16) {
      total++;
      if (imgData[i] < 60) cleared++;
    }
    return total > 0 ? cleared / total : 0;
  };

  const evaluateProgress = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    if (completedRef.current) return;
    const ratio = computeClearedRatio(ctx, canvas.width, canvas.height);
    const pct = Math.min(100, Math.round(ratio * 100));
    onProgressRef.current(pct);
    if (ratio >= 0.45 && !completedRef.current) {
      completedRef.current = true;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      onCompleteRef.current();
    }
  };

  const scratchAt = (clientX: number, clientY: number, isStart = false) => {
    if (completedRef.current || disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const radius = 28;

    if (!isStart && lastPointRef.current) {
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = radius * 1.95;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }

    const eraseGrad = ctx.createRadialGradient(x, y, radius * 0.4, x, y, radius);
    eraseGrad.addColorStop(0, 'rgba(0,0,0,1)');
    eraseGrad.addColorStop(0.78, 'rgba(0,0,0,0.96)');
    eraseGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eraseGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    lastPointRef.current = { x, y };
    strokeCountRef.current++;
    if (strokeCountRef.current % 2 === 0) {
      evaluateProgress(ctx, canvas);
    }
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas || completedRef.current) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      evaluateProgress(ctx, canvas);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        if (completedRef.current || disabled) return;
        e.preventDefault();
        onBeforeScratchRef.current?.();
        drawingRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore environments where synthetic pointer capture is unsupported
        }
        scratchAt(e.clientX, e.clientY, true);
      }}
      onPointerMove={(e) => {
        if (!drawingRef.current || completedRef.current || disabled) return;
        e.preventDefault();
        scratchAt(e.clientX, e.clientY, false);
      }}
      onPointerUp={(e) => {
        finishStroke();
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release failures
        }
      }}
      onPointerCancel={() => {
        finishStroke();
      }}
      className={`absolute inset-0 z-10 w-full h-full touch-none select-none cursor-crosshair transition-opacity duration-500 ${
        revealed ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
      }`}
      aria-label={`Metallic scratch surface for ${config.label} card`}
    />
  );
}

/* ============================================================================
   MAIN GIFT SECTION (3D MYSTERY GIFT BOX + THREE SCRATCH CARDS)
   ============================================================================ */
export function GiftExperienceSection({
  campaignLoading,
  campaignExpired,
  expiresAt,
  selection,
  errorMessage,
  onSelectCard,
  onRevealCard,
  onApplyOffer,
  onNavigate,
}: GiftExperienceSectionProps) {
  const boxMountRef = useRef<HTMLDivElement | null>(null);
  const boxHandleRef = useRef<MountedMysteryGiftBox | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const pickPromiseRef = useRef<Promise<void> | null>(null);

  const [boxOpening, setBoxOpening] = useState(false);
  const [boxOpened, setBoxOpened] = useState(Boolean(selection));
  const [boxContextLost, setBoxContextLost] = useState(false);
  const [scratchPct, setScratchPct] = useState(selection?.revealed ? 100 : 0);
  const [confettiBurst, setConfettiBurst] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // If existing claimed card loads from server/storage after refresh, open straight to cards
  useEffect(() => {
    if (selection) {
      setBoxOpened(true);
      if (selection.revealed) {
        setScratchPct(100);
      }
    }
  }, [selection]);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  // Mount 3D Mystery Gift Box while in Gift Box stage
  useEffect(() => {
    if (boxOpened) return;
    const container = boxMountRef.current;
    if (!container) return;

    const mounted = mountMysteryGiftBoxScene(container, {
      onOpened: () => {
        window.setTimeout(() => {
          setBoxOpened(true);
        }, 250);
      },
      onContextLost: () => setBoxContextLost(true),
      onContextRestored: () => setBoxContextLost(false),
    });
    boxHandleRef.current = mounted;

    return () => {
      boxHandleRef.current = null;
      mounted.dispose();
    };
  }, [boxOpened]);

  const handleOpenGiftClick = () => {
    if (boxOpening || boxOpened) return;
    setBoxOpening(true);
    if (!boxHandleRef.current || boxContextLost) {
      openTimerRef.current = window.setTimeout(() => setBoxOpened(true), 450);
      return;
    }
    boxHandleRef.current.triggerOpen();
    // Safety net ensures box always transitions even if WebGL pauses mid-opening
    openTimerRef.current = window.setTimeout(() => {
      setBoxOpened(true);
    }, 3200);
  };

  const handleCardPick = (cardId: GiftCardId) => {
    if (selection || pickPromiseRef.current || campaignExpired) return;
    setActionBusy(true);
    const task = onSelectCard(cardId).finally(() => {
      pickPromiseRef.current = null;
      setActionBusy(false);
    });
    pickPromiseRef.current = task;
    return task;
  };

  const handleScratchComplete = async () => {
    setScratchPct(100);
    setConfettiBurst(true);
    if (pickPromiseRef.current) {
      await pickPromiseRef.current;
    }
    await onRevealCard();
  };

  const handleApplyClick = async () => {
    if (actionBusy || campaignExpired) return;
    setActionBusy(true);
    try {
      await onApplyOffer();
    } finally {
      setActionBusy(false);
    }
  };

  const rewardCopy = selection?.revealed
    ? getRewardCopy(selection.discountPercent)
    : null;

  return (
    <section
      className="relative w-full min-h-[calc(100vh-4rem)] overflow-hidden flex flex-col justify-center px-4 sm:px-8 lg:px-12 py-10 sm:py-12"
      style={{
        background:
          'radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.14) 0%, rgba(168, 85, 247, 0.12) 38%, rgba(2, 8, 16, 0.96) 80%)',
      }}
    >
      <CelebrationConfetti active={confettiBurst} />

      {!boxOpened ? (
        /* ================================================================
           STAGE 1: FULL-SCREEN 3D MYSTERY GIFT BOX EXPERIENCE
           ================================================================ */
        <div
          onPointerMove={(e) => {
            const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
            const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
            boxHandleRef.current?.setPointer(nx, ny);
          }}
          className="relative z-10 max-w-4xl mx-auto w-full flex flex-col items-center text-center"
        >
          <p className="font-luxury-sans text-[11px] tracking-[0.28em] uppercase text-[#edd5a5] mb-3">
            Exclusive Mystery Vault
          </p>

          <h2
            className="font-display-serif text-3xl sm:text-5xl font-semibold uppercase tracking-[0.04em] bg-clip-text text-transparent bg-gradient-to-r from-[#fae2b8] via-[#ffffff] to-[#7dd3fc] leading-tight"
            style={{ textWrap: 'balance' }}
          >
            YOUR UNEXPECTED SURPRISE AWAITS!
          </h2>

          <p className="mt-3 font-luxury-sans text-sm sm:text-base text-slate-300/90 max-w-lg">
            Open your gift. Choose your luck. Discover your reward.
          </p>

          {/* Centered 3D Mystery Gift Box Stage */}
          <div className="relative w-full max-w-xl h-[290px] sm:h-[370px] my-3">
            <div
              ref={boxMountRef}
              onClick={handleOpenGiftClick}
              className={`w-full h-full ${boxOpening ? 'cursor-wait' : 'cursor-pointer'}`}
              aria-label="Interactive 3D luxury mystery gift box wrapped in gold ribbon"
            />
            {boxContextLost && (
              <div className="absolute inset-0 flex flex-col items-center justify-center border border-[#edd5a5]/30 bg-[#05101f]/90 p-6">
                <Gift className="w-12 h-12 text-[#edd5a5] mb-3" />
                <p className="font-display-serif text-lg uppercase text-white">
                  Luxury Mystery Chest Ready
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenGiftClick}
            disabled={boxOpening || campaignLoading}
            className="inline-flex items-center gap-3 min-h-[50px] px-8 py-3.5 text-xs font-luxury-sans font-semibold tracking-[0.22em] uppercase bg-[#0a233d] hover:bg-[#11375f] border border-[#edd5a5]/70 text-[#edd5a5] hover:text-white shadow-[0_0_28px_rgba(237,213,165,0.25)] cursor-pointer transition-all disabled:opacity-60 whitespace-nowrap"
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span>{boxOpening ? 'Opening Your Gift...' : 'OPEN YOUR GIFT'}</span>
          </button>

          <p className="mt-4 font-luxury-sans text-[11px] uppercase tracking-[0.18em] text-slate-400">
            One-time reward · Valid until {formatExpiryDate(expiresAt)}
          </p>
        </div>
      ) : (
        /* ================================================================
           STAGE 2: THREE MYSTERY SCRATCH CARDS & CELEBRATION
           ================================================================ */
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="relative z-10 max-w-5xl mx-auto w-full flex flex-col items-center text-center"
        >
          <p className="font-luxury-sans text-[11px] tracking-[0.26em] uppercase text-cyan-300 mb-2">
            Inside The Mystery Vault · Valid until {formatExpiryDate(expiresAt)}
          </p>

          <h2
            className="font-display-serif text-2xl sm:text-4xl lg:text-[42px] font-semibold uppercase tracking-[0.04em] bg-clip-text text-transparent bg-gradient-to-r from-[#edd5a5] via-[#ffffff] to-[#c084fc] leading-tight"
            style={{ textWrap: 'balance' }}
          >
            THREE CARDS. ONE CHANCE. WHAT WILL YOU WIN?
          </h2>

          <p className="mt-2.5 font-luxury-sans text-sm sm:text-base text-slate-300/90 max-w-xl">
            {selection
              ? selection.revealed
                ? 'Your single promotional reward is unlocked and bound to your session.'
                : 'Scratch at least 45% of your selected metallic foil card using your mouse or finger.'
              : 'Choose or scratch any lucky card directly to reveal your surprise!'}
          </p>

          {campaignExpired && (
            <div className="mt-4 px-5 py-2.5 border border-rose-400/40 bg-rose-950/60 text-xs font-luxury-sans text-rose-200">
              This promotional campaign expired on {formatExpiryDate(expiresAt)}.
            </div>
          )}

          {errorMessage && (
            <div className="mt-4 px-5 py-2.5 border border-amber-400/45 bg-[#1b1407] text-xs font-luxury-sans text-[#edd5a5]">
              {errorMessage}
            </div>
          )}

          {/* Three Luxury Scratch Cards */}
          <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
            {GIFT_CARDS.map((card) => {
              const isSelected = selection?.cardId === card.id;
              const isLockedOther = Boolean(selection && selection.cardId !== card.id);
              const isRevealed = Boolean(isSelected && selection?.revealed);

              return (
                <div
                  key={card.id}
                  style={{
                    boxShadow: isSelected || !selection ? card.glowStyle : 'none',
                  }}
                  className={`relative bg-[#05101f] border transition-all duration-300 p-5 flex flex-col justify-between text-left ${
                    card.borderClass
                  } ${
                    isLockedOther
                      ? 'opacity-40 grayscale-[45%] cursor-not-allowed'
                      : isSelected
                      ? 'ring-1 ring-white/45'
                      : 'hover:-translate-y-1'
                  }`}
                >
                  {/* Card Top Header */}
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <p className={`font-luxury-sans text-[10px] tracking-[0.22em] uppercase ${card.badgeTextClass}`}>
                        Card {card.roman}
                      </p>
                      <h3 className="font-display-serif text-lg uppercase tracking-wide text-white">
                        {card.label}
                      </h3>
                    </div>

                    {isLockedOther && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-luxury-sans uppercase tracking-[0.12em] border border-white/15 bg-[#020810] text-slate-400">
                        <Lock className="w-3 h-3" />
                        <span>Locked</span>
                      </span>
                    )}
                  </div>

                  {/* Interactive Scratch Zone or Locked Card Face */}
                  <div className="relative w-full aspect-[320/210] bg-[#030a14] border border-white/15 overflow-hidden flex flex-col items-center justify-center p-4 text-center">
                    {isLockedOther ? (
                      <>
                        <Lock className="w-6 h-6 text-slate-500 mb-2" />
                        <p className="font-luxury-sans text-xs uppercase tracking-[0.14em] text-slate-400">
                          Sealed · One Chance Used
                        </p>
                      </>
                    ) : (
                      /* Unselected or Active Card: Render foil immediately so dragging right away locks & scratches */
                      <>
                        <div className="flex flex-col items-center justify-center px-3">
                          <p
                            className="font-luxury-sans text-[10px] uppercase tracking-[0.22em] mb-1"
                            style={{ color: card.accentHex }}
                          >
                            Unexpected Reward
                          </p>
                          <p className="font-display-serif text-3xl sm:text-4xl font-bold text-white tabular-nums">
                            {isSelected && selection ? `${selection.discountPercent}% OFF` : 'MYSTERY'}
                          </p>
                          <p className="mt-1 font-luxury-sans text-[11px] text-slate-300">
                            Storewide Collector Savings
                          </p>
                        </div>

                        <ScratchSurfaceCanvas
                          config={card}
                          revealed={isRevealed}
                          disabled={campaignExpired}
                          onBeforeScratch={() => {
                            if (!selection) {
                              void handleCardPick(card.id);
                            }
                          }}
                          onScratchProgress={setScratchPct}
                          onScratchComplete={handleScratchComplete}
                        />
                      </>
                    )}
                  </div>

                  {/* Card Footer Action / Scratch Progress */}
                  <div className="mt-4 pt-3 border-t border-white/10">
                    {!selection ? (
                      <button
                        type="button"
                        disabled={actionBusy || campaignExpired}
                        onClick={() => void handleCardPick(card.id)}
                        className="w-full min-h-[42px] py-2.5 px-4 text-xs font-luxury-sans font-medium tracking-[0.16em] uppercase bg-[#081a30] hover:bg-[#102d52] border border-white/25 hover:border-cyan-300/60 text-white cursor-pointer transition-colors disabled:opacity-50"
                      >
                        Choose Card {card.roman}
                      </button>
                    ) : isLockedOther ? (
                      <p className="text-[11px] font-luxury-sans text-slate-500 text-center">
                        Campaign limit: 1 card per visitor
                      </p>
                    ) : !isRevealed ? (
                      <div className="flex items-center justify-between gap-3 text-xs font-luxury-sans">
                        <span className="text-slate-300">
                          Scratch foil to uncover ({scratchPct}% / 45%)
                        </span>
                        <span className="tabular-nums font-medium" style={{ color: card.accentHex }}>
                          Active
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-1.5 text-xs font-luxury-sans font-medium text-[#edd5a5]">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>Reward Unlocked</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ================================================================
             STAGE 3: CONGRATULATIONS CELEBRATION & APPLY OFFER PANEL
             ================================================================ */}
          {selection?.revealed && rewardCopy && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="mt-8 w-full max-w-2xl bg-[#051224] border border-[#edd5a5]/60 p-6 sm:p-8 shadow-[0_0_50px_rgba(237,213,165,0.2)] text-center"
            >
              <p className="font-luxury-sans text-xs tracking-[0.28em] uppercase text-[#edd5a5]">
                CONGRATULATIONS!
              </p>
              <h3 className="mt-2 font-display-serif text-2xl sm:text-4xl font-semibold uppercase tracking-wide text-white">
                {rewardCopy.headline}
              </h3>
              <p className="mt-2 font-luxury-sans text-sm sm:text-base text-cyan-100/90">
                {rewardCopy.body}
              </p>

              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                {!selection.appliedToCart ? (
                  <button
                    type="button"
                    disabled={actionBusy || campaignExpired}
                    onClick={handleApplyClick}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-3 text-xs font-luxury-sans font-semibold tracking-[0.2em] uppercase bg-[#edd5a5] hover:bg-[#f7e4bc] text-[#040b14] cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>APPLY MY OFFER</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('cart')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-3 text-xs font-luxury-sans font-semibold tracking-[0.18em] uppercase bg-[#0a2a47] hover:bg-[#113d66] border border-[#edd5a5]/70 text-[#edd5a5] cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    <span>Offer Applied · View Cart</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 text-xs font-luxury-sans font-medium tracking-[0.18em] uppercase bg-[#040e1c] hover:bg-[#091c34] border border-white/25 text-slate-200 hover:text-white cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>Continue Shopping</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              <p className="mt-4 font-luxury-sans text-[11px] text-slate-400">
                Valid until {formatExpiryDate(selection.expiresAt)} · Strictly limited to one claim per visitor.
              </p>
            </motion.div>
          )}
        </motion.div>
      )}
    </section>
  );
}
