import type { SectionId } from '../data/catalog';

interface SiteFooterProps {
  onNavigate?: (section: SectionId) => void;
}

const FOOTER_LINKS: Array<{ id: SectionId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'products', label: 'Products' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'social', label: 'Social Star' },
  { id: 'gift', label: 'Gift' },
  { id: 'cart', label: 'Cart' },
];

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  return (
    <footer
      aria-label="Website footer"
      className="relative z-10 border-t border-white/12 bg-[#020810]/96 text-slate-300"
    >
      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-16 py-8 sm:py-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <svg
            width="24"
            height="24"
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
          <div className="text-left">
            <p className="font-luxury-sans text-[11px] font-medium tracking-[0.2em] uppercase text-slate-200">
              THE UNEXPECTED OBJECTS CO.™
            </p>
            <p className="font-editorial-italic italic text-xs text-[#edd5a5]/85">
              Expect Nothing. Discover Everything.
            </p>
          </div>
        </div>

        {onNavigate && (
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-5 sm:gap-7 text-[11px] font-luxury-sans font-medium tracking-[0.16em] uppercase"
          >
            {FOOTER_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="text-slate-300/80 hover:text-[#edd5a5] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}

        <p className="font-luxury-sans text-[10px] tracking-[0.18em] uppercase text-slate-400/80 whitespace-nowrap">
          © 2026 All Rights Reserved
        </p>
      </div>
    </footer>
  );
}
