import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Bell,
  Copy,
  Heart,
  HelpCircle,
  Package,
  Printer,
  RotateCcw,
  Store,
  Truck,
} from 'lucide-react';
import { formatINR, ORDER_STATUS_LABELS, type OrderStatus } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore, useToastStore } from '../stores';
import { Badge, Button, EmptyState } from '../components/ui/Primitives';
import { ProductCard, type ProductCardData } from '../components/ProductCard';

export function OrdersPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { data: orders, isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: async () => (await api.get('/orders')).data.data,
    enabled: Boolean(user),
  });

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState icon={<Package className="w-6 h-6" />} title="Sign in to view orders" description="Track deliveries, view OTP codes, download invoices, and request returns." action={<Button onClick={() => navigate('/auth')}>Sign in</Button>} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-5">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 sm:p-8 shadow-2xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400 mb-1">Order History</p>
        <h1 className="font-display text-2xl sm:text-3xl font-black">My Orders & Tracking</h1>
      </div>
      {isLoading ? (
        <p className="text-sm text-slate-500">Loading orders...</p>
      ) : !orders?.length ? (
        <EmptyState icon={<Package className="w-6 h-6" />} title="No orders yet" description="Start shopping individually or build a bundle in AI Mission Studio." action={<Link to="/search"><Button>Explore Catalog</Button></Link>} />
      ) : (
        orders.map((order: any) => (
          <Link
            key={order._id}
            to={`/orders/${order._id}`}
            className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-card hover:shadow-lift transition"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <p className="font-mono font-bold text-ink text-sm">{order.orderNumber}</p>
                <p className="text-xs text-slate-500">{new Date(order.createdAt).toLocaleString('en-IN')} • {order.subOrders?.length || 1} shipment(s)</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={order.status === 'delivered' ? 'emerald' : order.status === 'cancelled' ? 'rose' : 'teal'}>
                  {ORDER_STATUS_LABELS[order.status as OrderStatus] || order.status}
                </Badge>
                <span className="font-mono font-extrabold text-ink">{formatINR(order.totalAmount)}</span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>Payment: <strong className="uppercase">{order.paymentMethod}</strong> ({order.paymentStatus})</span>
              <span className="font-mono bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-0.5 rounded-full font-semibold">
                Delivery OTP: {order.deliveryOtp}
              </span>
            </div>
          </Link>
        ))
      )}
    </div>
  );
}

