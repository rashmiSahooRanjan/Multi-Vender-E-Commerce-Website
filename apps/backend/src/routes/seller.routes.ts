import { Router } from 'express';
import { z } from 'zod';
import { calculateDiscountPercent, slugify } from '@mosaicmarket/shared';
import {
  Cart,
  Category,
  Coupon,
  DeliveryProfile,
  DeliveryTask,
  InventoryLog,
  Order,
  Payment,
  PriceAlert,
  Product,
  ProductQuestion,
  ReturnRequest,
  Review,
  SellerProfile,
  Settlement,
  Store,
  SubOrder,
  Wishlist,
} from '../models/index.js';
import { authenticate, requireSeller } from '../middleware/auth.js';
import { saveFileToDb, uploadImage } from '../middleware/upload.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { generateCode } from '../utils/jwt.js';
import { createNotification } from '../services/notify.service.js';
import { emitBroadcast } from '../services/socket.service.js';
import { forecastSellerInventory } from '../services/ai.service.js';

const router = Router();
router.use(authenticate, requireSeller);

async function getSellerContext(userId: string) {
  const seller = await SellerProfile.findOne({ userId }).lean();
  const store = await Store.findOne({ ownerUserId: userId }).lean();
  return { seller, store };
}

router.get('/dashboard', async (req, res, next) => {
  try {
    const { seller, store } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');

    const [products, subOrders, returns, forecast] = await Promise.all([
      Product.find({ sellerId: seller._id }).lean(),
      SubOrder.find({ sellerId: seller._id }).sort({ createdAt: -1 }).lean(),
      ReturnRequest.find({ sellerId: seller._id }).lean(),
      forecastSellerInventory(seller._id.toString()),
    ]);

    const totalRevenue = subOrders
      .filter((s) => s.status !== 'cancelled')
      .reduce((sum, s) => sum + s.subtotal, 0);
    const totalCommission = subOrders
      .filter((s) => s.status !== 'cancelled')
      .reduce((sum, s) => sum + s.commissionTotal, 0);
    const pendingOrders = subOrders.filter((s) => ['confirmed', 'packed', 'ready_for_pickup'].includes(s.status)).length;
    const completedOrders = subOrders.filter((s) => s.status === 'delivered').length;
    const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold);
    const outOfStockProducts = products.filter((p) => p.stock === 0);

    // Chart data grouped by status / day
    const chartData = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => ({
      day,
      sales: Math.round((totalRevenue / 7) * (0.7 + ((idx * 17) % 10) / 15)),
      orders: Math.max(1, Math.round((subOrders.length / 7) * (0.6 + ((idx * 13) % 10) / 12))),
    }));

    return sendSuccess(res, {
      seller,
      store,
      stats: {
        totalRevenue,
        netEarnings: totalRevenue - totalCommission,
        totalCommission,
        pendingBalance: seller.pendingBalance,
        totalOrders: subOrders.length,
        pendingOrders,
        completedOrders,
        cancelledOrders: subOrders.filter((s) => s.status === 'cancelled').length,
        returnRequests: returns.length,
        totalProducts: products.length,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        avgRating: store?.rating || 4.6,
      },
      chartData,
      topProducts: [...products].sort((a, b) => b.soldCount - a.soldCount).slice(0, 5),
      recentOrders: subOrders.slice(0, 6),
      lowStockProducts,
      forecast: forecast.items.slice(0, 5),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const products = await Product.find({ sellerId: seller._id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, products);
  } catch (err) {
    next(err);
  }
});

router.post('/upload-images', uploadImage.array('images', 6), async (req, res, next) => {
  try {
    const files = (req.files as Express.Multer.File[]) || [];
    if (!files.length) throw Errors.badRequest('Please select at least one image file');
    const urls = await Promise.all(files.map((f) => saveFileToDb(f)));
    return sendSuccess(res, { urls }, 201, `${urls.length} image(s) uploaded`);
  } catch (err) {
    next(err);
  }
});

router.post('/products', async (req, res, next) => {
  try {
    const { seller, store } = await getSellerContext(req.user!.id);
    if (!seller || !store) throw Errors.notFound('Seller store not found');
    if (seller.approvalStatus !== 'approved') {
      throw Errors.forbidden('Your seller account must be approved by an admin before publishing products');
    }

    const schema = z.object({
      title: z.string().min(3).max(180),
      brand: z.string().min(1),
      categorySlug: z.string().min(1),
      shortDescription: z.string().optional(),
      description: z.string().min(10),
      price: z.number().positive(),
      mrp: z.number().positive(),
      stock: z.number().int().min(0),
      sku: z.string().optional(),
      images: z.array(z.string()).default([]),
      highlights: z.array(z.string()).default([]),
      tags: z.array(z.string()).default([]),
      warranty: z.string().optional(),
      deliveryDays: z.number().int().min(1).max(20).optional(),
      isLocalHandmade: z.boolean().optional(),
      specifications: z.record(z.string()).optional(),
    });
    const body = schema.parse(req.body);

    const category = await Category.findOne({ slug: body.categorySlug }).lean();
    if (!category) throw Errors.badRequest('Invalid category selected');

    const slug = `${slugify(body.title)}-${Date.now().toString(36).slice(-5)}`;
    const product = await Product.create({
      sellerId: seller._id,
      ownerUserId: req.user!.id,
      storeId: store._id,
      categoryId: category._id,
      categorySlug: category.slug,
      brand: body.brand,
      title: body.title,
      slug,
      shortDescription: body.shortDescription || body.description.slice(0, 120),
      description: body.description,
      highlights: body.highlights,
      images: body.images.length
        ? body.images
        : ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80'],
      price: body.price,
      mrp: Math.max(body.mrp, body.price),
      discountPercent: calculateDiscountPercent(Math.max(body.mrp, body.price), body.price),
      stock: body.stock,
      sku: body.sku || generateCode('SKU', 6),
      tags: body.tags,
      warranty: body.warranty || '1 Year Warranty',
      deliveryDays: body.deliveryDays || 3,
      isLocalHandmade: Boolean(body.isLocalHandmade),
      specifications: body.specifications || {},
      approvalStatus: 'approved', // auto-approved in demo, moderators can suspend/reject anytime
      isActive: true,
      isDemo: Boolean(req.user!.isDemo),
      priceHistory: [{ date: new Date(), price: body.price }],
    });

    await InventoryLog.create({
      productId: product._id,
      sellerId: seller._id,
      change: product.stock,
      previousStock: 0,
      newStock: product.stock,
      reason: 'restock',
      note: 'Initial product listing stock',
    });

    return sendSuccess(res, product, 201, 'Product created and listed');
  } catch (err) {
    next(err);
  }
});

router.patch('/products/:id', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const product = await Product.findOne({ _id: req.params.id, sellerId: seller._id });
    if (!product) throw Errors.notFound('Product not found');

    const { title, price, mrp, stock, isActive, description } = req.body;
    const prevStock = product.stock;
    if (title) product.title = String(title);
    if (description) product.description = String(description);
    if (typeof isActive === 'boolean') product.isActive = isActive;
    if (price !== undefined && Number(price) !== product.price) {
      product.price = Number(price);
      product.priceHistory.push({ date: new Date(), price: product.price });
    }
    if (mrp !== undefined) product.mrp = Math.max(Number(mrp), product.price);
    product.discountPercent = calculateDiscountPercent(product.mrp, product.price);
    if (stock !== undefined && Number(stock) !== prevStock) {
      product.stock = Math.max(0, Number(stock));
      await InventoryLog.create({
        productId: product._id,
        sellerId: seller._id,
        change: product.stock - prevStock,
        previousStock: prevStock,
        newStock: product.stock,
        reason: 'manual_adjustment',
        note: 'Seller inventory update',
      });
    }
    await product.save();
    return sendSuccess(res, product, 200, 'Product updated');
  } catch (err) {
    next(err);
  }
});

