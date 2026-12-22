import { Router } from 'express';
import { z } from 'zod';
import {
  Address,
  AuditLog,
  Cart,
  Category,
  DeliveryProfile,
  DeliveryTask,
  InventoryLog,
  Notification,
  Order,
  PlatformSetting,
  PriceAlert,
  Product,
  ProductQuestion,
  RefreshSession,
  ReturnRequest,
  Review,
  SellerProfile,
  Settlement,
  Store,
  SubOrder,
  SupportTicket,
  User,
  Wishlist,
} from '../models/index.js';
import { authenticate, getDemoFilter, requireAdmin } from '../middleware/auth.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { createNotification, recordAudit } from '../services/notify.service.js';
import { getDeliveryIntelligence } from '../services/ai.service.js';

const router = Router();
router.use(authenticate, requireAdmin);

router.get('/dashboard', async (req, res, next) => {
  try {
    const scope = getDemoFilter(req);
    const [
      customersCount,
      sellersCount,
      deliveryCount,
      productsCount,
      pendingSellers,
      pendingDelivery,
      orders,
      subOrders,
      returns,
      categories,
      deliveryIntel,
    ] = await Promise.all([
      User.countDocuments({ role: 'customer', ...scope }),
      SellerProfile.countDocuments({ ...scope }),
      DeliveryProfile.countDocuments({ ...scope }),
      Product.countDocuments({ isActive: true, ...scope }),
      SellerProfile.countDocuments({ approvalStatus: 'pending', ...scope }),
      DeliveryProfile.countDocuments({ approvalStatus: 'pending', ...scope }),
      Order.find({ ...scope }).sort({ createdAt: -1 }).lean(),
      SubOrder.find({ ...scope }).lean(),
      ReturnRequest.find().lean(),
      Category.find().lean(),
      getDeliveryIntelligence(scope.isDemo === true),
    ]);

    const gmv = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.totalAmount, 0);
    const totalCommission = subOrders.filter((s) => s.status !== 'cancelled').reduce((s, o) => s + o.commissionTotal, 0);

    const categoryPerf = await Product.aggregate([
      { $match: scope },
      { $group: { _id: '$categorySlug', sold: { $sum: '$soldCount' }, products: { $sum: 1 }, revenue: { $sum: { $multiply: ['$price', '$soldCount'] } } } },
      { $sort: { revenue: -1 } },
      { $limit: 6 },
    ]);

    const revenueChart = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((m, idx) => ({
      month: m,
      gmv: Math.round(gmv * (0.45 + idx * 0.14)),
      revenue: Math.round(totalCommission * (0.45 + idx * 0.14)),
    }));

    return sendSuccess(res, {
      stats: {
        customersCount,
        sellersCount,
        deliveryCount,
        productsCount,
        pendingSellers,
        pendingDelivery,
        totalOrders: orders.length,
        pendingOrders: orders.filter((o) => ['pending_payment', 'confirmed', 'packed'].includes(o.status)).length,
        completedOrders: orders.filter((o) => o.status === 'delivered').length,
        cancelledOrders: orders.filter((o) => o.status === 'cancelled').length,
        pendingReturns: returns.filter((r) => r.status === 'requested').length,
        gmv,
        platformRevenue: totalCommission,
        categoriesCount: categories.length,
      },
      revenueChart,
      categoryPerf,
      recentOrders: orders.slice(0, 8),
      deliveryIntel,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const users = await User.find(getDemoFilter(req)).sort({ createdAt: -1 }).limit(100).lean();
    return sendSuccess(res, users);
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['active', 'suspended']) }).parse(req.body);
    const user = await User.findByIdAndUpdate(req.params.id, { status }, { new: true }).lean();
    if (!user) throw Errors.notFound('User not found');
    await recordAudit({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: `USER_${status.toUpperCase()}`,
      entityType: 'User',
      entityId: req.params.id,
    });
    return sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
});

router.get('/customers', async (req, res, next) => {
  try {
    const scope = getDemoFilter(req);
    const customers = await User.find({ role: 'customer', ...scope })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    const userIds = customers.map((c) => c._id);
    const [orderAgg, addresses] = await Promise.all([
      Order.aggregate([
        { $match: { userId: { $in: userIds }, status: { $ne: 'cancelled' } } },
        { $group: { _id: '$userId', orderCount: { $sum: 1 }, totalSpent: { $sum: '$totalAmount' } } },
      ]),
      Address.find({ userId: { $in: userIds }, isDefaultShipping: true }).lean(),
    ]);
    const statsMap = new Map(orderAgg.map((s) => [String(s._id), s]));
    const addrMap = new Map(addresses.map((a) => [String(a.userId), a]));
    const enriched = customers.map((c) => ({
      ...c,
      orderCount: statsMap.get(c._id.toString())?.orderCount || 0,
      totalSpent: statsMap.get(c._id.toString())?.totalSpent || 0,
      defaultAddress: addrMap.get(c._id.toString()) || null,
    }));
    return sendSuccess(res, enriched);
  } catch (err) {
    next(err);
  }
});

