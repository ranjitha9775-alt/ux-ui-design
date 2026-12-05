import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import {
  mountGravityWellScene,
  type MountedGravityWell,
} from '../scene/gravityWellScene';

interface GravityWellIntroProps {
  onRevealStart: () => void;
  onComplete: () => void;
}

type IntroPhase = 'idle' | 'warping' | 'revealing';

export function GravityWellIntro({
  onRevealStart,
  onComplete,
}: GravityWellIntroProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MountedGravityWell | null>(null);
  const callbacksRef = useRef({ onRevealStart, onComplete });
  callbacksRef.current = { onRevealStart, onComplete };

  const [phase, setPhase] = useState<IntroPhase>('idle');
  const [contextLost, setContextLost] = useState(false);
  const [isHoveringEnter, setIsHoveringEnter] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const mounted = mountGravityWellScene(container, {
      onRevealStart: () => {
        setPhase('revealing');
        callbacksRef.current.onRevealStart();
      },
      onComplete: () => {
        callbacksRef.current.onComplete();
      },
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });

    sceneRef.current = mounted;

    return () => {
      sceneRef.current = null;
      mounted.dispose();
    };
  }, []);

  const handleStart = () => {
    if (phase !== 'idle') return;

    if (reducedMotion) {
      setPhase('revealing');
      callbacksRef.current.onRevealStart();
      window.setTimeout(() => {
        callbacksRef.current.onComplete();
      }, 450);
      return;
    }

    setPhase('warping');
    sceneRef.current?.triggerStart();
  };

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: phase === 'revealing' ? 0 : 1 }}
      transition={{ duration: 0.92, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 w-screen h-screen overflow-hidden bg-[#02040b] text-slate-100 select-none"
      aria-label="Welcome intro experience"
    >
      {/* Live 3D Gravity Well WebGL Scene */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      />

      {/* Fallback Backdrop if WebGL Context Is Unavailable */}
      {contextLost && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(124, 58, 237, 0.36) 0%, rgba(237, 213, 165, 0.14) 22%, rgba(2, 4, 11, 0.98) 65%)',
          }}
        />
      )}

      {/* Subtle Radial Legibility Scrim Behind Centered Copy */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none transition-opacity duration-700 ${
          phase === 'idle' ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(2, 4, 11, 0.58) 0%, rgba(2, 4, 11, 0.24) 48%, rgba(2, 4, 11, 0.72) 100%)',
        }}
      />

      {/* Portal Luminous Wash as Camera Enters the Singularity */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none transition-opacity duration-700 ${
          phase === 'revealing' ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(224, 247, 255, 0.38) 0%, rgba(168, 85, 247, 0.24) 38%, rgba(2, 8, 16, 0) 75%)',
        }}
      />

      {/* Centered Luxury Welcome Overlay */}
      <motion.div
        animate={{
          opacity: phase === 'idle' ? 1 : 0,
          scale: phase === 'idle' ? 1 : 0.94,
          y: phase === 'idle' ? 0 : -12,
        }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className={`relative z-10 w-full h-full flex flex-col items-center justify-center px-5 sm:px-8 py-4 text-center ${
          phase === 'idle' ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Brand Orbital Emblem & Wordmark */}
        <div className="flex items-center gap-3 mb-4 sm:mb-6">
          <svg
            width="28"
            height="28"
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[#edd5a5]"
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
          <span className="font-luxury-sans text-[10px] sm:text-[13px] font-medium tracking-[0.26em] text-slate-200/90 uppercase whitespace-nowrap">
            THE UNEXPECTED OBJECTS CO.™
          </span>
        </div>

        {/* Italic Editorial Tagline */}
        <p className="font-editorial-italic italic text-base sm:text-2xl text-[#edd5a5] tracking-[0.02em] mb-2 sm:mb-3 drop-shadow-[0_2px_14px_rgba(0,0,0,0.85)]">
          Expect Nothing. Discover Everything.
        </p>

        {/* Primary Display Headline */}
        <h1
          className="font-display-serif font-semibold uppercase tracking-[0.08em] leading-[1.08] text-[clamp(1.85rem,5vw,4.35rem)] max-w-4xl mb-5 sm:mb-7 bg-clip-text text-transparent"
          style={{
            backgroundImage:
              'linear-gradient(125deg, #f8fafc 0%, #edd5a5 38%, #d8b4fe 72%, #f1f5f9 100%)',
            filter: 'drop-shadow(0 6px 26px rgba(0, 0, 0, 0.85))',
          }}
        >
          <span className="block">WELCOME TO</span>
          <span className="block">THE UNEXPECTED</span>
        </h1>

        {/* Luxury Competition Team Signature */}
        <div className="flex flex-col items-center mb-6 sm:mb-8">
          {/* Very Thin Golden Decorative Line */}
          <div
            aria-hidden="true"
            className="h-[1px] w-40 sm:w-56 mb-4 sm:mb-5 bg-gradient-to-r from-transparent via-[#edd5a5]/70 to-transparent"
          />

          <p className="font-luxury-sans text-[9px] sm:text-[10px] font-medium tracking-[0.34em] uppercase text-[#edd5a5]/85 mb-2">
            A CREATIVE EXPERIENCE BY
          </p>

          {/* Team Name With Tiny Golden Orbit Symbol & Subtle Shimmer */}
          <div className="relative inline-flex items-center justify-center gap-2.5 sm:gap-3 overflow-hidden px-3 py-0.5">
            <svg
              width="16"
              height="16"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-[#edd5a5]"
            >
              <circle
                cx="18"
                cy="18"
                r="13"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeOpacity="0.6"
              />
              <ellipse
                cx="18"
                cy="18"
                rx="15"
                ry="6"
                transform="rotate(-28 18 18)"
                stroke="currentColor"
                strokeWidth="1.35"
              />
              <circle cx="18" cy="18" r="2.4" fill="#fde68a" />
            </svg>

            <span
              className="font-display-serif text-lg sm:text-2xl md:text-[1.75rem] font-semibold tracking-[0.18em] uppercase bg-clip-text text-transparent"
              style={{
                backgroundImage:
                  'linear-gradient(110deg, #cda04c 0%, #fff1c9 45%, #e5be72 72%, #c99842 100%)',
                filter: 'drop-shadow(0 2px 12px rgba(0, 0, 0, 0.85))',
              }}
            >
              THE CREATIVE CLASH
            </span>

            {!reducedMotion && (
              <motion.span
                aria-hidden="true"
                initial={{ x: '-130%' }}
                animate={{ x: '140%' }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 2.6,
                  ease: 'easeInOut',
                }}
                className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#fff8df]/40 to-transparent"
              />
            )}
          </div>

          <p className="mt-2 font-luxury-sans text-[10px] sm:text-[11px] font-medium tracking-[0.3em] uppercase text-[#edd5a5]/80">
            TEAM ID · TEAM-26-0009
          </p>
        </div>

        {/* Interactive CLICK TO ENTER -> Button */}
        <button
          type="button"
          onClick={handleStart}
          onMouseEnter={() => setIsHoveringEnter(true)}
          onMouseLeave={() => setIsHoveringEnter(false)}
          onFocus={() => setIsHoveringEnter(true)}
          onBlur={() => setIsHoveringEnter(false)}
          className="group relative overflow-hidden inline-flex items-center justify-center gap-3 min-h-[48px] sm:min-h-[52px] px-9 sm:px-12 py-3.5 font-luxury-sans text-xs sm:text-[13px] font-semibold tracking-[0.28em] uppercase text-[#edd5a5] hover:text-[#fff7e6] bg-[#0a0618]/85 hover:bg-[#140a2b] border border-[#edd5a5]/60 hover:border-[#fde68a] transition-all duration-300 cursor-pointer whitespace-nowrap shadow-[0_0_28px_rgba(237,213,165,0.22),0_0_52px_rgba(168,85,247,0.22)] hover:shadow-[0_0_38px_rgba(237,213,165,0.45),0_0_68px_rgba(168,85,247,0.38)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#edd5a5]"
        >
          {/* Ambient Hover Glow */}
          <span
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none opacity-35 group-hover:opacity-75 transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(237, 213, 165, 0.2) 0%, rgba(168, 85, 247, 0.1) 55%, rgba(0, 0, 0, 0) 80%)',
            }}
          />

          {/* Golden Hover Shimmer Sweep */}
          {!reducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ x: '-125%' }}
              animate={{ x: isHoveringEnter ? '140%' : '-125%' }}
              transition={{ duration: 0.65, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#fde68a]/35 to-transparent"
            />
          )}

          <span className="relative z-10">CLICK TO ENTER</span>
          <motion.span
            aria-hidden="true"
            animate={
              reducedMotion
                ? { x: 0 }
                : { x: isHoveringEnter ? 5 : [0, 3, 0] }
            }
            transition={
              isHoveringEnter
                ? { duration: 0.2, ease: 'easeOut' }
                : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
            }
            className="relative z-10 inline-flex items-center"
          >
            <ArrowRight className="w-4 h-4 text-[#edd5a5] group-hover:text-[#fde68a] transition-colors shrink-0" />
          </motion.span>
        </button>
      </motion.div>
    </motion.div>
  );
}
