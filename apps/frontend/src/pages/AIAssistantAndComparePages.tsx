import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Cpu, Scale, Send, Sparkles, Trophy, X, XCircle } from 'lucide-react';
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useCompareStore, useToastStore } from '../stores';
import { Badge, Button, EmptyState } from '../components/ui/Primitives';
import { ProductCard, type ProductCardData } from '../components/ProductCard';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  intent?: string;
  confidence?: number;
  verifiedFacts?: string[];
  products?: ProductCardData[];
  followUps?: string[];
}

export function AIAssistantPage() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      intent: 'ready',
      confidence: 99,
      text: 'Hi! I am your SahooMart AI Shopping Assistant. I retrieve real products, live prices, warranties, eco scores, and your authenticated order status directly from MongoDB.',
      followUps: [
        'Best wireless earphones under ₹2,000',
        'Where is my order?',
        'Cheapest running shoes',
        'Show eco-friendly handmade gifts under ₹1,500',
      ],
    },
  ]);

  const sendMessage = async (textToSend?: string) => {
    const q = (textToSend ?? input).trim();
    if (!q) return;
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.post('/ai/assistant', { message: q });
      const d = res.data.data;
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: d.reply,
          intent: d.intent,
          confidence: d.confidence,
          verifiedFacts: d.verifiedFacts,
          products: d.products,
          followUps: d.followUps,
        },
      ]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: `Sorry, error: ${getApiErrorMessage(err)}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-5">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 sm:p-8 shadow-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-3 py-1 text-[10px] font-bold text-emerald-300 uppercase tracking-wider mb-2">
          <Sparkles className="w-3 h-3 text-amber-300" /> Retrieval-Augmented Shopping Assistant
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-black">Ask SahooMart AI anything.</h1>
        <p className="text-xs sm:text-sm text-stone-300 mt-1">
          Live prices, warranties, eco scores, comparisons & your real authenticated order OTP — zero hallucinations.
        </p>
      </div>

      <div className="rounded-[28px] border border-stone-200/80 bg-white shadow-soft flex flex-col min-h-[500px] max-h-[72vh] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                  msg.role === 'user' ? 'bg-ink text-white' : 'bg-slate-100 text-ink'
                }`}
              >
                {msg.role === 'assistant' && msg.intent && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <Badge variant="ai">{msg.intent.replace(/_/g, ' ')}</Badge>
                    {msg.confidence && <Badge variant="emerald">{msg.confidence}% verified</Badge>}
                  </div>
                )}
                <p>{msg.text.replace(/\*\*/g, '')}</p>
                {msg.verifiedFacts && msg.verifiedFacts.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {msg.verifiedFacts.slice(0, 4).map((f) => (
                      <span key={f} className="text-[10px] rounded-full bg-white border border-slate-200 px-2 py-0.5 text-slate-600">
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {msg.products && msg.products.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3 w-full">
                  {msg.products.slice(0, 4).map((p) => (
                    <ProductCard key={p._id} product={p} />
                  ))}
                </div>
              )}
              {msg.followUps && msg.followUps.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {msg.followUps.map((fu) => (
                    <button
                      key={fu}
                      onClick={() => sendMessage(fu)}
                      className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-100 transition"
                    >
                      {fu}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-3 border-t border-slate-200 flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about prices, products, specs, or warranty..."
            className="flex-1 h-11 px-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-accent"
          />
          <Button type="submit" loading={loading} variant="ai">
            <Send className="w-4 h-4" /> Send
          </Button>
        </form>
      </div>
    </div>
  );
}

export function ComparePage() {
  const { items, remove, clear } = useCompareStore();
  const pushToast = useToastStore((s) => s.push);
  const [compatResult, setCompatResult] = useState<any>(null);

  const { data } = useQuery({
    queryKey: ['compare', items.map((i) => i._id).join(',')],
    queryFn: async () => (await api.post('/ai/compare', { productIds: items.map((i) => i._id) })).data.data,
    enabled: items.length > 0,
  });

  const runCompatCheck = async () => {
    if (items.length < 2) return;
    try {
      const res = await api.post('/ai/compatibility', { productAId: items[0]._id, productBId: items[1]._id });
      setCompatResult(res.data.data);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  if (!items.length) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          icon={<Scale className="w-6 h-6" />}
          title="No products selected to compare"
          description="Click the scale icon on any product card to add up to 4 items to the AI Comparison & Compatibility Engine."
          action={<Link to="/search"><Button>Browse Products</Button></Link>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 sm:p-8 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-3 py-1 text-[10px] font-bold text-emerald-300 uppercase tracking-wider mb-2">
            <Sparkles className="w-3 h-3 text-amber-300" /> AI Comparison & Compatibility Engine
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-black">Compare {items.length} Product(s)</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {items.length >= 2 && (
            <Button variant="secondary" size="sm" onClick={runCompatCheck}>
              <Cpu className="w-4 h-4" /> Check Compatibility
            </Button>
          )}
          <Button variant="outline" size="sm" className="bg-white/10 text-white border-white/25 hover:bg-white/20" onClick={clear}>
            Clear All
          </Button>
        </div>
      </div>

      {compatResult && (
        <div className={`rounded-2xl border p-4 text-sm flex items-start gap-3 ${
          compatResult.compatible === true ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : compatResult.compatible === false ? 'border-rose-200 bg-rose-50 text-rose-900'
          : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}>
          {compatResult.compatible === true ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <XCircle className="w-5 h-5 shrink-0" />}
          <div>
            <p className="font-bold">Compatibility Result ({compatResult.confidence})</p>
            <p className="text-xs mt-0.5">{compatResult.summary}</p>
          </div>
        </div>
      )}

      {data?.verdicts && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {Object.entries(data.verdicts).map(([k, v]: [string, any]) => (
            <div key={k} className={`rounded-2xl border p-4 ${k === 'bestOverall' ? 'border-emerald-300 bg-emerald-50/70' : 'border-indigo-200 bg-indigo-50/50'}`}>
              <p className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${k === 'bestOverall' ? 'text-emerald-800' : 'text-indigo-700'}`}>
                {k === 'bestOverall' && <Trophy className="w-3 h-3" />}
                {k.replace(/([A-Z])/g, ' $1')}
              </p>
              <p className="text-sm font-bold text-ink mt-1 line-clamp-1">{v.title}</p>
              <p className="text-xs text-slate-600 mt-0.5">{v.reason}</p>
            </div>
          ))}
        </div>
      )}

      {/* Normalized 0-100 AI Score Chart + Pros/Cons */}
      {data?.scoreMatrix?.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-card">
            <h2 className="font-display font-extrabold text-ink text-sm mb-3">
              Objective Score Breakdown (0–100 Scale)
            </h2>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data.scoreMatrix}>
                <XAxis dataKey="shortTitle" fontSize={11} stroke="#94A3B8" />
                <YAxis domain={[0, 100]} fontSize={11} stroke="#94A3B8" width={36} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="overallScore" name="Overall" fill="#0F766E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="priceScore" name="Value" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="qualityScore" name="Quality" fill="#D97706" radius={[6, 6, 0, 0]} />
                <Bar dataKey="warrantyScore" name="Warranty" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {data.scoreMatrix.map((s: any) => (
              <div key={s.productId} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-ink line-clamp-1">{s.title}</p>
                  <Badge variant="teal">{s.overallScore}/100</Badge>
                </div>
                <p className="text-emerald-700">✓ {s.pros.join(' • ')}</p>
                <p className="text-amber-700">• {s.cons.join(' • ')}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-card">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 bg-slate-50/80">
            <tr>
              <th className="p-4 text-xs uppercase text-slate-500 w-44">Attribute</th>
              {(data?.products || []).map((p: any) => (
                <th key={p._id} className="p-4 min-w-[200px]">
                  <div className="flex justify-between items-start gap-2">
                    <Link to={`/product/${p.slug}`} className="font-bold text-ink hover:text-accent line-clamp-2">{p.title}</Link>
                    <button onClick={() => remove(p._id)} className="text-slate-400 hover:text-rose-600"><X className="w-4 h-4" /></button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="p-4 font-semibold text-slate-500">Price</td>
              {(data?.products || []).map((p: any) => <td key={p._id} className="p-4 font-mono font-extrabold text-ink">{formatINR(p.price)}</td>)}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-slate-500">Rating</td>
              {(data?.products || []).map((p: any) => <td key={p._id} className="p-4">{p.rating?.toFixed(1)}★ ({p.reviewCount})</td>)}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-slate-500">Delivery</td>
              {(data?.products || []).map((p: any) => <td key={p._id} className="p-4">{p.deliveryDays} day(s)</td>)}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-slate-500">Warranty</td>
              {(data?.products || []).map((p: any) => <td key={p._id} className="p-4 text-xs">{p.warranty}</td>)}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-slate-500">Eco Score</td>
              {(data?.products || []).map((p: any) => <td key={p._id} className="p-4"><Badge variant="emerald">{p.ecoScore}/100 ({p.carbonKg} kg)</Badge></td>)}
            </tr>
            {(data?.specKeys || []).map((key: string) => (
              <tr key={key}>
                <td className="p-4 font-semibold text-slate-500">{key}</td>
                {(data?.products || []).map((p: any) => <td key={p._id} className="p-4 text-xs text-slate-700">{p.specifications?.[key] || '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