router.get('/users/:id/details', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) throw Errors.notFound('User not found');

    const [addresses, orders, sellerProfile, store, deliveryProfile] = await Promise.all([
      Address.find({ userId: user._id }).sort({ isDefaultShipping: -1, createdAt: -1 }).lean(),
      Order.find({ userId: user._id }).sort({ createdAt: -1 }).limit(10).lean(),
      user.role === 'seller' ? SellerProfile.findOne({ userId: user._id }).lean() : null,
      user.role === 'seller' ? Store.findOne({ ownerUserId: user._id }).lean() : null,
      user.role === 'delivery_partner' ? DeliveryProfile.findOne({ userId: user._id }).lean() : null,
    ]);

    const sellerProductCount = sellerProfile
      ? await Product.countDocuments({ sellerId: sellerProfile._id })
      : 0;
    const totalSpent = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.totalAmount, 0);

    return sendSuccess(res, {
      user,
      addresses,
      defaultAddress: addresses.find((a) => a.isDefaultShipping) || addresses[0] || null,
      ordersSummary: {
        totalOrders: orders.length,
        totalSpent,
        recentOrders: orders.slice(0, 5),
      },
      sellerProfile,
      store,
      sellerProductCount,
      deliveryProfile,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user!.id) {
      throw Errors.badRequest('You cannot permanently delete your own active admin account');
    }
    const user = await User.findByIdAndDelete(req.params.id).lean();
    if (!user) throw Errors.notFound('User not found');

    const cleanup: Promise<unknown>[] = [
      RefreshSession.deleteMany({ userId: user._id }),
      Address.deleteMany({ userId: user._id }),
      Cart.deleteOne({ userId: user._id }),
      Wishlist.deleteOne({ userId: user._id }),
      Notification.deleteMany({ userId: user._id }),
      PriceAlert.deleteMany({ userId: user._id }),
    ];

    if (user.role === 'seller') {
      const seller = await SellerProfile.findOneAndDelete({ userId: user._id }).lean();
      cleanup.push(Store.deleteMany({ ownerUserId: user._id }));
      if (seller) {
        const prods = await Product.find({ sellerId: seller._id }).select('_id').lean();
        const prodIds = prods.map((p) => p._id);
        cleanup.push(Product.deleteMany({ sellerId: seller._id }));
        if (prodIds.length) {
          cleanup.push(
            InventoryLog.deleteMany({ productId: { $in: prodIds } }),
            Review.deleteMany({ productId: { $in: prodIds } }),
            ProductQuestion.deleteMany({ productId: { $in: prodIds } }),
            Cart.updateMany({}, { $pull: { items: { productId: { $in: prodIds } } } }),
            Wishlist.updateMany({}, { $pull: { productIds: { $in: prodIds } } })
          );
        }
      }
    } else if (user.role === 'delivery_partner') {
      cleanup.push(
        DeliveryProfile.deleteOne({ userId: user._id }),
        DeliveryTask.updateMany(
          { partnerUserId: user._id, status: { $in: ['assigned', 'accepted'] } },
          { $unset: { partnerId: 1, partnerUserId: 1 }, $set: { status: 'assigned' } }
        )
      );
    }

    await Promise.all(cleanup);
    await recordAudit({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'USER_PERMANENTLY_DELETED',
      entityType: 'User',
      entityId: user._id.toString(),
      details: { deletedEmail: user.email, deletedRole: user.role },
    });

    return sendSuccess(res, { deleted: true, id: user._id }, 200, `${user.role} account permanently deleted`);
  } catch (err) {
    next(err);
  }
});

router.get('/sellers', async (req, res, next) => {
  try {
    const sellers = await SellerProfile.find(getDemoFilter(req)).populate('userId', 'name email phone avatar status').sort({ createdAt: -1 }).lean();
    return sendSuccess(res, sellers);
  } catch (err) {
    next(err);
  }
});

router.patch('/sellers/:id/approval', async (req, res, next) => {
  try {
    const { status, reason, commissionRate } = z
      .object({
        status: z.enum(['approved', 'rejected', 'suspended']),
        reason: z.string().optional(),
        commissionRate: z.number().min(0).max(50).optional(),
      })
      .parse(req.body);

    const seller = await SellerProfile.findById(req.params.id);
    if (!seller) throw Errors.notFound('Seller not found');
    seller.approvalStatus = status;
    seller.rejectionReason = reason;
    if (commissionRate !== undefined) seller.commissionRate = commissionRate;
    if (status === 'approved') seller.approvedAt = new Date();
    await seller.save();

    await Store.updateOne({ sellerId: seller._id }, { isActive: status === 'approved' });
    await createNotification({
      userId: seller.userId,
      type: 'system',
      title: `Seller Account ${status.toUpperCase()}`,
      message: status === 'approved' ? 'Congratulations! Your store is now live on SahooMart AI.' : `Status updated: ${reason || status}`,
      link: '/seller/dashboard',
    });
    await recordAudit({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: `SELLER_${status.toUpperCase()}`,
      entityType: 'SellerProfile',
      entityId: seller._id.toString(),
    });
    return sendSuccess(res, seller, 200, `Seller ${status}`);
  } catch (err) {
    next(err);
  }
});