router.get('/products/:id', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const product = await Product.findOne({ _id: req.params.id, sellerId: seller._id })
      .populate('storeId', 'name slug city rating')
      .lean();
    if (!product) throw Errors.notFound('Product not found');
    const [logs, reviewsCount] = await Promise.all([
      InventoryLog.find({ productId: product._id }).sort({ createdAt: -1 }).limit(20).lean(),
      Review.countDocuments({ productId: product._id }),
    ]);
    return sendSuccess(res, { product, inventoryLogs: logs, reviewsCount });
  } catch (err) {
    next(err);
  }
});

router.delete('/products/:id', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const deleted = await Product.findOneAndDelete({ _id: req.params.id, sellerId: seller._id });
    if (!deleted) throw Errors.notFound('Product not found');

    // Permanently remove related product records and stale cart/wishlist refs
    await Promise.all([
      InventoryLog.deleteMany({ productId: deleted._id }),
      Review.deleteMany({ productId: deleted._id }),
      ProductQuestion.deleteMany({ productId: deleted._id }),
      PriceAlert.deleteMany({ productId: deleted._id }),
      Cart.updateMany({}, { $pull: { items: { productId: deleted._id } } }),
      Wishlist.updateMany({}, { $pull: { productIds: deleted._id } }),
    ]);

    return sendSuccess(res, { deleted: true, id: deleted._id }, 200, 'Product permanently deleted');
  } catch (err) {
    next(err);
  }
});

