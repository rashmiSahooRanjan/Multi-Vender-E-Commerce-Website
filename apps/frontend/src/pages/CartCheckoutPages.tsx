import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Leaf,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { formatINR, type OptimizationGoal } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore, useCartCountStore, useToastStore } from '../stores';
import { Badge, Button, EmptyState } from '../components/ui/Primitives';

export function CartPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setItemCount = useCartCountStore((s) => s.setItemCount);
  const pushToast = useToastStore((s) => s.push);

  const [couponInput, setCouponInput] = useState('');
  const [optGoal, setOptGoal] = useState<OptimizationGoal>('lowest_price');
  const [optResult, setOptResult] = useState<any>(null);
  const [optLoading, setOptLoading] = useState(false);

  const { data: cart, isLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: async () => {
      const res = await api.get('/cart');
      setItemCount(res.data?.data?.summary?.itemCount || 0);
      return res.data.data;
    },
    enabled: Boolean(user),
  });

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          icon={<ShoppingBag className="w-6 h-6" />}
          title="Sign in to view your cart"
          description="Your multi-vendor cart syncs across devices and unlocks AI Smart Cart Optimization."
          action={<Button onClick={() => navigate('/auth')}>Sign in</Button>}
        />
      </div>
    );
  }

  const updateQty = async (productId: string, quantity: number) => {
    try {
      await api.patch(`/cart/items/${productId}`, { quantity });
      qc.invalidateQueries({ queryKey: ['cart'] });
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const removeItem = async (productId: string) => {
    await api.delete(`/cart/items/${productId}`);
    qc.invalidateQueries({ queryKey: ['cart'] });
    pushToast('Removed from cart', 'info');
  };

  const applyCoupon = async (code?: string) => {
    try {
      await api.post('/cart/coupon', { code: code ?? couponInput });
      qc.invalidateQueries({ queryKey: ['cart'] });
      pushToast(code === '' ? 'Coupon removed' : `Applied coupon ${code ?? couponInput}`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const runOptimizer = async () => {
    if (!cart?.items?.length) return;
    setOptLoading(true);
    try {
      const res = await api.post('/ai/optimize-cart', {
        items: cart.items.map((i: { productId: string; quantity: number }) => ({ productId: i.productId, quantity: i.quantity })),
        goal: optGoal,
      });
      setOptResult(res.data.data);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setOptLoading(false);
    }
  };

  const applySwap = async (oldProductId: string, newProductId: string) => {
    try {
      await api.post('/cart/replace-item', { oldProductId, newProductId });
      setOptResult(null);
      qc.invalidateQueries({ queryKey: ['cart'] });
      pushToast('Smart swap applied to your cart!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  if (isLoading) return <div className="max-w-7xl mx-auto px-4 py-12">Loading cart...</div>;
  if (!cart?.items?.length) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          icon={<ShoppingBag className="w-6 h-6" />}
          title="Your shopping cart is empty"
          description="Explore individual items or let AI Mission Studio build a complete budget bundle."
          action={
            <div className="flex gap-2">
              <Button variant="ai" onClick={() => navigate('/ai-studio')}>Open AI Studio</Button>
              <Button variant="outline" onClick={() => navigate('/search')}>Explore Catalog</Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Seller-grouped Cart Lanes */}
      <div className="lg:col-span-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">Shopping Cart</h1>
            <p className="text-xs text-slate-500">
              Split across {cart.summary.shipmentCount} seller shipment(s) • Est. impact {cart.summary.totalCarbonKg} kg CO₂e
            </p>
          </div>
          <Badge variant="emerald">
            <Leaf className="w-3 h-3" /> Eco-Cart Tracked
          </Badge>
        </div>

        {/* AI Smart Cart Optimizer (Obsidian Spotlight Card) */}
        <div className="rounded-[28px] obsidian-aurora text-white p-5 sm:p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 mb-1.5">
                <Sparkles className="w-3 h-3 text-amber-300" /> AI SMART CART OPTIMIZER
              </span>
              <h2 className="font-display font-bold text-white text-base">Optimize price, speed, or seller ratings before paying</h2>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={optGoal}
                onChange={(e) => setOptGoal(e.target.value as OptimizationGoal)}
                className="h-9 px-3 rounded-full border border-white/20 bg-white/10 text-white text-xs font-semibold focus:outline-none [&>option]:text-obsidian"
              >
                <option value="lowest_price">Lowest Total Price</option>
                <option value="fastest_delivery">Fastest Delivery</option>
                <option value="best_rated">Best-Rated Sellers</option>
                <option value="balanced">Balanced Choice</option>
              </select>
              <Button size="sm" variant="ai" loading={optLoading} onClick={runOptimizer}>
                Optimize
              </Button>
            </div>
          </div>

          {optResult && (
            <div className="mt-3 space-y-2.5 bg-white text-ink rounded-2xl p-4 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="font-medium text-stone-700">{optResult.summary}</p>
                {optResult.potentialSavings > 0 && (
                  <Badge variant="emerald">Potential savings: {formatINR(optResult.potentialSavings)}</Badge>
                )}
              </div>
              {optResult.suggestions?.map((s: any) => (
                <div key={s.originalProductId} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-stone-200 bg-canvas">
                  <div className="text-xs flex-1 min-w-[200px]">
                    <p className="text-stone-500">Swap <strong>{s.originalTitle}</strong> ({formatINR(s.originalPrice)})</p>
                    <p className="text-ink font-semibold mt-0.5">→ {s.alternativeProduct.title} ({formatINR(s.alternativeProduct.price)})</p>
                    <p className="text-emerald-700 mt-0.5">{s.reason}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => applySwap(s.originalProductId, s.alternativeProduct._id)}>
                    Apply Swap
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Seller Shipments */}
        {cart.sellerGroups.map((grp: any, idx: number) => (
          <div key={grp.storeId} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-card">
            <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-bold text-ink">
                <Store className="w-4 h-4 text-accent" />
                <span>Shipment {idx + 1}: {grp.storeName}</span>
              </div>
              <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
                <Truck className="w-3.5 h-3.5" /> Est. {grp.deliveryDays} day(s)
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {grp.items.map((item: any) => (
                <div key={item.productId} className="p-4 flex gap-4">
                  <Link to={`/product/${item.slug}`} className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                    <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link to={`/product/${item.slug}`} className="font-semibold text-sm text-ink hover:text-accent line-clamp-1">
                      {item.title}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">{item.brand} • {item.carbonKg} kg CO₂e</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                      <div className="inline-flex items-center rounded-lg border border-slate-200">
                        <button onClick={() => updateQty(item.productId, Math.max(1, item.quantity - 1))} className="p-1.5 hover:bg-slate-100">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-3 text-xs font-mono font-bold">{item.quantity}</span>
                        <button onClick={() => updateQty(item.productId, item.quantity + 1)} className="p-1.5 hover:bg-slate-100">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-extrabold font-mono text-ink">{formatINR(item.subtotal)}</span>
                        <button onClick={() => removeItem(item.productId)} className="text-slate-400 hover:text-rose-600">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Summary Column */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-[28px] bg-obsidian text-white p-6 shadow-2xl sticky top-28 space-y-4">
          <h2 className="font-display text-xl font-extrabold text-white">Order Summary</h2>

          {/* Coupon */}
          <div>
            <div className="flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="MOSAIC10 / OUTCOME500"
                className="flex-1 h-10 px-3.5 rounded-full border border-white/20 bg-white/10 text-white placeholder:text-stone-400 text-xs uppercase font-mono focus:outline-none focus:border-emerald-400"
              />
              <Button size="sm" variant="secondary" onClick={() => applyCoupon()}>Apply</Button>
            </div>
            {cart.appliedCoupon && (
              <div className="mt-2.5 flex items-center justify-between text-xs text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-3 py-1.5 rounded-full">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Tag className="w-3.5 h-3.5" /> {cart.appliedCoupon.code} (-{formatINR(cart.appliedCoupon.discount)})
                </span>
                <button onClick={() => applyCoupon('')} className="underline">Remove</button>
              </div>
            )}
          </div>

          <dl className="space-y-2.5 text-sm border-t border-white/10 pt-4">
            <div className="flex justify-between text-stone-300">
              <dt>Items ({cart.summary.itemCount})</dt>
              <dd className="font-mono text-white">{formatINR(cart.summary.subtotal)}</dd>
            </div>
            {cart.summary.productSavings > 0 && (
              <div className="flex justify-between text-emerald-400">
                <dt>MRP Savings</dt>
                <dd className="font-mono">-{formatINR(cart.summary.productSavings)}</dd>
              </div>
            )}
            {cart.summary.couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <dt>Coupon Discount</dt>
                <dd className="font-mono">-{formatINR(cart.summary.couponDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-stone-300">
              <dt>Delivery ({cart.summary.shipmentCount} pkg)</dt>
              <dd className="font-mono text-white">{cart.summary.shippingFee === 0 ? 'FREE' : formatINR(cart.summary.shippingFee)}</dd>
            </div>
            <div className="flex justify-between text-xs text-stone-400">
              <dt>Estimated GST included</dt>
              <dd className="font-mono">{formatINR(cart.summary.taxIncluded)}</dd>
            </div>
            <div className="flex justify-between text-lg font-extrabold text-white pt-3 border-t border-white/15">
              <dt>Total Payable</dt>
              <dd className="font-mono text-emerald-300">{formatINR(cart.summary.total)}</dd>
            </div>
          </dl>

          <Button variant="ai" size="lg" className="w-full" onClick={() => navigate('/checkout')}>
            Proceed to Checkout <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.push);
  const setItemCount = useCartCountStore((s) => s.setItemCount);

  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking' | 'cod'>('upi');
  const [loading, setLoading] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const [addr, setAddr] = useState({
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [deliverySlot, setDeliverySlot] = useState('Standard (9 AM - 8 PM)');
  const [giftMessage, setGiftMessage] = useState('');

  const { data: me } = useQuery({
    queryKey: ['me', user?.id],
    queryFn: async () => (await api.get('/auth/me')).data.data,
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (!me) return;
    const savedAddr =
      me.addresses?.find((a: any) => a.isDefaultShipping) ||
      me.addresses?.[0] ||
      me.sellerProfile?.businessAddress ||
      null;
    setAddr({
      fullName: savedAddr?.fullName || me.name || '',
      phone: savedAddr?.phone || me.phone || '',
      line1: savedAddr?.line1 || '',
      city: savedAddr?.city || me.deliveryProfile?.city || '',
      state: savedAddr?.state || '',
      pincode: savedAddr?.pincode || '',
    });
    setAutoFilled(true);
  }, [me]);

  const { data: cart } = useQuery({
    queryKey: ['cart'],
    queryFn: async () => (await api.get('/cart')).data.data,
  });

  const { data: payConfig } = useQuery({
    queryKey: ['payment-config'],
    queryFn: async () => (await api.get('/payments/config')).data.data,
  });

  const loadRazorpaySdk = () =>
    new Promise<boolean>((resolve) => {
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const openRazorpayModal = async (order: any, paymentIntent: any) => {
    const ok = await loadRazorpaySdk();
    if (!ok || !(window as any).Razorpay) {
      await api.post('/payments/cancel', { orderId: order._id, reason: 'Razorpay SDK failed to load' }).catch(() => {});
      throw new Error('Could not load Razorpay Checkout. Check your internet connection or ad-blocker.');
    }

    return new Promise<boolean>((resolve, reject) => {
      let settled = false;
      const rzp = new (window as any).Razorpay({
        key: paymentIntent.keyId,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency || 'INR',
        name: 'SahooMart AI',
        description: `Order ${order.orderNumber}`,
        order_id: paymentIntent.providerOrderId,
        prefill: {
          name: addr.fullName || user?.name || '',
          email: user?.email || '',
          contact: addr.phone || user?.phone || '',
        },
        notes: {
          orderNumber: order.orderNumber,
          paymentMethod,
        },
        theme: { color: '#059669' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          settled = true;
          try {
            await api.post('/payments/verify', {
              orderId: order._id,
              providerOrderId: response.razorpay_order_id,
              providerPaymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            resolve(true);
          } catch (err) {
            reject(err);
          }
        },
        modal: {
          ondismiss: async () => {
            if (settled) return;
            settled = true;
            await api
              .post('/payments/cancel', { orderId: order._id, reason: 'Customer closed Razorpay checkout' })
              .catch(() => {});
            resolve(false);
          },
        },
      });

      rzp.on('payment.failed', async (failure: { error?: { description?: string } }) => {
        if (settled) return;
        settled = true;
        const msg = failure?.error?.description || 'Payment failed at Razorpay';
        await api.post('/payments/cancel', { orderId: order._id, reason: msg }).catch(() => {});
        reject(new Error(msg));
      });

      rzp.open();
    });
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/checkout', {
        shippingAddress: addr,
        paymentMethod,
        deliverySlot,
        isGift: Boolean(giftMessage.trim()),
        giftMessage: giftMessage || undefined,
      });

      const { order, paymentIntent } = res.data.data;

      if (paymentMethod !== 'cod') {
        if (paymentIntent.provider === 'razorpay' && paymentIntent.keyId) {
          const paid = await openRazorpayModal(order, paymentIntent);
          if (!paid) {
            qc.invalidateQueries({ queryKey: ['orders'] });
            pushToast('Payment cancelled — no charge was made.', 'info');
            return;
          }
        } else {
          // Guarded simulator fallback (only when PAYMENT_PROVIDER=simulator)
          await api.post('/payments/verify', {
            orderId: order._id,
            providerOrderId: paymentIntent.providerOrderId,
            providerPaymentId: `SIM_PAY_${Date.now()}`,
          });
        }
      }

      setItemCount(0);
      qc.invalidateQueries({ queryKey: ['cart'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      pushToast(`Order ${order.orderNumber} confirmed!`, 'success');
      navigate(`/orders/${order._id}`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 sm:p-8 shadow-2xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400 mb-1">Encrypted & Signature-Verified</p>
        <h1 className="font-display text-2xl sm:text-3xl font-black">Secure Multi-Vendor Checkout</h1>
      </div>
      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-ink">1. Delivery Address</h2>
              <div className="flex items-center gap-2">
                {autoFilled && <Badge variant="emerald">Auto-filled from Profile</Badge>}
                <Link to="/profile/preview" className="text-xs font-semibold text-accent hover:underline">
                  Edit Profile
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Full Name" value={addr.fullName} onChange={(e) => setAddr({ ...addr, fullName: e.target.value })} className="h-10 px-3 rounded-xl border border-slate-200" />
              <input required placeholder="Phone" value={addr.phone} onChange={(e) => setAddr({ ...addr, phone: e.target.value })} className="h-10 px-3 rounded-xl border border-slate-200" />
              <input required placeholder="Street Address" value={addr.line1} onChange={(e) => setAddr({ ...addr, line1: e.target.value })} className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200" />
              <input required placeholder="City" value={addr.city} onChange={(e) => setAddr({ ...addr, city: e.target.value })} className="h-10 px-3 rounded-xl border border-slate-200" />
              <input required placeholder="State" value={addr.state} onChange={(e) => setAddr({ ...addr, state: e.target.value })} className="h-10 px-3 rounded-xl border border-slate-200" />
              <input required placeholder="PIN Code" value={addr.pincode} onChange={(e) => setAddr({ ...addr, pincode: e.target.value })} className="h-10 px-3 rounded-xl border border-slate-200 font-mono" />
              <select value={deliverySlot} onChange={(e) => setDeliverySlot(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200">
                <option>Standard (9 AM - 8 PM)</option>
                <option>Morning (8 AM - 12 PM)</option>
                <option>Evening (4 PM - 8 PM)</option>
              </select>
            </div>
            <input
              placeholder="Optional gift message..."
              value={giftMessage}
              onChange={(e) => setGiftMessage(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-ink">2. Payment Method</h2>
              <Badge variant={payConfig?.razorpayEnabled ? 'emerald' : 'amber'}>
                {payConfig?.razorpayEnabled
                  ? payConfig.mode === 'live'
                    ? 'Razorpay Live Secure'
                    : 'Razorpay Test Gateway'
                  : 'Test / Simulator Mode'}
              </Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { id: 'upi', label: 'UPI' },
                { id: 'card', label: 'Card' },
                { id: 'netbanking', label: 'NetBanking' },
                { id: 'cod', label: 'Cash on Delivery' },
              ].map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setPaymentMethod(m.id as typeof paymentMethod)}
                  className={`p-3 rounded-xl border text-xs font-bold transition ${
                    paymentMethod === m.id ? 'border-accent bg-teal-50 text-accent' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              No raw card data is ever collected or stored. Online methods run through our backend signature-verified payment adapter.
            </p>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4 sticky top-28">
            <h2 className="font-bold text-ink">Summary</h2>
            <p className="text-xs text-slate-500">
              {cart?.summary?.itemCount || 0} item(s) across {cart?.summary?.shipmentCount || 0} seller shipment(s)
            </p>
            <div className="flex justify-between text-lg font-extrabold text-ink border-t border-slate-100 pt-3">
              <span>Total</span>
              <span className="font-mono">{formatINR(cart?.summary?.total || 0)}</span>
            </div>
            <Button type="submit" loading={loading} variant="secondary" size="lg" className="w-full">
              <CheckCircle2 className="w-4 h-4" />{' '}
              {paymentMethod === 'cod'
                ? 'Confirm & Place Order (COD)'
                : payConfig?.razorpayEnabled
                ? `Pay ${formatINR(cart?.summary?.total || 0)} with Razorpay`
                : 'Confirm & Place Order'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
