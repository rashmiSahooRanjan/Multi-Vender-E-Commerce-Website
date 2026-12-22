import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import {
  DEFAULT_GST_PERCENT,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
} from '@mosaicmarket/shared';
import {
  Cart,
  Coupon,
  DeliveryTask,
  InventoryLog,
  Order,
  Payment,
  Product,
  ReturnRequest,
  SellerProfile,
  Store,
  SubOrder,
  User,
} from '../models/index.js';
import { authenticate, getDemoFilter, optionalAuth } from '../middleware/auth.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { generateCode, generateOtp } from '../utils/jwt.js';
import {
  createPaymentOrder,
  getPublicPaymentConfig,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '../services/payment.service.js';
import { createNotification, recordAudit } from '../services/notify.service.js';
import { emitBroadcast } from '../services/socket.service.js';

const router = Router();

async function hydrateCart(userId: string) {
  let cart: { items: { productId: Types.ObjectId; variantSku?: string; quantity: number; savedForLater?: boolean }[]; couponCode?: string } | null =
    await Cart.findOne({ userId }).lean();
  if (!cart) {
    const created = await Cart.create({ userId, items: [] });
    cart = { items: created.items.map((i) => ({ productId: i.productId, variantSku: i.variantSku, quantity: i.quantity, savedForLater: i.savedForLater })), couponCode: created.couponCode };
  }

  const productIds = cart.items.map((i) => i.productId);
  const products = await Product.find({ _id: { $in: productIds } })
    .populate('storeId', 'name slug city rating fulfillmentScore')
    .lean();
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const activeItems = [];
  const savedItems = [];
  let subtotal = 0;
  let mrpTotal = 0;
  let totalCarbonKg = 0;
  let localCount = 0;
  const sellerGroupsMap = new Map<string, { storeId: string; storeName: string; items: unknown[]; subtotal: number; deliveryDays: number }>();

  for (const item of cart.items) {
    const p = productMap.get(item.productId.toString());
    if (!p) continue;
    const variant = item.variantSku ? p.variants.find((v) => v.sku === item.variantSku) : undefined;
    const unitPrice = variant?.price ?? p.price;
    const unitMrp = variant?.mrp ?? p.mrp;
    const entry = {
      productId: p._id,
      slug: p.slug,
      title: p.title,
      brand: p.brand,
      image: variant?.image || p.images[0] || '',
      variantSku: item.variantSku,
      variantName: variant?.name,
      price: unitPrice,
      mrp: unitMrp,
      quantity: item.quantity,
      stock: variant?.stock ?? p.stock,
      subtotal: unitPrice * item.quantity,
      deliveryDays: p.deliveryDays,
      carbonKg: Number(((p.carbonKg || 1.8) * item.quantity).toFixed(1)),
      ecoScore: p.ecoScore,
      isLocalHandmade: p.isLocalHandmade,
      store: p.storeId,
    };

    if (item.savedForLater) {
      savedItems.push(entry);
    } else {
      activeItems.push(entry);
      subtotal += entry.subtotal;
      mrpTotal += unitMrp * item.quantity;
      totalCarbonKg += entry.carbonKg;
      if (p.isLocalHandmade) localCount += 1;

      const storeObj = p.storeId as unknown as { _id?: Types.ObjectId; name?: string };
      const sKey = String(storeObj?._id || p.storeId);
      const grp = sellerGroupsMap.get(sKey) || {
        storeId: sKey,
        storeName: storeObj?.name || 'Marketplace Seller',
        items: [],
        subtotal: 0,
        deliveryDays: p.deliveryDays || 3,
      };
      grp.items.push(entry);
      grp.subtotal += entry.subtotal;
      grp.deliveryDays = Math.max(grp.deliveryDays, p.deliveryDays || 3);
      sellerGroupsMap.set(sKey, grp);
    }
  }

  let discount = 0;
  let appliedCoupon: { code: string; title: string; discount: number } | null = null;
  if (cart.couponCode && subtotal > 0) {
    const cpn = await Coupon.findOne({
      code: cart.couponCode.toUpperCase(),
      isActive: true,
      validUntil: { $gt: new Date() },
    }).lean();
    if (cpn && subtotal >= cpn.minOrderAmount && cpn.usedCount < cpn.usageLimit) {
      discount =
        cpn.discountType === 'percentage'
          ? Math.round((subtotal * cpn.value) / 100)
          : cpn.value;
      if (cpn.maxDiscount) discount = Math.min(discount, cpn.maxDiscount);
      discount = Math.min(discount, subtotal);
      appliedCoupon = { code: cpn.code, title: cpn.title, discount };
    }
  }

  const shippingFee = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const taxable = Math.max(0, subtotal - discount);
  const taxIncluded = Math.round((taxable * DEFAULT_GST_PERCENT) / (100 + DEFAULT_GST_PERCENT));
  const total = taxable + shippingFee;

  return {
    items: activeItems,
    savedItems,
    sellerGroups: Array.from(sellerGroupsMap.values()),
    appliedCoupon,
    summary: {
      itemCount: activeItems.reduce((s, i) => s + i.quantity, 0),
      subtotal,
      mrpTotal,
      productSavings: Math.max(0, mrpTotal - subtotal),
      couponDiscount: discount,
      shippingFee,
      taxIncluded,
      total,
      shipmentCount: sellerGroupsMap.size,
      totalCarbonKg: Number(totalCarbonKg.toFixed(1)),
      localItemsCount: localCount,
    },
  };
}

// Cart endpoints
router.get('/cart', authenticate, async (req, res, next) => {
  try {
    return sendSuccess(res, await hydrateCart(req.user!.id));
  } catch (err) {
    next(err);
  }
});

router.post('/cart/items', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      productId: z.string(),
      variantSku: z.string().optional(),
      quantity: z.number().int().min(1).max(20).default(1),
    });
    const { productId, variantSku, quantity } = schema.parse(req.body);
    const product = await Product.findById(productId).lean();
    if (!product || product.approvalStatus !== 'approved' || !product.isActive) {
      throw Errors.notFound('Product not available for purchase');
    }
    if (product.stock < quantity) {
      throw Errors.badRequest(`Only ${product.stock} unit(s) currently in stock`);
    }

    let cart = await Cart.findOne({ userId: req.user!.id });
    if (!cart) cart = await Cart.create({ userId: req.user!.id, items: [] });

    const existing = cart.items.find(
      (i) => i.productId.toString() === productId && (i.variantSku || '') === (variantSku || '') && !i.savedForLater
    );
    if (existing) {
      existing.quantity = Math.min(product.stock, existing.quantity + quantity);
    } else {
      cart.items.push({
        productId: new Types.ObjectId(productId),
        variantSku,
        quantity,
        addedAt: new Date(),
        savedForLater: false,
      });
    }
    await cart.save();
    return sendSuccess(res, await hydrateCart(req.user!.id), 200, 'Added to cart');
  } catch (err) {
    next(err);
  }
});

