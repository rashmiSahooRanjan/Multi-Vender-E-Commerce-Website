import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Sparkles, Store, Truck, User } from 'lucide-react';
import { ADMIN_ROLES } from '@mosaicmarket/shared';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore, useCartCountStore, useToastStore } from '../stores';
import { Button, cn } from '../components/ui/Primitives';
import { MosaicLogo } from '../components/Layout';

interface DemoAccount {
  role: string;
  label: string;
  email: string;
  password: string;
}

export function AuthPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const refreshCartCount = useCartCountStore((s) => s.refreshCartCount);
  const pushToast = useToastStore((s) => s.push);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<'customer' | 'seller' | 'delivery_partner' | 'super_admin'>('customer');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    businessName: '',
    city: 'Bhubaneswar',
    vehicleNumber: '',
    licenseNumber: '',
    adminSetupCode: '',
  });

  useEffect(() => {
    api
      .get('/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.data?.data || []))
      .catch(() => {});
  }, []);

  const redirectByRole = (userRole: string) => {
    if (ADMIN_ROLES.includes(userRole as never)) navigate('/admin/dashboard');
    else if (userRole === 'seller') navigate('/seller/dashboard');
    else if (userRole === 'delivery_partner') navigate('/delivery/dashboard');
    else navigate('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.post('/auth/login', { email: form.email.trim(), password: form.password });
        qc.clear();
        setSession(res.data.data.user, res.data.data.accessToken);
        await refreshCartCount();
        pushToast(`Welcome back, ${res.data.data.user.name.split(' ')[0]}!`);
        redirectByRole(res.data.data.user.role);
      } else {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || undefined,
          role,
          ...(role === 'seller'
            ? {
                businessName: form.businessName.trim() || undefined,
                city: form.city.trim() || undefined,
              }
            : {}),
          ...(role === 'delivery_partner'
            ? {
                vehicleNumber: form.vehicleNumber.trim() || undefined,
                licenseNumber: form.licenseNumber.trim() || undefined,
                city: form.city.trim() || undefined,
              }
            : {}),
          ...(role === 'super_admin' ? { adminSetupCode: form.adminSetupCode.trim() } : {}),
        };
        const res = await api.post('/auth/register', payload);
        qc.clear();
        setSession(res.data.data.user, res.data.data.accessToken);
        pushToast(res.data.message || 'Account created!');
        redirectByRole(res.data.data.user.role);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setErrorMsg(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (acc: DemoAccount) => {
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email: acc.email, password: acc.password });
      qc.clear();
      setSession(res.data.data.user, res.data.data.accessToken);
      await refreshCartCount();
      pushToast(`Signed in as ${acc.label}`);
      redirectByRole(res.data.data.user.role);
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setErrorMsg(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] max-w-6xl mx-auto px-4 py-8 md:py-12">
      <div className="rounded-[32px] overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 border border-stone-200/80 bg-white">
        {/* Left Dark Luxury Brand Showcase */}
        <div className="lg:col-span-5 obsidian-aurora text-white p-7 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <MosaicLogo dark />
            <h1 className="font-display text-3xl sm:text-4xl font-black leading-[1.08]">
              One platform.
              <br />
              <span className="text-gradient-ai">Four role portals.</span>
            </h1>
            <p className="text-sm text-stone-300 leading-relaxed">
              Shop smarter as a Customer, manage products & returns as a Seller, complete OTP-verified deliveries as a Partner, or run everything as Super Admin.
            </p>
          </div>

          {demoAccounts.length > 0 && (
            <div className="rounded-2xl glass-dark p-4 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Quick Demo Access
              </p>
              <div className="grid grid-cols-2 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    disabled={loading}
                    onClick={() => handleDemoLogin(acc)}
                    className="text-left rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 px-3 py-2.5 transition"
                  >
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      {acc.role === 'super_admin' && <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />}
                      {acc.role === 'seller' && <Store className="w-3.5 h-3.5 text-emerald-300" />}
                      {acc.role === 'delivery_partner' && <Truck className="w-3.5 h-3.5 text-indigo-300" />}
                      {acc.role === 'customer' && <User className="w-3.5 h-3.5 text-stone-200" />}
                      <span className="truncate">{acc.label}</span>
                    </div>
                    <p className="text-[10px] text-stone-400 truncate mt-0.5">{acc.email}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Crisp Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10">
          <div className="flex gap-1.5 p-1 rounded-full bg-stone-100 mb-6">
            <button
              onClick={() => setMode('login')}
              className={cn(
                'flex-1 py-2.5 text-sm font-bold rounded-full transition-all',
                mode === 'login' ? 'bg-obsidian text-white shadow-sm' : 'text-stone-500 hover:text-obsidian'
              )}
            >
              Sign in
            </button>
            <button
              onClick={() => setMode('register')}
              className={cn(
                'flex-1 py-2.5 text-sm font-bold rounded-full transition-all',
                mode === 'register' ? 'bg-obsidian text-white shadow-sm' : 'text-stone-500 hover:text-obsidian'
              )}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                {errorMsg}
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2 block">Join as</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'customer', label: 'Customer', icon: User },
                      { id: 'seller', label: 'Seller', icon: Store },
                      { id: 'delivery_partner', label: 'Delivery', icon: Truck },
                      { id: 'super_admin', label: 'Admin', icon: ShieldCheck },
                    ].map((r) => (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => setRole(r.id as typeof role)}
                        className={cn(
                          'flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-xs font-bold transition-all',
                          role === r.id
                            ? 'border-obsidian bg-obsidian text-white shadow-md'
                            : 'border-stone-200 bg-canvas text-stone-600 hover:border-stone-400'
                        )}
                      >
                        <r.icon className="w-4 h-4" /> {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-stone-600 mb-1 block">Full Name</label>
                    <input
                      required
                      autoComplete="name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full h-11 px-4 rounded-2xl border border-stone-200 bg-canvas/50 text-sm focus:outline-none focus:bg-white focus:border-emerald-600 transition"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-600 mb-1 block">Phone</label>
                    <input
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full h-11 px-4 rounded-2xl border border-stone-200 bg-canvas/50 text-sm focus:outline-none focus:bg-white focus:border-emerald-600 transition"
                    />
                  </div>
                </div>

                {role === 'seller' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-stone-600 mb-1 block">Business / Store Name</label>
                      <input
                        required
                        value={form.businessName}
                        onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                        className="w-full h-11 px-4 rounded-2xl border border-stone-200 bg-canvas/50 text-sm focus:outline-none focus:bg-white focus:border-emerald-600 transition"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-600 mb-1 block">City</label>
                      <input
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        className="w-full h-11 px-4 rounded-2xl border border-stone-200 bg-canvas/50 text-sm focus:outline-none focus:bg-white focus:border-emerald-600 transition"
                      />
                    </div>
                  </div>
                )}

                {role === 'delivery_partner' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-stone-600 mb-1 block">Vehicle Number</label>
                      <input
                        required
                        placeholder="OD-02-AB-1234"
                        value={form.vehicleNumber}
                        onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                        className="w-full h-11 px-4 rounded-2xl border border-stone-200 bg-canvas/50 text-sm focus:outline-none focus:bg-white focus:border-emerald-600 transition"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-600 mb-1 block">License Number</label>
                      <input
                        required
                        value={form.licenseNumber}
                        onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                        className="w-full h-11 px-4 rounded-2xl border border-stone-200 bg-canvas/50 text-sm focus:outline-none focus:bg-white focus:border-emerald-600 transition"
                      />
                    </div>
                  </div>
                )}

                {role === 'super_admin' && (
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-1.5">
                    <label className="text-xs font-bold text-indigo-900 block">Super Admin Setup Code</label>
                    <input
                      required
                      type="password"
                      autoComplete="off"
                      placeholder="Enter ADMIN_SETUP_CODE"
                      value={form.adminSetupCode}
                      onChange={(e) => setForm({ ...form, adminSetupCode: e.target.value })}
                      className="w-full h-10 px-3.5 rounded-xl border border-indigo-200 bg-white text-sm font-mono focus:outline-none focus:border-indigo-500"
                    />
                    <p className="text-[11px] text-indigo-700">
                      Controls all live platform data. Dev default: <code className="font-mono font-bold">MOSAIC-ADMIN-2026</code>
                    </p>
                  </div>
                )}
              </>
            )}

            <div>
              <label className="text-xs font-semibold text-stone-600 mb-1 block">Email Address</label>
              <input
                required
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className="w-full h-11 px-4 rounded-2xl border border-stone-200 bg-canvas/50 text-sm focus:outline-none focus:bg-white focus:border-emerald-600 transition"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-600 mb-1 block">
                Password {mode === 'register' && <span className="font-normal text-stone-400">(min 6 characters)</span>}
              </label>
              <input
                required
                minLength={mode === 'register' ? 6 : 1}
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full h-11 px-4 rounded-2xl border border-stone-200 bg-canvas/50 text-sm focus:outline-none focus:bg-white focus:border-emerald-600 transition"
              />
            </div>

            <Button type="submit" loading={loading} variant="primary" size="lg" className="w-full mt-2">
              {mode === 'login' ? 'Sign in to SahooMart' : 'Create Account'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
