import { Router } from 'express';
import { z } from 'zod';
import {
  CommunityRoom,
  GroupBuyCampaign,
  Notification,
  SupportTicket,
} from '../models/index.js';
import { authenticate, getDemoFilter, optionalAuth } from '../middleware/auth.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { generateCode } from '../utils/jwt.js';
import { emitToRoom } from '../services/socket.service.js';

const router = Router();

// Community Shopping Rooms
router.get('/community/rooms', optionalAuth, async (req, res, next) => {
  try {
    const rooms = await CommunityRoom.find({ isPublic: true, ...getDemoFilter(req) })
      .populate('sharedProducts.productId', 'title slug price mrp images rating')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, rooms);
  } catch (err) {
    next(err);
  }
});

router.post('/community/rooms', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(120),
      description: z.string().optional(),
      budget: z.number().optional(),
      occasion: z.string().optional(),
    });
    const body = schema.parse(req.body);
    const room = await CommunityRoom.create({
      code: generateCode('RM', 6),
      title: body.title,
      description: body.description || '',
      hostUserId: req.user!.id,
      hostName: req.user!.name,
      budget: body.budget,
      occasion: body.occasion,
      members: [{ userId: req.user!.id, name: req.user!.name }],
      isPublic: true,
      isDemo: Boolean(req.user!.isDemo),
    });
    return sendSuccess(res, room, 201, 'Community Shopping Room created');
  } catch (err) {
    next(err);
  }
});

router.post('/community/rooms/:id/share', authenticate, async (req, res, next) => {
  try {
    const { productId, note } = z.object({ productId: z.string(), note: z.string().optional() }).parse(req.body);
    const room = await CommunityRoom.findById(req.params.id);
    if (!room) throw Errors.notFound('Room not found');
    const exists = room.sharedProducts.some((p) => p.productId.toString() === productId);
    if (!exists) {
      room.sharedProducts.push({ productId: productId as never, addedBy: req.user!.name, votes: [req.user!.id], note });
      await room.save();
    }
    const populated = await CommunityRoom.findById(room._id)
      .populate('sharedProducts.productId', 'title slug price mrp images rating')
      .lean();
    emitToRoom(`room:${room._id}`, 'room:updated', populated);
    return sendSuccess(res, populated);
  } catch (err) {
    next(err);
  }
});

router.post('/community/rooms/:id/vote', authenticate, async (req, res, next) => {
  try {
    const { productId } = z.object({ productId: z.string() }).parse(req.body);
    const room = await CommunityRoom.findById(req.params.id);
    if (!room) throw Errors.notFound('Room not found');
    const target = room.sharedProducts.find((p) => p.productId.toString() === productId);
    if (!target) throw Errors.notFound('Product not in room');
    if (target.votes.includes(req.user!.id)) {
      target.votes = target.votes.filter((v) => v !== req.user!.id);
    } else {
      target.votes.push(req.user!.id);
    }
    await room.save();
    const populated = await CommunityRoom.findById(room._id)
      .populate('sharedProducts.productId', 'title slug price mrp images rating')
      .lean();
    emitToRoom(`room:${room._id}`, 'room:updated', populated);
    return sendSuccess(res, populated);
  } catch (err) {
    next(err);
  }
});

router.post('/community/rooms/:id/messages', authenticate, async (req, res, next) => {
  try {
    const { text } = z.object({ text: z.string().min(1).max(500) }).parse(req.body);
    const room = await CommunityRoom.findById(req.params.id);
    if (!room) throw Errors.notFound('Room not found');
    const msg = { senderName: req.user!.name, text, createdAt: new Date() };
    room.messages.push(msg);
    await room.save();
    emitToRoom(`room:${room._id}`, 'room:message', msg);
    return sendSuccess(res, msg, 201);
  } catch (err) {
    next(err);
  }
});

// Group Buying Campaigns
router.get('/group-buys', optionalAuth, async (req, res, next) => {
  try {
    const campaigns = await GroupBuyCampaign.find({ ...getDemoFilter(req) })
      .populate('productId', 'title slug price mrp images rating stock')
      .sort({ endsAt: 1 })
      .lean();
    return sendSuccess(res, campaigns);
  } catch (err) {
    next(err);
  }
});

router.post('/group-buys/:id/join', authenticate, async (req, res, next) => {
  try {
    const campaign = await GroupBuyCampaign.findById(req.params.id);
    if (!campaign) throw Errors.notFound('Campaign not found');
    if (campaign.endsAt < new Date()) throw Errors.badRequest('Campaign has expired');
    if (!campaign.participants.some((p) => p.userId.toString() === req.user!.id)) {
      if (campaign.participants.length >= campaign.maxParticipants) {
        throw Errors.badRequest('Campaign is full');
      }
      campaign.participants.push({ userId: req.user!.id as never, name: req.user!.name, joinedAt: new Date() });
      if (campaign.participants.length >= campaign.minParticipants) {
        campaign.status = 'completed';
      }
      await campaign.save();
    }
    return sendSuccess(res, campaign, 200, 'Joined group buy campaign!');
  } catch (err) {
    next(err);
  }
});

// Notifications
router.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const items = await Notification.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(50).lean();
    const unreadCount = items.filter((n) => !n.isRead).length;
    return sendSuccess(res, { items, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/read-all', authenticate, async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user!.id, isRead: false }, { isRead: true });
    return sendSuccess(res, { updated: true });
  } catch (err) {
    next(err);
  }
});

// Support Tickets
router.get('/support/tickets', authenticate, async (req, res, next) => {
  try {
    const tickets = await SupportTicket.find({ userId: req.user!.id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, tickets);
  } catch (err) {
    next(err);
  }
});

router.post('/support/tickets', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      category: z.enum(['order', 'payment', 'delivery', 'return', 'account', 'seller', 'other']).default('other'),
      priority: z.enum(['low', 'medium', 'high']).default('medium'),
      subject: z.string().min(3),
      message: z.string().min(10),
      orderNumber: z.string().optional(),
    });
    const body = schema.parse(req.body);
    const ticket = await SupportTicket.create({
      ticketNumber: generateCode('TKT', 7),
      userId: req.user!.id,
      userName: req.user!.name,
      ...body,
      status: 'open',
      replies: [],
    });
    return sendSuccess(res, ticket, 201, 'Support ticket created');
  } catch (err) {
    next(err);
  }
});

export default router;
