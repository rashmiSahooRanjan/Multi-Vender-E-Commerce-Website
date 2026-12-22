import { Router } from 'express';
import { z } from 'zod';
import { Product } from '../models/index.js';
import { authenticate, isDemoScope, optionalAuth } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { sendSuccess } from '../utils/response.js';
import {
  analyzeTrustLens,
  checkCompatibility,
  compareProducts,
  findIntelligentGifts,
  forecastSellerInventory,
  generateMissionPlan,
  generateSellerListing,
  getAiServiceHealth,
  getDeliveryIntelligence,
  optimizeCart,
  semanticSearch,
  shoppingAssistantReply,
} from '../services/ai.service.js';

const router = Router();

router.get('/health', async (_req, res, next) => {
  try {
    return sendSuccess(res, await getAiServiceHealth());
  } catch (err) {
    next(err);
  }
});

// Semantic Search
router.post('/search', optionalAuth, async (req, res, next) => {
  try {
    const { query, limit } = z.object({ query: z.string().min(1), limit: z.number().optional() }).parse(req.body);
    return sendSuccess(res, await semanticSearch(query, limit || 12, isDemoScope(req)));
  } catch (err) {
    next(err);
  }
});

// AI Mission Shopping Studio
router.post('/mission-plan', optionalAuth, async (req, res, next) => {
  try {
    const { prompt, budget, tier } = z
      .object({
        prompt: z.string().min(3),
        budget: z.number().positive().optional(),
        tier: z.enum(['economy', 'balanced', 'premium']).optional(),
      })
      .parse(req.body);
    return sendSuccess(res, await generateMissionPlan(prompt, budget, tier || 'balanced', isDemoScope(req)));
  } catch (err) {
    next(err);
  }
});

// Conversational Shopping Assistant
router.post('/assistant', optionalAuth, async (req, res, next) => {
  try {
    const { message } = z.object({ message: z.string().min(1) }).parse(req.body);
    return sendSuccess(res, await shoppingAssistantReply(message, req.user?.id, isDemoScope(req)));
  } catch (err) {
    next(err);
  }
});

// AI Trust Lens
router.get('/trust-lens/:productId', async (req, res, next) => {
  try {
    return sendSuccess(res, await analyzeTrustLens(req.params.productId));
  } catch (err) {
    next(err);
  }
});

// AI Product Comparison Engine
router.post('/compare', async (req, res, next) => {
  try {
    const { productIds } = z.object({ productIds: z.array(z.string()).min(1).max(4) }).parse(req.body);
    return sendSuccess(res, await compareProducts(productIds));
  } catch (err) {
    next(err);
  }
});

// AI Smart Cart Optimizer
router.post('/optimize-cart', optionalAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1).default(1) })),
      goal: z.enum(['lowest_price', 'fastest_delivery', 'fewest_packages', 'best_rated', 'balanced']).default('balanced'),
    });
    const body = schema.parse(req.body);
    return sendSuccess(res, await optimizeCart(body.items, body.goal, isDemoScope(req)));
  } catch (err) {
    next(err);
  }
});

// AI Compatibility Checker
router.post('/compatibility', async (req, res, next) => {
  try {
    const { productAId, productBId } = z.object({ productAId: z.string(), productBId: z.string() }).parse(req.body);
    return sendSuccess(res, await checkCompatibility(productAId, productBId));
  } catch (err) {
    next(err);
  }
});

// AI Gift Finder & Smart Style Assistant
router.post('/gift-finder', optionalAuth, async (req, res, next) => {
  try {
    const { recipient, relationship, ageGroup, occasion, budget, interests } = z
      .object({
        recipient: z.string().default('Friend'),
        relationship: z.string().optional(),
        ageGroup: z.string().optional(),
        occasion: z.string().default('Birthday'),
        budget: z.number().positive().default(5000),
        interests: z.string().default(''),
      })
      .parse(req.body);
    return sendSuccess(
      res,
      await findIntelligentGifts({
        recipient,
        relationship: relationship || recipient,
        ageGroup,
        occasion,
        budget,
        interests,
        isDemo: isDemoScope(req),
      })
    );
  } catch (err) {
    next(err);
  }
});

// AI Visual Search (filename/hint + image upload validation; uses FastAPI histogram/CLIP when online)
router.post('/visual-search', optionalAuth, uploadImage.single('image'), async (req, res, next) => {
  try {
    const demo = isDemoScope(req);
    const categoryHint = String(req.body?.categoryHint || req.file?.originalname || 'accessories');
    const search = await semanticSearch(categoryHint.replace(/[._-]/g, ' ').replace(/\.(jpg|jpeg|png|webp|gif)/gi, ''), 8, demo);
    let results = search.results;
    if (!results.length) {
      const scope = demo ? { isDemo: true } : { isDemo: { $ne: true } };
      const fallback = await Product.find({ approvalStatus: 'approved', isActive: true, ...scope })
        .populate('storeId', 'name slug city rating')
        .sort({ rating: -1 })
        .limit(6)
        .lean();
      results = fallback.map((p) => ({ product: p, relevanceScore: 0.72 }));
    }
    return sendSuccess(res, {
      engine: search.engine === 'fastapi-ml' ? 'fastapi-visual-embed' : 'visual-metadata-matcher',
      uploadedFile: req.file?.originalname || null,
      note: 'Tip: Start the Python FastAPI service for pixel-histogram & embedding similarity matching.',
      results,
    });
  } catch (err) {
    next(err);
  }
});

// Seller Listing Assistant
router.post('/seller-listing', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      keywords: z.string().min(2),
      category: z.string().optional(),
      brand: z.string().optional(),
      language: z.enum(['en', 'hi', 'od']).optional(),
    });
    return sendSuccess(res, await generateSellerListing(schema.parse(req.body)));
  } catch (err) {
    next(err);
  }
});

// Inventory Forecasting
router.get('/forecast', authenticate, async (_req, res, next) => {
  try {
    return sendSuccess(res, await forecastSellerInventory());
  } catch (err) {
    next(err);
  }
});

// Delivery Intelligence
router.get('/delivery-intelligence', authenticate, async (req, res, next) => {
  try {
    return sendSuccess(res, await getDeliveryIntelligence(isDemoScope(req)));
  } catch (err) {
    next(err);
  }
});

export default router;
