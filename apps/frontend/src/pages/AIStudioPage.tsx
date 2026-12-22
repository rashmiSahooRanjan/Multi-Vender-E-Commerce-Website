import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Leaf, RefreshCw, ShoppingBag, Sparkles, Store, Wallet } from 'lucide-react';
import { formatINR } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore, useCartCountStore, useToastStore } from '../stores';
import { Badge, Button } from '../components/ui/Primitives';

const PRESETS = [
  { label: 'Hostel Starter Kit', prompt: 'I am moving into a hostel. Budget ₹8,000. Need study lamp, bedsheet, storage organizer, water bottle, and kettle.', budget: 8000 },
  { label: 'Gaming Battlestation', prompt: 'Prepare a complete gaming setup with headset, mechanical keyboard, mouse, and monitor.', budget: 20000 },
  { label: 'Home Office Studio', prompt: 'Create an ergonomic home office desk setup with monitor, audio, keyboard, lamp, and stand.', budget: 18000 },
  { label: 'College Farewell Outfit', prompt: 'I need a complete stylish college farewell outfit with shirt, chinos, sneakers, and watch.', budget: 7000 },
  { label: 'Wedding Gift Basket', prompt: 'Prepare a thoughtful handmade wedding gift basket.', budget: 4000 },
  { label: 'Smart Travel Pack', prompt: 'Plan a weekend travel packing kit with backpack, sneakers, bottle, and earbuds.', budget: 8000 },
  { label: 'Fitness & Running Kit', prompt: 'Build a fitness and running starter kit with shoes, earbuds, flask, and bag.', budget: 6000 },
  { label: 'Creator Desk Setup', prompt: 'Create a creator and developer desk setup with keyboard, headphones, lamp, and stand.', budget: 10000 },
];

