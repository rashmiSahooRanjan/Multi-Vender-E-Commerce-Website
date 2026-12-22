import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  ExternalLink,
  Eye,
  ImagePlus,
  IndianRupee,
  Loader2,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useToastStore } from '../stores';
import { Badge, Button, StatCard } from '../components/ui/Primitives';

export function SellerDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['seller-dashboard'],
    queryFn: async () => (await api.get('/seller/dashboard')).data.data,
  });

  if (isLoading) return <div className="py-12 text-sm text-slate-500">Loading seller dashboard...</div>;
  if (!data) return <div className="py-12 text-sm text-slate-500">Seller account required. Please sign in as a Seller.</div>;

  return (
    <div className="space-y-6">
      {data.seller?.approvalStatus !== 'approved' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Your seller account status is <strong>{data.seller?.approvalStatus}</strong>. Admin approval is required before publishing live products.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Gross Sales" value={formatINR(data.stats.totalRevenue)} sub={`Net: ${formatINR(data.stats.netEarnings)}`} icon={<IndianRupee className="w-5 h-5" />} tone="teal" />
        <StatCard label="Total Orders" value={data.stats.totalOrders} sub={`${data.stats.pendingOrders} pending action`} icon={<Package className="w-5 h-5" />} tone="indigo" />
        <StatCard label="Active Products" value={data.stats.totalProducts} sub={`${data.stats.lowStockCount} low stock`} icon={<Box className="w-5 h-5" />} tone="amber" />
        <StatCard label="Pending Payout" value={formatINR(data.stats.pendingBalance)} sub={`${data.stats.avgRating}★ store rating`} icon={<Wallet className="w-5 h-5" />} tone="neutral" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-[28px] border border-stone-200/80 bg-white p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-700">Revenue Trend</p>
              <h2 className="font-display text-lg font-extrabold text-ink flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" /> Weekly Sales Overview
              </h2>
            </div>
            <Badge variant="emerald">Live Data</Badge>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.chartData || []}>
              <defs>
                <linearGradient id="sellerSalesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#0F766E" />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#94A3B8" fontSize={12} width={55} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: 'rgba(16, 185, 129, 0.08)' }}
                contentStyle={{ backgroundColor: '#0A0A0C', border: 'none', borderRadius: 14, color: '#fff', fontSize: 12 }}
                formatter={(val) => formatINR(Number(val))}
              />
              <Bar dataKey="sales" fill="url(#sellerSalesGrad)" radius={[10, 10, 4, 4]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-5 rounded-[28px] obsidian-aurora text-white p-6 shadow-2xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-amber-300" /> AI Demand Forecast
          </span>
          <h2 className="font-display text-xl font-extrabold text-white">Restock Recommendations</h2>
          <div className="space-y-2.5">
            {(data.forecast || []).map((f: any) => (
              <div key={f.productId} className="rounded-2xl glass-dark p-3.5 text-xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{f.title}</p>
                  <p className="text-stone-400">Stock {f.currentStock} • Est. 30d demand: {f.predictedNext30Days}</p>
                </div>
                <Badge variant={f.riskLevel === 'critical' ? 'rose' : f.riskLevel === 'warning' ? 'amber' : 'emerald'}>
                  {f.riskLevel === 'healthy' ? 'OK' : `Reorder +${f.recommendedReorder}`}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SellerProductsPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { data: products } = useQuery({
    queryKey: ['seller-products'],
    queryFn: async () => (await api.get('/seller/products')).data.data,
  });

  const adjustStock = async (id: string, stock: number) => {
    try {
      await api.patch(`/seller/products/${id}`, { stock });
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      pushToast('Stock updated!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const deleteProduct = async (id: string, title: string) => {
    const confirmed = window.confirm(
      `Permanently delete "${title}"?\n\nThis will completely remove the product from MongoDB, carts, and wishlists and cannot be undone.`
    );
    if (!confirmed) return;
    setDeletingId(id);
    try {
      await api.delete(`/seller/products/${id}`);
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['homepage'] });
      pushToast('Product permanently deleted');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold text-ink">Product Catalog ({products?.length || 0})</h2>
        <Link to="/seller/products/create">
          <Button variant="ai" size="sm"><Plus className="w-4 h-4" /> Add Product (AI Assist)</Button>
        </Link>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-card">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-4">Product</th>
              <th className="p-4">SKU</th>
              <th className="p-4">Price</th>
              <th className="p-4">Stock</th>
              <th className="p-4">Sold</th>
              <th className="p-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(products || []).map((p: any) => (
              <tr key={p._id} className="hover:bg-slate-50/60 transition">
                <td className="p-4">
                  <Link to={`/seller/products/${p._id}`} className="flex items-center gap-3 group">
                    <img src={p.images?.[0]} alt="" className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0" />
                    <span className="font-semibold text-ink line-clamp-1 group-hover:text-accent transition">{p.title}</span>
                  </Link>
                </td>
                <td className="p-4 font-mono text-xs text-slate-500">{p.sku}</td>
                <td className="p-4 font-mono font-bold">{formatINR(p.price)}</td>
                <td className="p-4">
                  <Badge variant={p.stock <= 5 ? 'amber' : 'emerald'}>{p.stock}</Badge>
                </td>
                <td className="p-4 font-mono">{p.soldCount}</td>
                <td className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/seller/products/${p._id}`}>
                      <Button size="sm" variant="outline">
                        <Eye className="w-3.5 h-3.5" /> Details
                      </Button>
                    </Link>
                    <Button size="sm" variant="outline" onClick={() => adjustStock(p._id, p.stock + 10)}>
                      +10 Stock
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      loading={deletingId === p._id}
                      onClick={() => deleteProduct(p._id, p.title)}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SellerProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [selectedImg, setSelectedImg] = useState(0);
  const [deleting, setDeleting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['seller-product-detail', id],
    queryFn: async () => (await api.get(`/seller/products/${id}`)).data.data,
    enabled: Boolean(id),
  });

  if (isLoading) return <div className="py-12 text-sm text-slate-500">Loading product details...</div>;
  const product = data?.product;
  const logs = data?.inventoryLogs || [];
  if (!product) {
    return (
      <div className="py-12 space-y-3">
        <p className="text-sm text-slate-600">Product not found or has been deleted.</p>
        <Link to="/seller/products"><Button variant="outline" size="sm">← Back to Products</Button></Link>
      </div>
    );
  }

  const handleDelete = async () => {
    const ok = window.confirm(
      `Permanently delete "${product.title}"?\n\nThis cannot be undone and removes the product from the database.`
    );
    if (!ok) return;
    setDeleting(true);
    try {
      await api.delete(`/seller/products/${product._id}`);
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['homepage'] });
      pushToast('Product permanently deleted');
      navigate('/seller/products');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleRestock = async (delta: number) => {
    try {
      await api.patch(`/seller/products/${product._id}`, { stock: Math.max(0, product.stock + delta) });
      qc.invalidateQueries({ queryKey: ['seller-product-detail', id] });
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      pushToast(`Stock updated (+${delta})`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/seller/products" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Products
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link to={`/product/${product.slug}`} target="_blank">
            <Button size="sm" variant="outline">
              <ExternalLink className="w-3.5 h-3.5" /> Storefront View
            </Button>
          </Link>
          <Button size="sm" variant="secondary" onClick={() => handleRestock(10)}>
            +10 Stock
          </Button>
          <Button size="sm" variant="danger" loading={deleting} onClick={handleDelete}>
            <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Image Gallery */}
        <div className="lg:col-span-5 space-y-3">
          <div className="aspect-[4/3] rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-card">
            <img
              src={product.images?.[selectedImg] || product.images?.[0]}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images?.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {product.images.map((img: string, idx: number) => (
                <button
                  key={`${img}-${idx}`}
                  onClick={() => setSelectedImg(idx)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 ${selectedImg === idx ? 'border-accent' : 'border-transparent opacity-70'}`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Full Product Details Card */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant="teal">{product.brand}</Badge>
            <Badge variant="neutral">{product.categorySlug}</Badge>
            <Badge variant={product.approvalStatus === 'approved' ? 'emerald' : 'amber'}>{product.approvalStatus}</Badge>
            <Badge variant={product.stock > 5 ? 'emerald' : product.stock > 0 ? 'amber' : 'rose'}>
              {product.stock} in stock
            </Badge>
          </div>

          <h1 className="font-display text-2xl font-extrabold text-ink">{product.title}</h1>
          <p className="font-mono text-xs text-slate-400">SKU: {product.sku} • Slug: {product.slug}</p>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-extrabold font-mono text-ink">{formatINR(product.price)}</span>
            {product.mrp > product.price && (
              <>
                <span className="text-base line-through text-slate-400 font-mono">{formatINR(product.mrp)}</span>
                <Badge variant="amber">-{product.discountPercent}%</Badge>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
            <div className="rounded-xl bg-canvas border border-slate-100 p-3">
              <p className="text-slate-400 uppercase font-bold text-[10px]">Units Sold</p>
              <p className="font-mono font-extrabold text-base text-ink mt-0.5">{product.soldCount}</p>
            </div>
            <div className="rounded-xl bg-canvas border border-slate-100 p-3">
              <p className="text-slate-400 uppercase font-bold text-[10px]">Reviews</p>
              <p className="font-mono font-extrabold text-base text-ink mt-0.5">{data?.reviewsCount ?? product.reviewCount} ({product.rating?.toFixed(1)}★)</p>
            </div>
            <div className="rounded-xl bg-canvas border border-slate-100 p-3">
              <p className="text-slate-400 uppercase font-bold text-[10px]">Delivery</p>
              <p className="font-bold text-ink mt-1 flex items-center gap-1"><Truck className="w-3.5 h-3.5 text-accent" /> {product.deliveryDays} day(s)</p>
            </div>
            <div className="rounded-xl bg-canvas border border-slate-100 p-3">
              <p className="text-slate-400 uppercase font-bold text-[10px]">Warranty</p>
              <p className="font-bold text-ink mt-1 flex items-center gap-1 truncate"><ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" /> {product.warranty}</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <h3 className="font-bold text-ink text-sm">Full Description</h3>
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{product.description}</p>
          </div>

          {product.highlights?.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="font-bold text-ink text-sm">Highlights</h3>
              <div className="flex flex-wrap gap-1.5">
                {product.highlights.map((h: string) => <Badge key={h} variant="teal">{h}</Badge>)}
              </div>
            </div>
          )}

          {Object.keys(product.specifications || {}).length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <h3 className="font-bold text-ink text-sm mb-2">Specifications</h3>
              <dl className="divide-y divide-slate-100 text-xs">
                {Object.entries(product.specifications).map(([k, v]) => (
                  <div key={k} className="py-1.5 flex justify-between gap-4">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-semibold text-ink">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Inventory History */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card">
        <h3 className="font-display text-lg font-extrabold text-ink mb-3">Inventory Activity Log</h3>
        {!logs.length ? (
          <p className="text-xs text-slate-400">No inventory movements recorded yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {logs.map((l: any) => (
              <div key={l._id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-canvas border border-slate-100">
                <span className="font-semibold text-ink capitalize">{String(l.reason).replace(/_/g, ' ')} {l.note ? `— ${l.note}` : ''}</span>
                <span className="font-mono font-bold text-slate-700">
                  {l.change > 0 ? `+${l.change}` : l.change} ({l.previousStock} → {l.newStock})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function SellerCreateProductPage() {
  const pushToast = useToastStore((s) => s.push);
  const qc = useQueryClient();
  const [aiKeywords, setAiKeywords] = useState('bamboo desk organizer waterproof minimalist');
  const [aiLang, setAiLang] = useState<'en' | 'hi' | 'od'>('en');
  const [aiLoading, setAiLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [images, setImages] = useState<string[]>([]);

  const [form, setForm] = useState({
    title: '',
    brand: 'VoltEdge',
    categorySlug: 'electronics',
    description: '',
    price: 1299,
    mrp: 1999,
    stock: 25,
    warranty: '1 Year Warranty',
  });

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || !files.length) return;
    if (images.length + files.length > 6) {
      pushToast('You can upload up to 6 images per product', 'error');
      return;
    }
    const fd = new FormData();
    Array.from(files).forEach((file) => fd.append('images', file));
    setUploading(true);
    try {
      const res = await api.post('/seller/upload-images', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploadedUrls: string[] = res.data?.data?.urls || [];
      setImages((prev) => [...prev, ...uploadedUrls]);
      pushToast(`Uploaded ${uploadedUrls.length} image(s)!`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setUploading(false);
    }
  };

  const addImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url) && !url.startsWith('/uploads/')) {
      pushToast('Enter a valid http(s) image URL', 'error');
      return;
    }
    if (images.length >= 6) {
      pushToast('Maximum 6 images allowed', 'error');
      return;
    }
    setImages((prev) => [...prev, url]);
    setImageUrlInput('');
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const setAsCover = (idx: number) => {
    setImages((prev) => {
      const picked = prev[idx];
      return [picked, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const generateWithAi = async () => {
    setAiLoading(true);
    try {
      const res = await api.post('/ai/seller-listing', {
        keywords: aiKeywords,
        category: form.categorySlug,
        brand: form.brand,
        language: aiLang,
      });
      const d = res.data.data;
      setForm((f) => ({ ...f, title: d.title, description: d.description }));
      pushToast('AI listing draft generated — review before publishing!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/seller/products', {
        ...form,
        price: Number(form.price),
        mrp: Number(form.mrp),
        stock: Number(form.stock),
        images,
      });
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['homepage'] });
      pushToast('Product published to SahooMart AI!');
      setForm({ ...form, title: '', description: '' });
      setImages([]);
      setImageUrlInput('');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 shadow-2xl space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
          <Sparkles className="w-3 h-3 text-amber-300" /> AI Multilingual Seller Listing Assistant
        </span>
        <div className="flex flex-wrap gap-2">
          <input value={aiKeywords} onChange={(e) => setAiKeywords(e.target.value)} placeholder="Enter product keywords..." className="flex-1 min-w-[200px] h-11 px-4 rounded-full bg-white text-obsidian text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
          <select value={aiLang} onChange={(e) => setAiLang(e.target.value as 'en' | 'hi' | 'od')} className="h-11 px-4 rounded-full border border-white/20 bg-white/10 text-white text-xs font-semibold [&>option]:text-obsidian">
            <option value="en">English</option>
            <option value="hi">Hindi (हिंदी)</option>
            <option value="od">Odia (ଓଡ଼ିଆ)</option>
          </select>
          <Button variant="ai" loading={aiLoading} onClick={generateWithAi}>Generate Draft</Button>
        </div>
      </div>

      <form onSubmit={handleCreate} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
        <h2 className="font-display text-lg font-extrabold text-ink">Publish New Product</h2>

        {/* Product Image Uploader */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700">Product Images ({images.length}/6)</label>
            <span className="text-[11px] text-slate-400">JPG, PNG, WebP, GIF • First image is Cover</span>
          </div>

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleImageUpload(e.dataTransfer.files);
            }}
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-canvas hover:border-accent hover:bg-teal-50/40 px-4 py-6 cursor-pointer transition text-center"
          >
            {uploading ? (
              <Loader2 className="w-6 h-6 text-accent animate-spin" />
            ) : (
              <ImagePlus className="w-6 h-6 text-accent" />
            )}
            <div className="text-xs">
              <span className="font-bold text-ink">{uploading ? 'Uploading images...' : 'Click to upload'}</span>
              {!uploading && <span className="text-slate-500"> or drag & drop product photos</span>}
            </div>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              disabled={uploading || images.length >= 6}
              onChange={(e) => {
                handleImageUpload(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
          </label>

          {/* Optional direct image URL */}
          <div className="flex gap-2">
            <input
              type="url"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              placeholder="Or paste an image URL (https://...)"
              className="flex-1 h-9 px-3 rounded-xl border border-slate-200 text-xs"
            />
            <Button type="button" size="sm" variant="outline" onClick={addImageUrl}>
              Add URL
            </Button>
          </div>

          {/* Previews */}
          {images.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {images.map((src, idx) => (
                <div key={`${src}-${idx}`} className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                  {idx === 0 ? (
                    <span className="absolute bottom-1 left-1 rounded bg-ink/80 text-white text-[9px] font-bold px-1.5 py-0.5">
                      Cover
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAsCover(idx)}
                      className="absolute bottom-1 left-1 rounded bg-white/90 text-ink text-[9px] font-bold px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition"
                    >
                      Set Cover
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    title="Remove image"
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow hover:bg-rose-700"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <input required placeholder="Product Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input required placeholder="Brand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="h-11 px-3 rounded-xl border border-slate-200 text-sm" />
          <select value={form.categorySlug} onChange={(e) => setForm({ ...form, categorySlug: e.target.value })} className="h-11 px-3 rounded-xl border border-slate-200 text-sm">
            <option value="electronics">Electronics</option>
            <option value="fashion">Fashion</option>
            <option value="footwear">Footwear</option>
            <option value="home-living">Home & Living</option>
            <option value="handmade">Local & Handmade</option>
            <option value="travel-bags">Travel & Bags</option>
            <option value="books-desk">Books & Desk</option>
            <option value="appliances">Appliances</option>
          </select>
          <input required type="number" placeholder="Selling Price ₹" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono" />
          <input required type="number" placeholder="MRP ₹" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })} className="h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono" />
          <input required type="number" placeholder="Initial Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono" />
          <input placeholder="Warranty" value={form.warranty} onChange={(e) => setForm({ ...form, warranty: e.target.value })} className="h-11 px-3 rounded-xl border border-slate-200 text-sm" />
        </div>
        <textarea required rows={4} placeholder="Product description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
        <Button type="submit" variant="secondary" size="lg">Publish Product</Button>
      </form>
    </div>
  );
}

export function SellerOrdersPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const { data: orders } = useQuery({
    queryKey: ['seller-orders'],
    queryFn: async () => (await api.get('/seller/orders')).data.data,
  });

  const updateStatus = async (subOrderId: string, status: string) => {
    try {
      await api.patch(`/seller/orders/${subOrderId}/status`, { status });
      qc.invalidateQueries({ queryKey: ['seller-orders'] });
      qc.invalidateQueries({ queryKey: ['delivery-dashboard'] });
      pushToast(
        status === 'ready_for_pickup'
          ? 'Order marked Ready for Pickup — now visible to delivery partners!'
          : `Order marked as ${status.replace(/_/g, ' ')}`
      );
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-extrabold text-ink">Incoming Seller Suborders</h2>
        <p className="text-xs text-slate-500 mt-0.5">Orders stay hidden from delivery partners until you click <strong>Ready for Pickup</strong>.</p>
      </div>
      {(orders || []).map((o: any) => (
        <div key={o._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono font-bold text-ink text-sm">{o.subOrderNumber} <span className="text-slate-400">({o.orderNumber})</span></p>
            <p className="text-xs text-slate-500">{o.items?.length} item(s) • Net payout: <strong>{formatINR(o.sellerNetTotal)}</strong> (Commission: {formatINR(o.commissionTotal)})</p>
            {o.deliveryTask && o.status !== 'cancelled' && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {o.deliveryTask.status === 'assigned' && (
                  <Badge variant="amber">Waiting for Delivery Partner</Badge>
                )}
                {o.deliveryTask.status === 'accepted' && (
                  <Badge variant="ai">Accepted by {o.deliveryTask.partnerName || 'Partner'}{o.deliveryTask.partnerPhone ? ` (${o.deliveryTask.partnerPhone})` : ''}</Badge>
                )}
                {['picked_up', 'in_transit'].includes(o.deliveryTask.status) && (
                  <Badge variant="teal">Picked Up by {o.deliveryTask.partnerName || 'Partner'}</Badge>
                )}
                {o.deliveryTask.status === 'delivered' && (
                  <Badge variant="emerald">Delivered by {o.deliveryTask.partnerName || 'Partner'}</Badge>
                )}
                {o.deliveryTask.status === 'cancelled' && (
                  <Badge variant="rose">Delivery Cancelled</Badge>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={o.status === 'cancelled' ? 'rose' : o.status === 'delivered' ? 'emerald' : 'teal'}>{o.status}</Badge>
            {o.status === 'confirmed' && <Button size="sm" onClick={() => updateStatus(o._id, 'packed')}>Mark Packed</Button>}
            {o.status === 'packed' && <Button size="sm" variant="secondary" onClick={() => updateStatus(o._id, 'ready_for_pickup')}>Ready for Pickup</Button>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function SellerFinancePage() {
  const { data } = useQuery({
    queryKey: ['seller-finance'],
    queryFn: async () => (await api.get('/seller/finance')).data.data,
  });
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Gross Sales" value={formatINR(data?.grossSales || 0)} icon={<IndianRupee className="w-5 h-5" />} tone="teal" />
        <StatCard label="Commission Paid" value={formatINR(data?.commissionTotal || 0)} sub={`${data?.commissionRate || 10}% rate`} icon={<Tag className="w-5 h-5" />} tone="amber" />
        <StatCard label="Pending Payout" value={formatINR(data?.pendingBalance || 0)} icon={<Wallet className="w-5 h-5" />} tone="indigo" />
        <StatCard label="Settled Total" value={formatINR(data?.paidOutTotal || 0)} icon={<AlertTriangle className="w-5 h-5" />} tone="neutral" />
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white overflow-x-auto shadow-card">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
            <tr><th className="p-4">Cycle</th><th className="p-4">Gross</th><th className="p-4">Commission</th><th className="p-4">Net Payable</th><th className="p-4">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data?.settlements || []).map((s: any) => (
              <tr key={s._id}>
                <td className="p-4 font-semibold">{s.periodLabel} ({s.settlementNumber})</td>
                <td className="p-4 font-mono">{formatINR(s.grossSales)}</td>
                <td className="p-4 font-mono text-amber-700">-{formatINR(s.commissionDeducted)}</td>
                <td className="p-4 font-mono font-bold">{formatINR(s.netPayable)}</td>
                <td className="p-4"><Badge variant={s.status === 'paid' ? 'emerald' : 'amber'}>{s.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SellerReturnsPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const { data: returns, isLoading } = useQuery({
    queryKey: ['seller-returns'],
    queryFn: async () => (await api.get('/seller/returns')).data.data,
  });

  const handleStatus = async (id: string, status: 'pickup_scheduled' | 'rejected') => {
    try {
      await api.patch(`/seller/returns/${id}/status`, { status });
      qc.invalidateQueries({ queryKey: ['seller-returns'] });
      pushToast(status === 'pickup_scheduled' ? 'Return approved & delivery pickup scheduled!' : 'Return rejected');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleRefund = async (id: string) => {
    try {
      await api.post(`/seller/returns/${id}/refund`);
      qc.invalidateQueries({ queryKey: ['seller-returns'] });
      qc.invalidateQueries({ queryKey: ['seller-finance'] });
      pushToast('Refund processed to customer & stock restored!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  if (isLoading) return <div className="py-12 text-sm text-slate-500">Loading return requests...</div>;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-extrabold text-ink">Return Pickups & Refunds</h2>
        <p className="text-xs text-slate-500">Approve returns to assign a delivery partner. Refunds unlock only after the returned item is handed back to you.</p>
      </div>

      {!returns?.length ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No return requests right now.
        </div>
      ) : (
        returns.map((r: any) => (
          <div key={r._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono font-bold text-ink text-sm">
                  {r.returnNumber} <span className="text-slate-400">({r.orderId?.orderNumber})</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reason: <strong>{r.reason}</strong> • Amount: <strong className="font-mono">{formatINR(r.amount)}</strong>
                </p>
              </div>
              <Badge variant={r.status === 'refunded' ? 'emerald' : r.status === 'delivered_to_seller' ? 'teal' : r.status === 'rejected' ? 'rose' : 'amber'}>
                {r.status.replace(/_/g, ' ')}
              </Badge>
            </div>

            {r.timeline?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {r.timeline.map((t: any, i: number) => (
                  <span key={i} className="text-[11px] rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                    {t.note}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              {r.status === 'requested' && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => handleStatus(r._id, 'pickup_scheduled')}>
                    Approve & Schedule Pickup
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => handleStatus(r._id, 'rejected')}>
                    Reject
                  </Button>
                </>
              )}
              {['pickup_scheduled', 'approved', 'picked_up'].includes(r.status) && (
                <span className="text-xs text-amber-700 font-medium bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
                  Waiting for delivery partner to pick up & hand over the item before refund unlocks.
                  {r.deliveryTask && ` (Task: ${r.deliveryTask.taskNumber} — ${r.deliveryTask.status})`}
                </span>
              )}
              {r.status === 'delivered_to_seller' && (
                <Button size="sm" variant="secondary" onClick={() => handleRefund(r._id)}>
                  Confirm Receipt & Refund {formatINR(r.amount)}
                </Button>
              )}
              {r.status === 'refunded' && (
                <Badge variant="emerald">Refund Completed • Stock Restored</Badge>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
