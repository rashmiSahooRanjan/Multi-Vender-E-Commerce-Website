import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Heart,
  Leaf,
  MapPin,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore, useCartCountStore, useCompareStore, useToastStore } from '../stores';
import { Badge, Button } from '../components/ui/Primitives';
import { ProductCard, type ProductCardData } from '../components/ProductCard';
import { VirtualTryOnModal } from '../components/VirtualTryOnModal';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const refreshCartCount = useCartCountStore((s) => s.refreshCartCount);
  const toggleCompare = useCompareStore((s) => s.toggle);
  const pushToast = useToastStore((s) => s.push);

  const [selectedImg, setSelectedImg] = useState(0);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [pincode, setPincode] = useState('751007');
  const [pinResult, setPinResult] = useState<{ serviceable: boolean; message: string } | null>(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [qty, setQty] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: async () => (await api.get(`/products/${slug}`)).data.data,
    enabled: Boolean(slug),
  });

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 animate-pulse grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="aspect-square rounded-3xl bg-slate-200" />
        <div className="space-y-4">
          <div className="h-6 w-1/3 bg-slate-200 rounded" />
          <div className="h-10 w-5/6 bg-slate-200 rounded" />
          <div className="h-24 w-full bg-slate-200 rounded" />
        </div>
      </div>
    );
  }

  const product = data?.product;
  const trustLens = data?.trustLens;
  const reviews = data?.reviews || [];
  const questions = data?.questions || [];
  const similar = data?.similar || [];

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h2 className="text-2xl font-bold mb-2">Product not found</h2>
        <Button onClick={() => navigate('/search')}>Browse Catalog</Button>
      </div>
    );
  }

  const handleAddToCart = async () => {
    if (!user) {
      pushToast('Please sign in to add items to cart', 'info');
      return navigate('/auth');
    }
    try {
      await api.post('/cart/items', { productId: product._id, quantity: qty });
      await refreshCartCount();
      pushToast('Added to cart!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleBuyNow = async () => {
    await handleAddToCart();
    if (user) navigate('/cart');
  };

  const checkPincode = async () => {
    try {
      const res = await api.get(`/products/${product._id}/pincode/${pincode}`);
      setPinResult(res.data.data);
    } catch {
      setPinResult({ serviceable: false, message: 'Could not verify PIN code.' });
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return navigate('/auth');
    try {
      await api.post(`/products/${product._id}/reviews`, reviewForm);
      setReviewForm({ rating: 5, title: '', comment: '' });
      pushToast('Thank you! Review published & Trust Lens refreshed.');
      qc.invalidateQueries({ queryKey: ['product', slug] });
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const priceChartData = (product.priceHistory || []).map((pt: { date: string; price: number }) => ({
    date: new Date(pt.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    price: pt.price,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-12">
      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-[4/3] rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-card">
            <img
              src={product.images?.[selectedImg] || product.images?.[0]}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images?.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar">
              {product.images.map((img: string, idx: number) => (
                <button
                  key={img}
                  onClick={() => setSelectedImg(idx)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition ${
                    selectedImg === idx ? 'border-accent' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Buy Box */}
        <div className="lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal">{product.brand}</Badge>
            <Badge variant="neutral">{product.categorySlug}</Badge>
            {product.isLocalHandmade && <Badge variant="emerald">Local Artisan</Badge>}
            <Badge variant="ai">
              <Leaf className="w-3 h-3" /> Eco Score {product.ecoScore || 80}/100 ({product.carbonKg || 1.5} kg CO₂e)
            </Badge>
          </div>

          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-ink leading-tight">
            {product.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> {product.rating?.toFixed(1) || '4.5'}
            </span>
            <span className="text-slate-500">{product.reviewCount} reviews</span>
            <span className="text-slate-500">• {product.soldCount} sold</span>
            <Link to={`/store/${product.storeId?.slug}`} className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
              <Store className="w-4 h-4" /> {product.storeId?.name}
            </Link>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-card">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-extrabold font-mono text-ink">{formatINR(product.price)}</span>
              {product.mrp > product.price && (
                <>
                  <span className="text-base text-slate-400 line-through font-mono">{formatINR(product.mrp)}</span>
                  <Badge variant="amber">Save {product.discountPercent}%</Badge>
                </>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">Inclusive of GST • {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</p>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3 mt-5">
              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-canvas">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3 py-2 text-sm font-bold">-</button>
                <span className="px-3 text-sm font-mono font-semibold">{qty}</span>
                <button onClick={() => setQty(Math.min(product.stock || 1, qty + 1))} className="px-3 py-2 text-sm font-bold">+</button>
              </div>
              <Button onClick={handleAddToCart} disabled={product.stock === 0} variant="primary" size="lg" className="flex-1 min-w-[140px]">
                <ShoppingBag className="w-4 h-4" /> Add to Cart
              </Button>
              <Button onClick={handleBuyNow} disabled={product.stock === 0} variant="secondary" size="lg" className="flex-1 min-w-[130px]">
                Buy Now
              </Button>
            </div>

            <div className="flex gap-2 mt-3">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={async () => {
                  if (!user) return navigate('/auth');
                  const res = await api.post('/wishlist/toggle', { productId: product._id });
                  pushToast(res.data.data.wishlisted ? 'Added to wishlist' : 'Removed from wishlist', 'info');
                }}
              >
                <Heart className="w-3.5 h-3.5" /> Wishlist
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => {
                  toggleCompare({ _id: product._id, title: product.title, price: product.price, image: product.images[0] });
                  pushToast('Added to AI Comparison Engine', 'info');
                }}
              >
                <Scale className="w-3.5 h-3.5" /> Compare with AI
              </Button>
            </div>

            {/* Lenskart-style 3D Virtual Try-On Button */}
            <Button
              variant="ai"
              size="lg"
              className="w-full mt-3"
              onClick={() => setTryOnOpen(true)}
            >
              <Sparkles className="w-4 h-4 text-amber-300" /> Try Product Online (3D Mode — Male, Female, Child & More)
            </Button>
          </div>

          {/* Highlights & PIN Check */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-ink">{product.warranty}</p>
                <p className="text-slate-500">{product.returnPolicyDays}-day return & replacement</p>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-ink">Ships in ~{product.deliveryDays} day(s)</p>
                <p className="text-slate-500">From {product.storeId?.city || 'Verified Warehouse'}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <label className="text-xs font-bold text-ink flex items-center gap-1.5 mb-2">
              <MapPin className="w-3.5 h-3.5 text-accent" /> Delivery Availability Check
            </label>
            <div className="flex gap-2">
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                maxLength={6}
                placeholder="Enter 6-digit PIN"
                className="flex-1 h-9 px-3 rounded-xl border border-slate-200 text-sm font-mono"
              />
              <Button size="sm" onClick={checkPincode}>Check</Button>
            </div>
            {pinResult && (
              <p className={`mt-2 text-xs font-medium ${pinResult.serviceable ? 'text-teal-700' : 'text-rose-600'}`}>
                {pinResult.message}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* AI Trust Lens + Price Intelligence Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* AI Trust Lens (Luxury Obsidian Showcase!) */}
        <div className="lg:col-span-7 rounded-[28px] obsidian-aurora text-white p-6 sm:p-7 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wider mb-1.5">
                <Sparkles className="w-3 h-3 text-amber-300" /> AI Trust Lens • {trustLens?.engine}
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">Verified Review Intelligence</h2>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Trust Score</p>
              <p className="font-display text-4xl font-black text-emerald-400">{trustLens?.trustScore || 75}<span className="text-sm text-stone-400">/100</span></p>
            </div>
          </div>

          <p className="text-sm text-stone-200 leading-relaxed mb-5 glass-dark rounded-2xl p-4">
            {trustLens?.summary}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            {(trustLens?.aspectScores || []).map((a: { aspect: string; score: number; mentions: number }) => (
              <div key={a.aspect} className="rounded-2xl glass-dark p-3.5">
                <p className="text-[11px] font-semibold text-stone-400">{a.aspect}</p>
                <p className="text-xl font-extrabold font-mono text-white mt-0.5">{a.score}%</p>
                <div className="h-1.5 w-full bg-white/10 rounded-full mt-2 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-emerald-400 to-indigo-400 rounded-full" style={{ width: `${a.score}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/25 p-3.5">
              <p className="font-bold text-emerald-300 mb-1.5">Positive Signals</p>
              {(trustLens?.positiveThemes || []).length ? (
                <ul className="space-y-1 text-emerald-50">
                  {trustLens.positiveThemes.slice(0, 4).map((t: string) => (
                    <li key={t} className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {t}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-stone-400">More reviews needed for aspect extraction.</p>
              )}
            </div>
            <div className="rounded-2xl bg-amber-500/15 border border-amber-400/25 p-3.5">
              <p className="font-bold text-amber-300 mb-1.5">Watch-Outs & Moderation</p>
              {(trustLens?.negativeThemes || []).concat(trustLens?.moderationAlerts || []).length ? (
                <ul className="space-y-1 text-amber-50">
                  {trustLens.negativeThemes.concat(trustLens.moderationAlerts || []).slice(0, 4).map((t: string) => (
                    <li key={t}>• {t}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-stone-300">No recurring defects or unusual patterns flagged.</p>
              )}
            </div>
          </div>
        </div>

        {/* Price Intelligence Chart */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-card flex flex-col">
          <div className="mb-4">
            <Badge variant="teal" className="mb-1">Price Intelligence</Badge>
            <h2 className="font-display text-xl font-extrabold text-ink">Platform Price Trend</h2>
            <p className="text-xs text-slate-500 mt-0.5">Historical pricing recorded on SahooMart AI</p>
          </div>
          <div className="flex-1 min-h-[200px]">
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={priceChartData}>
                <defs>
                  <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#94A3B8" />
                <YAxis tick={{ fontSize: 11 }} stroke="#94A3B8" width={55} />
                <Tooltip formatter={(val) => formatINR(Number(val))} />
                <Area type="monotone" dataKey="price" stroke="#0F766E" strokeWidth={2.5} fill="url(#priceFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={async () => {
              if (!user) return navigate('/auth');
              await api.post(`/products/${product._id}/alerts`, { targetPrice: Math.round(product.price * 0.9), alertType: 'price_drop' });
              pushToast(`Price drop alert set below ${formatINR(Math.round(product.price * 0.9))}`);
            }}
          >
            Notify me on 10% price drop
          </Button>
        </div>
      </div>

      {/* Specs & Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card">
            <h3 className="font-display text-lg font-extrabold text-ink mb-3">Description & Specifications</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">{product.description}</p>
            <dl className="divide-y divide-slate-100 text-sm">
              {Object.entries(product.specifications || {}).map(([k, v]) => (
                <div key={k} className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-semibold text-ink text-right">{String(v)}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card">
            <h3 className="font-display text-lg font-extrabold text-ink mb-3">Product Q&A</h3>
            <div className="space-y-3 text-sm">
              {questions.map((q: { _id: string; question: string; answer?: string; answeredBy?: string }) => (
                <div key={q._id} className="p-3 rounded-xl bg-canvas border border-slate-100">
                  <p className="font-semibold text-ink">Q: {q.question}</p>
                  {q.answer && <p className="text-slate-600 mt-1 text-xs">A ({q.answeredBy}): {q.answer}</p>}
                </div>
              ))}
              {!questions.length && <p className="text-xs text-slate-400">No questions asked yet.</p>}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card">
            <h3 className="font-display text-lg font-extrabold text-ink mb-4">Customer Reviews ({reviews.length})</h3>
            <form onSubmit={submitReview} className="mb-6 p-4 rounded-2xl bg-canvas border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-ink">Write a review</p>
                <select
                  value={reviewForm.rating}
                  onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                  className="text-xs border rounded-lg px-2 py-1 bg-white"
                >
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
                </select>
              </div>
              <input
                required
                placeholder="Review headline"
                value={reviewForm.title}
                onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <textarea
                required
                rows={2}
                placeholder="Share quality, fit, delivery, or durability feedback..."
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <Button type="submit" size="sm">Publish Review</Button>
            </form>

            <div className="space-y-4">
              {reviews.map((r: { _id: string; userName: string; rating: number; title: string; comment: string; verifiedPurchase: boolean }) => (
                <div key={r._id} className="border-b border-slate-100 pb-4 last:border-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                      {r.rating} <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    </span>
                    <span className="text-sm font-bold text-ink">{r.title}</span>
                    {r.verifiedPurchase && <Badge variant="emerald">Verified Purchase</Badge>}
                  </div>
                  <p className="text-sm text-slate-600">{r.comment}</p>
                  <p className="text-[11px] text-slate-400 mt-1">by {r.userName}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Similar Products */}
      {similar.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-extrabold text-ink mb-4">Similar Products</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {similar.map((p: ProductCardData) => <ProductCard key={p._id} product={p} />)}
          </div>
        </section>
      )}

      {/* 3D Virtual Try-On Modal */}
      <VirtualTryOnModal
        open={tryOnOpen}
        onClose={() => setTryOnOpen(false)}
        product={product}
        onAddToCart={handleAddToCart}
      />
    </div>
  );
}