router.post('/cart/bulk-add', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1).max(10).default(1) })).min(1),
    });
    const { items } = schema.parse(req.body);
    let cart = await Cart.findOne({ userId: req.user!.id });
    if (!cart) cart = await Cart.create({ userId: req.user!.id, items: [] });

    for (const entry of items) {
      const product = await Product.findById(entry.productId).lean();
      if (!product || product.stock < 1) continue;
      const existing = cart.items.find((i) => i.productId.toString() === entry.productId && !i.savedForLater);
      if (existing) existing.quantity = Math.min(product.stock, existing.quantity + entry.quantity);
      else cart.items.push({ productId: new Types.ObjectId(entry.productId), quantity: Math.min(product.stock, entry.quantity), addedAt: new Date(), savedForLater: false });
    }
    await cart.save();
    return sendSuccess(res, await hydrateCart(req.user!.id), 200, 'Mission bundle added to cart');
  } catch (err) {
    next(err);
  }
});

router.patch('/cart/items/:productId', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      quantity: z.number().int().min(1).max(20).optional(),
      savedForLater: z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    const cart = await Cart.findOne({ userId: req.user!.id });
    if (!cart) throw Errors.notFound('Cart not found');
    const item = cart.items.find((i) => i.productId.toString() === req.params.productId);
    if (!item) throw Errors.notFound('Item not in cart');

    if (body.quantity !== undefined) {
      const prod = await Product.findById(req.params.productId).lean();
      if (prod && body.quantity > prod.stock) throw Errors.badRequest(`Only ${prod.stock} units available`);
      item.quantity = body.quantity;
    }
    if (body.savedForLater !== undefined) item.savedForLater = body.savedForLater;
    await cart.save();
    return sendSuccess(res, await hydrateCart(req.user!.id));
  } catch (err) {
    next(err);
  }
});

