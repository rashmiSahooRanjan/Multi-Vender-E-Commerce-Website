import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Compass,
  Gift,
  Heart,
  Home,
  LayoutDashboard,
  LogOut,
  Mic,
  Package,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  User,
  Users,
  X,
} from 'lucide-react';
import { ADMIN_ROLES } from '@mosaicmarket/shared';
import { useAuthStore, useCartCountStore, useCompareStore, useToastStore } from '../stores';
import { api } from '../lib/api';
import { cn, ToastContainer } from './ui/Primitives';

export function MosaicLogo({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 group shrink-0">
      <div
        className={cn(
          'w-9 h-9 rounded-xl flex items-center justify-center shadow-md relative overflow-hidden transition-transform duration-200 group-hover:scale-105',
          dark ? 'bg-white text-obsidian' : 'bg-obsidian text-white'
        )}
      >
        <span className="font-display font-black text-lg leading-none tracking-tighter">S</span>
        <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400" />
      </div>
      {!compact && (
        <div className="leading-none">
          <div
            className={cn(
              'font-display font-extrabold text-[18px] tracking-tight',
              dark ? 'text-white' : 'text-obsidian'
            )}
          >
            Sahoo<span className={dark ? 'text-emerald-400' : 'text-emerald-600'}>Mart</span>
            <span
              className={cn(
                'ml-1.5 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider align-middle',
                dark
                  ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
                  : 'bg-obsidian text-emerald-300'
              )}
            >
              AI
            </span>
          </div>
          <p className={cn('text-[10px] font-medium hidden sm:block mt-0.5', dark ? 'text-stone-400' : 'text-stone-500')}>
            Shop for outcomes
          </p>
        </div>
      )}
    </Link>
  );
}

const TICKER_ITEMS = [
  '✦ Free express delivery above ₹999',
  '✦ 3D Virtual Try-On on every product page',
  '✦ AI Mission Studio builds full budget bundles',
  '✦ Trust Lens verified review aspect scoring',
  '✦ OTP-verified pickup & instant seller refunds',
];