export function OrderDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [returnReason, setReturnReason] = useState('Item damaged or not as expected');

  const { data, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: async () => (await api.get(`/orders/${id}`)).data.data,
    enabled: Boolean(id),
  });

  if (isLoading) return <div className="max-w-5xl mx-auto px-4 py-12">Loading order details...</div>;
  const order = data?.order;
  const subOrders = data?.subOrders || [];
  const deliveries = data?.deliveries || [];
  const deliveryBySubId = new Map<string, any>(
    deliveries.filter((d: any) => d.taskType !== 'return_pickup').map((d: any) => [String(d.subOrderId), d])
  );
  const returns = data?.returns || [];
  const returnBySubId = new Map<string, any>(returns.map((r: any) => [String(r.subOrderId), r]));
  if (!order) return <div className="max-w-5xl mx-auto px-4 py-12">Order not found.</div>;

  const DELIVERY_STEPS = [
    { key: 'confirmed', label: 'Order Confirmed' },
    { key: 'packed', label: 'Packed' },
    { key: 'ready_for_pickup', label: 'Ready for Pickup' },
    { key: 'out_for_delivery', label: 'Out for Delivery' },
    { key: 'delivered', label: 'Delivered' },
  ];
  const DELIVERY_STATUS_TO_IDX: Record<string, number> = {
    pending_payment: -1,
    confirmed: 0,
    packed: 1,
    ready_for_pickup: 2,
    shipped: 3,
    out_for_delivery: 3,
    delivered: 4,
    return_requested: 4,
    returned: 4,
    refunded: 4,
  };

  const RETURN_STEPS = [
    { key: 'requested', label: 'Return Requested' },
    { key: 'pickup_scheduled', label: 'Ready for Pickup' },
    { key: 'picked_up', label: 'Picked Up' },
    { key: 'delivered_to_seller', label: 'Given to Seller' },
    { key: 'refunded', label: 'Refunded' },
  ];
  const RETURN_ORDER = RETURN_STEPS.map((s) => s.key);

  const cancelOrder = async () => {
    try {
      await api.post(`/orders/${order._id}/cancel`, { reason: 'Cancelled by customer' });
      qc.invalidateQueries({ queryKey: ['order', id] });
      pushToast('Order cancelled & stock restored', 'info');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const requestReturn = async (subOrderId: string) => {
    try {
      await api.post('/returns', { orderId: order._id, subOrderId, type: 'return', reason: returnReason });
      qc.invalidateQueries({ queryKey: ['order', id] });
      pushToast('Return request submitted!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-mono text-slate-500">Order Details</p>
          <h1 className="font-display text-2xl font-extrabold text-ink">{order.orderNumber}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4" /> Print Invoice
          </Button>
          {['pending_payment', 'confirmed', 'packed'].includes(order.status) && (
            <Button variant="danger" size="sm" onClick={cancelOrder}>Cancel Order</Button>
          )}
        </div>
      </div>

      {/* OTP & Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-[11px] font-bold uppercase text-amber-800">Delivery Verification OTP</p>
          <p className="text-2xl font-extrabold font-mono text-amber-900 mt-1 tracking-widest">{order.deliveryOtp}</p>
          <p className="text-[11px] text-amber-700 mt-1">Share only with your delivery partner at doorstep.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs space-y-1">
          <p className="font-bold text-ink mb-1">Shipping Address</p>
          <p className="font-medium">{order.shippingAddress.fullName}</p>
          <p className="text-slate-500">{order.shippingAddress.line1}, {order.shippingAddress.city}</p>
          <p className="text-slate-500">{order.shippingAddress.state} - {order.shippingAddress.pincode}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs space-y-1">
          <p className="font-bold text-ink mb-1">Payment Summary</p>
          <p className="flex justify-between"><span>Subtotal</span><span className="font-mono">{formatINR(order.subtotal)}</span></p>
          <p className="flex justify-between"><span>Discount</span><span className="font-mono text-emerald-700">-{formatINR(order.discountAmount)}</span></p>
          <p className="flex justify-between font-bold text-sm pt-1 border-t"><span>Total</span><span className="font-mono">{formatINR(order.totalAmount)}</span></p>
        </div>
      </div>

      {/* Seller Suborders Timeline */}
      <div className="space-y-4">
        <h2 className="font-display text-lg font-extrabold text-ink">Seller Shipments ({subOrders.length})</h2>
        {subOrders.map((sub: any) => (
          <div key={sub._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <Store className="w-4 h-4 text-accent" />
                <span>{sub.storeName}</span>
                <span className="text-xs font-mono text-slate-400">({sub.trackingNumber})</span>
              </div>
              <Badge variant="teal">{ORDER_STATUS_LABELS[sub.status as OrderStatus] || sub.status}</Badge>
            </div>

            <div className="space-y-2">
              {sub.items.map((it: any, i: number) => (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <img src={it.image} alt="" className="w-12 h-12 rounded-lg object-cover bg-slate-100" />
                  <div className="flex-1">
                    <p className="font-semibold text-ink">{it.title}</p>
                    <p className="text-xs text-slate-500">Qty {it.quantity} × {formatINR(it.price)}</p>
                  </div>
                  <span className="font-mono font-bold">{formatINR(it.subtotal)}</span>
                </div>
              ))}
            </div>

            {/* Delivery Tracking Stepper (matches Return Tracking design) */}
            {(() => {
              const delivIdx = DELIVERY_STATUS_TO_IDX[sub.status] ?? 0;
              const isCompleted = delivIdx === 4;
              const isCancelled = sub.status === 'cancelled';
              const dTask = deliveryBySubId.get(String(sub._id));
              return (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-teal-700" />
                      <span className="text-xs font-extrabold text-teal-900">
                        Delivery Tracking ({sub.trackingNumber})
                      </span>
                      <Badge variant={isCompleted ? 'emerald' : isCancelled ? 'rose' : 'teal'}>
                        {ORDER_STATUS_LABELS[sub.status as OrderStatus] || sub.status}
                      </Badge>
                    </div>
                    {!isCompleted && !isCancelled && order.deliveryOtp && (
                      <span className="font-mono text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full">
                        Delivery OTP: {order.deliveryOtp}
                      </span>
                    )}
                  </div>

                  {dTask && !isCancelled && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      {dTask.status === 'assigned' && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-3 py-1">
                          Waiting for a delivery partner to accept pickup
                        </span>
                      )}
                      {dTask.status === 'accepted' && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 px-3 py-1">
                          Delivery partner accepted: {dTask.partnerName || 'Assigned partner'}
                          {dTask.partnerPhone ? ` (${dTask.partnerPhone})` : ''}
                        </span>
                      )}
                      {['picked_up', 'in_transit'].includes(dTask.status) && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1">
                          On the way with {dTask.partnerName || 'Delivery partner'}
                          {dTask.partnerPhone ? ` (${dTask.partnerPhone})` : ''}
                        </span>
                      )}
                      {dTask.status === 'delivered' && dTask.partnerName && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1">
                          Delivered by {dTask.partnerName}
                        </span>
                      )}
                    </div>
                  )}

                  {!isCancelled ? (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                      {DELIVERY_STEPS.map((st, idx) => {
                        const done = idx <= delivIdx;
                        return (
                          <div key={st.key} className="text-center">
                            <div
                              className={`h-2 rounded-full mb-1.5 transition-all ${
                                done ? (isCompleted ? 'bg-emerald-500' : 'bg-teal-600') : 'bg-slate-200'
                              }`}
                            />
                            <p className={`text-[10px] font-bold leading-tight ${done ? 'text-ink' : 'text-slate-400'}`}>
                              {st.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-rose-700 font-medium">This shipment was cancelled.</p>
                  )}

                  {sub.timeline?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {sub.timeline.map((ev: any, idx: number) => (
                        <span key={idx} className="text-[10px] rounded-full bg-white border border-teal-100 px-2.5 py-1 text-slate-700">
                          {ev.note}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Full Reverse-Logistics Return Tracker Stepper */}
            {returnBySubId.has(String(sub._id)) && (() => {
              const ret = returnBySubId.get(String(sub._id));
              const activeIdx = Math.max(0, RETURN_ORDER.indexOf(ret.status === 'approved' ? 'pickup_scheduled' : ret.status));
              return (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <RotateCcw className="w-4 h-4 text-indigo-700" />
                      <span className="text-xs font-extrabold text-indigo-900">Return Tracking ({ret.returnNumber})</span>
                      <Badge variant={ret.status === 'refunded' ? 'emerald' : ret.status === 'rejected' ? 'rose' : 'ai'}>
                        {ret.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    {ret.returnOtp && ['pickup_scheduled', 'requested', 'approved'].includes(ret.status) && (
                      <span className="font-mono text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full">
                        Return Pickup OTP: {ret.returnOtp}
                      </span>
                    )}
                  </div>

                  {ret.status !== 'rejected' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                      {RETURN_STEPS.map((st, idx) => {
                        const done = idx <= activeIdx;
                        return (
                          <div key={st.key} className="text-center">
                            <div
                              className={`h-2 rounded-full mb-1.5 transition-all ${
                                done ? (ret.status === 'refunded' ? 'bg-emerald-500' : 'bg-indigo-600') : 'bg-slate-200'
                              }`}
                            />
                            <p className={`text-[10px] font-bold leading-tight ${done ? 'text-ink' : 'text-slate-400'}`}>
                              {st.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-rose-700 font-medium">Rejected: {ret.adminNote}</p>
                  )}

                  {ret.timeline?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {ret.timeline.map((ev: any, idx: number) => (
                        <span key={idx} className="text-[10px] rounded-full bg-white border border-indigo-100 px-2.5 py-1 text-slate-700">
                          {ev.note}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {['delivered', 'out_for_delivery'].includes(sub.status) && !returnBySubId.has(String(sub._id)) && (
              <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                <input
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="flex-1 h-9 px-3 rounded-xl border border-slate-200 text-xs"
                />
                <Button size="sm" variant="outline" onClick={() => requestReturn(sub._id)}>
                  <RotateCcw className="w-3.5 h-3.5" /> Request Return
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function WishlistPage() {
  const user = useAuthStore((s) => s.user);
  const { data: items, isLoading } = useQuery({
    queryKey: ['wishlist'],
    queryFn: async () => (await api.get('/wishlist')).data.data,
    enabled: Boolean(user),
  });
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 sm:p-8 shadow-2xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400 mb-1">Saved Items</p>
        <h1 className="font-display text-2xl sm:text-3xl font-black">My Wishlist</h1>
      </div>
      {isLoading ? (
        <p className="text-sm text-slate-500">Loading...</p>
      ) : !items?.length ? (
        <EmptyState icon={<Heart className="w-6 h-6" />} title="Wishlist is empty" description="Tap the heart icon on any product to save it for later." action={<Link to="/search"><Button>Discover Products</Button></Link>} />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {items.map((p: ProductCardData) => <ProductCard key={p._id} product={p} />)}
        </div>
      )}
    </div>
  );
}

export function ProfilePage() {
  const { user } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);
  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api.get('/auth/me')).data.data,
    enabled: Boolean(user),
  });
  if (!user) return <div className="max-w-3xl mx-auto px-4 py-16 text-center"><Link to="/auth"><Button>Sign in</Button></Link></div>;
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-[32px] obsidian-aurora text-white p-7 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="amber" className="bg-white/20 text-white border-white/30 mb-2">
            <Award className="w-3 h-3" /> {me?.loyaltyTier || user.loyaltyTier || 'Bronze'} Member
          </Badge>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold">{me?.name || user.name}</h1>
          <p className="text-sm text-teal-50/85">{me?.email || user.email} • Role: {user.role}</p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase text-teal-100">Reward Points</p>
          <p className="font-display text-4xl font-extrabold">{me?.loyaltyPoints ?? user.loyaltyPoints ?? 0}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <h3 className="font-bold text-ink mb-2">Referral Code</h3>
          <div className="flex items-center justify-between bg-canvas border border-slate-200 rounded-xl px-4 py-2.5">
            <span className="font-mono font-bold text-accent">{me?.referralCode || user.referralCode || 'MMREFER'}</span>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(me?.referralCode || 'MMREFER');
                pushToast('Referral code copied!');
              }}
              className="text-slate-500 hover:text-ink"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-2">Share with friends to earn bonus reward points.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-2 text-sm">
          <h3 className="font-bold text-ink">Quick Links</h3>
          <div className="flex flex-wrap gap-2">
            <Link to="/profile/preview"><Button size="sm" variant="secondary">Profile Preview</Button></Link>
            <Link to="/orders"><Button size="sm" variant="outline">My Orders</Button></Link>
            <Link to="/wishlist"><Button size="sm" variant="outline">Wishlist</Button></Link>
            <Link to="/notifications"><Button size="sm" variant="outline">Notifications</Button></Link>
            <Link to="/support"><Button size="sm" variant="outline">Support</Button></Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data.data,
  });
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 shadow-2xl flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-400">Real-time Alerts</p>
          <h1 className="font-display text-2xl font-black flex items-center gap-2 mt-0.5"><Bell className="w-5 h-5 text-emerald-400" /> Notifications</h1>
        </div>
        <Button size="sm" variant="outline" className="bg-white/10 text-white border-white/25 hover:bg-white/20" onClick={async () => { await api.post('/notifications/read-all'); qc.invalidateQueries({ queryKey: ['notifications'] }); }}>
          Mark all read
        </Button>
      </div>
      <div className="space-y-2.5">
        {(data?.items || []).map((n: any) => (
          <Link key={n._id} to={n.link || '#'} className={`block rounded-2xl border p-4 bg-white shadow-card ${n.isRead ? 'border-slate-200 opacity-75' : 'border-teal-300 bg-teal-50/30'}`}>
            <p className="text-sm font-bold text-ink">{n.title}</p>
            <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function SupportPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [form, setForm] = useState({ subject: '', message: '', category: 'order', orderNumber: '' });
  const { data: tickets } = useQuery({
    queryKey: ['support-tickets'],
    queryFn: async () => (await api.get('/support/tickets')).data.data,
  });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/support/tickets', form);
      setForm({ subject: '', message: '', category: 'order', orderNumber: '' });
      qc.invalidateQueries({ queryKey: ['support-tickets'] });
      pushToast('Support ticket submitted!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-[28px] obsidian-aurora text-white p-6 sm:p-8 shadow-2xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400 mb-1">24/7 Resolution Desk</p>
        <h1 className="font-display text-2xl sm:text-3xl font-black">Help & Support Tickets</h1>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
      <form onSubmit={submit} className="md:col-span-5 rounded-[26px] border border-stone-200/80 bg-white p-6 shadow-card space-y-3 h-fit">
        <h2 className="font-display text-xl font-extrabold text-ink flex items-center gap-2"><HelpCircle className="w-5 h-5 text-emerald-600" /> New Ticket</h2>
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm">
          <option value="order">Order Issue</option>
          <option value="delivery">Delivery Delay</option>
          <option value="return">Return / Refund</option>
          <option value="payment">Payment</option>
        </select>
        <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm" />
        <input placeholder="Order # (optional)" value={form.orderNumber} onChange={(e) => setForm({ ...form, orderNumber: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm font-mono" />
        <textarea required rows={3} placeholder="Describe how we can help..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
        <Button type="submit" className="w-full">Submit Ticket</Button>
      </form>
      <div className="md:col-span-7 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-ink">Your Tickets</h2>
        {(tickets || []).map((t: any) => (
          <div key={t._id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
            <div className="flex justify-between items-center mb-1">
              <span className="font-mono text-xs text-stone-500">{t.ticketNumber}</span>
              <Badge variant={t.status === 'resolved' ? 'emerald' : 'teal'}>{t.status}</Badge>
            </div>
            <p className="font-bold text-ink text-sm">{t.subject}</p>
            <p className="text-xs text-stone-600 mt-1">{t.message}</p>
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}