router.delete('/cart/items/:productId', authenticate, async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ userId: req.user!.id });
    if (cart) {
      cart.items = cart.items.filter((i) => i.productId.toString() !== req.params.productId);
      await cart.save();
    }
    return sendSuccess(res, await hydrateCart(req.user!.id));
  } catch (err) {
    next(err);
  }
});

router.post('/cart/coupon', authenticate, async (req, res, next) => {
  try {
    const { code } = z.object({ code: z.string() }).parse(req.body);
    const cart = await Cart.findOne({ userId: req.user!.id });
    if (!cart) throw Errors.notFound('Cart not found');
    if (!code.trim()) {
      cart.couponCode = undefined;
      await cart.save();
      return sendSuccess(res, await hydrateCart(req.user!.id), 200, 'Coupon removed');
    }
    const cpn = await Coupon.findOne({
      code: code.trim().toUpperCase(),
      isActive: true,
      validUntil: { $gt: new Date() },
    }).lean();
    if (!cpn) throw Errors.badRequest('Invalid or expired coupon code');
    cart.couponCode = cpn.code;
    await cart.save();
    return sendSuccess(res, await hydrateCart(req.user!.id), 200, `Coupon ${cpn.code} applied`);
  } catch (err) {
    next(err);
  }
});

router.post('/cart/replace-item', authenticate, async (req, res, next) => {
  try {
    const { oldProductId, newProductId } = z
      .object({ oldProductId: z.string(), newProductId: z.string() })
      .parse(req.body);
    const cart = await Cart.findOne({ userId: req.user!.id });
    if (!cart) throw Errors.notFound('Cart not found');
    const idx = cart.items.findIndex((i) => i.productId.toString() === oldProductId && !i.savedForLater);
    if (idx === -1) throw Errors.notFound('Original item not found in cart');
    const qty = cart.items[idx].quantity;
    cart.items[idx] = {
      productId: new Types.ObjectId(newProductId),
      quantity: qty,
      addedAt: new Date(),
      savedForLater: false,
    };
    await cart.save();
    return sendSuccess(res, await hydrateCart(req.user!.id), 200, 'Cart swap applied');
  } catch (err) {
    next(err);
  }
});

// Public active coupons
router.get('/coupons', optionalAuth, async (req, res, next) => {
  try {
    const coupons = await Coupon.find({ isActive: true, validUntil: { $gt: new Date() }, ...getDemoFilter(req) }).lean();
    return sendSuccess(res, coupons);
  } catch (err) {
    next(err);
  }
});

