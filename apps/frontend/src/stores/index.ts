import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserRole } from '@mosaicmarket/shared';
import { api } from '../lib/api';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  isDemo?: boolean;
  avatar?: string;
  loyaltyPoints?: number;
  loyaltyTier?: string;
  referralCode?: string;
  sellerApprovalStatus?: string;
  deliveryApprovalStatus?: string;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  setSession: (user: AuthUser, token: string) => void;
  updateUser: (patch: Partial<AuthUser>) => void;
  clearSession: () => void;
  fetchMe: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      loading: false,
      setSession: (user, token) => {
        localStorage.setItem('mm_access_token', token);
        set({ user, token });
      },
      updateUser: (patch) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...patch } : null,
        })),
      clearSession: () => {
        localStorage.removeItem('mm_access_token');
        set({ user: null, token: null });
      },
      fetchMe: async () => {
        try {
          set({ loading: true });
          const res = await api.get('/auth/me');
          const d = res.data.data;
          set({
            user: {
              id: d.id,
              name: d.name,
              email: d.email,
              phone: d.phone,
              role: d.role,
              avatar: d.avatar,
              isDemo: Boolean(d.isDemo),
              loyaltyPoints: d.loyaltyPoints,
              loyaltyTier: d.loyaltyTier,
              referralCode: d.referralCode,
              sellerApprovalStatus: d.sellerProfile?.approvalStatus,
              deliveryApprovalStatus: d.deliveryProfile?.approvalStatus,
            },
          });
        } catch {
          // silently ignore unauthenticated
        } finally {
          set({ loading: false });
        }
      },
      logout: async () => {
        try {
          await api.post('/auth/logout');
        } catch {
          // ignore
        }
        localStorage.removeItem('mm_access_token');
        set({ user: null, token: null });
      },
    }),
    {
      name: 'mosaicmarket-auth',
      partialize: (state) => ({ user: state.user, token: state.token }),
    }
  )
);

interface CartSummaryState {
  itemCount: number;
  setItemCount: (count: number) => void;
  refreshCartCount: () => Promise<void>;
}

export const useCartCountStore = create<CartSummaryState>((set) => ({
  itemCount: 0,
  setItemCount: (count) => set({ itemCount: count }),
  refreshCartCount: async () => {
    try {
      const res = await api.get('/cart');
      set({ itemCount: res.data?.data?.summary?.itemCount || 0 });
    } catch {
      set({ itemCount: 0 });
    }
  },
}));

export interface CompareProductRef {
  _id: string;
  title: string;
  image?: string;
  price: number;
}

interface CompareState {
  items: CompareProductRef[];
  toggle: (item: CompareProductRef) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useCompareStore = create<CompareState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (item) => {
        const current = get().items;
        if (current.some((i) => i._id === item._id)) {
          set({ items: current.filter((i) => i._id !== item._id) });
        } else if (current.length < 4) {
          set({ items: [...current, item] });
        }
      },
      remove: (id) => set({ items: get().items.filter((i) => i._id !== id) }),
      clear: () => set({ items: [] }),
    }),
    { name: 'mosaicmarket-compare' }
  )
);

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ToastState {
  toasts: ToastItem[];
  push: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (text, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { id, type, text }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3400);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