export function AIStudioPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const refreshCartCount = useCartCountStore((s) => s.refreshCartCount);
  const pushToast = useToastStore((s) => s.push);

  const [prompt, setPrompt] = useState(params.get('prompt') || PRESETS[0].prompt);
  const [budget, setBudget] = useState(8000);
  const [tier, setTier] = useState<'economy' | 'balanced' | 'premium'>('balanced');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<any>(null);

  const runPlanner = async (customPrompt?: string, customBudget?: number, customTier?: 'economy' | 'balanced' | 'premium') => {
    setLoading(true);
    try {
      const res = await api.post('/ai/mission-plan', {
        prompt: customPrompt ?? prompt,
        budget: customBudget ?? budget,
        tier: customTier ?? tier,
      });
      setPlan(res.data.data);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runPlanner(params.get('prompt') || PRESETS[0].prompt, budget, tier);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const swapItem = (slotIdx: number, altProduct: any) => {
    if (!plan) return;
    const nextItems = [...plan.items];
    const current = nextItems[slotIdx];
    const prevSelected = current.selectedProduct;
    nextItems[slotIdx] = {
      ...current,
      selectedProduct: altProduct,
      alternatives: [prevSelected, ...current.alternatives.filter((a: any) => a._id !== altProduct._id)],
    };
    const estTotal = nextItems.reduce((s: number, i: any) => s + (i.selectedProduct?.price || 0), 0);
    const mrpTotal = nextItems.reduce((s: number, i: any) => s + (i.selectedProduct?.mrp || i.selectedProduct?.price || 0), 0);
    setPlan({
      ...plan,
      items: nextItems,
      estimatedTotal: estTotal,
      mrpTotal,
      totalSavings: Math.max(0, mrpTotal - estTotal),
      budgetRemaining: plan.budget - estTotal,
      withinBudget: estTotal <= plan.budget,
    });
  };

  const addAllToCart = async () => {
    if (!user) {
      pushToast('Sign in to add your AI mission bundle to cart', 'info');
      return navigate('/auth');
    }
    const items = (plan?.items || [])
      .filter((i: any) => i.selectedProduct)
      .map((i: any) => ({ productId: i.selectedProduct._id, quantity: 1 }));
    if (!items.length) return;
    try {
      await api.post('/cart/bulk-add', { items });
      await refreshCartCount();
      pushToast(`Added all ${items.length} mission items to your cart!`);
      navigate('/cart');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Studio Banner */}
      <div className="rounded-[32px] obsidian-aurora text-white p-6 sm:p-9 lg:p-11 shadow-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Signature Innovation
            </span>
            <h1 className="font-display text-2xl md:text-4xl font-extrabold">AI Mission Shopping Studio</h1>
            <p className="text-sm text-teal-50/90 mt-1 max-w-2xl">
              Describe your goal, adjust the live budget equalizer, swap individual alternatives, and add the complete multi-vendor plan in one click. Every item comes straight from live MongoDB stock.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runPlanner();
          }}
          className="bg-white/95 backdrop-blur rounded-2xl p-2 flex flex-col sm:flex-row gap-2"
        >
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your shopping mission..."
            className="flex-1 px-4 py-2.5 text-sm text-ink bg-transparent focus:outline-none"
          />
          <Button type="submit" loading={loading} variant="primary">
            <Sparkles className="w-4 h-4 text-teal-300" /> Generate Plan
          </Button>
        </form>

        {/* Controls: Budget Slider & Tier Switcher */}
        <div className="flex flex-wrap items-center gap-6 pt-1 text-xs">
          <div className="flex items-center gap-3 min-w-[240px]">
            <Wallet className="w-4 h-4 text-amber-300" />
            <span className="font-semibold">Budget:</span>
            <input
              type="range"
              min={2000}
              max={40000}
              step={1000}
              value={budget}
              onChange={(e) => {
                const v = Number(e.target.value);
                setBudget(v);
              }}
              onMouseUp={() => runPlanner(prompt, budget, tier)}
              onTouchEnd={() => runPlanner(prompt, budget, tier)}
              className="accent-teal-300 flex-1"
            />
            <span className="font-mono font-bold text-sm">{formatINR(budget)}</span>
          </div>

          <div className="flex items-center gap-1.5 bg-white/10 rounded-full p-1">
            {(['economy', 'balanced', 'premium'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTier(t);
                  runPlanner(prompt, budget, t);
                }}
                className={`px-3 py-1 rounded-full capitalize font-semibold transition ${
                  tier === t ? 'bg-white text-ink shadow-sm' : 'text-white/80 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => {
                setPrompt(p.prompt);
                setBudget(p.budget);
                runPlanner(p.prompt, p.budget, tier);
              }}
              className="rounded-full border border-white/25 bg-white/10 hover:bg-white/20 px-3 py-1 text-[11px] font-medium transition"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Output Plan */}
      {plan && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-ink">{plan.missionName}</h2>
                {plan.optimizationNote && (
                  <p className="text-xs text-slate-600 mt-0.5">{plan.optimizationNote}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {plan.avgMatchConfidence > 0 && (
                  <Badge variant="ai">{plan.avgMatchConfidence}% avg accuracy</Badge>
                )}
                {plan.autoBudgetAdjusted && (
                  <Badge variant="teal">Auto-Optimized to Budget</Badge>
                )}
                <Badge variant={plan.withinBudget ? 'emerald' : 'amber'}>
                  {plan.withinBudget
                    ? `Under budget by ${formatINR(plan.budgetRemaining)}`
                    : `Over budget by ${formatINR(Math.abs(plan.budgetRemaining))}`}
                </Badge>
              </div>
            </div>

            {plan.items.map((slot: any, idx: number) => {
              const p = slot.selectedProduct;
              return (
                <div key={slot.slotLabel + idx} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="ai">{slot.slotLabel}</Badge>
                      {slot.matchConfidence > 0 && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          {slot.matchConfidence}% fit
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500">Slot budget: {formatINR(slot.allocatedBudget)}</span>
                  </div>

                  {p ? (
                    <div className="flex flex-col sm:flex-row gap-4">
                      <Link to={`/product/${p.slug}`} className="w-full sm:w-28 h-28 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                        <img src={p.images?.[0]} alt={p.title} className="w-full h-full object-cover" />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link to={`/product/${p.slug}`} className="font-bold text-ink hover:text-accent">
                          {p.title}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5">{slot.reason}</p>
                        <div className="flex items-baseline gap-2 mt-2">
                          <span className="text-lg font-extrabold font-mono text-ink">{formatINR(p.price)}</span>
                          {p.mrp > p.price && <span className="text-xs line-through text-slate-400 font-mono">{formatINR(p.mrp)}</span>}
                        </div>

                        {slot.alternatives?.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                              <RefreshCw className="w-3 h-3" /> Swap:
                            </span>
                            {slot.alternatives.slice(0, 2).map((alt: any) => (
                              <button
                                key={alt._id}
                                onClick={() => swapItem(idx, alt)}
                                className="rounded-lg border border-slate-200 bg-canvas hover:border-accent px-2.5 py-1 text-[11px] font-medium text-ink transition"
                              >
                                {alt.brand} • {formatINR(alt.price)}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No in-stock match found for this slot.</p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Sticky Bundle Summary */}
          <div className="lg:col-span-4">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lift sticky top-28 space-y-4">
              <h3 className="font-display text-lg font-extrabold text-ink">Bundle Impact Summary</h3>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <dt>Target Budget</dt>
                  <dd className="font-mono font-semibold">{formatINR(plan.budget)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Combined MRP</dt>
                  <dd className="font-mono line-through">{formatINR(plan.mrpTotal)}</dd>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <dt>Total Savings</dt>
                  <dd className="font-mono font-bold">-{formatINR(plan.totalSavings)}</dd>
                </div>
                <div className="flex justify-between text-lg font-extrabold text-ink border-t border-slate-200 pt-3">
                  <dt>Estimated Total</dt>
                  <dd className="font-mono">{formatINR(plan.estimatedTotal)}</dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                  <Leaf className="w-4 h-4 text-emerald-700 mb-1" />
                  <p className="font-extrabold text-emerald-900">{plan.impactSummary?.totalCarbonKg} kg CO₂e</p>
                  <p className="text-emerald-700 text-[10px]">Est. bundle impact</p>
                </div>
                <div className="rounded-xl bg-teal-50 border border-teal-200 p-3">
                  <Store className="w-4 h-4 text-teal-700 mb-1" />
                  <p className="font-extrabold text-teal-900">{plan.impactSummary?.uniqueSellers} seller(s)</p>
                  <p className="text-teal-700 text-[10px]">{plan.impactSummary?.localArtisanItems} artisan item(s)</p>
                </div>
              </div>

              <Button onClick={addAllToCart} variant="ai" size="lg" className="w-full">
                <ShoppingBag className="w-4 h-4" /> Add Complete Mission to Cart
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
