import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import {
  Category,
  Order,
  PriceAlert,
  Product,
  ProductQuestion,
  Review,
  Store,
  User,
  Wishlist,
} from '../models/index.js';
import { authenticate, getDemoFilter, optionalAuth } from '../middleware/auth.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { analyzeTrustLens } from '../services/ai.service.js';

const router = Router();

// Categories
router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
    return sendSuccess(res, categories);
  } catch (err) {
    next(err);
  }
});

// Stores & local discovery
router.get('/stores', optionalAuth, async (req, res, next) => {
  try {
    const { pincode, city, featured, q } = req.query;
    const filter: Record<string, unknown> = { isActive: true, ...getDemoFilter(req) };
    if (featured === 'true') filter.isFeatured = true;
    if (city) filter.city = new RegExp(String(city), 'i');
    if (pincode) filter.pincode = String(pincode);
    if (q) filter.name = new RegExp(String(q), 'i');
    const stores = await Store.find(filter).sort({ isFeatured: -1, rating: -1 }).lean();
    return sendSuccess(res, stores);
  } catch (err) {
    next(err);
  }
});

router.get('/stores/:slug', optionalAuth, async (req, res, next) => {
  try {
    const store = await Store.findOne({ slug: req.params.slug, isActive: true, ...getDemoFilter(req) }).lean();
    if (!store) throw Errors.notFound('Store not found');
    const products = await Product.find({ storeId: store._id, approvalStatus: 'approved', isActive: true, ...getDemoFilter(req) })
      .sort({ soldCount: -1 })
      .lean();
    return sendSuccess(res, { store, products });
  } catch (err) {
    next(err);
  }
});

router.post('/stores/:id/follow', authenticate, async (req, res, next) => {
  try {
    const store = await Store.findById(req.params.id);
    if (!store) throw Errors.notFound('Store not found');
    const user = await User.findById(req.user!.id);
    if (!user) throw Errors.notFound('User not found');

    const exists = user.followedStores.some((id) => id.toString() === store._id.toString());
    if (exists) {
      user.followedStores = user.followedStores.filter((id) => id.toString() !== store._id.toString());
      store.followersCount = Math.max(0, store.followersCount - 1);
    } else {
      user.followedStores.push(store._id);
      store.followersCount += 1;
    }
    await Promise.all([user.save(), store.save()]);
    return sendSuccess(res, { following: !exists, followersCount: store.followersCount });
  } catch (err) {
    next(err);
  }
});

