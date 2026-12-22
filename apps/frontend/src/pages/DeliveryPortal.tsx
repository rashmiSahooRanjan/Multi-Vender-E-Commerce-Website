import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MapPin, Navigation, Power, Star, Truck, Wallet } from 'lucide-react';
import { formatINR, DELIVERY_STATUS_LABELS, type DeliveryStatus } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useToastStore } from '../stores';
import { Badge, Button, StatCard } from '../components/ui/Primitives';

export function DeliveryDashboardPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [otpMap, setOtpMap] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['delivery-dashboard'],
    queryFn: async () => (await api.get('/delivery/dashboard')).data.data,
    refetchInterval: 5000, // Keep live multi-partner acceptance state synced
  });

  if (isLoading) return <div className="py-12 text-sm text-slate-500">Loading delivery partner app...</div>;
  if (!data) return <div className="py-12 text-sm text-slate-500">Sign in as a Delivery Partner to access jobs.</div>;

  const toggleOnline = async () => {
    try {
      await api.patch('/delivery/availability', { isOnline: !data.profile.isOnline });
      qc.invalidateQueries({ queryKey: ['delivery-dashboard'] });
      pushToast(data.profile.isOnline ? 'You are now Offline' : 'You are now Online & ready for jobs');
    } catch (err) {
      qc.invalidateQueries({ queryKey: ['delivery-dashboard'] });
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  const act = async (url: string, body?: unknown, successMsg = 'Updated!') => {
    try {
      await api.post(url, body);
      qc.invalidateQueries({ queryKey: ['delivery-dashboard'] });
      pushToast(successMsg);
    } catch (err) {
      qc.invalidateQueries({ queryKey: ['delivery-dashboard'] });
      pushToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Switcher */}
      <div className="rounded-[28px] obsidian-aurora text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-2xl">
        <div>
          <p className="text-xs text-teal-100 uppercase font-semibold">Partner Vehicle • {data.profile.vehicleNumber}</p>
          <h2 className="font-display text-2xl font-extrabold mt-0.5">{data.profile.city} Delivery Zone</h2>
          <p className="text-xs text-teal-100 mt-1">Status: {data.profile.isOnline ? 'Accepting live assignments' : 'Offline — location sharing paused'}</p>
        </div>
        <Button onClick={toggleOnline} variant={data.profile.isOnline ? 'primary' : 'outline'} className={!data.profile.isOnline ? 'text-ink bg-white' : ''}>
          <Power className="w-4 h-4" /> {data.profile.isOnline ? 'Go Offline' : 'Go Online'}
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Deliveries" value={data.stats.activeCount} icon={<Truck className="w-5 h-5" />} tone="teal" />
        <StatCard label="Completed" value={data.stats.completedCount} icon={<CheckCircle2 className="w-5 h-5" />} tone="indigo" />
        <StatCard label="Total Earnings" value={formatINR(data.stats.totalEarnings)} icon={<Wallet className="w-5 h-5" />} tone="amber" />
        <StatCard label="Partner Rating" value={`${data.stats.rating}★`} icon={<Star className="w-5 h-5" />} tone="neutral" />
      </div>

      {/* Jobs List (Mobile-First Cards) */}
      <div className="space-y-4">
        <h3 className="font-display text-lg font-extrabold text-ink">Delivery Tasks ({data.tasks?.length || 0})</h3>
        {(data.tasks || []).map((t: any) => (
          <div key={t._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-mono font-bold text-ink text-sm">{t.taskNumber} <span className="text-slate-400">({t.orderNumber})</span></p>
                  {t.taskType === 'return_pickup' ? (
                    <Badge variant="amber">Return Pickup</Badge>
                  ) : (
                    <Badge variant="neutral">Delivery</Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{t.distanceKm} km • ETA ~{t.estimatedEtaMinutes} min • Fee {formatINR(t.deliveryFeeEarned)}</p>
              </div>
              <Badge variant={t.status === 'delivered' ? 'emerald' : t.status === 'failed' || t.status === 'cancelled' ? 'rose' : 'teal'}>
                {t.status === 'cancelled' ? 'Cancelled by Customer' : DELIVERY_STATUS_LABELS[t.status as DeliveryStatus] || t.status}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-canvas border border-slate-100">
                <p className="font-bold text-slate-500 uppercase text-[10px] mb-1">
                  {t.taskType === 'return_pickup' ? 'Pickup From (Customer)' : 'Pickup From (Seller)'}
                </p>
                <p className="font-semibold text-ink">{t.taskType === 'return_pickup' ? t.pickupAddress?.line1 : t.storeName}</p>
                <p className="text-slate-500 flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3" /> {t.pickupAddress?.city} - {t.pickupAddress?.pincode}</p>
              </div>
              <div className="p-3 rounded-xl bg-canvas border border-slate-100">
                <p className="font-bold text-slate-500 uppercase text-[10px] mb-1">
                  {t.taskType === 'return_pickup' ? 'Return Handover To (Seller)' : 'Drop To (Customer)'}
                </p>
                <p className="font-semibold text-ink">{t.dropAddress?.fullName}</p>
                <p className="text-slate-500 flex items-center gap-1 mt-0.5"><Navigation className="w-3 h-3" /> {t.dropAddress?.line1}, {t.dropAddress?.pincode}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              {t.status === 'cancelled' ? (
                <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 border border-rose-200 px-3.5 py-1.5 text-xs font-bold text-rose-700">
                  Order cancelled by customer — assignment closed
                  {t.failureReason ? ` (${t.failureReason})` : ''}
                </div>
              ) : t.isAcceptedByOther ? (
                <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 border border-indigo-200 px-3.5 py-1.5 text-xs font-bold text-indigo-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                  Accepted by {t.acceptedByName || 'another delivery partner'}
                </div>
              ) : (
                <>
                  {t.status === 'assigned' && (
                    <Button size="sm" variant="secondary" onClick={() => act(`/delivery/tasks/${t._id}/accept`, {}, t.taskType === 'return_pickup' ? 'Return pickup accepted!' : 'Job accepted!')}>
                      {t.taskType === 'return_pickup' ? 'Accept Return Pickup' : 'Accept Assignment'}
                    </Button>
                  )}

                  {t.taskType === 'return_pickup' ? (
                    <>
                      {t.status === 'accepted' && t.isAcceptedByMe && (
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                          <input
                            placeholder="Customer Return OTP"
                            value={otpMap[t._id] || ''}
                            onChange={(e) => setOtpMap({ ...otpMap, [t._id]: e.target.value })}
                            className="h-9 px-3 rounded-xl border border-amber-300 text-xs font-mono w-44"
                          />
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => act(`/delivery/tasks/${t._id}/pickup-return`, { otp: otpMap[t._id] || '' }, 'Return picked up from customer!')}
                          >
                            Verify OTP & Pick Up Return
                          </Button>
                        </div>
                      )}
                      {['picked_up', 'in_transit'].includes(t.status) && t.isAcceptedByMe && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => act(`/delivery/tasks/${t._id}/deliver-to-seller`, {}, 'Handed over to seller! Seller can now issue refund.')}
                        >
                          Confirm Handover to Seller
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      {t.status === 'accepted' && t.isAcceptedByMe && (
                        <Button size="sm" variant="primary" onClick={() => act(`/delivery/tasks/${t._id}/pickup`, {}, 'Package picked up!')}>
                          Confirm Pickup & Start Trip
                        </Button>
                      )}
                      {['picked_up', 'in_transit'].includes(t.status) && t.isAcceptedByMe && (
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                          <input
                            placeholder="Customer OTP (e.g. 482910)"
                            value={otpMap[t._id] || ''}
                            onChange={(e) => setOtpMap({ ...otpMap, [t._id]: e.target.value })}
                            className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-mono w-44"
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => act(`/delivery/tasks/${t._id}/complete`, { otp: otpMap[t._id] || '' }, 'Delivery verified & completed!')}
                          >
                            Verify OTP & Complete
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
              {t.isCod && <Badge variant="amber">Collect COD {formatINR(t.codAmount)}</Badge>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