// Checkout: Create multi-vendor parent order + seller suborders + reserve stock
router.post('/checkout', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      shippingAddress: z.object({
        fullName: z.string().min(2),
        phone: z.string().min(6),
        line1: z.string().min(3),
        line2: z.string().optional(),
        city: z.string().min(2),
        state: z.string().min(2),
        pincode: z.string().min(4),
        landmark: z.string().optional(),
      }),
      paymentMethod: z.enum(['razorpay', 'upi', 'card', 'netbanking', 'wallet', 'cod']).default('upi'),
      deliverySlot: z.string().optional(),
      deliveryInstructions: z.string().optional(),
      isGift: z.boolean().optional(),
      giftMessage: z.string().optional(),
      idempotencyKey: z.string().optional(),
    });
    const body = schema.parse(req.body);

    if (body.idempotencyKey) {
      const existingOrder = await Order.findOne({ idempotencyKey: body.idempotencyKey }).lean();
      if (existingOrder) {
        return sendSuccess(res, { order: existingOrder, idempotentReplay: true });
      }
    }

    const hydrated = await hydrateCart(req.user!.id);
    if (!hydrated.items.length) throw Errors.badRequest('Your cart is empty');

    // Reserve stock atomically with rollback on failure
    const reserved: { productId: string; quantity: number; prevStock: number }[] = [];
    try {
      for (const item of hydrated.items) {
        const updated = await Product.findOneAndUpdate(
          { _id: item.productId, stock: { $gte: item.quantity }, isActive: true },
          { $inc: { stock: -item.quantity, soldCount: item.quantity } },
          { new: true }
        );
        if (!updated) {
          throw Errors.conflict(`Insufficient stock for "${item.title}"`);
        }
        reserved.push({
          productId: item.productId.toString(),
          quantity: item.quantity,
          prevStock: updated.stock + item.quantity,
        });
      }
    } catch (stockErr) {
      for (const r of reserved) {
        await Product.updateOne({ _id: r.productId }, { $inc: { stock: r.quantity, soldCount: -r.quantity } });
      }
      throw stockErr;
    }

    const orderNumber = generateCode('ORD', 8);
    const deliveryOtp = generateOtp(6);
    const isCod = body.paymentMethod === 'cod';
    let paymentIntent;
    try {
      paymentIntent = await createPaymentOrder(hydrated.summary.total, body.paymentMethod, orderNumber);
    } catch (payErr) {
      // Roll back reserved stock if payment gateway order initialization fails
      for (const r of reserved) {
        await Product.updateOne({ _id: r.productId }, { $inc: { stock: r.quantity, soldCount: -r.quantity } });
      }
      throw payErr;
    }

    const order = await Order.create({
      orderNumber,
      userId: req.user!.id,
      shippingAddress: body.shippingAddress,
      deliverySlot: body.deliverySlot || 'Standard (9 AM - 8 PM)',
      deliveryInstructions: body.deliveryInstructions,
      isGift: body.isGift,
      giftMessage: body.giftMessage,
      subtotal: hydrated.summary.subtotal,
      discountAmount: hydrated.summary.couponDiscount,
      couponCode: hydrated.appliedCoupon?.code,
      taxAmount: hydrated.summary.taxIncluded,
      shippingAmount: hydrated.summary.shippingFee,
      totalAmount: hydrated.summary.total,
      paymentMethod: body.paymentMethod,
      paymentStatus: isCod ? 'cod_pending' : 'pending',
      status: isCod ? 'confirmed' : 'pending_payment',
      deliveryOtp,
      idempotencyKey: body.idempotencyKey || undefined,
      reservationExpiresAt: isCod ? undefined : new Date(Date.now() + 15 * 60 * 1000),
      stockConfirmed: isCod,
      isDemo: Boolean(req.user!.isDemo),
    });

    // Create separate Seller SubOrders + inventory logs + delivery tasks
    const subOrders = [];
    for (const grp of hydrated.sellerGroups) {
      const store = await Store.findById(grp.storeId).lean();
      if (!store) continue;
      const seller = await SellerProfile.findById(store.sellerId).lean();
      const commissionRate = seller?.commissionRate ?? 10;

      const items = (grp.items as Array<{
        productId: Types.ObjectId;
        title: string;
        slug: string;
        image: string;
        variantSku?: string;
        variantName?: string;
        price: number;
        mrp: number;
        quantity: number;
        subtotal: number;
      }>).map((it) => {
        const commAmt = Math.round((it.subtotal * commissionRate) / 100);
        return {
          productId: it.productId,
          storeId: store._id,
          sellerId: store.sellerId,
          title: it.title,
          slug: it.slug,
          image: it.image,
          sku: it.variantSku || 'DEFAULT',
          variantName: it.variantName,
          price: it.price,
          mrp: it.mrp,
          quantity: it.quantity,
          subtotal: it.subtotal,
          commissionRate,
          commissionAmount: commAmt,
          sellerNetAmount: it.subtotal - commAmt,
        };
      });

      const commissionTotal = items.reduce((s, x) => s + x.commissionAmount, 0);
      const sellerNetTotal = items.reduce((s, x) => s + x.sellerNetAmount, 0);

      const subOrder = await SubOrder.create({
        subOrderNumber: generateCode('SUB', 8),
        orderId: order._id,
        orderNumber: order.orderNumber,
        userId: req.user!.id,
        sellerId: store.sellerId,
        ownerUserId: store.ownerUserId,
        storeId: store._id,
        storeName: store.name,
        items,
        subtotal: grp.subtotal,
        shippingFee: hydrated.summary.shippingFee > 0 ? Math.round(hydrated.summary.shippingFee / hydrated.sellerGroups.length) : 0,
        commissionTotal,
        sellerNetTotal,
        status: isCod ? 'confirmed' : 'pending_payment',
        trackingNumber: generateCode('TRK', 10),
        isDemo: Boolean(req.user!.isDemo),
        estimatedDelivery: new Date(Date.now() + grp.deliveryDays * 86400000),
        timeline: [
          {
            status: isCod ? 'confirmed' : 'pending_payment',
            note: isCod ? 'Order confirmed (Cash on Delivery)' : 'Awaiting payment verification',
            timestamp: new Date(),
          },
        ],
      });
      subOrders.push(subOrder);

      for (const it of items) {
        const resRec = reserved.find((r) => r.productId === it.productId.toString());
        await InventoryLog.create({
          productId: it.productId,
          sellerId: store.sellerId,
          change: -it.quantity,
          previousStock: resRec?.prevStock ?? it.quantity,
          newStock: (resRec?.prevStock ?? it.quantity) - it.quantity,
          reason: isCod ? 'order_confirmed' : 'order_reserved',
          referenceId: order.orderNumber,
          note: `Suborder ${subOrder.subOrderNumber}`,
        });
      }

      if (isCod && seller) {
        await SellerProfile.updateOne(
          { _id: seller._id },
          { $inc: { pendingBalance: sellerNetTotal, totalEarnings: sellerNetTotal } }
        );
        await createNotification({
          userId: store.ownerUserId,
          type: 'order',
          title: `New COD Order ${subOrder.subOrderNumber}`,
          message: `You received a new order worth ₹${grp.subtotal.toLocaleString('en-IN')}.`,
          link: '/seller/orders',
        });
      }

      // Forward DeliveryTask is intentionally NOT created at checkout.
      // It is created only when the seller clicks "Ready for Pickup".
    }

    const payment = await Payment.create({
      orderId: order._id,
      userId: req.user!.id,
      provider: paymentIntent.provider,
      providerOrderId: paymentIntent.providerOrderId,
      method: body.paymentMethod,
      amount: order.totalAmount,
      status: isCod ? 'cod_pending' : 'pending',
      signatureVerified: isCod,
    });

    if (hydrated.appliedCoupon) {
      await Coupon.updateOne({ code: hydrated.appliedCoupon.code }, { $inc: { usedCount: 1 } });
    }

    // Clear active cart items immediately only for COD; for online payments clear after verification
    if (isCod) {
      await Cart.updateOne(
        { userId: req.user!.id },
        { $pull: { items: { savedForLater: { $ne: true } } }, $unset: { couponCode: 1 } }
      );
    }

    if (isCod) {
      const earnedPts = Math.floor(order.totalAmount / 50);
      await User.updateOne({ _id: req.user!.id }, { $inc: { loyaltyPoints: earnedPts } });
      await createNotification({
        userId: req.user!.id,
        type: 'order',
        title: `Order ${order.orderNumber} Confirmed`,
        message: `Your multi-vendor order with ${subOrders.length} shipment(s) is confirmed.`,
        link: `/orders/${order._id}`,
      });
    }

    return sendSuccess(
      res,
      { order, subOrders, payment, paymentIntent },
      201,
      isCod ? 'Order placed successfully' : 'Order created — complete payment verification'
    );
  } catch (err) {
    next(err);
  }
});

