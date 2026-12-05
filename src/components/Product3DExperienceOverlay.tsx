import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Rotate3d,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { formatPrice, type Product, type ProductPropType } from '../data/catalog';
import {
  mountProductExperienceScene,
  type MountedProductExperience,
} from '../scene/productExperienceScene';

interface Product3DExperienceOverlayProps {
  product: Product | null;
  justAdded: boolean;
  onClose: () => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
}

function getInteractiveLabel(prop: ProductPropType, active: boolean): string {
  switch (prop) {
    case 'umbrella':
    case 'invisible-umbrella':
      return active ? 'Fold Canopy' : 'Open Canopy';
    case 'pocket-sunset':
      return active ? 'Dim Sunset' : 'Ignite Horizon';
    case 'portable-puddle':
      return active ? 'Calm Ripples' : 'Ripple Pool';
    case 'bottle':
      return active ? 'Lift Cap & Unseal' : 'Seal Carafe';
    case 'bag':
      return active ? 'Open Brass Clasp' : 'Fasten Clasp';
    case 'seashell':
      return active ? 'Close Shell' : 'Reveal Pearl';
    case 'vault':
      return active ? 'Close Vault' : 'Open Vault';
    default:
      return active ? 'Calm State' : 'Animate Piece';
  }
}

export function Product3DExperienceOverlay({
  product,
  justAdded,
  onClose,
  onAddToCart,
  onBuyNow,
}: Product3DExperienceOverlayProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MountedProductExperience | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [interactiveActive, setInteractiveActive] = useState(true);

  useEffect(() => {
    if (!product) return;
    const container = mountRef.current;
    if (!container) return;

    setContextLost(false);
    setInteractiveActive(true);

    const mounted = mountProductExperienceScene(
      container,
      product.interactionProp,
      () => setContextLost(true),
      () => setContextLost(false)
    );
    sceneRef.current = mounted;

    return () => {
      sceneRef.current = null;
      mounted.dispose();
    };
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const handleToggleInteractive = () => {
    const next = sceneRef.current?.toggleInteractive();
    if (typeof next === 'boolean') {
      setInteractiveActive(next);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} 3D Showcase`}
      className="fixed inset-0 z-50 w-screen h-screen bg-[#020710] text-slate-100 flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Full-Screen Dedicated 3D Studio Viewport */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D view of ${product.name}`}
      />

      {/* Software / Context-Lost Image Fallback */}
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#020710]">
          <div className="max-w-sm border border-white/20 bg-[#05101c] p-4 text-center">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full aspect-square object-cover mb-4"
            />
            <p className="font-luxury-sans text-xs text-slate-300">
              Studio preview image active while 3D acceleration is paused.
            </p>
          </div>
        </div>
      )}

      {/* Top Header & Interactive / Close Controls */}
      <header className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 pt-4 sm:pt-6 flex items-start justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto bg-[#040d18]/92 border border-white/20 px-4 py-3 max-w-md min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-luxury-sans uppercase tracking-[0.2em] text-cyan-300">
            <Rotate3d className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{product.category} · 3D Studio</span>
          </div>
          <h2 className="font-display-serif text-lg sm:text-2xl font-semibold uppercase tracking-wide text-white mt-0.5 truncate">
            {product.name}
          </h2>
          <p className="font-luxury-sans text-sm text-[#edd5a5] tabular-nums mt-0.5">
            {formatPrice(product.price)}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleInteractive}
            className="inline-flex items-center gap-2 min-h-[44px] px-3.5 sm:px-4 py-2 text-[11px] font-luxury-sans font-medium tracking-[0.15em] uppercase bg-[#0a233a]/95 hover:bg-[#11375a] border border-cyan-300/50 text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#edd5a5] shrink-0" />
            <span>{getInteractiveLabel(product.interactionProp, interactiveActive)}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit 3D experience"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 py-2 text-[11px] font-luxury-sans font-medium tracking-[0.15em] uppercase bg-[#05101c]/95 hover:bg-[#0c1d30] border border-white/25 text-slate-200 hover:text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Exit 3D</span>
          </button>
        </div>
      </header>

      {/* Subtle Orbit Helper + Bottom Unobstructed Commerce Strip */}
      <footer className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 pb-4 sm:pb-6 flex flex-col items-center gap-2.5 pointer-events-none">
        <p className="font-luxury-sans text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-slate-400">
          Drag to orbit · Scroll to zoom
        </p>

        <div className="pointer-events-auto w-full max-w-4xl bg-[#05101c]/95 border border-white/20 p-3.5 sm:px-5 sm:py-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-2xl">
          <div className="min-w-0">
            <p className="font-luxury-sans text-xs text-slate-300 leading-relaxed line-clamp-2">
              {product.description}
            </p>
            <p className="mt-1 font-luxury-sans text-[11px] text-slate-400">
              {product.material} · <span className="tabular-nums">{product.dimensions}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-[11px] font-luxury-sans font-medium tracking-[0.16em] uppercase bg-[#0a233a] hover:bg-[#11375a] border border-cyan-300/50 text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              {justAdded ? (
                <Check className="w-4 h-4 text-cyan-300 shrink-0" />
              ) : (
                <ShoppingBag className="w-4 h-4 text-cyan-300 shrink-0" />
              )}
              <span>{justAdded ? 'Added to Bag' : 'Add to Cart'}</span>
            </button>

            <button
              type="button"
              onClick={() => onBuyNow(product)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-[11px] font-luxury-sans font-semibold tracking-[0.16em] uppercase bg-[#edd5a5] hover:bg-[#f6e2b8] text-[#040b14] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <span>Buy Now</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