export function MainLayout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { itemCount, refreshCartCount } = useCartCountStore();
  const compareCount = useCompareStore((s) => s.items.length);
  const pushToast = useToastStore((s) => s.push);

  const [query, setQuery] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [listening, setListening] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    if (user) {
      refreshCartCount();
      api
        .get('/notifications')
        .then((res) => setUnreadCount(res.data?.data?.unreadCount || 0))
        .catch(() => {});
    }
  }, [user, refreshCartCount, location.pathname]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    setMobileSearchOpen(false);
    if (!q) return navigate('/search');
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const handleVoiceSearch = () => {
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition) {
      pushToast('Voice search unavailable in this browser — type your query.', 'info');
      return;
    }
    const rec = new Recognition();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event: { results: { transcript: string }[][] }) => {
      const text = event.results[0][0].transcript;
      setQuery(text);
      setListening(false);
      setMobileSearchOpen(false);
      navigate(`/search?q=${encodeURIComponent(text)}&mode=ai`);
    };
    rec.onerror = () => {
      setListening(false);
      pushToast('Microphone permission denied or unavailable.', 'error');
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const rolePortalLink =
    user && ADMIN_ROLES.includes(user.role)
      ? { to: '/admin/dashboard', label: 'Admin', icon: ShieldCheck }
      : user?.role === 'seller'
      ? { to: '/seller/dashboard', label: 'Seller Hub', icon: Store }
      : user?.role === 'delivery_partner'
      ? { to: '/delivery/dashboard', label: 'Delivery', icon: Truck }
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Sleek Obsidian Ticker Strip */}
      <div className="bg-obsidian text-stone-200 h-8 overflow-hidden flex items-center text-[11px] font-medium tracking-wide border-b border-white/5">
        <div className="flex whitespace-nowrap animate-marquee gap-12 px-4">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
            <span key={i} className="inline-flex items-center gap-2 text-stone-300">
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Floating Glass Header */}
      <header className="sticky top-0 z-40 glass-nav border-b border-stone-200/70">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-3 md:gap-5">
          <MosaicLogo />

          {/* Desktop Intelligent Search Bar */}
          <form onSubmit={handleSearch} className="flex-1 max-w-xl relative hidden md:flex items-center">
            <Search className="w-4 h-4 text-stone-400 absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Ask AI or search ("hostel kit under ₹8,000")...'
              className="w-full h-10 pl-11 pr-24 rounded-full bg-white border border-stone-200/90 text-sm text-ink placeholder:text-stone-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition"
            />
            <div className="absolute right-1.5 flex items-center gap-1">
              <button
                type="button"
                onClick={handleVoiceSearch}
                title="Voice shopping search"
                className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center transition',
                  listening ? 'bg-rose-100 text-rose-600 animate-pulse' : 'text-stone-500 hover:bg-stone-100'
                )}
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
              <button
                type="submit"
                className="h-7 px-3.5 rounded-full bg-obsidian text-white text-xs font-bold hover:bg-emerald-600 transition"
              >
                Go
              </button>
            </div>
          </form>

          {/* Right Action Cluster */}
          <nav className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Toggle search"
              className="md:hidden w-9 h-9 rounded-full bg-white border border-stone-200 text-stone-700 flex items-center justify-center"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            <Link
              to="/ai-studio"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> AI Studio
            </Link>

            {rolePortalLink && (
              <Link
                to={rolePortalLink.to}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
              >
                <rolePortalLink.icon className="w-3.5 h-3.5" />
                <span>{rolePortalLink.label}</span>
              </Link>
            )}

            <Link
              to="/compare"
              title="AI Comparison"
              className="relative w-9 h-9 rounded-full text-stone-700 hover:bg-stone-200/70 transition hidden sm:flex items-center justify-center"
            >
              <Scale className="w-4 h-4" />
              {compareCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {compareCount}
                </span>
              )}
            </Link>

            <Link
              to="/wishlist"
              title="Wishlist"
              className="w-9 h-9 rounded-full text-stone-700 hover:bg-stone-200/70 transition hidden lg:flex items-center justify-center"
            >
              <Heart className="w-4 h-4" />
            </Link>

            {user && (
              <Link
                to="/notifications"
                title="Notifications"
                className="relative w-9 h-9 rounded-full text-stone-700 hover:bg-stone-200/70 transition flex items-center justify-center"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-canvas" />}
              </Link>
            )}

            <Link
              to="/cart"
              title="Shopping Bag"
              className="relative inline-flex items-center gap-1.5 rounded-full bg-obsidian text-white px-3.5 py-2 text-xs font-bold hover:bg-emerald-600 transition shadow-sm"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Bag</span>
              {itemCount > 0 && (
                <span className="rounded-full bg-emerald-400 text-obsidian px-1.5 text-[10px] font-black leading-4">
                  {itemCount}
                </span>
              )}
            </Link>

            {user ? (
              <div className="flex items-center gap-1">
                <Link
                  to="/profile"
                  className="hidden sm:inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white pl-1 pr-3 py-1 text-xs font-bold text-ink hover:border-obsidian transition"
                >
                  {user.avatar ? (
                    <img src={user.avatar} alt="" className="w-6 h-6 rounded-full object-cover" />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-obsidian text-emerald-300 flex items-center justify-center text-[10px] font-extrabold">
                      {user.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="max-w-[78px] truncate">{user.name.split(' ')[0]}</span>
                </Link>
                <button
                  onClick={() => {
                    logout();
                    qc.clear();
                    navigate('/');
                  }}
                  title="Sign out"
                  className="w-9 h-9 rounded-full text-stone-500 hover:text-rose-600 hover:bg-rose-50 transition hidden sm:flex items-center justify-center"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center rounded-full border border-obsidian bg-white px-4 py-1.5 text-xs font-bold text-obsidian hover:bg-obsidian hover:text-white transition"
              >
                Sign in
              </Link>
            )}
          </nav>
        </div>

        {/* Mobile Expandable Search */}
        {mobileSearchOpen && (
          <form onSubmit={handleSearch} className="md:hidden px-4 pb-3 flex gap-2 animate-fade-up">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products or outcomes..."
                className="w-full h-10 pl-10 pr-10 rounded-full bg-white border border-stone-300 text-sm focus:outline-none focus:border-emerald-600"
              />
              <button
                type="button"
                onClick={handleVoiceSearch}
                className={cn(
                  'absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center',
                  listening ? 'text-rose-600 bg-rose-50' : 'text-stone-500'
                )}
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>
            <button type="submit" className="h-10 px-4 rounded-full bg-obsidian text-white text-xs font-bold">
              Go
            </button>
          </form>
        )}

        {/* Clean Single-Line Secondary Rail (Desktop) */}
        <div className="border-t border-stone-200/60 bg-white/60 hidden md:block">
          <div className="max-w-7xl mx-auto px-4 h-10 flex items-center gap-6 text-[12px] font-semibold text-stone-600 overflow-x-auto no-scrollbar">
            <Link to="/search" className="hover:text-obsidian whitespace-nowrap inline-flex items-center gap-1.5 transition">
              <Compass className="w-3.5 h-3.5 text-emerald-600" /> Explore
            </Link>
            <Link to="/ai-studio" className="hover:text-indigo-700 whitespace-nowrap inline-flex items-center gap-1.5 transition">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" /> Mission Planner
            </Link>
            <Link to="/ai-assistant" className="hover:text-obsidian whitespace-nowrap transition">AI Assistant</Link>
            <Link to="/gift-finder" className="hover:text-obsidian whitespace-nowrap inline-flex items-center gap-1.5 transition">
              <Gift className="w-3.5 h-3.5 text-amber-600" /> Gifts
            </Link>
            <Link to="/community" className="hover:text-obsidian whitespace-nowrap inline-flex items-center gap-1.5 transition">
              <Users className="w-3.5 h-3.5 text-emerald-600" /> Rooms & Drops
            </Link>
            <Link to="/stores" className="hover:text-obsidian whitespace-nowrap transition">Local Stores</Link>
            <Link to="/orders" className="hover:text-obsidian whitespace-nowrap transition">Orders</Link>

            <div className="ml-auto flex items-center gap-3 text-[11px]">
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 font-bold border',
                  user && !user.isDemo
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-stone-100 text-stone-600 border-stone-200'
                )}
              >
                {user ? (user.isDemo ? '● Demo Data' : '● Live Original') : '● Demo Preview'}
              </span>
              <Link to="/seller/dashboard" className="hover:text-emerald-700 font-bold whitespace-nowrap">Seller</Link>
              <Link to="/delivery/dashboard" className="hover:text-emerald-700 font-bold whitespace-nowrap">Delivery</Link>
              <Link to="/admin/dashboard" className="hover:text-emerald-700 font-bold whitespace-nowrap">Admin</Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 md:pb-14">
        <Outlet />
      </main>

      {/* Luxury Dark Obsidian Footer */}
      <footer className="bg-obsidian text-stone-300 hidden md:block">
        <div className="max-w-7xl mx-auto px-4 py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <MosaicLogo dark />
            <p className="text-sm text-stone-400 leading-relaxed max-w-sm">
              Next-generation AI multi-vendor marketplace. Build complete outcome bundles, preview products in 3D before buying, and support independent creators.
            </p>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              All 4 portals operational • Real MongoDB + AI Engines
            </div>
          </div>

          <div className="md:col-span-2">
            <h4 className="font-display font-bold text-white text-sm mb-4">AI Studio</h4>
            <ul className="space-y-2.5 text-stone-400 text-xs">
              <li><Link to="/ai-studio" className="hover:text-emerald-400 transition">Mission Planner</Link></li>
              <li><Link to="/ai-assistant" className="hover:text-emerald-400 transition">AI Assistant</Link></li>
              <li><Link to="/compare" className="hover:text-emerald-400 transition">AI Comparison</Link></li>
              <li><Link to="/gift-finder" className="hover:text-emerald-400 transition">Gift Intelligence</Link></li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="font-display font-bold text-white text-sm mb-4">Portals</h4>
            <ul className="space-y-2.5 text-stone-400 text-xs">
              <li><Link to="/seller/dashboard" className="hover:text-emerald-400 transition">Seller Business Hub</Link></li>
              <li><Link to="/delivery/dashboard" className="hover:text-emerald-400 transition">Delivery Partner App</Link></li>
              <li><Link to="/admin/dashboard" className="hover:text-emerald-400 transition">Admin Control Center</Link></li>
              <li><Link to="/community" className="hover:text-emerald-400 transition">Shopping Rooms & Drops</Link></li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="font-display font-bold text-white text-sm mb-4">Account & Support</h4>
            <ul className="space-y-2.5 text-stone-400 text-xs">
              <li><Link to="/orders" className="hover:text-emerald-400 transition">Track Orders & Returns</Link></li>
              <li><Link to="/profile/preview" className="hover:text-emerald-400 transition">Profile Preview</Link></li>
              <li><Link to="/stores" className="hover:text-emerald-400 transition">Local Store Discovery</Link></li>
              <li><Link to="/support" className="hover:text-emerald-400 transition">Help & Support</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-stone-500">
          © {new Date().getFullYear()} SahooMart AI — Crafted for every device.
        </div>
      </footer>

      {/* Sleek Floating Dark Mobile Bottom Dock */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 rounded-full bg-obsidian/95 backdrop-blur-xl text-stone-400 border border-white/10 shadow-2xl px-2 h-14 flex items-center justify-around">
        {[
          { to: '/', label: 'Home', icon: Home },
          { to: '/search', label: 'Explore', icon: Search },
          { to: '/ai-studio', label: 'AI', icon: Sparkles },
          { to: '/orders', label: 'Orders', icon: Package },
          { to: user ? '/profile' : '/auth', label: user ? 'You' : 'Sign in', icon: User },
        ].map((nav) => {
          const active = location.pathname === nav.to;
          return (
            <Link
              key={nav.to}
              to={nav.to}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full text-[10px] font-bold transition-all',
                active ? 'text-emerald-400 bg-white/10' : 'text-stone-400 hover:text-white'
              )}
            >
              <nav.icon className="w-4 h-4" />
              <span>{nav.label}</span>
            </Link>
          );
        })}
      </nav>

      <ToastContainer />
    </div>
  );
}

