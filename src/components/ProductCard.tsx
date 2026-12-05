import { useState } from 'react';
import { Check, Eye, Heart, ShoppingBag } from 'lucide-react';
import { formatPrice, type Product } from '../data/catalog';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  justAdded: boolean;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onInspect: (product: Product) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  justAdded,
  onToggleWishlist,
  onAddToCart,
  onInspect,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group flex flex-col bg-[#06121f]/90 border border-white/12 hover:border-cyan-300/35 transition-all duration-200 hover:-translate-y-0.5 overflow-hidden">
      {/* 4:3 Studio Product Image */}
      <div className="relative w-full aspect-[4/3] bg-[#030a12] overflow-hidden">
        <button
          type="button"
          onClick={() => onInspect(product)}
          aria-label={`View ${product.name}`}
          className="block w-full h-full cursor-pointer text-left"
        >
          {!imgFailed ? (
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center p-6 text-center"
              style={{
                background:
                  'radial-gradient(circle at 55% 45%, rgba(14, 116, 144, 0.25), rgba(3, 10, 18, 0.96) 70%)',
              }}
            >
              <span className="font-display-serif text-sm tracking-widest text-slate-300 uppercase">
                {product.name}
              </span>
            </div>
          )}
        </button>

        {/* Single-Click Wishlist & Inspect Controls */}
        <div className="absolute top-3 right-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onInspect(product)}
            aria-label={`Inspect ${product.name}`}
            className="w-9 h-9 flex items-center justify-center bg-[#030b14]/85 hover:bg-[#092036] border border-white/15 hover:border-cyan-300/50 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={
              isWishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            aria-pressed={isWishlisted}
            className={`w-9 h-9 flex items-center justify-center border transition-colors cursor-pointer ${
              isWishlisted
                ? 'bg-[#2a1219]/90 border-[#f59784]/60 text-[#f59784]'
                : 'bg-[#030b14]/85 hover:bg-[#092036] border-white/15 hover:border-white/40 text-slate-300 hover:text-white'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex-1 flex flex-col justify-between p-5 gap-4">
        <div>
          {/* Unboxed Metadata Line (Zero-Pill Discipline) */}
          <div className="flex items-center gap-2 text-[11px] font-luxury-sans tracking-[0.14em] uppercase text-slate-400 mb-2">
            <span className="truncate">{product.category}</span>
            {product.tag && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#edd5a5] whitespace-nowrap">{product.tag}</span>
              </>
            )}
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <button
              type="button"
              onClick={() => onInspect(product)}
              className="text-left cursor-pointer group/title"
            >
              <h3 className="font-display-serif text-base sm:text-lg font-semibold text-slate-100 group-hover/title:text-cyan-200 transition-colors tracking-wide">
                {product.name}
              </h3>
            </button>
            <span className="font-luxury-sans text-sm sm:text-base font-medium text-[#edd5a5] tabular-nums shrink-0">
              {formatPrice(product.price)}
            </span>
          </div>

          <p className="mt-1.5 text-xs sm:text-sm font-luxury-sans text-slate-400 leading-relaxed line-clamp-2">
            {product.description}
          </p>
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
          <span className="text-[11px] font-luxury-sans text-slate-400 truncate">
            {product.material}
          </span>
          <button
            type="button"
            onClick={() => onAddToCart(product)}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-[11px] font-luxury-sans font-medium tracking-[0.16em] uppercase border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              justAdded
                ? 'bg-cyan-500/20 border-cyan-300/70 text-cyan-100'
                : 'bg-[#081726] hover:bg-[#0e263d] border-white/20 hover:border-cyan-300/60 text-slate-100'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5 text-cyan-300" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5 text-cyan-300" />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
