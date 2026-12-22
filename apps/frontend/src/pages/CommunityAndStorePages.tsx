import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Gift, MapPin, Send, Sparkles, Star, Store, ThumbsUp, Users } from 'lucide-react';
import { formatINR } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore, useToastStore } from '../stores';
import { Badge, Button } from '../components/ui/Primitives';
import { ProductCard, type ProductCardData } from '../components/ProductCard';

export function CommunityPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.push);
  const [msgText, setMsgText] = useState<Record<string, string>>({});
  const [newRoom, setNewRoom] = useState({ title: '', budget: '8000', occasion: 'Hostel Move-In' });

  const { data: rooms } = useQuery({
    queryKey: ['community-rooms', user?.id ?? 'guest'],
    queryFn: async () => (await api.get('/community/rooms')).data.data,
  });

  const { data: groupBuys } = useQuery({
    queryKey: ['group-buys', user?.id ?? 'guest'],
    queryFn: async () => (await api.get('/group-buys')).data.data,
  });

  const createRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return navigate('/auth');
    try {
      await api.post('/community/rooms', { ...newRoom, budget: Number(newRoom.budget) });
      setNewRoom({ title: '', budget: '8000', occasion: 'Group Gift' });
      qc.invalidateQueries({ queryKey: ['community-rooms'] });
      pushToast('Community shopping room created!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      {/* Group Buying Drops Banner */}
      <section className="space-y-5">
        <div className="rounded-[28px] obsidian-aurora text-white p-6 sm:p-8 shadow-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/30 px-3 py-1 text-[10px] font-bold text-amber-300 uppercase tracking-wider mb-2">
            Social Commerce & Drops
          </span>
          <h1 className="font-display text-2xl sm:text-4xl font-black">Unlock Lower Prices Together.</h1>
          <p className="text-xs sm:text-sm text-stone-300 mt-1">
            Join live group-buy drops or vote on products with friends inside collaborative shopping rooms.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(groupBuys || []).map((gb: any) => {
            const pct = Math.min(100, Math.round((gb.participants.length / gb.minParticipants) * 100));
            return (
              <div key={gb._id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-card flex flex-col sm:flex-row gap-4">
                <img src={gb.productId?.images?.[0]} alt="" className="w-full sm:w-28 h-28 rounded-2xl object-cover bg-slate-100 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={gb.status === 'completed' ? 'emerald' : 'teal'}>{gb.status}</Badge>
                    <span className="text-xs text-slate-500">{gb.participants.length}/{gb.minParticipants} joined</span>
                  </div>
                  <h3 className="font-bold text-ink">{gb.title}</h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-extrabold font-mono text-accent">{formatINR(gb.groupPrice)}</span>
                    <span className="text-xs line-through text-slate-400 font-mono">{formatINR(gb.regularPrice)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-accent rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      if (!user) return navigate('/auth');
                      try {
                        await api.post(`/group-buys/${gb._id}/join`);
                        qc.invalidateQueries({ queryKey: ['group-buys'] });
                        pushToast('You joined the group buy drop!');
                      } catch (err) {
                        pushToast(getApiErrorMessage(err), 'error');
                      }
                    }}
                  >
                    Join Group Drop
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Community Shopping Rooms */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="ai" className="mb-1"><Users className="w-3 h-3" /> Social Commerce</Badge>
            <h2 className="font-display text-2xl font-extrabold text-ink">Community Shopping Rooms</h2>
          </div>
          <form onSubmit={createRoom} className="flex flex-wrap gap-2">
            <input required placeholder="New room title..." value={newRoom.title} onChange={(e) => setNewRoom({ ...newRoom, title: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs" />
            <input placeholder="Budget" value={newRoom.budget} onChange={(e) => setNewRoom({ ...newRoom, budget: e.target.value })} className="h-9 w-24 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono" />
            <Button type="submit" size="sm" variant="ai">Create Room</Button>
          </form>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {(rooms || []).map((room: any) => (
            <div key={room._id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-full">{room.code}</span>
                  <h3 className="font-display text-lg font-extrabold text-ink mt-1">{room.title}</h3>
                  <p className="text-xs text-slate-500">{room.description}</p>
                </div>
                {room.budget && <Badge variant="teal">Budget {formatINR(room.budget)}</Badge>}
              </div>

              <div className="space-y-2">
                {(room.sharedProducts || []).map((sp: any) => (
                  <div key={sp.productId?._id} className="flex items-center gap-3 p-2.5 rounded-xl bg-canvas border border-slate-100">
                    <img src={sp.productId?.images?.[0]} alt="" className="w-12 h-12 rounded-lg object-cover bg-slate-200" />
                    <div className="flex-1 min-w-0 text-xs">
                      <Link to={`/product/${sp.productId?.slug}`} className="font-bold text-ink hover:text-accent line-clamp-1">{sp.productId?.title}</Link>
                      <p className="text-slate-500">{formatINR(sp.productId?.price)} • {sp.note || `by ${sp.addedBy}`}</p>
                    </div>
                    <button
                      onClick={async () => {
                        if (!user) return navigate('/auth');
                        await api.post(`/community/rooms/${room._id}/vote`, { productId: sp.productId._id });
                        qc.invalidateQueries({ queryKey: ['community-rooms'] });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      <ThumbsUp className="w-3 h-3" /> {sp.votes?.length || 0}
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="max-h-28 overflow-y-auto space-y-1.5 text-xs">
                  {(room.messages || []).slice(-3).map((m: any, i: number) => (
                    <p key={i} className="text-slate-600"><strong className="text-ink">{m.senderName}:</strong> {m.text}</p>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user) return navigate('/auth');
                    const text = msgText[room._id]?.trim();
                    if (!text) return;
                    await api.post(`/community/rooms/${room._id}/messages`, { text });
                    setMsgText({ ...msgText, [room._id]: '' });
                    qc.invalidateQueries({ queryKey: ['community-rooms'] });
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={msgText[room._id] || ''}
                    onChange={(e) => setMsgText({ ...msgText, [room._id]: e.target.value })}
                    placeholder="Add a comment..."
                    className="flex-1 h-9 px-3 rounded-xl border border-slate-200 text-xs"
                  />
                  <Button type="submit" size="sm"><Send className="w-3.5 h-3.5" /></Button>
                </form>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function GiftFinderPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.push);
  const [form, setForm] = useState({
    recipient: 'Best Friend',
    relationship: 'Friend',
    ageGroup: 'Young Adult (18-25)',
    occasion: 'Birthday',
    budget: 3500,
    interests: 'ceramic coffee desk minimal',
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const findGifts = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/ai/gift-finder', { ...form, budget: Number(form.budget) });
      setResult(res.data.data);
    } finally {
      setLoading(false);
    }
  };

  const addBasketToCart = async () => {
    if (!user) return navigate('/auth');
    const items = (result?.basket || []).map((b: any) => ({ productId: b.product._id, quantity: 1 }));
    if (!items.length) return;
    await api.post('/cart/bulk-add', { items });
    pushToast(`Added ${items.length} curated gift item(s) to your cart!`);
    navigate('/cart');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div className="rounded-[32px] obsidian-aurora text-white p-6 sm:p-9 shadow-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/30 px-3 py-1 text-[10px] font-bold text-amber-300 uppercase tracking-wider mb-2">
          <Gift className="w-3 h-3" /> Gift Intelligence v2
        </span>
        <h1 className="font-display text-2xl sm:text-4xl font-black">AI Gift Basket Curator</h1>
        <p className="text-xs sm:text-sm text-stone-300 mt-1">
          Matches relationship, age group, occasion, interests, and artisan gift-worthiness strictly within your budget.
        </p>
        <form onSubmit={findGifts} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-6">
          <select value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value, recipient: e.target.value })} className="h-11 px-4 rounded-2xl border border-white/20 bg-white text-obsidian text-sm font-medium">
            <option>Friend</option>
            <option>Partner</option>
            <option>Parents</option>
            <option>Brother / Sister</option>
            <option>Colleague</option>
            <option>Student</option>
          </select>
          <select value={form.ageGroup} onChange={(e) => setForm({ ...form, ageGroup: e.target.value })} className="h-11 px-4 rounded-2xl border border-white/20 bg-white text-obsidian text-sm font-medium">
            <option>Teen (13-17)</option>
            <option>Young Adult (18-25)</option>
            <option>Adult (26-45)</option>
            <option>Senior (50+)</option>
          </select>
          <select value={form.occasion} onChange={(e) => setForm({ ...form, occasion: e.target.value })} className="h-11 px-4 rounded-2xl border border-white/20 bg-white text-obsidian text-sm font-medium">
            <option>Birthday</option>
            <option>Wedding</option>
            <option>Anniversary</option>
            <option>Graduation</option>
            <option>Housewarming</option>
            <option>Festive / Diwali</option>
          </select>
          <input type="number" min={300} value={form.budget} onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })} placeholder="Budget ₹" className="h-11 px-4 rounded-2xl border border-white/20 bg-white text-obsidian text-sm font-mono font-bold" />
          <input value={form.interests} onChange={(e) => setForm({ ...form, interests: e.target.value })} placeholder="Interests (coffee, music, tech, fashion...)" className="h-11 px-4 rounded-2xl border border-white/20 bg-white text-obsidian text-sm" />
          <Button type="submit" loading={loading} variant="ai"><Sparkles className="w-4 h-4 text-amber-300" /> Curate Best Gifts</Button>
        </form>
      </div>

      {result && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink">
                Curated {result.occasion} Basket for {result.relationship} ({result.ageGroup})
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Total: <strong className="font-mono">{formatINR(result.estimatedTotal)}</strong> / {formatINR(result.budget)} • Saved headroom: <strong className="font-mono text-emerald-700">{formatINR(result.budgetRemaining)}</strong>
              </p>
            </div>
            {result.basket?.length > 0 && (
              <Button variant="secondary" size="sm" onClick={addBasketToCart}>
                Add Entire Gift Basket to Cart
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {(result.basket || []).map((entry: any) => (
              <div key={entry.product._id} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <Badge variant="emerald">{entry.matchScore}% Gift Match</Badge>
                  <span className="text-[10px] text-slate-500 truncate max-w-[170px]">{entry.whyThisGift}</span>
                </div>
                <ProductCard product={entry.product} />
              </div>
            ))}
          </div>

          {result.alternatives?.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-bold text-ink text-sm">More Great Alternatives Under {formatINR(result.budget)}</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {result.alternatives.map((entry: any) => (
                  <ProductCard key={entry.product._id} product={entry.product} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function StoresPage() {
  const user = useAuthStore((s) => s.user);
  const [city, setCity] = useState('');
  const { data: stores } = useQuery({
    queryKey: ['stores', user?.id ?? 'guest', city],
    queryFn: async () => (await api.get('/stores', { params: { city: city || undefined } })).data.data,
  });
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 sm:p-8 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-3 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wider mb-1.5">
            Verified Marketplace Studios
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-black">Local Store Discovery</h1>
          <p className="text-xs sm:text-sm text-stone-300 mt-1">Independent shops & artisan studios with local pickup options.</p>
        </div>
        <input placeholder="Filter by city (e.g., Bhubaneswar)..." value={city} onChange={(e) => setCity(e.target.value)} className="h-11 px-5 rounded-full bg-white text-obsidian text-sm w-full sm:w-72 shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-400" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {(stores || []).map((s: any) => (
          <Link key={s._id} to={`/store/${s.slug}`} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card hover:shadow-lift transition flex flex-col justify-between">
            <div>
              <div className="flex justify-between mb-2">
                <Badge variant="teal">{s.category}</Badge>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700"><Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {s.rating}</span>
              </div>
              <h3 className="font-display text-xl font-extrabold text-ink">{s.name}</h3>
              <p className="text-xs text-slate-500 mt-1">{s.description}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-accent" /> {s.city}, {s.state}</span>
              {s.localPickupEnabled && <Badge variant="emerald">Pickup Available</Badge>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function StoreDetailPage() {
  const { slug } = useParams();
  const { data, isLoading } = useQuery({
    queryKey: ['store', slug],
    queryFn: async () => (await api.get(`/stores/${slug}`)).data.data,
    enabled: Boolean(slug),
  });
  if (isLoading) return <div className="max-w-7xl mx-auto px-4 py-12">Loading store...</div>;
  const store = data?.store;
  if (!store) return <div className="max-w-7xl mx-auto px-4 py-12">Store not found.</div>;
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-[32px] obsidian-aurora text-white p-8 shadow-2xl">
        <Badge variant="teal" className="bg-white/20 text-white border-white/30 mb-2"><Store className="w-3 h-3" /> {store.category}</Badge>
        <h1 className="font-display text-3xl font-extrabold">{store.name}</h1>
        <p className="text-sm text-teal-50/90 max-w-2xl mt-2">{store.description}</p>
        <div className="flex flex-wrap gap-4 mt-4 text-xs text-teal-100">
          <span>📍 {store.city}, {store.state} ({store.pincode})</span>
          <span>⭐ {store.rating} rating</span>
          <span>⏱ {store.fulfillmentScore}% on-time fulfillment</span>
          <span>🕒 {store.openingHours}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(data?.products || []).map((p: ProductCardData) => <ProductCard key={p._id} product={p} />)}
      </div>
    </div>
  );
}