router.get('/delivery-partners', async (req, res, next) => {
  try {
    const partners = await DeliveryProfile.find(getDemoFilter(req)).populate('userId', 'name email phone avatar status').sort({ createdAt: -1 }).lean();
    return sendSuccess(res, partners);
  } catch (err) {
    next(err);
  }
});

router.patch('/delivery-partners/:id/approval', async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['approved', 'rejected', 'suspended']) }).parse(req.body);
    const partner = await DeliveryProfile.findByIdAndUpdate(
      req.params.id,
      { approvalStatus: status, isOnline: status === 'approved' },
      { new: true }
    );
    if (!partner) throw Errors.notFound('Delivery partner not found');
    await recordAudit({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: `DELIVERY_PARTNER_${status.toUpperCase()}`,
      entityType: 'DeliveryProfile',
      entityId: partner._id.toString(),
    });
    return sendSuccess(res, partner);
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const products = await Product.find(getDemoFilter(req)).populate('storeId', 'name city').sort({ createdAt: -1 }).limit(100).lean();
    return sendSuccess(res, products);
  } catch (err) {
    next(err);
  }
});

router.patch('/products/:id/moderate', async (req, res, next) => {
  try {
    const { approvalStatus, isFeatured, rejectionReason } = req.body;
    const update: Record<string, unknown> = {};
    if (approvalStatus) update.approvalStatus = approvalStatus;
    if (typeof isFeatured === 'boolean') update.isFeatured = isFeatured;
    if (rejectionReason !== undefined) update.rejectionReason = rejectionReason;
    const product = await Product.findByIdAndUpdate(req.params.id, { $set: update }, { new: true }).lean();
    if (!product) throw Errors.notFound('Product not found');
    return sendSuccess(res, product);
  } catch (err) {
    next(err);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    const orders = await Order.find(getDemoFilter(req)).populate('userId', 'name email').sort({ createdAt: -1 }).limit(100).lean();
    return sendSuccess(res, orders);
  } catch (err) {
    next(err);
  }
});

router.get('/settlements', async (req, res, next) => {
  try {
    const scope = getDemoFilter(req);
    const [settlements, sellers] = await Promise.all([
      Settlement.find(scope).sort({ createdAt: -1 }).lean(),
      SellerProfile.find(scope).select('businessName commissionRate totalEarnings pendingBalance paidOutTotal').lean(),
    ]);
    return sendSuccess(res, { settlements, sellers });
  } catch (err) {
    next(err);
  }
});

router.get('/returns', async (_req, res, next) => {
  try {
    const returns = await ReturnRequest.find().populate('orderId', 'orderNumber').sort({ createdAt: -1 }).lean();
    return sendSuccess(res, returns);
  } catch (err) {
    next(err);
  }
});

router.patch('/returns/:id', async (req, res, next) => {
  try {
    const { status, adminNote } = z
      .object({ status: z.enum(['approved', 'rejected', 'refunded', 'replaced']), adminNote: z.string().optional() })
      .parse(req.body);
    const ret = await ReturnRequest.findByIdAndUpdate(
      req.params.id,
      { status, adminNote, processedAt: new Date() },
      { new: true }
    );
    if (!ret) throw Errors.notFound('Return request not found');
    await createNotification({
      userId: ret.userId,
      type: 'return',
      title: `Return ${ret.returnNumber} — ${status.toUpperCase()}`,
      message: adminNote || `Your return request status is now ${status}.`,
      link: '/orders',
    });
    return sendSuccess(res, ret);
  } catch (err) {
    next(err);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    let settings = await PlatformSetting.findOne({ key: 'global' }).lean<Record<string, unknown>>();
    if (!settings) {
      const created = await PlatformSetting.create({ key: 'global' });
      settings = created.toObject() as unknown as Record<string, unknown>;
    }
    return sendSuccess(res, settings);
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const settings = await PlatformSetting.findOneAndUpdate(
      { key: 'global' },
      { $set: req.body },
      { new: true, upsert: true }
    ).lean();
    await recordAudit({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'SETTINGS_UPDATED',
      entityType: 'PlatformSetting',
      details: req.body,
    });
    return sendSuccess(res, settings, 200, 'Platform settings saved');
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (req, res, next) => {
  try {
    const logs = await AuditLog.find(getDemoFilter(req)).sort({ createdAt: -1 }).limit(100).lean();
    return sendSuccess(res, logs);
  } catch (err) {
    next(err);
  }
});

router.get('/support', async (_req, res, next) => {
  try {
    const tickets = await SupportTicket.find().sort({ createdAt: -1 }).lean();
    return sendSuccess(res, tickets);
  } catch (err) {
    next(err);
  }
});

export default router;