// Public payment gateway config (safe keyId only — never exposes secret)
router.get('/payments/config', (_req, res) => {
  return sendSuccess(res, getPublicPaymentConfig());
});

// Mark an abandoned/failed online checkout as cancelled and restore reserved stock
router.post('/payments/cancel', authenticate, async (req, res, next) => {
  try {
    const { orderId, reason } = z
      .object({ orderId: z.string(), reason: z.string().optional() })
      .parse(req.body);
    const order = await Order.findOne({ _id: orderId, userId: req.user!.id });
    if (!order) throw Errors.notFound('Order not found');
    if (order.paymentStatus === 'captured') {
      throw Errors.conflict('Order is already paid and cannot be cancelled as unpaid');
    }
    if (order.status === 'cancelled') {
      return sendSuccess(res, { order, alreadyCancelled: true });
    }

    order.status = 'cancelled';
    order.paymentStatus = 'failed';
    order.cancelledAt = new Date();
    order.cancelReason = reason || 'Payment cancelled or failed at checkout';
    await order.save();

    await Payment.updateOne({ orderId: order._id }, { status: 'failed' });
    const subs = await SubOrder.find({ orderId: order._id });
    for (const sub of subs) {
      sub.status = 'cancelled';
      sub.timeline.push({ status: 'cancelled', note: order.cancelReason, timestamp: new Date() });
      await sub.save();
      for (const it of sub.items) {
        await Product.updateOne({ _id: it.productId }, { $inc: { stock: it.quantity, soldCount: -it.quantity } });
      }
    }

    return sendSuccess(res, { order }, 200, 'Pending payment cancelled and stock released');
  } catch (err) {
    next(err);
  }
});