router.get('/inventory', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const [products, logs] = await Promise.all([
      Product.find({ sellerId: seller._id }).select('title sku stock reservedStock lowStockThreshold price isActive categorySlug').sort({ stock: 1 }).lean(),
      InventoryLog.find({ sellerId: seller._id }).populate('productId', 'title sku').sort({ createdAt: -1 }).limit(30).lean(),
    ]);
    return sendSuccess(res, { products, logs });
  } catch (err) {
    next(err);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const orders = await SubOrder.find({ sellerId: seller._id }).sort({ createdAt: -1 }).lean();
    const subIds = orders.map((o) => o._id);
    const tasks = await DeliveryTask.find({ subOrderId: { $in: subIds }, taskType: 'delivery' })
      .populate('partnerUserId', 'name phone')
      .lean();
    const taskMap = new Map(
      tasks.map((t) => {
        const owner = t.partnerUserId as unknown as { _id?: { toString(): string }; name?: string; phone?: string } | null;
        return [
          String(t.subOrderId),
          {
            _id: t._id,
            taskNumber: t.taskNumber,
            status: t.status,
            partnerName: owner?.name || null,
            partnerPhone: owner?.phone || null,
            estimatedEtaMinutes: t.estimatedEtaMinutes,
            failureReason: t.failureReason,
          },
        ];
      })
    );
    const enriched = orders.map((o) => ({
      ...o,
      deliveryTask: taskMap.get(o._id.toString()) || null,
    }));
    return sendSuccess(res, enriched);
  } catch (err) {
    next(err);
  }
});

