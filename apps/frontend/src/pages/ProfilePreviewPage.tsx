import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  Check,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore, useToastStore } from '../stores';
import { Badge, Button } from '../components/ui/Primitives';

const ROLE_LABELS: Record<string, string> = {
  customer: 'Customer',
  seller: 'Seller',
  delivery_partner: 'Delivery Partner',
  super_admin: 'Super Admin',
  product_moderator: 'Product Moderator',
  customer_support: 'Customer Support',
  finance_manager: 'Finance Manager',
  operations_manager: 'Operations Manager',
};

export function ProfilePreviewPage({ backTo }: { backTo?: string }) {
  const qc = useQueryClient();
  const { user, updateUser } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const { data: me, isLoading } = useQuery({
    queryKey: ['me', user?.id],
    queryFn: async () => (await api.get('/auth/me')).data.data,
    enabled: Boolean(user),
  });

  const [form, setForm] = useState({
    name: '',
    phone: '',
    avatar: '',
    line1: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
  });

  useEffect(() => {
    if (!me) return;
    const defaultAddr =
      me.addresses?.find((a: any) => a.isDefaultShipping) ||
      me.addresses?.[0] ||
      me.sellerProfile?.businessAddress ||
      {};
    setForm({
      name: me.name || '',
      phone: me.phone || me.sellerProfile?.contactPhone || '',
      avatar: me.avatar || '',
      line1: defaultAddr.line1 || '',
      city: defaultAddr.city || me.deliveryProfile?.city || '',
      state: defaultAddr.state || '',
      pincode: defaultAddr.pincode || '',
      landmark: defaultAddr.landmark || '',
    });
  }, [me]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-slate-600 mb-4">Please sign in to view your Profile Preview.</p>
        <Link to="/auth">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return <div className="max-w-3xl mx-auto px-4 py-12 text-sm text-slate-500">Loading profile preview...</div>;
  }

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    setUploadingPhoto(true);
    try {
      const res = await api.post('/auth/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.avatar;
      setForm((prev) => ({ ...prev, avatar: url }));
      updateUser({ avatar: url });
      qc.invalidateQueries({ queryKey: ['me'] });
      pushToast('Profile photo updated!');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/auth/profile', {
        name: form.name.trim(),
        phone: form.phone.trim(),
        avatar: form.avatar,
        address: {
          line1: form.line1.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          landmark: form.landmark.trim(),
        },
      });
      const updated = res.data.data;
      updateUser({
        name: updated.name,
        phone: updated.phone,
        avatar: updated.avatar,
      });
      await qc.invalidateQueries({ queryKey: ['me'] });
      setIsEditing(false);
      pushToast('Profile saved! Checkout will auto-fill these details.');
    } catch (err) {
      pushToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const initials = (form.name || me?.name || user.name || 'U')
    .split(/\s+/)
    .map((s: string) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const fullAddress = [form.line1, form.city, form.state, form.pincode].filter(Boolean).join(', ');

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {backTo && (
            <Link to={backTo} className="text-xs font-semibold text-accent hover:underline mb-1 inline-block">
              ← Back to Profile
            </Link>
          )}
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-ink">Profile Preview</h1>
          <p className="text-xs text-slate-500">
            All your account & delivery details in one place. Email ID is locked for security.
          </p>
        </div>

        {!isEditing ? (
          <Button onClick={() => setIsEditing(true)} variant="primary" size="sm">
            <Pencil className="w-3.5 h-3.5" /> Edit Profile
          </Button>
        ) : (
          <Button onClick={() => setIsEditing(false)} variant="outline" size="sm">
            <X className="w-3.5 h-3.5" /> Cancel
          </Button>
        )}
      </div>

      {/* Main Card */}
      <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-card">
        {/* Top Banner + Photo */}
        <div className="obsidian-aurora p-6 md:p-8 flex flex-col sm:flex-row items-center gap-5 text-white">
          <div className="relative shrink-0">
            {form.avatar ? (
              <img
                src={form.avatar}
                alt={form.name}
                className="w-24 h-24 rounded-full object-cover border-4 border-white/80 shadow-lg bg-white"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-white/20 backdrop-blur border-4 border-white/60 flex items-center justify-center text-3xl font-extrabold">
                {initials}
              </div>
            )}

            <label
              title="Upload profile photo"
              className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-white text-ink shadow-md hover:bg-teal-50 flex items-center justify-center cursor-pointer transition"
            >
              {uploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin text-accent" /> : <Camera className="w-4 h-4" />}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={uploadingPhoto}
                onChange={(e) => {
                  handlePhotoUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>

          <div className="text-center sm:text-left">
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 mb-2">
              <Badge variant="teal" className="bg-white/20 text-white border-white/30">
                <ShieldCheck className="w-3 h-3" /> {ROLE_LABELS[me?.role || user.role] || user.role}
              </Badge>
              <Badge variant={me?.isDemo || user.isDemo ? 'amber' : 'emerald'} className="bg-white/90">
                {me?.isDemo || user.isDemo ? 'Demo Account' : 'Live Original Account'}
              </Badge>
            </div>
            <h2 className="font-display text-2xl font-extrabold">{form.name || me?.name}</h2>
            <p className="text-sm text-teal-50/90 mt-0.5">{me?.email || user.email}</p>
          </div>
        </div>

        {/* Details / Edit Form */}
        {!isEditing ? (
          <div className="p-6 md:p-8 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
            <div className="rounded-2xl border border-slate-100 bg-canvas p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-accent" /> Full Name
              </p>
              <p className="font-bold text-ink mt-1">{form.name || 'Not added yet'}</p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/90 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-500" /> Email ID <Lock className="w-3 h-3 text-slate-400" />
              </p>
              <p className="font-bold text-slate-700 mt-1 break-all">{me?.email || user.email}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Read-only (cannot be changed)</p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-canvas p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-accent" /> Phone Number
              </p>
              <p className="font-bold font-mono text-ink mt-1">{form.phone || 'Not added yet'}</p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-canvas p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-accent" /> PIN Code
              </p>
              <p className="font-bold font-mono text-ink mt-1">{form.pincode || 'Not added yet'}</p>
            </div>

            <div className="sm:col-span-2 rounded-2xl border border-slate-100 bg-canvas p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-accent" /> Complete Address
              </p>
              <p className="font-semibold text-ink mt-1">
                {fullAddress || 'No address saved yet. Click Edit Profile to add your address for automatic checkout fill.'}
              </p>
              {form.landmark && <p className="text-xs text-slate-500 mt-1">Landmark: {form.landmark}</p>}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="p-6 md:p-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Full Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  Email ID <Lock className="w-3 h-3 text-slate-400" />
                </label>
                <input
                  disabled
                  readOnly
                  value={me?.email || user.email}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm cursor-not-allowed"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">Email ID cannot be modified.</p>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Phone Number</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="10-digit mobile number"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">PIN Code</label>
                <input
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  placeholder="e.g. 751007"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-accent"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Street Address</label>
                <input
                  value={form.line1}
                  onChange={(e) => setForm({ ...form, line1: e.target.value })}
                  placeholder="House / Flat / Plot / Street"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">City</label>
                <input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="City"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">State</label>
                <input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="State"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Landmark (optional)</label>
                <input
                  value={form.landmark}
                  onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                  placeholder="Near park, temple, etc."
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary" loading={saving}>
                <Check className="w-4 h-4" /> Save Changes
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
