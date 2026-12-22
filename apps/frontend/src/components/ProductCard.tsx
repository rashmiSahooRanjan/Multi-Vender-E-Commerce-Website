import { Link, useNavigate } from 'react-router-dom';
import { Heart, Leaf, Plus, Scale, ShoppingBag, Star } from 'lucide-react';
import { formatINR } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore, useCartCountStore, useCompareStore, useToastStore } from '../stores';
import { cn } from './ui/Primitives';

export interface ProductCardData {
  _id: string;
  slug: string;
  title: string;
  brand: string;
  price: number;
  mrp: number;
  discountPercent?: number;
  images: string[];
  rating: number;
  reviewCount: number;
  stock: number;
  deliveryDays?: number;
  ecoScore?: number;
  isLocalHandmade?: boolean;
  isFlashSale?: boolean;
  storeId?: { name?: string; slug?: string; city?: string };
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const refreshCartCount = useCartCountStore((s) => s.refreshCartCount);
  const { items: compareItems, toggle: toggleCompare } = useCompareStore();
  const pushToast = useToastStore((s) => s.push);

  const isCompared = compareItems.some((c) => c._id === product._id);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      pushToast('Sign in to add items to your bag', 'info');
      navigate('/auth');
      return;
    }
    try {
      await api.post('/cart/items', { productId: product._id, quantity: 1 });
      await refreshCartCount();
      pushToast(`Added "${product.title.slice(0, 26)}..." to bag`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      pushToast('Sign in to save to wishlist', 'info');
      navigate('/auth');
      return;
    }
    try {
      const res = await api.post('/wishlist/toggle', { productId: product._id });
      pushToast(res.data.data.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist', 'info');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare({
      _id: product._id,
      title: product.title,
      price: product.price,
      image: product.images[0],
    });
    pushToast(isCompared ? 'Removed from AI comparison' : 'Added to AI comparison', 'info');
  };

  const discount =
    product.discountPercent || (product.mrp > product.price ? Math.round(((product.mrp - product.price) / product.mrp) * 100) : 0);

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group relative flex flex-col rounded-[24px] bg-white p-2.5 sm:p-3 shadow-card hover:shadow-lift hover:-translate-y-1 transition-all duration-300 border border-stone-200/60"
    >
      {/* Image Frame */}
      <div className="relative aspect-[4/4.2] rounded-[18px] bg-stone-100 overflow-hidden">
        <img
          src={product.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80'}
          alt={product.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
        />

        {/* Subtle bottom scrim for hover action */}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        {/* Top Left Chips */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {discount >= 10 && (
            <span className="rounded-full bg-obsidian/90 backdrop-blur text-emerald-300 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide shadow">
              {discount}% OFF
            </span>
          )}
          {product.isLocalHandmade && (
            <span className="rounded-full bg-amber-400/95 text-obsidian px-2.5 py-0.5 text-[10px] font-extrabold shadow">
              Artisan
            </span>
          )}
        </div>

        {/* Top Right Glass Actions */}
        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            onClick={handleWishlist}
            title="Save to wishlist"
            className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-md text-obsidian hover:text-rose-600 shadow-sm flex items-center justify-center transition active:scale-90"
          >
            <Heart className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleCompare}
            title="Compare with AI"
            className={cn(
              'w-8 h-8 rounded-full backdrop-blur-md shadow-sm flex items-center justify-center transition active:scale-90',
              isCompared ? 'bg-indigo-600 text-white' : 'bg-white/90 text-obsidian hover:text-indigo-600'
            )}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Eco pill */}
        {product.ecoScore && product.ecoScore >= 85 && (
          <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-950/75 text-emerald-200 px-2 py-0.5 text-[10px] font-semibold backdrop-blur group-hover:opacity-0 transition-opacity">
            <Leaf className="w-2.5 h-2.5" /> {product.ecoScore}
          </div>
        )}

        {/* Desktop Hover Slide-Up Add to Bag Bar */}
        <button
          onClick={handleAddToCart}
          disabled={product.stock === 0}
          className="hidden sm:flex items-center justify-center gap-1.5 absolute inset-x-2.5 bottom-2.5 h-10 rounded-full bg-obsidian/95 text-white text-xs font-bold backdrop-blur-md shadow-lg translate-y-12 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 hover:bg-emerald-600 transition-all duration-300 disabled:opacity-40"
        >
          <ShoppingBag className="w-3.5 h-3.5" /> {product.stock === 0 ? 'Out of Stock' : 'Quick Add to Bag'}
        </button>
      </div>

      {/* Product Copy */}
      <div className="flex flex-1 flex-col pt-3 px-1">
        <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
          <span className="font-bold uppercase tracking-wider text-stone-500 truncate">{product.brand}</span>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800 shrink-0">
            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
            {product.rating?.toFixed(1) || '4.5'}
          </span>
        </div>

        <h3 className="text-[13px] sm:text-sm font-bold text-ink line-clamp-2 leading-snug mb-2 group-hover:text-emerald-700 transition-colors">
          {product.title}
        </h3>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-sm sm:text-base font-extrabold font-mono text-obsidian">{formatINR(product.price)}</span>
              {product.mrp > product.price && (
                <span className="text-[10px] sm:text-[11px] text-stone-400 line-through font-mono">{formatINR(product.mrp)}</span>
              )}
            </div>
            <p className="text-[10px] text-stone-400 truncate">{product.storeId?.name || 'Verified Store'}</p>
          </div>

          {/* Mobile Quick Add Pill */}
          <button
            onClick={handleAddToCart}
            disabled={product.stock === 0}
            aria-label="Add to bag"
            className="sm:hidden w-8 h-8 rounded-full bg-obsidian text-white flex items-center justify-center shrink-0 active:scale-90 disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </Link>
  );
}
