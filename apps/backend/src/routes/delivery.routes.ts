import { Router } from 'express';
import { z } from 'zod';
import { DeliveryProfile, DeliveryTask, Order, Payment, ReturnRequest, SubOrder } from '../models/index.js';
import { authenticate, getDemoFilter, requireDelivery } from '../middleware/auth.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { createNotification } from '../services/notify.service.js';
import { emitBroadcast, emitToUser } from '../services/socket.service.js';

const router = Router();
router.use(authenticate, requireDelivery);

router.get('/dashboard', async (req, res, next) => {
  try {
    const profile = await DeliveryProfile.findOne({ userId: req.user!.id }).lean();
    if (!profile) throw Errors.notFound('Delivery partner profile not found');

    const rawTasks = await DeliveryTask.find({
      ...getDemoFilter(req),
      $or: [
        { partnerUserId: req.user!.id },
        { partnerId: { $exists: false } },
        { status: { $in: ['assigned', 'accepted', 'picked_up', 'in_transit', 'cancelled'] } },
      ],
    })
      .populate('partnerUserId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const tasks = rawTasks.map((t) => {
      const owner = t.partnerUserId as unknown as { _id?: { toString(): string }; name?: string } | null;
      const ownerId = owner?._id ? owner._id.toString() : owner ? String(owner) : null;
      const isMine = ownerId === req.user!.id;
      const isTakenByOther = Boolean(ownerId && !isMine && ['accepted', 'picked_up', 'in_transit', 'delivered'].includes(t.status));
      return {
        ...t,
        partnerUserId: ownerId,
        acceptedByName: owner?.name || null,
        isAcceptedByMe: isMine,
        isAcceptedByOther: isTakenByOther,
      };
    });

    const active = tasks.filter((t) => ['accepted', 'picked_up', 'in_transit'].includes(t.status) && t.isAcceptedByMe);
    const completed = tasks.filter((t) => t.status === 'delivered' && t.isAcceptedByMe);
    const failed = tasks.filter((t) => t.status === 'failed' && t.isAcceptedByMe);
    const assigned = tasks.filter((t) => t.status === 'assigned');

    return sendSuccess(res, {
      profile,
      stats: {
        assignedCount: assigned.length,
        activeCount: active.length,
        completedCount: completed.length,
        failedCount: failed.length,
        totalEarnings: profile.totalEarnings + completed.reduce((s, t) => s + t.deliveryFeeEarned, 0),
        weeklyEarnings: completed.reduce((s, t) => s + t.deliveryFeeEarned, 0) + 640,
        rating: profile.rating,
      },
      tasks,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/availability', async (req, res, next) => {
  try {
    const { isOnline } = z.object({ isOnline: z.boolean() }).parse(req.body);
    const profile = await DeliveryProfile.findOneAndUpdate(
      { userId: req.user!.id },
      { isOnline },
      { new: true }
    ).lean();
    return sendSuccess(res, profile, 200, isOnline ? 'You are now Online' : 'You are now Offline');
  } catch (err) {
    next(err);
  }
});

router.post('/tasks/:taskId/accept', async (req, res, next) => {
  try {
    const profile = await DeliveryProfile.findOne({ userId: req.user!.id });
    if (!profile) throw Errors.notFound('Delivery profile not found');

    // Atomic claim: ONLY succeeds if status is still 'assigned' (prevents two partners claiming the same order!)
    const task = await DeliveryTask.findOneAndUpdate(
      { _id: req.params.taskId, status: 'assigned' },
      {
        $set: {
          partnerId: profile._id,
          partnerUserId: profile.userId,
          status: 'accepted',
        },
      },
      { new: true }
    );

    if (!task) {
      const existing = await DeliveryTask.findById(req.params.taskId)
        .populate('partnerUserId', 'name')
        .lean();
      if (!existing) throw Errors.notFound('Task not found');
      if (existing.status === 'cancelled') {
        throw Errors.conflict('This order was cancelled by the customer and cannot be accepted');
      }
      const takenBy = (existing.partnerUserId as unknown as { name?: string })?.name || 'another delivery partner';
      throw Errors.conflict(`Already accepted by ${takenBy}`);
    }

    if (task.taskType === 'return_pickup' && task.returnRequestId) {
      const ret = await ReturnRequest.findById(task.returnRequestId);
      if (ret) {
        ret.timeline.push({
          status: 'pickup_scheduled',
          note: `${req.user!.name} accepted return pickup assignment`,
          timestamp: new Date(),
        });
        await ret.save();
        await SubOrder.updateOne(
          { _id: ret.subOrderId },
          { $push: { timeline: { status: 'return_requested', note: `${req.user!.name} accepted return pickup`, timestamp: new Date() } } }
        );
      }
    } else if (task.subOrderId) {
      const sub = await SubOrder.findById(task.subOrderId);
      if (sub) {
        sub.timeline.push({
          status: sub.status,
          note: `Delivery partner ${req.user!.name} accepted assignment and is heading to pickup`,
          timestamp: new Date(),
        });
        await sub.save();

        await Promise.all([
          createNotification({
            userId: sub.userId,
            type: 'delivery',
            title: `Delivery Partner Assigned — ${sub.orderNumber}`,
            message: `${req.user!.name} accepted your delivery and is heading to ${sub.storeName} to pick up your order.`,
            link: `/orders/${sub.orderId}`,
          }),
          createNotification({
            userId: sub.ownerUserId,
            type: 'delivery',
            title: `Partner Accepted Pickup — ${sub.subOrderNumber}`,
            message: `${req.user!.name} accepted the delivery assignment and is coming to pick up the package.`,
            link: '/seller/orders',
          }),
        ]);
      }
    }

    emitBroadcast('delivery:task-updated', {
      taskId: task._id.toString(),
      status: task.status,
      acceptedByName: req.user!.name,
      partnerUserId: req.user!.id,
    });

    return sendSuccess(res, task, 200, task.taskType === 'return_pickup' ? 'Return pickup accepted' : 'Delivery job accepted');
  } catch (err) {
    next(err);
  }
});

router.post('/tasks/:taskId/pickup', async (req, res, next) => {
  try {
    const task = await DeliveryTask.findById(req.params.taskId);
    if (!task) throw Errors.notFound('Task not found');
    if (task.status === 'cancelled') {
      throw Errors.conflict('This order was cancelled by the customer — pickup blocked');
    }
    if (task.partnerUserId && task.partnerUserId.toString() !== req.user!.id) {
      throw Errors.forbidden('This delivery is assigned to another delivery partner');
    }
    task.status = 'in_transit';
    task.pickedUpAt = new Date();
    task.currentLocation = { lat: 20.2961, lng: 85.8245, updatedAt: new Date() };
    await task.save();

    const sub = await SubOrder.findById(task.subOrderId);
    if (sub) {
      sub.status = 'out_for_delivery';
      sub.timeline.push({ status: 'out_for_delivery', note: 'Picked up by delivery partner', timestamp: new Date() });
      await sub.save();
      await Order.updateOne({ _id: sub.orderId }, { status: 'out_for_delivery' });
      await createNotification({
        userId: sub.userId,
        type: 'delivery',
        title: `Out for Delivery — ${sub.orderNumber}`,
        message: `Your package from ${sub.storeName} is on the way!`,
        link: `/orders/${sub.orderId}`,
      });
    }
    return sendSuccess(res, task, 200, 'Package picked up and en route');
  } catch (err) {
    next(err);
  }
});

router.post('/tasks/:taskId/location', async (req, res, next) => {
  try {
    const { lat, lng } = z.object({ lat: z.number(), lng: z.number() }).parse(req.body);
    const profile = await DeliveryProfile.findOne({ userId: req.user!.id }).lean();
    if (!profile?.isOnline) throw Errors.badRequest('Location updates are only permitted while on duty');
    const task = await DeliveryTask.findByIdAndUpdate(
      req.params.taskId,
      { currentLocation: { lat, lng, updatedAt: new Date() } },
      { new: true }
    );
    if (!task) throw Errors.notFound('Task not found');
    const order = await Order.findById(task.orderId).lean();
    if (order) {
      emitToUser(order.userId.toString(), 'delivery:location', { taskId: task._id, lat, lng, updatedAt: new Date() });
    }
    return sendSuccess(res, task);
  } catch (err) {
    next(err);
  }
});

router.post('/tasks/:taskId/complete', async (req, res, next) => {
  try {
    const { otp } = z.object({ otp: z.string().min(4).max(6) }).parse(req.body);
    const task = await DeliveryTask.findById(req.params.taskId);
    if (!task) throw Errors.notFound('Task not found');
    if (task.status === 'cancelled') {
      throw Errors.conflict('This order was cancelled by the customer — pickup blocked');
    }
    if (task.partnerUserId && task.partnerUserId.toString() !== req.user!.id) {
      throw Errors.forbidden('This delivery is assigned to another delivery partner');
    }
    const order = await Order.findById(task.orderId);
    if (!order) throw Errors.notFound('Order not found');

    if (order.deliveryOtp !== otp.trim()) {
      throw Errors.badRequest('Invalid delivery verification OTP');
    }

    task.status = 'delivered';
    task.proofVerified = true;
    task.deliveredAt = new Date();
    await task.save();

    const sub = await SubOrder.findById(task.subOrderId);
    if (sub) {
      sub.status = 'delivered';
      sub.deliveredAt = new Date();
      sub.timeline.push({ status: 'delivered', note: 'Delivered & verified via OTP', timestamp: new Date() });
      await sub.save();
    }

    const allSubs = await SubOrder.find({ orderId: order._id }).lean();
    if (allSubs.every((s) => s.status === 'delivered')) {
      order.status = 'delivered';
      order.deliveredAt = new Date();
      if (order.paymentMethod === 'cod') {
        order.paymentStatus = 'cod_collected';
        await Payment.updateOne({ orderId: order._id }, { status: 'cod_collected' });
      }
      await order.save();
    }

    await DeliveryProfile.updateOne(
      { userId: req.user!.id },
      { $inc: { completedDeliveries: 1, totalEarnings: task.deliveryFeeEarned } }
    );

    await createNotification({
      userId: order.userId,
      type: 'delivery',
      title: `Delivered! ${order.orderNumber}`,
      message: 'Your order was delivered and verified via OTP. Share a review to help others!',
      link: `/orders/${order._id}`,
    });

    return sendSuccess(res, task, 200, 'Delivery completed and earnings credited');
  } catch (err) {
    next(err);
  }
});

router.post('/tasks/:taskId/fail', async (req, res, next) => {
  try {
    const { reason } = z.object({ reason: z.string().min(3) }).parse(req.body);
    const task = await DeliveryTask.findByIdAndUpdate(
      req.params.taskId,
      { status: 'failed', failureReason: reason },
      { new: true }
    );
    if (!task) throw Errors.notFound('Task not found');
    await DeliveryProfile.updateOne({ userId: req.user!.id }, { $inc: { failedDeliveries: 1 } });
    return sendSuccess(res, task, 200, 'Delivery issue logged');
  } catch (err) {
    next(err);
  }
});

// Return Pickup Step 1: Verify Customer Return OTP and pick up item from customer
router.post('/tasks/:taskId/pickup-return', async (req, res, next) => {
  try {
    const { otp } = z.object({ otp: z.string().min(4).max(6) }).parse(req.body);
    const task = await DeliveryTask.findById(req.params.taskId);
    if (!task || task.taskType !== 'return_pickup' || !task.returnRequestId) {
      throw Errors.notFound('Return pickup task not found');
    }
    if (task.partnerUserId && task.partnerUserId.toString() !== req.user!.id) {
      throw Errors.forbidden('This return pickup is assigned to another delivery partner');
    }
    const ret = await ReturnRequest.findById(task.returnRequestId);
    if (!ret) throw Errors.notFound('Return request not found');
    if (ret.returnOtp !== otp.trim()) {
      throw Errors.badRequest('Invalid Return Pickup OTP');
    }

    task.status = 'in_transit';
    task.pickedUpAt = new Date();
    task.proofVerified = true;
    await task.save();

    ret.status = 'picked_up';
    ret.timeline.push({
      status: 'picked_up',
      note: 'Item picked up from customer (OTP verified) — heading to seller',
      timestamp: new Date(),
    });
    await ret.save();

    const sub = await SubOrder.findById(ret.subOrderId);
    if (sub) {
      sub.timeline.push({
        status: 'return_requested',
        note: 'Return picked up from customer — in transit to seller',
        timestamp: new Date(),
      });
      await sub.save();
      await createNotification({
        userId: sub.ownerUserId,
        type: 'return',
        title: `Return Picked Up — ${ret.returnNumber}`,
        message: 'Delivery partner collected the returned item and is bringing it to your store.',
        link: '/seller/returns',
      });
    }

    await createNotification({
      userId: ret.userId,
      type: 'return',
      title: `Return Picked Up — ${ret.returnNumber}`,
      message: 'Your returned item has been picked up and is on its way back to the seller.',
      link: `/orders/${ret.orderId}`,
    });

    return sendSuccess(res, { task, returnRequest: ret }, 200, 'Return picked up — deliver back to seller');
  } catch (err) {
    next(err);
  }
});

// Return Pickup Step 2: Hand over returned item to Seller -> unlocks Seller refund!
router.post('/tasks/:taskId/deliver-to-seller', async (req, res, next) => {
  try {
    const task = await DeliveryTask.findById(req.params.taskId);
    if (!task || task.taskType !== 'return_pickup' || !task.returnRequestId) {
      throw Errors.notFound('Return pickup task not found');
    }
    if (task.partnerUserId && task.partnerUserId.toString() !== req.user!.id) {
      throw Errors.forbidden('This return handover is assigned to another delivery partner');
    }
    const ret = await ReturnRequest.findById(task.returnRequestId);
    if (!ret) throw Errors.notFound('Return request not found');

    task.status = 'delivered';
    task.deliveredAt = new Date();
    await task.save();

    ret.status = 'delivered_to_seller';
    ret.timeline.push({
      status: 'delivered_to_seller',
      note: `Delivered back to seller (${task.storeName}) — awaiting seller refund`,
      timestamp: new Date(),
    });
    await ret.save();

    const sub = await SubOrder.findById(ret.subOrderId);
    if (sub) {
      sub.status = 'returned';
      sub.timeline.push({
        status: 'returned',
        note: `Returned item handed over to ${sub.storeName} — refund unlocked`,
        timestamp: new Date(),
      });
      await sub.save();

      await createNotification({
        userId: sub.ownerUserId,
        type: 'return',
        title: `Return Received — Refund Customer (${ret.returnNumber})`,
        message: 'Delivery partner handed over the returned package. Please inspect and issue the refund.',
        link: '/seller/returns',
      });
    }

    await DeliveryProfile.updateOne(
      { userId: req.user!.id },
      { $inc: { completedDeliveries: 1, totalEarnings: task.deliveryFeeEarned } }
    );

    await createNotification({
      userId: ret.userId,
      type: 'return',
      title: `Return Delivered to Seller — ${ret.returnNumber}`,
      message: 'The seller received your returned item and will refund your money shortly.',
      link: `/orders/${ret.orderId}`,
    });

    return sendSuccess(res, { task, returnRequest: ret }, 200, 'Delivered to seller! Seller can now issue the refund.');
  } catch (err) {
    next(err);
  }
});

export default router;
