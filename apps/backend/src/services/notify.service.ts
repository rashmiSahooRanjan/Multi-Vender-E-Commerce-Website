import { Types } from 'mongoose';
import { AuditLog, Notification } from '../models/index.js';
import { emitToUser } from './socket.service.js';

export async function createNotification(params: {
  userId: string | Types.ObjectId;
  type: 'order' | 'delivery' | 'return' | 'promotion' | 'price_drop' | 'stock' | 'system' | 'support';
  title: string;
  message: string;
  link?: string;
}) {
  try {
    const doc = await Notification.create({
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      link: params.link,
    });
    emitToUser(params.userId.toString(), 'notification:new', doc);
    return doc;
  } catch (err) {
    console.error('[Notify] Failed to create notification:', err);
    return null;
  }
}

export async function recordAudit(params: {
  actorUserId?: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
}) {
  try {
    await AuditLog.create({
      actorUserId: params.actorUserId && Types.ObjectId.isValid(params.actorUserId) ? params.actorUserId : undefined,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details || {},
    });
  } catch (err) {
    console.error('[Audit] Failed to record audit log:', err);
  }
}