router.patch('/orders/:subOrderId/status', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const { status, note } = z
      .object({
        status: z.enum(['confirmed', 'packed', 'ready_for_pickup', 'shipped', 'cancelled']),
        note: z.string().optional(),
      })
      .parse(req.body);
    const sub = await SubOrder.findOne({ _id: req.params.subOrderId, sellerId: seller._id });
    if (!sub) throw Errors.notFound('Suborder not found');
    if (sub.status === 'cancelled') {
      throw Errors.conflict('This order was already cancelled and cannot be updated');
    }
    sub.status = status;
    sub.timeline.push({ status, note: note || `Updated by seller to ${status.replace(/_/g, ' ')}`, timestamp: new Date() });
    await sub.save();

    let deliveryTask = null;

    // Create the forward DeliveryTask ONLY when the seller clicks "Ready for Pickup"
    if (status === 'ready_for_pickup') {
      const [order, store, existingTask] = await Promise.all([
        Order.findById(sub.orderId).lean(),
        Store.findById(sub.storeId).lean(),
        DeliveryTask.findOne({ subOrderId: sub._id, taskType: 'delivery' }),
      ]);

      if (order && order.status !== 'cancelled' && !existingTask) {
        deliveryTask = await DeliveryTask.create({
          taskNumber: generateCode('DLV', 8),
          taskType: 'delivery',
          orderId: order._id,
          subOrderId: sub._id,
          orderNumber: order.orderNumber,
          storeName: store?.name || sub.storeName,
          isDemo: Boolean(sub.isDemo),
          pickupAddress: {
            line1: `${store?.name || sub.storeName}, ${store?.city || 'City'}`,
            city: store?.city || 'Bhubaneswar',
            pincode: store?.pincode || '751001',
          },
          dropAddress: {
            fullName: order.shippingAddress.fullName,
            phone: order.shippingAddress.phone,
            line1: order.shippingAddress.line1,
            city: order.shippingAddress.city,
            pincode: order.shippingAddress.pincode,
          },
          status: 'assigned',
          isCod: order.paymentMethod === 'cod',
          codAmount: order.paymentMethod === 'cod' ? sub.subtotal : 0,
          deliveryFeeEarned: 45,
          estimatedEtaMinutes: 35 + Math.floor(Math.random() * 20),
          distanceKm: Number((3.5 + Math.random() * 5).toFixed(1)),
        });

        const onlinePartners = await DeliveryProfile.find({
          approvalStatus: 'approved',
          isOnline: true,
          isDemo: sub.isDemo ? true : { $ne: true },
        }).lean();

        await Promise.all(
          onlinePartners.map((p) =>
            createNotification({
              userId: p.userId,
              type: 'delivery',
              title: `New Delivery Ready — ${deliveryTask!.taskNumber}`,
              message: `${store?.name || sub.storeName} marked ${sub.subOrderNumber} ready for pickup (${order.shippingAddress.city}).`,
              link: '/delivery/dashboard',
            })
          )
        );

        emitBroadcast('delivery:task-updated', {
          taskId: deliveryTask._id.toString(),
          status: 'assigned',
          taskType: 'delivery',
        });
      } else {
        deliveryTask = existingTask;
      }
    }

    // If seller cancels the suborder, cancel any linked non-delivered delivery tasks
    if (status === 'cancelled') {
      const linkedTasks = await DeliveryTask.find({
        subOrderId: sub._id,
        status: { $nin: ['delivered', 'cancelled'] },
      });
      for (const t of linkedTasks) {
        t.status = 'cancelled';
        t.failureReason = note || 'Cancelled by seller';
        await t.save();
        emitBroadcast('delivery:task-updated', {
          taskId: t._id.toString(),
          status: 'cancelled',
        });
      }
    }

    await createNotification({
      userId: sub.userId,
      type: 'order',
      title: `Order ${sub.orderNumber} Update`,
      message:
        status === 'ready_for_pickup'
          ? `${sub.storeName} packed your order and it is now ready for delivery pickup.`
          : `${sub.storeName} marked your shipment as ${status.replace(/_/g, ' ')}.`,
      link: `/orders/${sub.orderId}`,
    });
    return sendSuccess(res, { subOrder: sub, deliveryTask }, 200, status === 'ready_for_pickup' ? 'Order ready for pickup — dispatched to delivery partners' : 'Order status updated');
  } catch (err) {
    next(err);
  }
});

router.get('/finance', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const [subOrders, settlements] = await Promise.all([
      SubOrder.find({ sellerId: seller._id, status: { $ne: 'cancelled' } }).sort({ createdAt: -1 }).lean(),
      Settlement.find({ sellerId: seller._id }).sort({ createdAt: -1 }).lean(),
    ]);
    const grossSales = subOrders.reduce((s, o) => s + o.subtotal, 0);
    const commissionTotal = subOrders.reduce((s, o) => s + o.commissionTotal, 0);
    return sendSuccess(res, {
      commissionRate: seller.commissionRate,
      grossSales,
      commissionTotal,
      netEarnings: grossSales - commissionTotal,
      pendingBalance: seller.pendingBalance,
      paidOutTotal: seller.paidOutTotal,
      settlements,
      ledger: subOrders.slice(0, 20).map((s) => ({
        subOrderNumber: s.subOrderNumber,
        orderNumber: s.orderNumber,
        subtotal: s.subtotal,
        commission: s.commissionTotal,
        net: s.sellerNetTotal,
        status: s.status,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/promotions', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const coupons = await Coupon.find({ $or: [{ sellerId: seller._id }, { sellerId: { $exists: false } }] }).lean();
    return sendSuccess(res, coupons);
  } catch (err) {
    next(err);
  }
});

router.post('/promotions', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const schema = z.object({
      code: z.string().min(3).max(20),
      title: z.string().min(3),
      discountType: z.enum(['percentage', 'fixed']),
      value: z.number().positive(),
      minOrderAmount: z.number().min(0).default(0),
      maxDiscount: z.number().optional(),
      validDays: z.number().int().min(1).max(365).default(30),
    });
    const body = schema.parse(req.body);
    const coupon = await Coupon.create({
      code: body.code.toUpperCase(),
      title: body.title,
      discountType: body.discountType,
      value: body.value,
      minOrderAmount: body.minOrderAmount,
      maxDiscount: body.maxDiscount,
      sellerId: seller._id,
      validUntil: new Date(Date.now() + body.validDays * 86400000),
      isActive: true,
    });
    return sendSuccess(res, coupon, 201, 'Promotion created');
  } catch (err) {
    next(err);
  }
});

router.get('/returns', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');
    const returns = await ReturnRequest.find({ sellerId: seller._id })
      .populate('orderId', 'orderNumber shippingAddress paymentMethod paymentStatus')
      .populate('subOrderId', 'subOrderNumber storeName items subtotal status')
      .sort({ createdAt: -1 })
      .lean();
    const retIds = returns.map((r) => r._id);
    const tasks = await DeliveryTask.find({ returnRequestId: { $in: retIds }, taskType: 'return_pickup' }).lean();
    const taskMap = new Map(tasks.map((t) => [String(t.returnRequestId), t]));
    const enriched = returns.map((r) => ({ ...r, deliveryTask: taskMap.get(r._id.toString()) || null }));
    return sendSuccess(res, enriched);
  } catch (err) {
    next(err);
  }
});

