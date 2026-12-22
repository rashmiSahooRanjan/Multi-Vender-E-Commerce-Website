import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { getDbStatus } from './config/database.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { getAiServiceHealth } from './services/ai.service.js';
import { emitDataChanged } from './services/socket.service.js';
import { UploadedAsset } from './models/index.js';

import authRoutes from './routes/auth.routes.js';
import catalogRoutes from './routes/catalog.routes.js';
import cartOrderRoutes from './routes/cart-order.routes.js';
import sellerRoutes from './routes/seller.routes.js';
import deliveryRoutes from './routes/delivery.routes.js';
import adminRoutes from './routes/admin.routes.js';
import aiRoutes from './routes/ai.routes.js';
import communityRoutes from './routes/community.routes.js';

export function createApp() {
  const app = express();
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');

  // Trust Render / reverse-proxy headers for accurate client IPs & secure cookies
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false, // Allow external product images, Google Fonts, blob/data AR previews & Swagger UI
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.CORS_ORIGINS.includes(origin) || env.NODE_ENV !== 'production') {
          return cb(null, true);
        }
        return cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Basic rate limiter (relaxed in test)
  if (!env.isTest) {
    app.use(
      '/api/',
      rateLimit({
        windowMs: 60 * 1000,
        max: 300,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
  }

  // Static uploads (local cache) with persistent MongoDB fallback for Render free tier
  app.use('/uploads', express.static(env.UPLOAD_DIR));
  app.get('/uploads/:filename', async (req, res, next) => {
    try {
      const safeName = path.basename(String(req.params.filename || ''));
      if (!safeName) return res.status(404).end();
      const asset = await UploadedAsset.findOne({ filename: safeName }).lean();
      if (!asset || !asset.data) return res.status(404).end();
      const raw = asset.data as unknown as Buffer | { buffer: Uint8Array };
      const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer);
      res.setHeader('Content-Type', asset.contentType || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.send(buf);
    } catch (err) {
      return next(err);
    }
  });

  // Health check
  app.get('/api/v1/health', async (_req, res) => {
    const ai = await getAiServiceHealth();
    res.json({
      success: true,
      service: 'sahoomart-ai-backend',
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
      database: getDbStatus(),
      ai,
    });
  });

  // OpenAPI / Swagger Docs
  const openApiSpec = {
    openapi: '3.0.3',
    info: {
      title: 'SahooMart AI REST API',
      version: '1.0.0',
      description: 'Multi-vendor AI-powered e-commerce platform API covering Customer, Seller, Delivery, Admin, and AI Studio endpoints.',
    },
    servers: [{ url: `${env.BACKEND_URL}/api/v1` }],
    paths: {
      '/health': { get: { summary: 'System health check', responses: { '200': { description: 'OK' } } } },
      '/auth/register': { post: { summary: 'Register customer, seller, or delivery partner', responses: { '201': { description: 'Created' } } } },
      '/auth/login': { post: { summary: 'Authenticate and receive JWT + refresh cookie', responses: { '200': { description: 'OK' } } } },
      '/products': { get: { summary: 'List, search, filter, and sort products', responses: { '200': { description: 'OK' } } } },
      '/cart': { get: { summary: 'Get hydrated seller-grouped cart', responses: { '200': { description: 'OK' } } } },
      '/checkout': { post: { summary: 'Create multi-vendor parent order & seller suborders', responses: { '201': { description: 'Created' } } } },
      '/ai/mission-plan': { post: { summary: 'Generate budget-aware AI Mission Shopping plan', responses: { '200': { description: 'OK' } } } },
      '/ai/optimize-cart': { post: { summary: 'Optimize cart for price, delivery, or eco-score', responses: { '200': { description: 'OK' } } } },
      '/ai/trust-lens/{productId}': { get: { summary: 'AI Trust Lens review aspect intelligence', responses: { '200': { description: 'OK' } } } },
      '/seller/dashboard': { get: { summary: 'Seller analytics & KPIs', responses: { '200': { description: 'OK' } } } },
      '/delivery/dashboard': { get: { summary: 'Delivery partner jobs & earnings', responses: { '200': { description: 'OK' } } } },
      '/admin/dashboard': { get: { summary: 'Platform admin analytics & GMV', responses: { '200': { description: 'OK' } } } },
    },
  };
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Auto-broadcast lightweight live-sync invalidation signals on every successful mutation
  app.use('/api/v1', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
    res.on('finish', () => {
      if (res.statusCode < 200 || res.statusCode >= 300) return;
      const p = req.path;
      if (
        p === '/auth/login' ||
        p === '/auth/logout' ||
        p === '/auth/refresh' ||
        p.startsWith('/ai/')
      ) {
        return;
      }
      const scopes = new Set<string>();
      if (p.startsWith('/delivery')) {
        ['delivery', 'orders', 'seller', 'admin', 'notifications'].forEach((s) => scopes.add(s));
      } else if (p.startsWith('/seller')) {
        ['seller', 'products', 'orders', 'delivery', 'admin', 'notifications'].forEach((s) => scopes.add(s));
      } else if (p.startsWith('/admin')) {
        ['admin', 'seller', 'delivery', 'products', 'orders', 'notifications', 'auth'].forEach((s) => scopes.add(s));
      } else if (
        p.startsWith('/checkout') ||
        p.startsWith('/payments') ||
        p.startsWith('/orders') ||
        p.startsWith('/returns')
      ) {
        ['orders', 'seller', 'delivery', 'admin', 'products', 'cart', 'notifications'].forEach((s) => scopes.add(s));
      } else if (p.startsWith('/auth')) {
        ['admin', 'auth', 'delivery', 'seller'].forEach((s) => scopes.add(s));
      } else if (p.startsWith('/products') || p.startsWith('/reviews') || p.startsWith('/questions')) {
        ['products', 'seller', 'admin'].forEach((s) => scopes.add(s));
      } else if (p.startsWith('/rooms') || p.startsWith('/group-buys')) {
        scopes.add('community');
      } else if (p.startsWith('/cart')) {
        scopes.add('cart');
      } else if (p.startsWith('/wishlist')) {
        scopes.add('wishlist');
      } else if (p.startsWith('/notifications')) {
        scopes.add('notifications');
      } else if (p.startsWith('/support') || p.startsWith('/tickets')) {
        ['support', 'admin'].forEach((s) => scopes.add(s));
      }
      if (scopes.size > 0) {
        emitDataChanged(Array.from(scopes));
      }
    });
    next();
  });

  // Mount API v1 routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', catalogRoutes);
  app.use('/api/v1', cartOrderRoutes);
  app.use('/api/v1/seller', sellerRoutes);
  app.use('/api/v1/delivery', deliveryRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/ai', aiRoutes);
  app.use('/api/v1', communityRoutes);

  // Serve built React SPA in unified deployments (e.g., Render single Web Service)
  if (fs.existsSync(path.join(frontendDistPath, 'index.html'))) {
    app.use(express.static(frontendDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        return next();
      }
      return res.sendFile(path.join(frontendDistPath, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
