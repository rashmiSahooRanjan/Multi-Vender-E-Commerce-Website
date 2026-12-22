import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Eye,
  IndianRupee,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useToastStore } from '../stores';
import { Badge, Button, StatCard } from '../components/ui/Primitives';

function AdminUserDetailModal({
  userId,
  onClose,
  onDeleted,
}: {
  userId: string | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const pushToast = useToastStore((s) => s.push);
  const [deleting, setDeleting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-user-details', userId],
    queryFn: async () => (await api.get(`/admin/users/${userId}/details`)).data.data,
    enabled: Boolean(userId),
  });

  if (!userId) return null;

  const u = data?.user;
  const addr = data?.defaultAddress;
  const seller = data?.sellerProfile;
  const store = data?.store;
  const delivery = data?.deliveryProfile;

  const handleDelete = async () => {
    if (!u) return;
    if (!window.confirm(`Permanently delete ${u.role} "${u.name}" (${u.email})?\n\nThis action cannot be undone.`)) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/users/${u._id}`);
      pushToast('Account permanently deleted');
      onDeleted();
      onClose();
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-canvas">
          <h3 className="font-display font-extrabold text-ink text-lg">Full Profile Details</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-slate-200/70 flex items-center justify-center text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {isLoading ? (
            <p className="text-slate-500 py-8 text-center">Loading profile details...</p>
          ) : !u ? (
            <p className="text-rose-600 py-8 text-center">User not found.</p>
          ) : (
            <>
              {/* Identity Banner */}
              <div className="flex flex-wrap items-center gap-4 p-4 rounded-2xl obsidian-aurora text-white">
                {u.avatar ? (
                  <img src={u.avatar} alt={u.name} className="w-16 h-16 rounded-full object-cover border-2 border-white" />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center text-xl font-extrabold">
                    {(u.name || 'U').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h4 className="font-display font-extrabold text-xl truncate">{u.name}</h4>
                    <Badge variant="teal" className="bg-white/20 text-white border-white/30">{u.role}</Badge>
                    <Badge variant={u.status === 'active' ? 'emerald' : 'rose'} className="bg-white/90">{u.status}</Badge>
                  </div>
                  <p className="text-xs text-teal-50 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> {u.email}</p>
                  {u.phone && <p className="text-xs text-teal-50 flex items-center gap-1.5 mt-0.5"><Phone className="w-3.5 h-3.5" /> {u.phone}</p>}
                </div>
              </div>

              {/* Core Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-canvas p-3.5">
                  <p className="text-slate-400 uppercase font-bold text-[10px] mb-1">Default Address</p>
                  {addr ? (
                    <p className="text-ink font-medium flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                      <span>{addr.line1}, {addr.city}, {addr.state} - {addr.pincode}</span>
                    </p>
                  ) : (
                    <p className="text-slate-400">No address saved</p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-1">
                  <p className="text-slate-400 uppercase font-bold text-[10px]">Account Activity</p>
                  <p className="text-ink">Joined: <strong>{new Date(u.createdAt).toLocaleDateString('en-IN')}</strong></p>
                  <p className="text-ink">Orders: <strong>{data.ordersSummary.totalOrders}</strong> • Spent: <strong className="font-mono">{formatINR(data.ordersSummary.totalSpent)}</strong></p>
                  <p className="text-ink">Loyalty: <strong>{u.loyaltyTier} ({u.loyaltyPoints} pts)</strong></p>
                </div>
              </div>

              {/* Seller Specific Info */}
              {seller && (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 text-xs space-y-1.5">
                  <p className="font-extrabold text-teal-900 uppercase text-[10px]">Seller Business Details</p>
                  <p><strong>Business:</strong> {seller.businessName} ({store?.slug || 'N/A'})</p>
                  <p><strong>Category:</strong> {seller.businessCategory} • <strong>Approval:</strong> {seller.approvalStatus} • <strong>Commission:</strong> {seller.commissionRate}%</p>
                  <p><strong>Products Listed:</strong> {data.sellerProductCount} • <strong>Earnings:</strong> {formatINR(seller.totalEarnings)} • <strong>Pending:</strong> {formatINR(seller.pendingBalance)}</p>
                  <p><strong>Address:</strong> {seller.businessAddress?.line1}, {seller.businessAddress?.city}, {seller.businessAddress?.state} - {seller.businessAddress?.pincode}</p>
                </div>
              )}

              {/* Delivery Partner Specific Info */}
              {delivery && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 text-xs space-y-1.5">
                  <p className="font-extrabold text-amber-900 uppercase text-[10px]">Delivery Partner Details</p>
                  <p><strong>Vehicle:</strong> {delivery.vehicleType} ({delivery.vehicleNumber}) • <strong>License:</strong> {delivery.licenseNumber}</p>
                  <p><strong>City:</strong> {delivery.city} • <strong>Approval:</strong> {delivery.approvalStatus} • <strong>Status:</strong> {delivery.isOnline ? 'Online' : 'Offline'}</p>
                  <p><strong>Completed:</strong> {delivery.completedDeliveries} • <strong>Failed:</strong> {delivery.failedDeliveries} • <strong>Earnings:</strong> {formatINR(delivery.totalEarnings)} • <strong>Rating:</strong> {delivery.rating}★</p>
                  <p><strong>Service PINs:</strong> {(delivery.servicePincodes || []).join(', ')}</p>
                </div>
              )}

              {/* Recent Orders */}
              {data.ordersSummary.recentOrders?.length > 0 && (
                <div className="space-y-2">
                  <p className="font-bold text-ink text-xs uppercase tracking-wider">Recent Orders</p>
                  <div className="space-y-1.5">
                    {data.ordersSummary.recentOrders.map((o: any) => (
                      <div key={o._id} className="flex items-center justify-between p-2.5 rounded-xl bg-canvas border border-slate-100 text-xs">
                        <span className="font-mono font-bold text-ink">{o.orderNumber}</span>
                        <Badge variant="teal">{o.status}</Badge>
                        <span className="font-mono font-bold">{formatINR(o.totalAmount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-canvas flex justify-between items-center">
          <Button variant="danger" size="sm" loading={deleting} onClick={handleDelete}>
            <Trash2 className="w-3.5 h-3.5" /> Delete Account Permanently
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data.data,
  });

  if (isLoading) return <div className="py-12 text-sm text-slate-500">Loading admin console...</div>;
  if (!data) return <div className="py-12 text-sm text-slate-500">Admin privileges required. Sign in as Super Admin.</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total GMV" value={formatINR(data.stats.gmv)} sub={`${data.stats.totalOrders} total orders`} icon={<IndianRupee className="w-5 h-5" />} tone="teal" />
        <StatCard label="Platform Revenue" value={formatINR(data.stats.platformRevenue)} sub="Net earned commission" icon={<ShieldCheck className="w-5 h-5" />} tone="indigo" />
        <StatCard label="Sellers" value={data.stats.sellersCount} sub={`${data.stats.pendingSellers} awaiting approval`} icon={<Store className="w-5 h-5" />} tone="amber" />
        <StatCard label="Customers" value={data.stats.customersCount} sub={`${data.stats.deliveryCount} delivery partners`} icon={<Users className="w-5 h-5" />} tone="neutral" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[28px] border border-stone-200/80 bg-white p-6 shadow-card">
          <h2 className="font-display font-extrabold text-ink text-lg mb-4">GMV Growth Trajectory</h2>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data.revenueChart || []}>
              <defs>
                <linearGradient id="adminGmvGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#94A3B8" fontSize={12} width={60} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ backgroundColor: '#0A0A0C', border: 'none', borderRadius: 14, color: '#fff', fontSize: 12 }} formatter={(val) => formatINR(Number(val))} />
              <Area type="monotone" dataKey="gmv" stroke="#059669" fill="url(#adminGmvGrad)" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-[28px] border border-stone-200/80 bg-white p-6 shadow-card">
          <h2 className="font-display font-extrabold text-ink text-lg mb-4">Category Revenue Performance</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.categoryPerf || []}>
              <defs>
                <linearGradient id="adminCatGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#312E81" />
                </linearGradient>
              </defs>
              <XAxis dataKey="_id" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#94A3B8" fontSize={11} width={60} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ backgroundColor: '#0A0A0C', border: 'none', borderRadius: 14, color: '#fff', fontSize: 12 }} formatter={(val) => formatINR(Number(val))} />
              <Bar dataKey="revenue" fill="url(#adminCatGrad)" radius={[10, 10, 4, 4]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-[28px] obsidian-aurora text-white p-6 shadow-2xl">
        <h2 className="font-display font-extrabold text-white text-lg mb-4 flex items-center gap-2">
          <Truck className="w-5 h-5 text-emerald-400" /> AI Delivery Dispatch Intelligence
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {(data.deliveryIntel?.recommendedPartners || []).map((p: any) => (
            <div key={p.partnerId} className="rounded-2xl glass-dark p-4">
              <div className="flex justify-between font-bold text-white">
                <span>{p.name}</span>
                <Badge variant={p.isOnline ? 'emerald' : 'neutral'}>{p.isOnline ? 'Online' : 'Offline'}</Badge>
              </div>
              <p className="text-stone-400 mt-1.5">{p.city} • {p.vehicleType} • Score: <strong className="text-emerald-300">{p.recommendationScore}</strong></p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminCustomersPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: customers, isLoading } = useQuery({
    queryKey: ['admin-customers'],
    queryFn: async () => (await api.get('/admin/customers')).data.data,
  });

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Permanently delete customer "${name}"?\n\nThis action cannot be undone.`)) return;
    setDeletingId(id);
    try {
      await api.delete(`/admin/users/${id}`);
      qc.invalidateQueries({ queryKey: ['admin-customers'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      pushToast('Customer permanently deleted');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  if (isLoading) return <div className="py-12 text-sm text-slate-500">Loading customers...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold text-ink">Customers ({customers?.length || 0})</h2>
      </div>

      {!customers?.length ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No customers found in this workspace yet.
        </div>
      ) : (
        <div className="space-y-3">
          {customers.map((c: any) => (
            <div key={c._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {c.avatar ? (
                  <img src={c.avatar} alt={c.name} className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0" />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-teal-50 text-teal-800 border border-teal-200 flex items-center justify-center font-bold text-sm shrink-0">
                    {(c.name || 'C').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-ink truncate">{c.name}</p>
                  <p className="text-xs text-slate-500 truncate">{c.email} {c.phone ? `• ${c.phone}` : ''}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {c.orderCount} order(s) • Spent {formatINR(c.totalSpent)} • {c.loyaltyTier} ({c.loyaltyPoints} pts)
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={c.status === 'active' ? 'emerald' : 'rose'}>{c.status}</Badge>
                <Button size="sm" variant="outline" onClick={() => setSelectedUserId(c._id)}>
                  <Eye className="w-3.5 h-3.5" /> Profile Details
                </Button>
                <Button size="sm" variant="danger" loading={deletingId === c._id} onClick={() => handleDelete(c._id, c.name)}>
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminUserDetailModal
        userId={selectedUserId}
        onClose={() => setSelectedUserId(null)}
        onDeleted={() => {
          qc.invalidateQueries({ queryKey: ['admin-customers'] });
          qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
        }}
      />
    </div>
  );
}

export function AdminSellersPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: sellers } = useQuery({
    queryKey: ['admin-sellers'],
    queryFn: async () => (await api.get('/admin/sellers')).data.data,
  });

  const decide = async (id: string, status: 'approved' | 'rejected' | 'suspended') => {
    try {
      await api.patch(`/admin/sellers/${id}/approval`, { status });
      qc.invalidateQueries({ queryKey: ['admin-sellers'] });
      pushToast(`Seller ${status}!`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (userId: string, name: string) => {
    if (!window.confirm(`Permanently delete seller "${name}" and all their products/store?\n\nThis cannot be undone.`)) return;
    setDeletingId(userId);
    try {
      await api.delete(`/admin/users/${userId}`);
      qc.invalidateQueries({ queryKey: ['admin-sellers'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      pushToast('Seller permanently deleted');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="font-display text-xl font-extrabold text-ink">Seller Applications & Stores ({sellers?.length || 0})</h2>
      {(sellers || []).map((s: any) => {
        const uid = s.userId?._id || s.userId;
        return (
          <div key={s._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-bold text-ink">{s.businessName}</p>
              <p className="text-xs text-slate-500">{s.ownerName} • {s.contactEmail || s.userId?.email} • {s.businessCategory} • Commission {s.commissionRate}%</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={s.approvalStatus === 'approved' ? 'emerald' : s.approvalStatus === 'pending' ? 'amber' : 'rose'}>
                {s.approvalStatus}
              </Badge>
              {s.approvalStatus !== 'approved' && (
                <Button size="sm" variant="secondary" onClick={() => decide(s._id, 'approved')}><Check className="w-3.5 h-3.5" /> Approve</Button>
              )}
              {s.approvalStatus === 'pending' && (
                <Button size="sm" variant="outline" onClick={() => decide(s._id, 'rejected')}><X className="w-3.5 h-3.5" /> Reject</Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setSelectedUserId(uid)}>
                <Eye className="w-3.5 h-3.5" /> Profile Details
              </Button>
              <Button size="sm" variant="danger" loading={deletingId === uid} onClick={() => handleDelete(uid, s.businessName)}>
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </Button>
            </div>
          </div>
        );
      })}

      <AdminUserDetailModal
        userId={selectedUserId}
        onClose={() => setSelectedUserId(null)}
        onDeleted={() => {
          qc.invalidateQueries({ queryKey: ['admin-sellers'] });
          qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
        }}
      />
    </div>
  );
}

export function AdminDeliveryPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: partners } = useQuery({
    queryKey: ['admin-delivery'],
    queryFn: async () => (await api.get('/admin/delivery-partners')).data.data,
  });

  const decide = async (id: string, status: 'approved' | 'rejected') => {
    await api.patch(`/admin/delivery-partners/${id}/approval`, { status });
    qc.invalidateQueries({ queryKey: ['admin-delivery'] });
    pushToast(`Partner ${status}`);
  };

  const handleDelete = async (userId: string, name: string) => {
    if (!window.confirm(`Permanently delete delivery partner "${name}"?\n\nThis cannot be undone.`)) return;
    setDeletingId(userId);
    try {
      await api.delete(`/admin/users/${userId}`);
      qc.invalidateQueries({ queryKey: ['admin-delivery'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      pushToast('Delivery partner permanently deleted');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="font-display text-xl font-extrabold text-ink">Delivery Partner Approvals ({partners?.length || 0})</h2>
      {(partners || []).map((p: any) => {
        const uid = p.userId?._id || p.userId;
        const pName = p.userId?.name || 'Partner';
        return (
          <div key={p._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-bold text-ink">{pName}</p>
              <p className="text-xs text-slate-500">{p.city} • {p.vehicleType} ({p.vehicleNumber}) • License: {p.licenseNumber}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={p.approvalStatus === 'approved' ? 'emerald' : 'amber'}>{p.approvalStatus}</Badge>
              {p.approvalStatus === 'pending' && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => decide(p._id, 'approved')}>Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => decide(p._id, 'rejected')}>Reject</Button>
                </>
              )}
              <Button size="sm" variant="outline" onClick={() => setSelectedUserId(uid)}>
                <Eye className="w-3.5 h-3.5" /> Profile Details
              </Button>
              <Button size="sm" variant="danger" loading={deletingId === uid} onClick={() => handleDelete(uid, pName)}>
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </Button>
            </div>
          </div>
        );
      })}

      <AdminUserDetailModal
        userId={selectedUserId}
        onClose={() => setSelectedUserId(null)}
        onDeleted={() => {
          qc.invalidateQueries({ queryKey: ['admin-delivery'] });
          qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
        }}
      />
    </div>
  );
}

export function AdminOrdersAndLogsPage() {
  const { data: orders } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: async () => (await api.get('/admin/orders')).data.data,
  });
  const { data: logs } = useQuery({
    queryKey: ['admin-logs'],
    queryFn: async () => (await api.get('/admin/audit-logs')).data.data,
  });
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-ink flex items-center gap-2"><Package className="w-5 h-5 text-accent" /> Platform Orders</h2>
        {(orders || []).map((o: any) => (
          <div key={o._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card flex items-center justify-between text-xs">
            <div>
              <p className="font-mono font-bold text-ink">{o.orderNumber}</p>
              <p className="text-slate-500">{o.userId?.name} • {o.paymentMethod.toUpperCase()}</p>
            </div>
            <div className="text-right">
              <Badge variant="teal">{o.status}</Badge>
              <p className="font-mono font-extrabold text-ink mt-1">{formatINR(o.totalAmount)}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="lg:col-span-5 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-ink">Audit Trail</h2>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card space-y-2.5 max-h-[500px] overflow-y-auto text-xs">
          {(logs || []).map((l: any) => (
            <div key={l._id} className="border-b border-slate-100 pb-2 last:border-0">
              <p className="font-mono font-bold text-indigo-700">{l.action}</p>
              <p className="text-slate-500">{l.actorName} ({l.actorRole}) • {l.entityType}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