// Products listing, filtering, search, sorting
router.get('/products', optionalAuth, async (req, res, next) => {
  try {
    const {
      q,
      category,
      brand,
      storeId,
      minPrice,
      maxPrice,
      minRating,
      inStock,
      featured,
      flashSale,
      localHandmade,
      occasion,
      sort = 'popular',
      page = '1',
      limit = '16',
    } = req.query;

    const filter: Record<string, unknown> = { approvalStatus: 'approved', isActive: true, ...getDemoFilter(req) };
    if (category && category !== 'all') filter.categorySlug = String(category);
    if (brand) filter.brand = new RegExp(String(brand), 'i');
    if (storeId && Types.ObjectId.isValid(String(storeId))) filter.storeId = storeId;
    if (minPrice || maxPrice) {
      const priceCond: Record<string, number> = {};
      if (minPrice) priceCond.$gte = Number(minPrice);
      if (maxPrice) priceCond.$lte = Number(maxPrice);
      filter.price = priceCond;
    }
    if (minRating) filter.rating = { $gte: Number(minRating) };
    if (inStock === 'true') filter.stock = { $gt: 0 };
    if (featured === 'true') filter.isFeatured = true;
    if (flashSale === 'true') filter.isFlashSale = true;
    if (localHandmade === 'true') filter.isLocalHandmade = true;
    if (occasion) filter.occasionTags = new RegExp(String(occasion), 'i');

    if (q) {
      const regex = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { title: regex },
        { brand: regex },
        { shortDescription: regex },
        { categorySlug: regex },
        { tags: regex },
        { missionTags: regex },
      ];
    }

    const sortMap: Record<string, Record<string, 1 | -1>> = {
      popular: { soldCount: -1, rating: -1 },
      price_asc: { price: 1 },
      price_desc: { price: -1 },
      rating: { rating: -1, reviewCount: -1 },
      newest: { createdAt: -1 },
      discount: { discountPercent: -1 },
      eco: { ecoScore: -1 },
    };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(48, Math.max(1, Number(limit) || 16));
    const skip = (pageNum - 1) * limitNum;

    const [items, total, brands] = await Promise.all([
      Product.find(filter)
        .populate('storeId', 'name slug city rating fulfillmentScore isFeatured')
        .sort(sortMap[String(sort)] || sortMap.popular)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Product.countDocuments(filter),
      Product.distinct('brand', { approvalStatus: 'approved', isActive: true, ...getDemoFilter(req) }),
    ]);

    return sendSuccess(res, { items, brands }, 200, undefined, {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/products/suggestions', optionalAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return sendSuccess(res, []);
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const items = await Product.find({
      approvalStatus: 'approved',
      isActive: true,
      ...getDemoFilter(req),
      $or: [{ title: regex }, { brand: regex }, { tags: regex }],
    })
      .select('title slug price images categorySlug brand')
      .limit(6)
      .lean();
    return sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

router.get('/products/:slugOrId', optionalAuth, async (req, res, next) => {
  try {
    const param = String(req.params.slugOrId);
    const query = Types.ObjectId.isValid(param) ? { _id: param } : { slug: param };
    const product = await Product.findOne(query)
      .populate('storeId', 'name slug city state pincode rating followersCount openingHours localPickupEnabled fulfillmentScore responseTimeHours')
      .lean();

    if (!product) throw Errors.notFound('Product not found');

    // Track view & recently viewed async
    Product.updateOne({ _id: product._id }, { $inc: { viewsCount: 1 } }).catch(() => {});
    if (req.user) {
      User.updateOne(
        { _id: req.user.id },
        { $pull: { recentlyViewed: product._id } }
      )
        .then(() =>
          User.updateOne(
            { _id: req.user!.id },
            { $push: { recentlyViewed: { $each: [product._id], $position: 0, $slice: 12 } } }
          )
        )
        .catch(() => {});
    }

    const [reviews, questions, similar, frequentlyBought, trustLens] = await Promise.all([
      Review.find({ productId: product._id }).sort({ createdAt: -1 }).limit(30).lean(),
      ProductQuestion.find({ productId: product._id }).sort({ createdAt: -1 }).limit(15).lean(),
      Product.find({
        _id: { $ne: product._id },
        categorySlug: product.categorySlug,
        approvalStatus: 'approved',
        isActive: true,
      })
        .populate('storeId', 'name slug city rating')
        .limit(4)
        .lean(),
      Product.find({
        _id: { $ne: product._id },
        missionTags: { $in: product.missionTags || [] },
        approvalStatus: 'approved',
        isActive: true,
        stock: { $gt: 0 },
      })
        .populate('storeId', 'name slug city rating')
        .limit(3)
        .lean(),
      analyzeTrustLens(product._id.toString()),
    ]);

    return sendSuccess(res, {
      product,
      reviews,
      questions,
      similar,
      frequentlyBought,
      trustLens,
    });
  } catch (err) {
    next(err);
  }
});

// Check PIN code delivery availability
router.get('/products/:id/pincode/:pincode', async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) throw Errors.notFound('Product not found');
    const pin = req.params.pincode;
    const validPin = /^\d{6}$/.test(pin);
    if (!validPin) return sendSuccess(res, { serviceable: false, message: 'Enter a valid 6-digit PIN code.' });

    const serviceable =
      product.serviceablePincodes.includes('*') || product.serviceablePincodes.includes(pin);
    const estDays = pin.startsWith('75') ? Math.max(1, product.deliveryDays - 1) : product.deliveryDays;
    const etaDate = new Date(Date.now() + estDays * 86400000);
    return sendSuccess(res, {
      serviceable,
      codAvailable: true,
      estimatedDays: estDays,
      estimatedDate: etaDate.toISOString(),
      shippingFee: product.price >= 999 ? 0 : product.shippingFee || 49,
      message: serviceable
        ? `Delivery available to ${pin} in ~${estDays} day(s). COD eligible.`
        : `Currently not serviceable at ${pin}.`,
    });
  } catch (err) {
    next(err);
  }
});

// Add review (marks verified purchase accurately from DB orders)
router.post('/products/:id/reviews', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      rating: z.number().min(1).max(5),
      title: z.string().min(2).max(140),
      comment: z.string().min(5).max(2000),
    });
    const body = schema.parse(req.body);
    const product = await Product.findById(req.params.id);
    if (!product) throw Errors.notFound('Product not found');

    const purchasedOrder = await Order.findOne({
      userId: req.user!.id,
      status: { $in: ['delivered', 'confirmed', 'shipped', 'out_for_delivery'] },
    }).lean();

    const duplicate = await Review.findOne({ productId: product._id, comment: body.comment.trim() }).lean();

    const review = await Review.create({
      productId: product._id,
      userId: req.user!.id,
      userName: req.user!.name,
      rating: body.rating,
      title: body.title,
      comment: body.comment,
      verifiedPurchase: Boolean(purchasedOrder),
      suspiciousSignal: Boolean(duplicate),
      suspiciousReason: duplicate ? 'Duplicate review text detected — queued for moderator verification' : undefined,
    });

    const stats = await Review.aggregate([
      { $match: { productId: product._id } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    if (stats[0]) {
      product.rating = Number(stats[0].avg.toFixed(1));
      product.reviewCount = stats[0].count;
      await product.save();
    }

    return sendSuccess(res, review, 201, 'Review submitted successfully');
  } catch (err) {
    next(err);
  }
});