// Verify payment (Razorpay or guarded Dev Simulator)
router.post('/payments/verify', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      orderId: z.string(),
      providerOrderId: z.string(),
      providerPaymentId: z.string(),
      signature: z.string().optional(),
    });
    const body = schema.parse(req.body);
    const order = await Order.findOne({ _id: body.orderId, userId: req.user!.id });
    if (!order) throw Errors.notFound('Order not found');

    // Idempotency guard
    if (order.paymentStatus === 'captured') {
      return sendSuccess(res, { order, alreadyVerified: true }, 200, 'Payment already verified');
    }

    const payment = await Payment.findOne({ orderId: order._id, providerOrderId: body.providerOrderId });
    if (!payment) throw Errors.notFound('Payment record not found');

    const ok = verifyPaymentSignature({
      provider: payment.provider,
      providerOrderId: body.providerOrderId,
      providerPaymentId: body.providerPaymentId,
      signature: body.signature,
    });
    if (!ok) {
      payment.status = 'failed';
      await payment.save();
      order.paymentStatus = 'failed';
      await order.save();
      throw Errors.badRequest('Payment signature verification failed');
    }

    payment.status = 'captured';
    payment.providerPaymentId = body.providerPaymentId;
    payment.signatureVerified = true;
    await payment.save();

    order.paymentStatus = 'captured';
    order.status = 'confirmed';
    order.stockConfirmed = true;
    order.reservationExpiresAt = undefined;
    await order.save();

    const subOrders = await SubOrder.find({ orderId: order._id });

    for (const sub of subOrders) {
      sub.status = 'confirmed';
      sub.timeline.push({ status: 'confirmed', note: `Payment verified (${payment.provider})`, timestamp: new Date() });
      await sub.save();

      await SellerProfile.updateOne(
        { _id: sub.sellerId },
        { $inc: { pendingBalance: sub.sellerNetTotal, totalEarnings: sub.sellerNetTotal } }
      );

      await createNotification({
        userId: sub.ownerUserId,
        type: 'order',
        title: `New Paid Order ${sub.subOrderNumber}`,
        message: `Paid order worth ₹${sub.subtotal.toLocaleString('en-IN')} is ready to pack.`,
        link: '/seller/orders',
      });

      // Forward DeliveryTask is created only when the seller marks the suborder "ready_for_pickup".
    }

    await Cart.updateOne(
      { userId: req.user!.id },
      { $pull: { items: { savedForLater: { $ne: true } } }, $unset: { couponCode: 1 } }
    );

    await User.updateOne({ _id: req.user!.id }, { $inc: { loyaltyPoints: Math.floor(order.totalAmount / 50) } });
    await createNotification({
      userId: req.user!.id,
      type: 'order',
      title: `Payment Confirmed — ${order.orderNumber}`,
      message: `Thank you! Your payment of ₹${order.totalAmount.toLocaleString('en-IN')} succeeded.`,
      link: `/orders/${order._id}`,
    });

    await recordAudit({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'PAYMENT_VERIFIED',
      entityType: 'Order',
      entityId: order._id.toString(),
      details: { provider: payment.provider, amount: order.totalAmount },
    });

    return sendSuccess(res, { order, subOrders, payment }, 200, 'Payment verified and order confirmed');
  } catch (err) {
    next(err);
  }
});

