import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { useAuthStore, useCartCountStore, useToastStore } from '../stores';

const SCOPE_QUERY_KEYS: Record<string, string[][]> = {
  delivery: [['delivery-dashboard'], ['order'], ['orders'], ['seller-orders'], ['seller-returns'], ['admin-orders'], ['admin-dashboard']],
  orders: [['orders'], ['order'], ['seller-orders'], ['seller-dashboard'], ['seller-finance'], ['seller-returns'], ['delivery-dashboard'], ['admin-orders'], ['admin-dashboard']],
  seller: [['seller-dashboard'], ['seller-products'], ['seller-product-detail'], ['seller-orders'], ['seller-returns'], ['seller-finance'], ['orders'], ['order'], ['admin-sellers'], ['admin-dashboard']],
  products: [['products'], ['product'], ['homepage'], ['seller-products'], ['seller-product-detail'], ['stores'], ['store'], ['admin-dashboard']],
  admin: [['admin-dashboard'], ['admin-customers'], ['admin-sellers'], ['admin-delivery'], ['admin-orders'], ['admin-logs'], ['admin-user-details']],
  auth: [['me'], ['admin-customers'], ['admin-sellers'], ['admin-delivery']],
  notifications: [['notifications']],
  cart: [['cart']],
  wishlist: [['wishlist']],
  community: [['community-rooms'], ['group-buys']],
  support: [['support-tickets']],
};

/**
 * Global real-time Socket.IO listener.
 * Keeps Customer, Seller, Delivery Partner, and Admin views live-synced
 * automatically without requiring manual browser refreshes.
 */
export function RealtimeBridge() {
  const qc = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const pushToast = useToastStore((s) => s.push);
  const refreshCartCount = useCartCountStore((s) => s.refreshCartCount);
  const socketRef = useRef<Socket | null>(null);
  const userIdRef = useRef<string | undefined>(userId);

  useEffect(() => {
    userIdRef.current = userId;
    if (socketRef.current?.connected && userId) {
      socketRef.current.emit('join:user', userId);
    }
  }, [userId]);

  useEffect(() => {
    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    let hasConnectedOnce = false;
    const pendingKeys = new Set<string>();
    let flushTimer: number | null = null;
    let shouldRefreshCart = false;

    const scheduleFlush = () => {
      if (flushTimer !== null) return;
      flushTimer = window.setTimeout(() => {
        flushTimer = null;
        const keys = Array.from(pendingKeys);
        pendingKeys.clear();
        keys.forEach((k) => {
          qc.invalidateQueries({ queryKey: [k] });
        });
        if (shouldRefreshCart) {
          shouldRefreshCart = false;
          if (userIdRef.current) {
            void refreshCartCount();
          }
        }
      }, 80);
    };

    const queueScopes = (scopes: string[]) => {
      for (const scope of scopes) {
        if (scope === 'cart') shouldRefreshCart = true;
        const keys = SCOPE_QUERY_KEYS[scope];
        if (!keys) continue;
        for (const keyArr of keys) {
          pendingKeys.add(keyArr[0]);
        }
      }
      scheduleFlush();
    };

    socket.on('connect', () => {
      if (userIdRef.current) {
        socket.emit('join:user', userIdRef.current);
      }
      // On reconnect after sleep/network drop, sync active views automatically
      if (hasConnectedOnce) {
        qc.invalidateQueries({ refetchType: 'active' });
      }
      hasConnectedOnce = true;
    });

    socket.on('app:sync', (payload: { scopes?: string[] } | undefined) => {
      if (payload?.scopes?.length) {
        queueScopes(payload.scopes);
      }
    });

    socket.on('delivery:task-updated', () => {
      queueScopes(['delivery', 'orders', 'seller', 'admin']);
    });

    socket.on('delivery:location', () => {
      queueScopes(['order']);
    });

    socket.on('room:updated', () => {
      queueScopes(['community']);
    });

    socket.on('room:message', () => {
      queueScopes(['community']);
    });

    socket.on('notification:new', (notif: { title?: string; message?: string } | undefined) => {
      queueScopes(['notifications', 'orders', 'delivery', 'seller', 'admin']);
      if (notif?.title) {
        pushToast(notif.title, 'info');
      }
    });

    return () => {
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [qc, pushToast, refreshCartCount]);

  return null;
}