// Product Q&A
router.post('/products/:id/questions', authenticate, async (req, res, next) => {
  try {
    const { question } = z.object({ question: z.string().min(5).max(400) }).parse(req.body);
    const qDoc = await ProductQuestion.create({
      productId: req.params.id,
      userId: req.user!.id,
      userName: req.user!.name,
      question,
    });
    return sendSuccess(res, qDoc, 201, 'Question posted');
  } catch (err) {
    next(err);
  }
});

// Price Drop / Back-in-Stock alerts
router.post('/products/:id/alerts', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      targetPrice: z.number().min(0).optional(),
      alertType: z.enum(['price_drop', 'back_in_stock']).default('price_drop'),
    });
    const body = schema.parse(req.body);
    const alert = await PriceAlert.create({
      userId: req.user!.id,
      productId: req.params.id,
      targetPrice: body.targetPrice || 0,
      alertType: body.alertType,
    });
    return sendSuccess(res, alert, 201, 'Alert activated');
  } catch (err) {
    next(err);
  }
});

// Homepage personalized feed
router.get('/homepage', optionalAuth, async (req, res, next) => {
  try {
    const scope = getDemoFilter(req);
    const [categories, featuredProducts, flashDeals, trending, localHandmade, featuredStores] = await Promise.all([
      Category.find().sort({ sortOrder: 1 }).limit(10).lean(),
      Product.find({ approvalStatus: 'approved', isActive: true, isFeatured: true, ...scope })
        .populate('storeId', 'name slug city rating')
        .limit(8)
        .lean(),
      Product.find({ approvalStatus: 'approved', isActive: true, isFlashSale: true, ...scope })
        .populate('storeId', 'name slug city rating')
        .limit(6)
        .lean(),
      Product.find({ approvalStatus: 'approved', isActive: true, ...scope })
        .populate('storeId', 'name slug city rating')
        .sort({ soldCount: -1 })
        .limit(8)
        .lean(),
      Product.find({ approvalStatus: 'approved', isActive: true, isLocalHandmade: true, ...scope })
        .populate('storeId', 'name slug city rating')
        .limit(4)
        .lean(),
      Store.find({ isActive: true, ...scope }).sort({ isFeatured: -1, rating: -1 }).limit(4).lean(),
    ]);

    let recentlyViewed: unknown[] = [];
    if (req.user) {
      const u = await User.findById(req.user.id).populate({
        path: 'recentlyViewed',
        populate: { path: 'storeId', select: 'name slug city rating' },
      }).lean();
      recentlyViewed = (u?.recentlyViewed || []).slice(0, 6);
    }

    return sendSuccess(res, {
      mode: scope.isDemo === true ? 'demo' : 'live',
      categories,
      featuredProducts,
      flashDeals,
      trending,
      localHandmade,
      featuredStores,
      recentlyViewed,
    });
  } catch (err) {
    next(err);
  }
});

// Wishlist
router.get('/wishlist', authenticate, async (req, res, next) => {
  try {
    const wl = await Wishlist.findOne({ userId: req.user!.id })
      .populate({
        path: 'productIds',
        populate: { path: 'storeId', select: 'name slug city rating' },
      })
      .lean();
    return sendSuccess(res, wl?.productIds || []);
  } catch (err) {
    next(err);
  }
});

router.post('/wishlist/toggle', authenticate, async (req, res, next) => {
  try {
    const { productId } = z.object({ productId: z.string() }).parse(req.body);
    let wl = await Wishlist.findOne({ userId: req.user!.id });
    if (!wl) wl = await Wishlist.create({ userId: req.user!.id, productIds: [] });

    const exists = wl.productIds.some((id) => id.toString() === productId);
    if (exists) {
      wl.productIds = wl.productIds.filter((id) => id.toString() !== productId);
    } else {
      wl.productIds.push(new Types.ObjectId(productId));
    }
    await wl.save();
    return sendSuccess(res, { wishlisted: !exists, count: wl.productIds.length });
  } catch (err) {
    next(err);
  }
});

export default router;