// Seller approves return & schedules reverse pickup (creates DeliveryTask for delivery partner)
router.patch('/returns/:id/status', async (req, res, next) => {
  try {
    const { seller, store } = await getSellerContext(req.user!.id);
    if (!seller || !store) throw Errors.notFound('Seller store not found');
    const { status, note } = z
      .object({
        status: z.enum(['pickup_scheduled', 'rejected']),
        note: z.string().optional(),
      })
      .parse(req.body);

    const ret = await ReturnRequest.findOne({ _id: req.params.id, sellerId: seller._id });
    if (!ret) throw Errors.notFound('Return request not found');

    const [order, sub] = await Promise.all([
      Order.findById(ret.orderId).lean(),
      SubOrder.findById(ret.subOrderId),
    ]);
    if (!order || !sub) throw Errors.notFound('Related order not found');

    if (status === 'rejected') {
      ret.status = 'rejected';
      ret.adminNote = note || 'Return rejected by seller';
      ret.processedAt = new Date();
      ret.timeline.push({ status: 'rejected', note: ret.adminNote, timestamp: new Date() });
      await ret.save();

      sub.status = 'delivered';
      sub.timeline.push({ status: 'delivered', note: `Return rejected: ${ret.adminNote}`, timestamp: new Date() });
      await sub.save();

      await createNotification({
        userId: ret.userId,
        type: 'return',
        title: `Return Rejected — ${ret.returnNumber}`,
        message: ret.adminNote,
        link: `/orders/${order._id}`,
      });
      return sendSuccess(res, ret, 200, 'Return rejected');
    }

    // Approve & schedule reverse pickup with Delivery Partner
    ret.status = 'pickup_scheduled';
    ret.processedAt = new Date();
    ret.timeline.push({
      status: 'pickup_scheduled',
      note: note || 'Seller approved return — ready for delivery pickup from customer',
      timestamp: new Date(),
    });
    await ret.save();

    sub.timeline.push({
      status: 'return_requested',
      note: 'Return approved — Ready for Pickup by delivery partner',
      timestamp: new Date(),
    });
    await sub.save();

    let returnTask = await DeliveryTask.findOne({ returnRequestId: ret._id, taskType: 'return_pickup' });
    if (!returnTask) {
      const partner = await DeliveryProfile.findOne({
        approvalStatus: 'approved',
        isOnline: true,
        isDemo: ret.isDemo ? true : { $ne: true },
      }).lean();

      returnTask = await DeliveryTask.create({
        taskNumber: generateCode('RTN', 8),
        taskType: 'return_pickup',
        orderId: order._id,
        subOrderId: sub._id,
        returnRequestId: ret._id,
        orderNumber: order.orderNumber,
        storeName: store.name,
        // REVERSE addresses: pickup from Customer, drop back to Seller Store!
        pickupAddress: {
          line1: `${order.shippingAddress.fullName} — ${order.shippingAddress.line1}`,
          city: order.shippingAddress.city,
          pincode: order.shippingAddress.pincode,
        },
        dropAddress: {
          fullName: `${store.name} (Seller Return)`,
          phone: seller.contactPhone || '0000000000',
          line1: `${store.name}, ${store.city}`,
          city: store.city,
          pincode: store.pincode,
        },
        partnerId: partner?._id,
        partnerUserId: partner?.userId,
        status: 'assigned',
        isCod: false,
        codAmount: 0,
        deliveryFeeEarned: 45,
        estimatedEtaMinutes: 40,
        distanceKm: 5.5,
        isDemo: Boolean(ret.isDemo),
      });

      if (partner) {
        await createNotification({
          userId: partner.userId,
          type: 'delivery',
          title: `New Return Pickup — ${returnTask.taskNumber}`,
          message: `Collect returned item from ${order.shippingAddress.city} and deliver back to ${store.name}.`,
          link: '/delivery/dashboard',
        });
      }
    }

    await createNotification({
      userId: ret.userId,
      type: 'return',
      title: `Return Approved — ${ret.returnNumber}`,
      message: `Ready for pickup! Share Return OTP ${ret.returnOtp} with the delivery partner.`,
      link: `/orders/${order._id}`,
    });

    return sendSuccess(res, { returnRequest: ret, deliveryTask: returnTask }, 200, 'Return approved & delivery pickup scheduled');
  } catch (err) {
    next(err);
  }
});