export function PortalLayout({
  title,
  subtitle,
  accentLabel,
  links,
}: {
  title: string;
  subtitle: string;
  accentLabel: string;
  links: { to: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}) {
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const qc = useQueryClient();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Sleek Dark Obsidian Sidebar (Desktop) / Compact Bar (Mobile) */}
      <aside className="lg:w-64 bg-obsidian text-white lg:min-h-screen flex flex-col border-b lg:border-b-0 lg:border-r border-white/10">
        <div className="p-4 md:p-5 flex items-center justify-between lg:block border-b border-white/10">
          <MosaicLogo dark />
          <div className="lg:mt-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
              <LayoutDashboard className="w-3 h-3" /> {accentLabel}
            </span>
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar flex-1">
          {links.map((l) => {
            const active = location.pathname === l.to;
            return (
              <Link
                key={l.to}
                to={l.to}
                className={cn(
                  'flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs md:text-sm font-semibold whitespace-nowrap transition-all',
                  active
                    ? 'bg-emerald-500 text-obsidian shadow-md'
                    : 'text-stone-400 hover:bg-white/10 hover:text-white'
                )}
              >
                <l.icon className="w-4 h-4 shrink-0" />
                <span>{l.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-3 p-4 border-t border-white/10">
          <Link to="/" className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition">
            ← Back to Storefront
          </Link>
          {user && (
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <div className="text-xs truncate">
                <p className="font-bold text-white truncate">{user.name}</p>
                <p className="text-stone-400 truncate text-[11px]">{user.email}</p>
              </div>
              <button
                onClick={() => {
                  logout();
                  qc.clear();
                  navigate('/');
                }}
                title="Sign out"
                className="p-2 rounded-lg text-stone-400 hover:text-rose-400 hover:bg-white/10 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Portal Main Area */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-20 glass-nav border-b border-stone-200/80 px-4 md:px-8 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl md:text-2xl font-extrabold font-display text-obsidian truncate">{title}</h1>
            <p className="text-[11px] sm:text-xs text-stone-500 truncate">{subtitle}</p>
          </div>
          <Link
            to="/"
            className="rounded-full bg-obsidian text-white px-4 py-1.5 text-xs font-bold hover:bg-emerald-600 transition shrink-0 lg:hidden"
          >
            Store
          </Link>
        </header>
        <main className="p-4 md:p-8 max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>
      <ToastContainer />
    </div>
  );
}
