import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import {
  mountRobotWelcomeScene,
  type MountedRobotWelcomeScene,
  type UnlockStage,
} from '../scene/robotWelcomeScene';

interface ProductsWelcomeOverlayProps {
  onRevealed: (unlockedFromArchive?: boolean) => void;
}

const HEADING_TEXT = 'ENTER THE UNEXPECTED.';
const SUBTITLE_TEXT = 'A world of surprises is waiting for you.';

interface ButtonSpark {
  angle: number;
  baseRadiusX: number;
  baseRadiusY: number;
  speed: number;
  size: number;
  bright: boolean;
  phase: number;
  burstVx: number;
  burstVy: number;
  x: number;
  y: number;
}

export function ProductsWelcomeOverlay({
  onRevealed,
}: ProductsWelcomeOverlayProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MountedRobotWelcomeScene | null>(null);
  const btnCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onRevealedRef = useRef(onRevealed);
  onRevealedRef.current = onRevealed;

  const [speechVisible, setSpeechVisible] = useState(false);
  const [welcomeVisible, setWelcomeVisible] = useState(false);
  const [unlockStage, setUnlockStage] = useState<UnlockStage>('idle');
  const [skipping, setSkipping] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [isHoveringExplore, setIsHoveringExplore] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const hoverRef = useRef(false);
  const activeTransitionRef = useRef(false);
  const completedRef = useRef(false);

  // Typewriter progression states
  const [headingChars, setHeadingChars] = useState(0);
  const [subtitleChars, setSubtitleChars] = useState(0);
  const [cursorOn, setCursorOn] = useState(true);
  const [typingPhase, setTypingPhase] = useState<
    'welcome' | 'heading' | 'pause' | 'subtitle' | 'done'
  >('welcome');

  useEffect(() => {
    hoverRef.current = isHoveringExplore;
  }, [isHoveringExplore]);

  const isUnlocking = unlockStage !== 'idle';
  const showEditorialUI = unlockStage === 'idle' && !skipping;

  const handleExploreCollection = () => {
    if (activeTransitionRef.current || unlockStage !== 'idle' || skipping) return;
    activeTransitionRef.current = true;
    setSpeechVisible(false);
    setIsHoveringExplore(false);

    if (reducedMotion) {
      setUnlockStage('archive_unlocked');
      window.setTimeout(() => {
        if (!completedRef.current) {
          completedRef.current = true;
          onRevealedRef.current(true);
        }
      }, 720);
      return;
    }

    setUnlockStage('button_activation');
    sceneRef.current?.triggerArchiveUnlock();
  };

  const handleSkipIntro = () => {
    if (activeTransitionRef.current || unlockStage !== 'idle' || skipping) return;
    activeTransitionRef.current = true;
    setSkipping(true);
    setSpeechVisible(false);
    sceneRef.current?.triggerExit();
    window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onRevealedRef.current(false);
      }
    }, 880);
  };

  // Reveal Products collection ONLY after the complete golden animation has finished
  useEffect(() => {
    if (unlockStage === 'complete' && !completedRef.current) {
      completedRef.current = true;
      onRevealedRef.current(true);
    }
  }, [unlockStage]);

  // Blinking typing cursor
  useEffect(() => {
    const id = window.setInterval(() => {
      setCursorOn((c) => !c);
    }, 460);
    return () => window.clearInterval(id);
  }, []);

  // Typewriter sequence
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onMqChange);

    if (mq.matches) {
      setWelcomeVisible(true);
      setHeadingChars(HEADING_TEXT.length);
      setSubtitleChars(SUBTITLE_TEXT.length);
      setTypingPhase('done');
      setSpeechVisible(true);
      return () => mq.removeEventListener('change', onMqChange);
    }

    let cancelled = false;
    let timerId = 0;

    const startWelcome = () => {
      if (cancelled) return;
      setWelcomeVisible(true);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        setTypingPhase('heading');
        runHeading(1);
      }, 360);
    };

    const runHeading = (index: number) => {
      if (cancelled) return;
      if (index <= HEADING_TEXT.length) {
        setHeadingChars(index);
        timerId = window.setTimeout(() => runHeading(index + 1), 54);
      } else {
        setTypingPhase('pause');
        timerId = window.setTimeout(() => {
          if (cancelled) return;
          setTypingPhase('subtitle');
          runSubtitle(1);
        }, 360);
      }
    };

    const runSubtitle = (index: number) => {
      if (cancelled) return;
      if (index <= SUBTITLE_TEXT.length) {
        setSubtitleChars(index);
        timerId = window.setTimeout(() => runSubtitle(index + 1), 32);
      } else {
        setTypingPhase('done');
      }
    };

    timerId = window.setTimeout(startWelcome, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      mq.removeEventListener('change', onMqChange);
    };
  }, []);

  // Local golden dust & spark canvas around EXPLORE COLLECTION button
  useEffect(() => {
    const canvas = btnCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = 340;
    const height = 112;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sparks: ButtonSpark[] = Array.from({ length: 25 }, (_, i) => {
      const bright = i % 5 === 0;
      const angle = (i / 25) * Math.PI * 2 + Math.random() * 0.2;
      return {
        angle,
        baseRadiusX: 122 + (i % 4) * 11,
        baseRadiusY: 28 + (i % 3) * 8,
        speed: (0.28 + (i % 5) * 0.08) * (i % 2 === 0 ? 1 : -1),
        size: bright ? 2.1 + Math.random() * 0.9 : 0.9 + Math.random() * 0.75,
        bright,
        phase: Math.random() * Math.PI * 2,
        burstVx: Math.cos(angle) * (95 + Math.random() * 115),
        burstVy: Math.sin(angle) * (55 + Math.random() * 75),
        x: width * 0.5,
        y: height * 0.5,
      };
    });

    let rafId = 0;
    let last = performance.now();
    let gather = 0;
    let burstStarted = false;
    let burstTime = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now * 0.001;

      if (activeTransitionRef.current) {
        burstStarted = true;
        burstTime += dt;
      }

      const targetGather = hoverRef.current ? 1 : 0;
      gather += (targetGather - gather) * Math.min(1, dt * 6);

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;

      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        if (!burstStarted) {
          const theta = s.angle + (reducedMotion ? 0 : t * s.speed * (1 + gather * 0.45));
          const rx = s.baseRadiusX * (1 - gather * 0.14);
          const ry = s.baseRadiusY * (1 - gather * 0.16);
          s.x = cx + Math.cos(theta) * rx;
          s.y = cy + Math.sin(theta) * ry;
        } else {
          s.x += s.burstVx * dt;
          s.y += s.burstVy * dt;
        }

        const twinkle = reducedMotion ? 0.72 : 0.62 + 0.38 * Math.sin(t * 2.2 + s.phase);
        const fade = burstStarted ? Math.max(0, 1 - burstTime / 0.65) : 1;
        const alpha = (s.bright ? 0.85 : 0.58) * twinkle * (0.65 + gather * 0.35) * fade;
        if (alpha <= 0.01) continue;

        const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 3.1);
        grad.addColorStop(0, `rgba(255, 248, 223, ${alpha})`);
        grad.addColorStop(0.42, `rgba(242, 202, 116, ${alpha * 0.68})`);
        grad.addColorStop(1, 'rgba(200, 142, 43, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 3.1, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion || burstStarted) {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick(last);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  // Mount Black-and-Gold 80/20 Particle Universe + Articulated 3D Robot Scene + Golden Ring Portal
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const mounted = mountRobotWelcomeScene(container, {
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
      onSpeechVisibleChange: (visible) => setSpeechVisible(visible),
      onUnlockStageChange: (stage) => setUnlockStage(stage),
    });
    sceneRef.current = mounted;

    return () => {
      sceneRef.current = null;
      mounted.dispose();
    };
  }, []);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      sceneRef.current?.setPointerNormalized(nx, ny);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleSkipIntro();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const typedHeading = HEADING_TEXT.slice(0, headingChars);
  const headingLineOne = typedHeading.slice(0, 9);
  const headingLineTwo = typedHeading.length > 10 ? typedHeading.slice(10) : '';
  const showHeadingCaret = typingPhase === 'heading' || typingPhase === 'pause';

  const typedSubtitle = SUBTITLE_TEXT.slice(0, subtitleChars);
  const showSubtitleCaret = typingPhase === 'subtitle';

  const showArchiveTitle = unlockStage === 'archive_unlocked';

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Black and Gold Welcome Screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: skipping ? 0 : 1 }}
      transition={{ duration: skipping ? 0.75 : 0.35, ease: 'easeOut' }}
      className="fixed inset-0 z-40 w-screen h-screen overflow-hidden bg-[#030201] text-white select-none flex flex-col justify-between"
    >
      {/* Full-Screen WebGL Deep Black & Gold 80/20 Particle Universe + 3D Robot + Golden Ring Portal */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-label="Animated 3D pearl-white robot inside a black and gold particle atmosphere"
      />

      {/* Fallback only if WebGL Context Lost */}
      {contextLost && (
        <div className="pointer-events-none absolute right-10 top-1/2 -translate-y-1/2 hidden lg:flex items-center justify-center w-64 h-64 border border-[#E5C58B]/35 bg-[#080603]/95">
          <img
            src="/assets/aistudio/ChatGPT_Image_Dec_5__2026__10_24_09_AM_87942eb6.webp"
            alt="Unexpected Objects 3D Robot Mascot"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Subtle Top Gallery Signature & Quick Skip */}
      <motion.header
        animate={{ opacity: showEditorialUI ? 1 : 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-20 w-full max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-16 pt-5 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <svg
            width="24"
            height="24"
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[#E5C58B]"
          >
            <circle
              cx="18"
              cy="18"
              r="14"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeOpacity="0.85"
            />
            <ellipse
              cx="18"
              cy="18"
              rx="15"
              ry="6.5"
              transform="rotate(-28 18 18)"
              stroke="#D4A13E"
              strokeWidth="1.2"
            />
            <circle cx="18" cy="18" r="2.2" fill="#F8EBCD" />
          </svg>
          <span className="font-luxury-sans text-[11px] font-medium tracking-[0.22em] uppercase text-[#E5C58B]/90 whitespace-nowrap">
            THE UNEXPECTED OBJECTS CO.™
          </span>
        </div>

        <button
          type="button"
          onClick={handleSkipIntro}
          disabled={isUnlocking || skipping}
          className="min-h-[40px] px-3.5 py-1.5 font-luxury-sans text-[11px] font-medium tracking-[0.18em] uppercase text-[#E5C58B] hover:text-[#FFF8DF] border border-[#E5C58B]/35 hover:border-[#FFE8A3] bg-[#080603]/90 cursor-pointer disabled:pointer-events-none transition-colors whitespace-nowrap"
        >
          Skip Intro
        </button>
      </motion.header>

      {/* Main Stage */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-16 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 py-6">
        {/* LEFT SIDE – Typewriter Editorial Sequence */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{
            opacity:
              skipping || (isUnlocking && unlockStage !== 'button_activation') ? 0 : 1,
            x: skipping || (isUnlocking && unlockStage !== 'button_activation') ? -24 : 0,
          }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className={`lg:col-span-6 text-left max-w-xl self-end lg:self-center pb-2 lg:pb-0 ${
            isUnlocking ? 'pointer-events-none' : ''
          }`}
        >
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: welcomeVisible ? 1 : 0, y: welcomeVisible ? 0 : 6 }}
            transition={{ duration: 0.35 }}
            className="font-luxury-sans text-[11px] sm:text-xs font-medium tracking-[0.38em] uppercase text-[#D4A13E] mb-4"
          >
            WELCOME
          </motion.p>

          <h1
            className="font-display-serif font-semibold uppercase tracking-[0.03em] leading-[1.04] text-[clamp(2.35rem,5.4vw,4.75rem)] min-h-[2.12em] text-white drop-shadow-[0_8px_28px_rgba(0,0,0,0.95)]"
            aria-label={HEADING_TEXT}
          >
            <span className="block bg-clip-text text-transparent bg-gradient-to-r from-[#FFF8DF] via-[#F2CA74] to-[#C88E2B]">
              {headingLineOne}
              {showHeadingCaret && typedHeading.length <= 9 && (
                <span
                  aria-hidden="true"
                  className={`inline-block w-[3px] h-[0.82em] ml-1 align-middle bg-[#F2CA74] transition-opacity duration-100 ${
                    cursorOn ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              )}
            </span>

            <span className="block mt-1 bg-clip-text text-transparent bg-gradient-to-r from-[#FFF8DF] via-[#F2CA74] to-[#C88E2B]">
              {headingLineTwo}
              {showHeadingCaret && typedHeading.length > 9 && (
                <span
                  aria-hidden="true"
                  className={`inline-block w-[3px] h-[0.82em] ml-1 align-middle bg-[#F2CA74] transition-opacity duration-100 ${
                    cursorOn ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              )}
            </span>
          </h1>

          <p
            className="mt-5 font-luxury-sans text-sm sm:text-base lg:text-lg text-[#FAF0D7]/88 leading-relaxed max-w-md min-h-[1.8em] drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
            aria-label={SUBTITLE_TEXT}
          >
            <span>{typedSubtitle}</span>
            {showSubtitleCaret && (
              <span
                aria-hidden="true"
                className={`inline-block w-[2px] h-[1.05em] ml-1 align-middle bg-[#F2CA74] transition-opacity duration-100 ${
                  cursorOn ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}
          </p>

          <div className="mt-8 relative inline-block">
            <canvas
              ref={btnCanvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ width: 340, height: 112 }}
            />

            <motion.button
              type="button"
              onClick={handleExploreCollection}
              disabled={isUnlocking || skipping}
              whileTap={{ scale: 0.96 }}
              animate={{
                scale: unlockStage === 'button_activation' ? 0.955 : 1,
              }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onMouseEnter={() => {
                if (isUnlocking) return;
                setIsHoveringExplore(true);
                sceneRef.current?.setHoverExplore(true);
              }}
              onMouseLeave={() => {
                setIsHoveringExplore(false);
                sceneRef.current?.setHoverExplore(false);
              }}
              onFocus={() => {
                if (isUnlocking) return;
                setIsHoveringExplore(true);
                sceneRef.current?.setHoverExplore(true);
              }}
              onBlur={() => {
                setIsHoveringExplore(false);
                sceneRef.current?.setHoverExplore(false);
              }}
              className="group relative overflow-hidden inline-flex items-center gap-3 min-h-[50px] px-7 py-3.5 text-xs font-luxury-sans font-semibold tracking-[0.22em] uppercase bg-[#080603]/92 hover:bg-[#100C05] border border-[#E5C58B]/75 hover:border-[#FFE8A3] text-[#FFF8DF] shadow-[0_0_24px_rgba(229,197,139,0.16)] hover:shadow-[0_0_32px_rgba(242,202,116,0.34)] cursor-pointer disabled:cursor-default transition-colors duration-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C58B]"
            >
              {/* Soft Golden Shimmer Sweep Across Surface On Hover or Activation */}
              {!reducedMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ x: '-125%' }}
                  animate={{
                    x:
                      isHoveringExplore || unlockStage === 'button_activation'
                        ? '140%'
                        : '-125%',
                  }}
                  transition={{ duration: 0.62, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#FFE8A3]/32 to-transparent"
                />
              )}

              {/* Border Trace Golden Glow on Activation */}
              {unlockStage === 'button_activation' && !reducedMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0.25 }}
                  animate={{ opacity: [0.35, 1, 0.4] }}
                  transition={{ duration: 0.34, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-0 border-2 border-[#FFE8A3] shadow-[inset_0_0_16px_rgba(255,232,163,0.45)]"
                />
              )}

              <span className="relative z-10">EXPLORE COLLECTION</span>
              <ArrowRight className="relative z-10 w-4 h-4 text-[#E5C58B] transition-transform duration-200 group-hover:translate-x-1 shrink-0" />
            </motion.button>
          </div>
        </motion.div>

        {/* RIGHT SIDE – Floating Speech Bubble Near Robot Head */}
        <div className="lg:col-span-6 relative h-44 sm:h-52 lg:h-full flex items-start lg:items-center justify-center lg:justify-end pointer-events-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 12 }}
            animate={{
              opacity: speechVisible && showEditorialUI ? 1 : 0,
              scale: speechVisible && showEditorialUI ? 1 : 0.9,
              y: speechVisible && showEditorialUI ? 0 : 12,
            }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="lg:-translate-y-44 xl:-translate-y-48 lg:mr-6 xl:mr-10 px-5 py-3 bg-[#080603]/94 border border-[#E5C58B]/55 shadow-[0_0_28px_rgba(229,197,139,0.2)]"
          >
            <p className="font-luxury-sans text-xs sm:text-sm font-medium tracking-wide text-[#FAF0D7] sm:whitespace-nowrap">
              &ldquo;Hiii! Ready to discover something unusual?&rdquo;
            </p>
            <span
              aria-hidden="true"
              className="hidden lg:block absolute -bottom-2 left-10 w-3.5 h-3.5 rotate-45 bg-[#080603] border-r border-b border-[#E5C58B]/55"
            />
          </motion.div>
        </div>
      </main>

      {/* CENTER GOLDEN PORTAL – ARCHIVE UNLOCKED ONLY (No Products Shown During Transition) */}
      <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center px-4">
        <motion.div
          initial={false}
          animate={{
            opacity: showArchiveTitle ? 1 : 0,
            scale: showArchiveTitle ? 1 : 0.9,
          }}
          transition={{ duration: 0.48, ease: 'easeOut' }}
          className="relative overflow-hidden text-center px-6 py-3 -translate-y-24 lg:translate-y-0"
        >
          <p className="font-luxury-sans text-[10px] sm:text-[11px] tracking-[0.42em] uppercase text-[#D4A13E] mb-1.5">
            Permanent Vault
          </p>
          <h2 className="relative font-display-serif text-xl sm:text-3xl md:text-4xl font-semibold tracking-[0.26em] uppercase bg-clip-text text-transparent bg-gradient-to-r from-[#FFF8DF] via-[#F2CA74] to-[#C88E2B] drop-shadow-[0_0_24px_rgba(242,202,116,0.42)]">
            ARCHIVE UNLOCKED
          </h2>
          {showArchiveTitle && !reducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ x: '-120%' }}
              animate={{ x: '135%' }}
              transition={{ duration: 0.95, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#FFF8DF]/38 to-transparent"
            />
          )}
        </motion.div>
      </div>

      <div className="h-4 sm:h-6 shrink-0" aria-hidden="true" />
    </motion.div>
  );
}
