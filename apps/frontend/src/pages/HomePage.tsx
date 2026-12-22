import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Gift,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { formatINR } from '@mosaicmarket/shared';
import { api } from '../lib/api';
import { ProductCard, type ProductCardData } from '../components/ProductCard';
import { Badge, Button, EmptyState, SkeletonCard } from '../components/ui/Primitives';
import { useAuthStore } from '../stores';

const MISSION_PRESETS = [
  { label: 'Hostel Kit • ₹8k', prompt: 'I am moving into a hostel, budget ₹8,000, need study lamp, bedsheet, storage organizer, water bottle, and kettle' },
  { label: 'Gaming Setup • ₹20k', prompt: 'Build a complete gaming setup under ₹20,000 with headset, keyboard, mouse, and monitor' },
  { label: 'Home Office • ₹18k', prompt: 'Create an ergonomic home office desk setup under ₹18,000' },
  { label: 'Farewell Outfit • ₹5k', prompt: 'I need a stylish college farewell outfit under ₹5,000' },
];

export function HomePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [missionPrompt, setMissionPrompt] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['homepage', user?.id ?? 'guest'],
    queryFn: async () => (await api.get('/homepage')).data.data,
  });

  const handleLaunchMission = (e: React.FormEvent) => {
    e.preventDefault();
    const target = missionPrompt.trim() || MISSION_PRESETS[0].prompt;
    navigate(`/ai-studio?prompt=${encodeURIComponent(target)}`);
  };

  const heroItems: ProductCardData[] = (data?.featuredProducts?.length ? data.featuredProducts : data?.trending || []).slice(0, 3);

  return (
    <div className="space-y-16 md:space-y-20">
      {/* 1. CINEMA-GRADE DARK OBSIDIAN AURORA HERO */}
      <section className="obsidian-aurora text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 py-10 sm:py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Copy & AI Command Bar */}
          <div className="lg:col-span-7 space-y-6 animate-fade-up relative z-10">
            <span className="inline-flex items-center gap-2 rounded-full glass-dark px-3.5 py-1.5 text-[11px] font-bold text-emerald-300 tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> NEXT-GEN OUTCOME COMMERCE
            </span>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.03] tracking-tight">
              Shop smarter.
              <br />
              <span className="text-gradient-ai">Buy for outcomes.</span>
            </h1>

            <p className="text-sm sm:text-base text-stone-300 max-w-xl leading-relaxed">
              Tell SahooMart AI your goal & budget. Get curated multi-vendor bundles from live inventory, preview products in 3D before buying, and verify reviews with Trust Lens.
            </p>

            {/* Glowing Mission Input */}
            <form
              onSubmit={handleLaunchMission}
              className="flex flex-col sm:flex-row gap-2 bg-white/95 rounded-2xl sm:rounded-full p-2 shadow-2xl max-w-xl"
            >
              <input
                value={missionPrompt}
                onChange={(e) => setMissionPrompt(e.target.value)}
                placeholder='Try: "Hostel starter kit under ₹8,000..."'
                className="flex-1 px-4 py-2.5 text-sm text-obsidian placeholder:text-stone-400 bg-transparent focus:outline-none"
              />
              <Button type="submit" variant="ai" className="shrink-0 sm:px-6">
                <Sparkles className="w-4 h-4 text-amber-300" /> Plan Mission
              </Button>
            </form>

            {/* Preset Chips */}
            <div className="flex flex-wrap gap-2">
              {MISSION_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => navigate(`/ai-studio?prompt=${encodeURIComponent(p.prompt)}`)}
                  className="rounded-full glass-dark hover:bg-white/15 px-3.5 py-1.5 text-[11px] font-semibold text-stone-200 transition"
                >
                  {p.label} →
                </button>
              ))}
            </div>

            {/* Trust Stats Row */}
            <div className="pt-4 grid grid-cols-3 gap-4 max-w-md border-t border-white/10">
              <div>
                <p className="font-display text-xl sm:text-2xl font-black text-white">3D</p>
                <p className="text-[11px] text-stone-400">Virtual Try-On</p>
              </div>
              <div>
                <p className="font-display text-xl sm:text-2xl font-black text-emerald-400">100%</p>
                <p className="text-[11px] text-stone-400">Verified OTP</p>
              </div>
              <div>
                <p className="font-display text-xl sm:text-2xl font-black text-amber-300">AI</p>
                <p className="text-[11px] text-stone-400">Trust Lens</p>
              </div>
            </div>
          </div>

          {/* Right Floating 3D Bento Product Collage */}
          <div className="lg:col-span-5 relative hidden sm:block min-h-[380px] lg:min-h-[440px]">
            {heroItems[0] ? (
              <div className="grid grid-cols-12 gap-4 items-center">
                <Link
                  to={`/product/${heroItems[0].slug}`}
                  className="col-span-7 group relative rounded-[28px] overflow-hidden border border-white/15 shadow-2xl aspect-[3/4] animate-float"
                >
                  <img
                    src={heroItems[0].images?.[0]}
                    alt={heroItems[0].title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                  <div className="absolute bottom-4 inset-x-4">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 text-obsidian px-2.5 py-0.5 text-[10px] font-black mb-1.5">
                      ★ {heroItems[0].rating?.toFixed(1)} Top Pick
                    </span>
                    <p className="font-display font-bold text-white text-sm line-clamp-1">{heroItems[0].title}</p>
                    <p className="font-mono font-bold text-emerald-300 text-sm">{formatINR(heroItems[0].price)}</p>
                  </div>
                </Link>

                <div className="col-span-5 space-y-4">
                  {heroItems[1] && (
                    <Link
                      to={`/product/${heroItems[1].slug}`}
                      className="block group relative rounded-[22px] overflow-hidden border border-white/15 shadow-xl aspect-square animate-float-delayed"
                    >
                      <img src={heroItems[1].images?.[0]} alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      <p className="absolute bottom-2.5 left-3 font-mono font-bold text-white text-xs">{formatINR(heroItems[1].price)}</p>
                    </Link>
                  )}
                  <Link
                    to="/ai-studio"
                    className="block rounded-[22px] glass-dark p-4 hover:bg-white/10 transition"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Box className="w-5 h-5 text-emerald-400" />
                      <ArrowUpRight className="w-4 h-4 text-stone-400" />
                    </div>
                    <p className="font-display font-bold text-sm text-white">Try in 3D</p>
                    <p className="text-[11px] text-stone-400 mt-0.5">Preview worn or held on 6 avatars</p>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-[28px] glass-dark p-8 text-center space-y-3">
                <Sparkles className="w-10 h-10 text-emerald-400 mx-auto" />
                <p className="font-display font-bold text-xl text-white">Live Original Workspace</p>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Publish your first real product in Seller Hub to showcase it right here on the flagship hero stage.
                </p>
                <Link to="/seller/products/create">
                  <Button variant="secondary" size="sm">List a Product</Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. EDITORIAL PORTRAIT CATEGORY GALLERY */}
      <section className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between mb-6 gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700 mb-1">Curated Departments</p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-obsidian">Explore Categories</h2>
          </div>
          <Link to="/search" className="text-xs font-bold text-obsidian hover:text-emerald-700 inline-flex items-center gap-1 whitespace-nowrap">
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2">
          {(data?.categories || []).map((cat: { _id: string; name: string; slug: string; image?: string }) => (
            <Link
              key={cat._id}
              to={`/search?category=${cat.slug}`}
              className="group relative shrink-0 w-36 sm:w-44 aspect-[3/3.6] rounded-[24px] overflow-hidden shadow-card hover:shadow-lift transition-all duration-300"
            >
              <img
                src={cat.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80'}
                alt={cat.name}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/20 to-transparent" />
              <div className="absolute bottom-3.5 inset-x-3.5 flex items-end justify-between">
                <p className="font-display font-extrabold text-white text-sm leading-tight">{cat.name}</p>
                <span className="w-6 h-6 rounded-full bg-white/20 backdrop-blur text-white flex items-center justify-center group-hover:bg-emerald-400 group-hover:text-obsidian transition">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. SMART FLASH DROPS */}
      {!isLoading && data?.flashDeals?.length > 0 && (
        <section className="max-w-7xl mx-auto px-4">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-obsidian text-amber-400 flex items-center justify-center shadow-md">
                <Zap className="w-5 h-5 fill-amber-400" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-700">Limited Time</p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-obsidian leading-none">Smart Flash Drops</h2>
              </div>
            </div>
            <Link to="/search?sort=discount" className="text-xs font-bold text-obsidian hover:text-emerald-700">
              See all drops →
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {data.flashDeals.slice(0, 4).map((p: ProductCardData) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 4. DARK OBSIDIAN AI EXPERIENCE SPOTLIGHT */}
      <section className="max-w-7xl mx-auto px-4">
        <div className="rounded-[32px] obsidian-aurora text-white p-6 sm:p-10 lg:p-12 shadow-2xl">
          <div className="max-w-2xl mb-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400 mb-2">
              Why SahooMart AI is Different
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight">
              Not just a store. An intelligent shopping engine.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {[
              {
                to: '/ai-studio',
                icon: Sparkles,
                color: 'text-emerald-400',
                title: 'AI Mission Studio',
                desc: 'Budget-constrained bundle planner that auto-optimizes items across live seller stock.',
              },
              {
                to: '/community',
                icon: Users,
                color: 'text-indigo-400',
                title: 'Rooms & Group Buy',
                desc: 'Vote on products with friends in live rooms and unlock lower group-drop pricing.',
              },
              {
                to: '/gift-finder',
                icon: Gift,
                color: 'text-amber-400',
                title: 'Gift Intelligence v2',
                desc: 'Matches relationship, age group, occasion & interests strictly inside your budget.',
              },
            ].map((card) => (
              <Link
                key={card.title}
                to={card.to}
                className="group rounded-[24px] glass-dark p-6 hover:bg-white/10 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <card.icon className={`w-7 h-7 ${card.color} mb-4`} />
                  <h3 className="font-display font-extrabold text-xl text-white">{card.title}</h3>
                  <p className="text-xs sm:text-sm text-stone-300 mt-2 leading-relaxed">{card.desc}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                  Launch <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. TRENDING PRODUCTS */}
      <section className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between mb-6 gap-4">
          <div className="flex items-center gap-3">
            <TrendingUp className="w-6 h-6 text-emerald-600" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-stone-500">Most Loved</p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-obsidian leading-none">Trending on SahooMart</h2>
            </div>
          </div>
          <Link to="/search?sort=popular" className="text-xs font-bold text-obsidian hover:text-emerald-700 whitespace-nowrap">
            Explore all →
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
            : (data?.trending || []).map((p: ProductCardData) => <ProductCard key={p._id} product={p} />)}
        </div>

        {!isLoading && (!data?.trending || data.trending.length === 0) && (
          <EmptyState
            icon={<Store className="w-6 h-6" />}
            title="Live Original Mode — No Real Products Yet"
            description="You are signed in with a real account, so demo products are hidden. Once real sellers publish products, they will appear right here."
            action={
              <div className="flex flex-wrap gap-2 justify-center">
                <Link to="/seller/products/create"><Button variant="secondary" size="sm">List a Product as Seller</Button></Link>
                <Link to="/auth"><Button variant="outline" size="sm">Switch Account</Button></Link>
              </div>
            }
          />
        )}
      </section>

      {/* 6. INDEPENDENT SELLERS */}
      {data?.featuredStores?.length > 0 && (
        <section className="max-w-7xl mx-auto px-4">
          <div className="flex items-end justify-between mb-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700 mb-1">Verified Partners</p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-obsidian">Independent Studios</h2>
            </div>
            <Link to="/stores" className="text-xs font-bold text-obsidian hover:text-emerald-700">
              All stores →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.featuredStores.map(
              (s: { _id: string; name: string; slug: string; city: string; category: string; description: string; rating: number; fulfillmentScore: number }) => (
                <Link
                  key={s._id}
                  to={`/store/${s.slug}`}
                  className="group rounded-[26px] border border-stone-200/80 bg-white p-6 shadow-card hover:shadow-lift hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <Badge variant="teal">{s.category}</Badge>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-extrabold text-amber-800">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {s.rating}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-extrabold text-obsidian group-hover:text-emerald-700 transition">
                      {s.name}
                    </h3>
                    <p className="text-xs text-stone-500 mt-1.5 line-clamp-2 leading-relaxed">{s.description}</p>
                  </div>
                  <div className="mt-5 pt-3.5 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" /> {s.city}
                    </span>
                    <span className="font-bold text-emerald-700 inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> {s.fulfillmentScore}% on-time
                    </span>
                  </div>
                </Link>
              )
            )}
          </div>
        </section>
      )}
    </div>
  );
}
