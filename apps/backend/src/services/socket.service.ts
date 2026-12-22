import type { Server as SocketServer } from 'socket.io';

let ioInstance: SocketServer | null = null;

export function setSocketServer(io: SocketServer) {
  ioInstance = io;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}

export function emitToRoom(room: string, event: string, payload: unknown) {
  if (!ioInstance) return;
  ioInstance.to(room).emit(event, payload);
}

export function emitBroadcast(event: string, payload: unknown) {
  if (!ioInstance) return;
  ioInstance.emit(event, payload);
}

/**
 * Broadcast a lightweight invalidation signal (no private data) so all
 * connected Customer, Seller, Delivery, and Admin UIs instantly re-fetch
 * their own authorized data without needing a manual page refresh.
 */
export function emitDataChanged(scopes: string[], extra?: Record<string, unknown>) {
  if (!ioInstance || !scopes.length) return;
  ioInstance.emit('app:sync', { scopes: Array.from(new Set(scopes)), ...extra, ts: Date.now() });
}