// Idempotent Payment Webhook
router.post('/payments/webhook', async (req, res, next) => {
  try {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = JSON.stringify(req.body || {});
    if (!verifyWebhookSignature(rawBody, signature)) {
      throw Errors.unauthorized('Invalid webhook signature');
    }
    const eventId = String(req.body?.eventId || req.headers['x-event-id'] || '');
    if (eventId) {
      const seen = await Payment.findOne({ webhookEventId: eventId }).lean();
      if (seen) return sendSuccess(res, { duplicate: true, processed: false });
    }
    return sendSuccess(res, { received: true, processed: true });
  } catch (err) {
    next(err);
  }
});

// Orders list & detail
router.get('/orders', authenticate, async (req, res, next) => {
  try {
    const orders = await Order.find({ userId: req.user!.id }).sort({ createdAt: -1 }).lean();
    const orderIds = orders.map((o) => o._id);
    const subOrders = await SubOrder.find({ orderId: { $in: orderIds } }).lean();
    const subMap = new Map<string, typeof subOrders>();
    subOrders.forEach((s) => {
      const k = s.orderId.toString();
      const arr = subMap.get(k) || [];
      arr.push(s);
      subMap.set(k, arr);
    });
    const result = orders.map((o) => ({ ...o, subOrders: subMap.get(o._id.toString()) || [] }));
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});

router.get('/orders/:id', authenticate, async (req, res, next) => {
  try {
    const param = String(req.params.id);
    const query = Types.ObjectId.isValid(param) ? { _id: param } : { orderNumber: param };
    const order = await Order.findOne(query).lean();
    if (!order) throw Errors.notFound('Order not found');
    const isOwner = order.userId.toString() === req.user!.id;
    const isPrivileged = ['super_admin', 'customer_support', 'operations_manager', 'finance_manager'].includes(req.user!.role);
    if (!isOwner && !isPrivileged) throw Errors.forbidden();

    const [subOrders, payments, rawDeliveries, returns] = await Promise.all([
      SubOrder.find({ orderId: order._id }).lean(),
      Payment.find({ orderId: order._id }).lean(),
      DeliveryTask.find({ orderId: order._id }).populate('partnerUserId', 'name phone').lean(),
      ReturnRequest.find({ orderId: order._id }).lean(),
    ]);
    const deliveries = rawDeliveries.map((t) => {
      const owner = t.partnerUserId as unknown as { _id?: { toString(): string }; name?: string; phone?: string } | null;
      return {
        ...t,
        partnerUserId: owner?._id ? owner._id.toString() : owner ? String(owner) : null,
        partnerName: owner?.name || null,
        partnerPhone: owner?.phone || null,
      };
    });
    return sendSuccess(res, { order, subOrders, payments, deliveries, returns });
  } catch (err) {
    next(err);
  }
});

router.post('/orders/:id/cancel', authenticate, async (req, res, next) => {
  try {
    const { reason } = z.object({ reason: z.string().default('Customer requested cancellation') }).parse(req.body || {});
    const order = await Order.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!order) throw Errors.notFound('Order not found');
    if (['shipped', 'out_for_delivery', 'delivered', 'cancelled'].includes(order.status)) {
      throw Errors.badRequest(`Order in status "${order.status}" cannot be cancelled`);
    }
    order.status = 'cancelled';
    order.cancelledAt = new Date();
    order.cancelReason = reason;
    await order.save();

    const subs = await SubOrder.find({ orderId: order._id });
    for (const sub of subs) {
      sub.status = 'cancelled';
      sub.timeline.push({ status: 'cancelled', note: reason, timestamp: new Date() });
      await sub.save();
      for (const it of sub.items) {
        await Product.updateOne({ _id: it.productId }, { $inc: { stock: it.quantity, soldCount: -it.quantity } });
      }
      await createNotification({
        userId: sub.ownerUserId,
        type: 'order',
        title: `Order Cancelled — ${order.orderNumber}`,
        message: `${sub.subOrderNumber} was cancelled by the customer (${reason}).`,
        link: '/seller/orders',
      });
    }

    // Cancel all linked delivery tasks immediately so delivery partners cannot accept or pick up!
    const linkedTasks = await DeliveryTask.find({ orderId: order._id, status: { $nin: ['delivered', 'cancelled'] } });
    for (const task of linkedTasks) {
      task.status = 'cancelled';
      task.failureReason = `Cancelled by customer: ${reason}`;
      await task.save();
      if (task.partnerUserId) {
        await createNotification({
          userId: task.partnerUserId,
          type: 'delivery',
          title: `Delivery Cancelled — ${order.orderNumber}`,
          message: `Order ${order.orderNumber} was cancelled by the customer. Do not proceed with pickup.`,
          link: '/delivery/dashboard',
        });
      }
      emitBroadcast('delivery:task-updated', {
        taskId: task._id.toString(),
        status: 'cancelled',
      });
    }

    return sendSuccess(res, order, 200, 'Order cancelled, stock restored, and delivery tasks cancelled');
  } catch (err) {
    next(err);
  }
});