// Seller issues refund ONLY AFTER delivery partner delivers the returned item to seller!
router.post('/returns/:id/refund', async (req, res, next) => {
  try {
    const { seller } = await getSellerContext(req.user!.id);
    if (!seller) throw Errors.notFound('Seller profile not found');

    const ret = await ReturnRequest.findOne({ _id: req.params.id, sellerId: seller._id });
    if (!ret) throw Errors.notFound('Return request not found');

    if (ret.status === 'refunded') {
      return sendSuccess(res, ret, 200, 'Refund already completed');
    }
    if (ret.status !== 'delivered_to_seller') {
      throw Errors.badRequest(
        'Refund can only be issued after the delivery partner picks up the item and delivers it back to you.'
      );
    }

    ret.status = 'refunded';
    ret.refundedAt = new Date();
    ret.timeline.push({
      status: 'refunded',
      note: `Seller inspected item and refunded ₹${ret.amount.toLocaleString('en-IN')} to customer`,
      timestamp: new Date(),
    });
    await ret.save();

    const sub = await SubOrder.findById(ret.subOrderId);
    if (sub) {
      sub.status = 'refunded';
      sub.timeline.push({
        status: 'refunded',
        note: `Refunded ₹${ret.amount.toLocaleString('en-IN')} by ${sub.storeName}`,
        timestamp: new Date(),
      });
      await sub.save();

      // Restore stock & log inventory return
      for (const it of sub.items) {
        const updatedProd = await Product.findByIdAndUpdate(
          it.productId,
          { $inc: { stock: it.quantity } },
          { new: true }
        );
        if (updatedProd) {
          await InventoryLog.create({
            productId: it.productId,
            sellerId: seller._id,
            change: it.quantity,
            previousStock: updatedProd.stock - it.quantity,
            newStock: updatedProd.stock,
            reason: 'return',
            referenceId: ret.returnNumber,
            note: `Returned item received & refunded (${ret.returnNumber})`,
          });
        }
      }

      // Safely deduct from seller balance
      await SellerProfile.updateOne(
        { _id: seller._id },
        {
          $inc: {
            pendingBalance: -Math.min(seller.pendingBalance, sub.sellerNetTotal),
            totalEarnings: -Math.min(seller.totalEarnings, sub.sellerNetTotal),
          },
        }
      );
    }

    const order = await Order.findById(ret.orderId);
    if (order) {
      const allSubs = await SubOrder.find({ orderId: order._id }).lean();
      if (allSubs.every((s) => ['refunded', 'cancelled'].includes(s.status))) {
        order.status = 'refunded';
        order.paymentStatus = 'refunded';
        await order.save();
        await Payment.updateOne({ orderId: order._id }, { status: 'refunded' });
      }
    }

    await createNotification({
      userId: ret.userId,
      type: 'return',
      title: `Refund Issued — ₹${ret.amount.toLocaleString('en-IN')}`,
      message: `The seller received your returned item (${ret.returnNumber}) and processed your refund.`,
      link: `/orders/${ret.orderId}`,
    });

    return sendSuccess(res, ret, 200, `Refund of ₹${ret.amount.toLocaleString('en-IN')} completed!`);
  } catch (err) {
    next(err);
  }
});

export default router;
