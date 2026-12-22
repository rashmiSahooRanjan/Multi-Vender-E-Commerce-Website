import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Camera, Filter, Search, Sparkles } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { ProductCard, type ProductCardData } from '../components/ProductCard';
import { Badge, Button, EmptyState, SkeletonCard } from '../components/ui/Primitives';
import { useAuthStore, useToastStore } from '../stores';

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.push);

  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || 'all');
  const [sort, setSort] = useState(params.get('sort') || 'popular');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [localOnly, setLocalOnly] = useState(false);
  const [aiMode, setAiMode] = useState(params.get('mode') === 'ai');
  const [visualResults, setVisualResults] = useState<{ engine: string; results: { product: ProductCardData; relevanceScore: number }[] } | null>(null);

  useEffect(() => {
    setQ(params.get('q') || '');
    setCategory(params.get('category') || 'all');
    if (params.get('sort')) setSort(params.get('sort')!);
  }, [params]);

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['products', user?.id ?? 'guest', q, category, sort, maxPrice, minRating, localOnly, aiMode],
    queryFn: async () => {
      if (aiMode && q.trim()) {
        const res = await api.post('/ai/search', { query: q.trim(), limit: 16 });
        return {
          items: (res.data.data.results || []).map((r: { product: ProductCardData }) => r.product),
          engine: res.data.data.engine,
        };
      }
      const res = await api.get('/products', {
        params: {
          q: q || undefined,
          category: category !== 'all' ? category : undefined,
          sort,
          maxPrice: maxPrice || undefined,
          minRating: minRating || undefined,
          localHandmade: localOnly ? 'true' : undefined,
          limit: 24,
        },
      });
      return { items: res.data.data.items, engine: 'mongo-catalog' };
    },
  });

  const handleVisualUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      const res = await api.post('/ai/visual-search', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setVisualResults(res.data.data);
      pushToast(`Visual search matched ${res.data.data.results.length} product(s)`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const displayItems: ProductCardData[] = visualResults
    ? visualResults.results.map((r) => r.product)
    : data?.items || [];

  return (
    <div className="space-y-8">
      {/* Editorial Obsidian Search Banner */}
      <div className="obsidian-aurora text-white">
        <div className="max-w-7xl mx-auto px-4 py-8 sm:py-10 space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400 mb-1">
              Hybrid AI Catalog
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-black">
              {category !== 'all' ? `${category.replace(/-/g, ' ')} Collection` : q ? `Results for "${q}"` : 'Explore All Products'}
            </h1>
          </div>

          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                value={q}
                onChange={(e) => {
                  setVisualResults(null);
                  setQ(e.target.value);
                  const next = new URLSearchParams(params);
                  if (e.target.value) next.set('q', e.target.value);
                  else next.delete('q');
                  setParams(next);
                }}
                placeholder="Search products, brands, or describe what you need..."
                className="w-full h-12 pl-11 pr-4 rounded-full bg-white text-obsidian text-sm placeholder:text-stone-400 shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant={aiMode ? 'ai' : 'outline'}
                className={!aiMode ? 'bg-white/10 text-white border-white/25 hover:bg-white/20 hover:border-white/40' : ''}
                onClick={() => {
                  setVisualResults(null);
                  setAiMode((v) => !v);
                }}
              >
                <Sparkles className="w-4 h-4 text-amber-300" /> Semantic AI {aiMode ? 'ON' : 'OFF'}
              </Button>

              <label className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-sm font-semibold text-white transition">
                <Camera className="w-4 h-4 text-emerald-300" />
                <span>Visual Search</span>
                <input type="file" accept="image/*" onChange={handleVisualUpload} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4">
        {/* Sleek Pill Filters Bar */}
        <div className="flex flex-wrap items-center gap-2.5 mb-7 p-3.5 rounded-[24px] border border-stone-200/80 bg-white shadow-card">
        <Filter className="w-4 h-4 text-slate-500 mr-1" />
        <select
          value={category}
          onChange={(e) => {
            setVisualResults(null);
            setCategory(e.target.value);
          }}
          className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-canvas"
        >
          <option value="all">All Categories</option>
          {(categories || []).map((c: { slug: string; name: string }) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-canvas"
        >
          <option value="">Any Budget</option>
          <option value="1000">Under ₹1,000</option>
          <option value="2000">Under ₹2,000</option>
          <option value="5000">Under ₹5,000</option>
          <option value="12000">Under ₹12,000</option>
        </select>

        <select
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-canvas"
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5★ & up</option>
          <option value="4">4.0★ & up</option>
        </select>

        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 px-2">
          <input type="checkbox" checked={localOnly} onChange={(e) => setLocalOnly(e.target.checked)} />
          Local Handmade
        </label>

        <div className="ml-auto flex items-center gap-2">
          <Badge variant={aiMode || visualResults ? 'ai' : 'neutral'}>
            {visualResults ? visualResults.engine : data?.engine || 'live catalog'}
          </Badge>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-canvas"
          >
            <option value="popular">Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
            <option value="discount">Biggest Discount</option>
            <option value="eco">Highest Eco Score</option>
          </select>
        </div>
      </div>

      {/* Results Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : displayItems.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" />}
          title="No matching products found"
          description="Try broadening your search, enabling Semantic AI mode, or clearing active price filters."
          action={
            <Button onClick={() => { setQ(''); setCategory('all'); setMaxPrice(''); setMinRating(''); setLocalOnly(false); setVisualResults(null); }}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {displayItems.map((p) => (
            <ProductCard key={p._id} product={p} />
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