// Returns
router.get('/returns', authenticate, async (req, res, next) => {
  try {
    const returns = await ReturnRequest.find({ userId: req.user!.id })
      .populate('orderId', 'orderNumber totalAmount')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, returns);
  } catch (err) {
    next(err);
  }
});

router.post('/returns', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      orderId: z.string(),
      subOrderId: z.string(),
      type: z.enum(['return', 'replacement', 'refund']).default('return'),
      reason: z.string().min(3),
      description: z.string().optional(),
    });
    const body = schema.parse(req.body);
    const subOrder = await SubOrder.findOne({ _id: body.subOrderId, userId: req.user!.id });
    if (!subOrder) throw Errors.notFound('Suborder not found');
    const existingRet = await ReturnRequest.findOne({ subOrderId: body.subOrderId, status: { $nin: ['rejected'] } }).lean();
    if (existingRet) throw Errors.conflict('A return request already exists for this shipment');

    const returnOtp = generateOtp(6);
    const created = await ReturnRequest.create({
      returnNumber: generateCode('RET', 8),
      orderId: body.orderId,
      subOrderId: body.subOrderId,
      userId: req.user!.id,
      sellerId: subOrder.sellerId,
      type: body.type,
      reason: body.reason,
      description: body.description,
      amount: subOrder.subtotal,
      status: 'requested',
      returnOtp,
      timeline: [
        {
          status: 'requested',
          note: `Return requested by customer: ${body.reason}`,
          timestamp: new Date(),
        },
      ],
      isDemo: Boolean(req.user!.isDemo),
    });
    subOrder.status = 'return_requested';
    subOrder.timeline.push({ status: 'return_requested', note: `Return requested: ${body.reason}`, timestamp: new Date() });
    await subOrder.save();

    await createNotification({
      userId: subOrder.ownerUserId,
      type: 'return',
      title: `Return Requested — ${created.returnNumber}`,
      message: `Customer requested a return for ${subOrder.subOrderNumber}. Approve to schedule pickup.`,
      link: '/seller/returns',
    });

    return sendSuccess(res, created, 201, 'Return request submitted! Waiting for seller to approve pickup.');
  } catch (err) {
    next(err);
  }
});

export default router;
