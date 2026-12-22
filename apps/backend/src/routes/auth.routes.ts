import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { slugify } from '@mosaicmarket/shared';
import {
  Address,
  DeliveryProfile,
  RefreshSession,
  SellerProfile,
  Store,
  User,
} from '../models/index.js';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { saveFileToDb, uploadImage } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import {
  generateCode,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { recordAudit } from '../services/notify.service.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  phone: z.string().trim().optional(),
  role: z.enum(['customer', 'seller', 'delivery_partner', 'super_admin']).default('customer'),
  // Required when registering as super_admin
  adminSetupCode: z.string().trim().optional(),
  // Optional seller fields
  businessName: z.string().trim().optional(),
  businessCategory: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  pincode: z.string().trim().optional(),
  // Optional delivery fields
  vehicleType: z.enum(['bicycle', 'scooter', 'motorcycle', 'van']).optional(),
  vehicleNumber: z.string().trim().optional(),
  licenseNumber: z.string().trim().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function setAuthCookies(res: import('express').Response, accessToken: string, refreshToken: string) {
  const base = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  };
  res.cookie('mm_access_token', accessToken, { ...base, maxAge: 30 * 60 * 1000 });
  res.cookie('mm_refresh_token', refreshToken, { ...base, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof registerSchema>;

    // Strictly guard Super Admin registration behind server setup code
    if (body.role === 'super_admin') {
      if (!env.ADMIN_SETUP_CODE || (!env.ALLOW_ADMIN_SIGNUP && env.isProduction)) {
        throw Errors.forbidden('Admin self-registration is disabled in this environment');
      }
      const provided = Buffer.from(body.adminSetupCode || '');
      const expected = Buffer.from(env.ADMIN_SETUP_CODE);
      const valid =
        provided.length > 0 &&
        provided.length === expected.length &&
        crypto.timingSafeEqual(provided, expected);
      if (!valid) {
        throw Errors.forbidden('Invalid Admin Setup Code');
      }
    }

    const existing = await User.findOne({ email: body.email.toLowerCase() });
    if (existing) throw Errors.conflict('An account with this email already exists');

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await User.create({
      name: body.name,
      email: body.email.toLowerCase(),
      phone: body.phone,
      passwordHash,
      role: body.role,
      referralCode: generateCode('MM', 6),
      loyaltyPoints: body.role === 'customer' ? 200 : 0,
    });

    if (body.role === 'seller') {
      const bizName = body.businessName?.trim() || `${body.name}'s Store`;
      const seller = await SellerProfile.create({
        userId: user._id,
        businessName: bizName,
        ownerName: body.name,
        businessCategory: body.businessCategory || 'Electronics',
        businessAddress: {
          line1: 'Market Road',
          city: body.city || 'Bhubaneswar',
          state: body.state || 'Odisha',
          pincode: body.pincode || '751001',
        },
        contactEmail: user.email,
        contactPhone: body.phone || '9876543210',
        approvalStatus: 'pending',
      });
      await Store.create({
        sellerId: seller._id,
        ownerUserId: user._id,
        name: bizName,
        slug: `${slugify(bizName)}-${user._id.toString().slice(-4)}`,
        description: `Welcome to ${bizName} on SahooMart AI.`,
        category: body.businessCategory || 'Electronics',
        city: body.city || 'Bhubaneswar',
        state: body.state || 'Odisha',
        pincode: body.pincode || '751001',
        isActive: false,
      });
    } else if (body.role === 'delivery_partner') {
      await DeliveryProfile.create({
        userId: user._id,
        vehicleType: body.vehicleType || 'motorcycle',
        vehicleNumber: body.vehicleNumber || 'OD-02-XX-0000',
        licenseNumber: body.licenseNumber || 'DL-PENDING',
        city: body.city || 'Bhubaneswar',
        servicePincodes: [body.pincode || '751001', '751002', '751003'],
        approvalStatus: 'pending',
        isOnline: false,
      });
    }

    const tokenPayload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    };
    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    await RefreshSession.create({
      userId: user._id,
      tokenHash: hashToken(refreshToken),
      userAgent: req.headers['user-agent'],
      ip: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    setAuthCookies(res, accessToken, refreshToken);
    await recordAudit({
      actorUserId: user._id.toString(),
      actorName: user.name,
      actorRole: user.role,
      action: user.role === 'super_admin' ? 'SUPER_ADMIN_REGISTERED' : 'USER_REGISTERED',
      entityType: 'User',
      entityId: user._id.toString(),
    });

    return sendSuccess(
      res,
      {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isDemo: false,
          loyaltyPoints: user.loyaltyPoints,
          loyaltyTier: user.loyaltyTier,
          referralCode: user.referralCode,
          sellerApprovalStatus: body.role === 'seller' ? 'pending' : undefined,
          deliveryApprovalStatus: body.role === 'delivery_partner' ? 'pending' : undefined,
        },
        accessToken,
      },
      201,
      body.role === 'customer'
        ? 'Account created successfully'
        : 'Application submitted! Pending admin approval before live operations.'
    );
  } catch (err) {
    next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user) throw Errors.unauthorized('Invalid email or password');
    if (user.status !== 'active') throw Errors.forbidden('Your account is suspended or deactivated');

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw Errors.unauthorized('Invalid email or password');

    user.lastLoginAt = new Date();
    await user.save();

    const tokenPayload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    };
    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    await RefreshSession.create({
      userId: user._id,
      tokenHash: hashToken(refreshToken),
      userAgent: req.headers['user-agent'],
      ip: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    setAuthCookies(res, accessToken, refreshToken);

    const [sellerProfile, deliveryProfile] = await Promise.all([
      user.role === 'seller' ? SellerProfile.findOne({ userId: user._id }).lean() : null,
      user.role === 'delivery_partner' ? DeliveryProfile.findOne({ userId: user._id }).lean() : null,
    ]);

    return sendSuccess(res, {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isDemo: Boolean(user.isDemo),
        avatar: user.avatar,
        loyaltyPoints: user.loyaltyPoints,
        loyaltyTier: user.loyaltyTier,
        referralCode: user.referralCode,
        preferences: user.preferences,
        sellerApprovalStatus: sellerProfile?.approvalStatus,
        deliveryApprovalStatus: deliveryProfile?.approvalStatus,
      },
      accessToken,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies?.mm_refresh_token || req.body?.refreshToken;
    if (!token) throw Errors.unauthorized('Refresh token missing');

    const payload = verifyRefreshToken(String(token));
    const tokenHash = hashToken(String(token));
    const session = await RefreshSession.findOne({ tokenHash, revokedAt: { $exists: false } });
    if (!session) throw Errors.unauthorized('Refresh session revoked or invalid');

    const user = await User.findById(payload.sub).lean();
    if (!user || user.status !== 'active') throw Errors.unauthorized('Account inactive');

    // Rotate refresh token
    session.revokedAt = new Date();
    await session.save();

    const newPayload = { sub: user._id.toString(), email: user.email, role: user.role, name: user.name };
    const accessToken = signAccessToken(newPayload);
    const newRefresh = signRefreshToken(newPayload);

    await RefreshSession.create({
      userId: user._id,
      tokenHash: hashToken(newRefresh),
      userAgent: req.headers['user-agent'],
      ip: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    setAuthCookies(res, accessToken, newRefresh);
    return sendSuccess(res, { accessToken });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res) => {
  const token = req.cookies?.mm_refresh_token;
  if (token) {
    await RefreshSession.updateOne({ tokenHash: hashToken(String(token)) }, { revokedAt: new Date() });
  }
  res.clearCookie('mm_access_token', { path: '/' });
  res.clearCookie('mm_refresh_token', { path: '/' });
  return sendSuccess(res, { loggedOut: true }, 200, 'Signed out successfully');
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user!.id).lean();
    if (!user) throw Errors.notFound('User not found');
    const [sellerProfile, deliveryProfile, store, addresses] = await Promise.all([
      user.role === 'seller' ? SellerProfile.findOne({ userId: user._id }).lean() : null,
      user.role === 'delivery_partner' ? DeliveryProfile.findOne({ userId: user._id }).lean() : null,
      user.role === 'seller' ? Store.findOne({ ownerUserId: user._id }).lean() : null,
      Address.find({ userId: user._id }).sort({ isDefaultShipping: -1, createdAt: -1 }).lean(),
    ]);
    return sendSuccess(res, {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isDemo: Boolean(user.isDemo),
      avatar: user.avatar,
      language: user.language,
      loyaltyPoints: user.loyaltyPoints,
      loyaltyTier: user.loyaltyTier,
      referralCode: user.referralCode,
      preferences: user.preferences,
      followedStores: user.followedStores,
      sellerProfile,
      deliveryProfile,
      store,
      addresses,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/avatar', authenticate, uploadImage.single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) throw Errors.badRequest('Please select a profile photo image');
    const avatarUrl = await saveFileToDb(req.file);
    await User.findByIdAndUpdate(req.user!.id, { $set: { avatar: avatarUrl } });
    return sendSuccess(res, { avatar: avatarUrl }, 200, 'Profile photo uploaded');
  } catch (err) {
    next(err);
  }
});

router.put('/profile', authenticate, async (req, res, next) => {
  try {
    // Email ID is intentionally NOT editable here for account identity integrity
    const { name, phone, avatar, language, preferences, address } = req.body;
    const update: Record<string, unknown> = {};
    if (name !== undefined && String(name).trim()) update.name = String(name).trim().slice(0, 100);
    if (phone !== undefined) update.phone = String(phone).trim().slice(0, 20);
    if (avatar !== undefined && (avatar === '' || /^(\/uploads\/|https?:\/\/)/i.test(String(avatar)))) {
      update.avatar = String(avatar).trim();
    }
    if (language) update.language = String(language);
    if (preferences && typeof preferences === 'object') update.preferences = preferences;

    const user = await User.findByIdAndUpdate(req.user!.id, { $set: update }, { new: true }).lean();
    if (!user) throw Errors.notFound('User not found');

    let defaultAddress = await Address.findOne({ userId: req.user!.id, isDefaultShipping: true });

    if (address && typeof address === 'object') {
      const line1 = String(address.line1 || '').trim();
      const city = String(address.city || '').trim();
      const state = String(address.state || '').trim();
      const pincode = String(address.pincode || '').trim();
      const landmark = address.landmark ? String(address.landmark).trim() : undefined;

      if (line1 || city || state || pincode) {
        if (defaultAddress) {
          defaultAddress.fullName = user.name;
          defaultAddress.phone = user.phone || defaultAddress.phone || '0000000000';
          if (line1) defaultAddress.line1 = line1;
          if (city) defaultAddress.city = city;
          if (state) defaultAddress.state = state;
          if (pincode) defaultAddress.pincode = pincode;
          if (landmark !== undefined) defaultAddress.landmark = landmark;
          await defaultAddress.save();
        } else {
          defaultAddress = await Address.create({
            userId: req.user!.id,
            label: 'Home',
            fullName: user.name,
            phone: user.phone || '0000000000',
            line1: line1 || '-',
            city: city || '-',
            state: state || '-',
            pincode: pincode || '000000',
            landmark,
            isDefaultShipping: true,
            isDefaultBilling: true,
          });
        }
      }
    } else if (defaultAddress && (update.name || update.phone)) {
      defaultAddress.fullName = user.name;
      if (user.phone) defaultAddress.phone = user.phone;
      await defaultAddress.save();
    }

    // Keep seller/delivery display fields synced gracefully
    if (user.role === 'seller') {
      const sellerUpdate: Record<string, unknown> = { ownerName: user.name };
      if (user.phone) sellerUpdate.contactPhone = user.phone;
      if (address && typeof address === 'object') {
        if (address.line1) sellerUpdate['businessAddress.line1'] = String(address.line1).trim();
        if (address.city) sellerUpdate['businessAddress.city'] = String(address.city).trim();
        if (address.state) sellerUpdate['businessAddress.state'] = String(address.state).trim();
        if (address.pincode) sellerUpdate['businessAddress.pincode'] = String(address.pincode).trim();
      }
      await SellerProfile.updateOne({ userId: user._id }, { $set: sellerUpdate });
    } else if (user.role === 'delivery_partner' && address?.city) {
      await DeliveryProfile.updateOne({ userId: user._id }, { $set: { city: String(address.city).trim() } });
    }

    const addresses = await Address.find({ userId: req.user!.id }).sort({ isDefaultShipping: -1, createdAt: -1 }).lean();
    return sendSuccess(
      res,
      {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isDemo: Boolean(user.isDemo),
        avatar: user.avatar,
        defaultAddress: defaultAddress ? defaultAddress.toObject() : addresses[0] || null,
        addresses,
      },
      200,
      'Profile updated successfully'
    );
  } catch (err) {
    next(err);
  }
});

router.get('/addresses', authenticate, async (req, res, next) => {
  try {
    const addresses = await Address.find({ userId: req.user!.id }).sort({ isDefaultShipping: -1, createdAt: -1 }).lean();
    return sendSuccess(res, addresses);
  } catch (err) {
    next(err);
  }
});

router.post('/addresses', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      label: z.string().default('Home'),
      fullName: z.string().min(2),
      phone: z.string().min(6),
      line1: z.string().min(3),
      line2: z.string().optional(),
      city: z.string().min(2),
      state: z.string().min(2),
      pincode: z.string().min(4).max(10),
      landmark: z.string().optional(),
      isDefaultShipping: z.boolean().optional(),
    });
    const data = schema.parse(req.body);
    if (data.isDefaultShipping) {
      await Address.updateMany({ userId: req.user!.id }, { isDefaultShipping: false });
    }
    const created = await Address.create({ ...data, userId: req.user!.id });
    return sendSuccess(res, created, 201, 'Address added');
  } catch (err) {
    next(err);
  }
});

router.delete('/addresses/:id', authenticate, async (req, res, next) => {
  try {
    await Address.deleteOne({ _id: req.params.id, userId: req.user!.id });
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

router.get('/demo-accounts', (_req, res) => {
  if (!env.ENABLE_DEMO_ACCOUNTS) {
    return sendSuccess(res, []);
  }
  return sendSuccess(res, [
    { role: 'customer', label: 'Customer', email: 'customer@mosaicmarket.dev', password: 'Password123!' },
    { role: 'seller', label: 'Seller (Approved)', email: 'seller@mosaicmarket.dev', password: 'Password123!' },
    { role: 'delivery_partner', label: 'Delivery Partner', email: 'delivery@mosaicmarket.dev', password: 'Password123!' },
    { role: 'super_admin', label: 'Super Admin', email: 'admin@mosaicmarket.dev', password: 'Password123!' },
  ]);
});

export default router;
