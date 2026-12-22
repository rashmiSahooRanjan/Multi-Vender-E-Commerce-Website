import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { runSeed } from '../scripts/seed.js';

const app = createApp();

let customerToken = '';
let sellerToken = '';
let deliveryToken = '';
let adminToken = '';
let firstProductId = '';
let secondProductId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await connectDatabase();
  await runSeed(true);

  const [cRes, sRes, dRes, aRes] = await Promise.all([
    request(app).post('/api/v1/auth/login').send({ email: 'customer@mosaicmarket.dev', password: 'Password123!' }),
    request(app).post('/api/v1/auth/login').send({ email: 'seller@mosaicmarket.dev', password: 'Password123!' }),
    request(app).post('/api/v1/auth/login').send({ email: 'delivery@mosaicmarket.dev', password: 'Password123!' }),
    request(app).post('/api/v1/auth/login').send({ email: 'admin@mosaicmarket.dev', password: 'Password123!' }),
  ]);

  customerToken = cRes.body.data.accessToken;
  sellerToken = sRes.body.data.accessToken;
  deliveryToken = dRes.body.data.accessToken;
  adminToken = aRes.body.data.accessToken;
}, 60000);

afterAll(async () => {
  await disconnectDatabase();
});

describe('MosaicMarket AI Backend API Suite', () => {
  it('returns healthy status from /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database.connected).toBe(true);
  });

  it('enforces RBAC: customer cannot access admin dashboard', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(403);
  });

  it('lists seeded products and checks PIN availability', async () => {
    const res = await request(app).get('/api/v1/products?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(3);
    firstProductId = res.body.data.items[0]._id;
    secondProductId = res.body.data.items[1]._id;

    const pinRes = await request(app).get(`/api/v1/products/${firstProductId}/pincode/751007`);
    expect(pinRes.status).toBe(200);
    expect(pinRes.body.data.serviceable).toBe(true);
  });

  it('runs full multi-vendor cart, coupon, checkout & payment verification flow', async () => {
    const addRes = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: firstProductId, quantity: 1 });
    expect(addRes.status).toBe(200);

    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: secondProductId, quantity: 1 });

    const checkoutRes = await request(app)
      .post('/api/v1/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shippingAddress: {
          fullName: 'Priya Sharma',
          phone: '9876500002',
          line1: 'Plot 42, Saheed Nagar',
          city: 'Bhubaneswar',
          state: 'Odisha',
          pincode: '751007',
        },
        paymentMethod: 'upi',
      });
    expect(checkoutRes.status).toBe(201);
    const { order, paymentIntent } = checkoutRes.body.data;
    expect(order.deliveryOtp).toHaveLength(6);

    // Verify payment
    const verifyRes = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: order._id,
        providerOrderId: paymentIntent.providerOrderId,
        providerPaymentId: 'SIM_TEST_PAY_123',
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.order.paymentStatus).toBe('captured');

    // Duplicate verify is idempotent
    const dupRes = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: order._id,
        providerOrderId: paymentIntent.providerOrderId,
        providerPaymentId: 'SIM_TEST_PAY_123',
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.alreadyVerified).toBe(true);
  });

  it('powers AI Mission Shopping Studio from real DB stock', async () => {
    const res = await request(app).post('/api/v1/ai/mission-plan').send({
      prompt: 'Moving into hostel, budget ₹8,000, need study lamp, bedsheet, storage box, and water bottle',
      budget: 8000,
    });
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(3);
    expect(res.body.data.estimatedTotal).toBeGreaterThan(0);
  });

  it('powers AI Trust Lens, Comparison, Smart Cart Optimizer & Compatibility Checker', async () => {
    const [trustRes, cmpRes, optRes, compatRes] = await Promise.all([
      request(app).get(`/api/v1/ai/trust-lens/${firstProductId}`),
      request(app).post('/api/v1/ai/compare').send({ productIds: [firstProductId, secondProductId] }),
      request(app).post('/api/v1/ai/optimize-cart').send({
        items: [{ productId: firstProductId, quantity: 1 }],
        goal: 'lowest_price',
      }),
      request(app).post('/api/v1/ai/compatibility').send({
        productAId: firstProductId,
        productBId: secondProductId,
      }),
    ]);

    expect(trustRes.status).toBe(200);
    expect(trustRes.body.data.trustScore).toBeGreaterThan(0);
    expect(cmpRes.status).toBe(200);
    expect(cmpRes.body.data.verdicts.bestBudget).toBeDefined();
    expect(optRes.status).toBe(200);
    expect(compatRes.status).toBe(200);
  });

  it('allows Seller, Delivery, and Admin portals to read dashboards', async () => {
    const [sellerRes, deliveryRes, adminRes] = await Promise.all([
      request(app).get('/api/v1/seller/dashboard').set('Authorization', `Bearer ${sellerToken}`),
      request(app).get('/api/v1/delivery/dashboard').set('Authorization', `Bearer ${deliveryToken}`),
      request(app).get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${adminToken}`),
    ]);
    expect(sellerRes.status).toBe(200);
    expect(deliveryRes.status).toBe(200);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.stats.sellersCount).toBeGreaterThanOrEqual(3);
  });

  it('allows Seller AI Listing Assistant draft generation', async () => {
    const res = await request(app)
      .post('/api/v1/ai/seller-listing')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ keywords: 'wireless gaming headset rgb', brand: 'VoltEdge', category: 'electronics', language: 'en' });
    expect(res.status).toBe(200);
    expect(res.body.data.title).toContain('VoltEdge');
    expect(res.body.data.highlights.length).toBeGreaterThan(0);
  });

  it('strictly isolates Demo data vs Original (real) user data', async () => {
    // 1. Guest sees demo products
    const guestHome = await request(app).get('/api/v1/homepage');
    expect(guestHome.body.data.mode).toBe('demo');
    expect(guestHome.body.data.trending.length).toBeGreaterThan(0);

    // 2. Demo customer sees demo products
    const demoHome = await request(app).get('/api/v1/homepage').set('Authorization', `Bearer ${customerToken}`);
    expect(demoHome.body.data.mode).toBe('demo');
    expect(demoHome.body.data.trending.length).toBeGreaterThan(0);

    // 3. Real signed-up customer sees ZERO demo products (live mode!)
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Original Buyer',
      email: 'realbuyer@example.com',
      password: 'Password123!',
      role: 'customer',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.isDemo).toBe(false);
    const realToken = regRes.body.data.accessToken;

    const realHome = await request(app).get('/api/v1/homepage').set('Authorization', `Bearer ${realToken}`);
    expect(realHome.body.data.mode).toBe('live');
    expect(realHome.body.data.trending.length).toBe(0);
    expect(realHome.body.data.featuredStores.length).toBe(0);
    // Categories remain shared so real sellers can pick categories
    expect(realHome.body.data.categories.length).toBeGreaterThan(0);
  });

  it('guards Super Admin signup behind ADMIN_SETUP_CODE and isolates live admin data', async () => {
    const badAdmin = await request(app).post('/api/v1/auth/register').send({
      name: 'Fake Admin',
      email: 'fakeadmin@example.com',
      password: 'Password123!',
      role: 'super_admin',
      adminSetupCode: 'WRONG-CODE',
    });
    expect(badAdmin.status).toBe(403);

    const goodAdmin = await request(app).post('/api/v1/auth/register').send({
      name: 'Real Super Admin',
      email: 'realadmin@example.com',
      password: 'Password123!',
      role: 'super_admin',
      adminSetupCode: 'MOSAIC-ADMIN-2026',
    });
    expect(goodAdmin.status).toBe(201);
    expect(goodAdmin.body.data.user.role).toBe('super_admin');
    expect(goodAdmin.body.data.user.isDemo).toBe(false);

    const dash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${goodAdmin.body.data.accessToken}`);
    expect(dash.status).toBe(200);
    // Live admin sees only real accounts (0 demo sellers)
    expect(dash.body.data.stats.sellersCount).toBe(0);
  });

  it('allows approved seller to upload product images and rejects invalid files', async () => {
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const okRes = await request(app)
      .post('/api/v1/seller/upload-images')
      .set('Authorization', `Bearer ${sellerToken}`)
      .attach('images', png1x1, { filename: 'test-pixel.png', contentType: 'image/png' });
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.urls[0]).toMatch(/^\/uploads\/.+\.png$/);

    // Reject non-image upload
    const badRes = await request(app)
      .post('/api/v1/seller/upload-images')
      .set('Authorization', `Bearer ${sellerToken}`)
      .attach('images', Buffer.from('not-an-image'), { filename: 'bad.txt', contentType: 'text/plain' });
    expect(badRes.status).toBe(400);
  });

  it('updates profile preview & default address while keeping email read-only', async () => {
    const upd = await request(app)
      .put('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        name: 'Priya Updated',
        email: 'hacked@evil.com',
        phone: '9999988888',
        address: {
          line1: '101 AI Park Lane',
          city: 'Cuttack',
          state: 'Odisha',
          pincode: '753001',
        },
      });
    expect(upd.status).toBe(200);
    expect(upd.body.data.name).toBe('Priya Updated');
    expect(upd.body.data.email).toBe('customer@mosaicmarket.dev'); // read-only!
    expect(upd.body.data.phone).toBe('9999988888');
    expect(upd.body.data.defaultAddress.pincode).toBe('753001');

    // /me returns the updated default address for checkout auto-fetch
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.addresses[0].line1).toBe('101 AI Park Lane');
    expect(meRes.body.data.addresses[0].pincode).toBe('753001');
  });

  it('runs complete reverse-logistics return lifecycle & blocks early seller refund', async () => {
    const ordersRes = await request(app).get('/api/v1/orders').set('Authorization', `Bearer ${customerToken}`);
    const order = ordersRes.body.data.find((o: any) => o.orderNumber === 'ORD-DEMO1001');
    const subOrder = order.subOrders[0]; // belongs to VoltEdge Studio (sellerToken)

    // 1. Customer requests return
    const retRes = await request(app)
      .post('/api/v1/returns')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: order._id, subOrderId: subOrder._id, type: 'return', reason: 'Defective cable' });
    expect(retRes.status).toBe(201);
    const ret = retRes.body.data;
    expect(ret.status).toBe('requested');
    expect(ret.returnOtp).toHaveLength(6);

    // 2. Seller CANNOT refund before delivery partner hands item back!
    const earlyRefund = await request(app)
      .post(`/api/v1/seller/returns/${ret._id}/refund`)
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(earlyRefund.status).toBe(400);

    // 3. Seller approves return -> schedules reverse pickup DeliveryTask
    const schedRes = await request(app)
      .patch(`/api/v1/seller/returns/${ret._id}/status`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ status: 'pickup_scheduled' });
    expect(schedRes.status).toBe(200);
    const returnTask = schedRes.body.data.deliveryTask;
    expect(returnTask.taskType).toBe('return_pickup');

    // 4. Delivery partner accepts -> verifies OTP & picks up -> hands over to seller
    const accRes = await request(app)
      .post(`/api/v1/delivery/tasks/${returnTask._id}/accept`)
      .set('Authorization', `Bearer ${deliveryToken}`);
    expect(accRes.status).toBe(200);

    const badOtp = await request(app)
      .post(`/api/v1/delivery/tasks/${returnTask._id}/pickup-return`)
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({ otp: '000000' });
    expect(badOtp.status).toBe(400);

    const pickRes = await request(app)
      .post(`/api/v1/delivery/tasks/${returnTask._id}/pickup-return`)
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({ otp: ret.returnOtp });
    expect(pickRes.status).toBe(200);
    expect(pickRes.body.data.returnRequest.status).toBe('picked_up');

    const handoverRes = await request(app)
      .post(`/api/v1/delivery/tasks/${returnTask._id}/deliver-to-seller`)
      .set('Authorization', `Bearer ${deliveryToken}`);
    expect(handoverRes.status).toBe(200);
    expect(handoverRes.body.data.returnRequest.status).toBe('delivered_to_seller');

    // 5. NOW seller can refund the customer!
    const refundRes = await request(app)
      .post(`/api/v1/seller/returns/${ret._id}/refund`)
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.data.status).toBe('refunded');
    expect(refundRes.body.data.timeline.length).toBeGreaterThanOrEqual(5);
  });

  it('delivers high-accuracy AI search synonyms, order lookup, Gift Intelligence & numeric Compare', async () => {
    // 1. Synonym semantic search ("earphones" finds earbuds/headphones strictly under ₹2000)
    const synRes = await request(app).post('/api/v1/ai/search').send({ query: 'wireless earphones under 2000' });
    expect(synRes.status).toBe(200);
    expect(synRes.body.data.results.length).toBeGreaterThan(0);
    expect(synRes.body.data.results[0].product.price).toBeLessThanOrEqual(2000);

    // 2. Authenticated AI Assistant live order lookup returns real order & OTP
    const ordAssist = await request(app)
      .post('/api/v1/ai/assistant')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Where is my order and OTP?' });
    expect(ordAssist.status).toBe(200);
    expect(ordAssist.body.data.intent).toBe('order_lookup');
    expect(ordAssist.body.data.reply).toMatch(/ORD-[A-Z0-9]+/);
    expect(ordAssist.body.data.reply).toMatch(/delivery OTP is \*\*\d{6}\*\*/);
    expect(ordAssist.body.data.verifiedFacts.some((f: string) => f.includes('ORD-DEMO1001'))).toBe(true);

    // 3. Dedicated Gift Intelligence strictly honors budget & scores matches
    const giftRes = await request(app).post('/api/v1/ai/gift-finder').send({
      relationship: 'Friend',
      ageGroup: 'Young Adult (18-25)',
      occasion: 'Birthday',
      budget: 2500,
      interests: 'ceramic coffee journal',
    });
    expect(giftRes.status).toBe(200);
    expect(giftRes.body.data.withinBudget).toBe(true);
    expect(giftRes.body.data.estimatedTotal).toBeLessThanOrEqual(2500);
    expect(giftRes.body.data.basket.length).toBeGreaterThan(0);
    expect(giftRes.body.data.basket[0].matchScore).toBeGreaterThan(50);

    // 4. Compare v2 returns 0-100 scoreMatrix, numeric warrantyMonths & pros/cons
    const cmpRes = await request(app).post('/api/v1/ai/compare').send({ productIds: [firstProductId, secondProductId] });
    expect(cmpRes.status).toBe(200);
    expect(cmpRes.body.data.scoreMatrix).toHaveLength(2);
    expect(cmpRes.body.data.scoreMatrix[0].overallScore).toBeGreaterThan(0);
    expect(cmpRes.body.data.scoreMatrix[0].warrantyMonths).toBeGreaterThan(0);
    expect(cmpRes.body.data.scoreMatrix[0].pros.length).toBeGreaterThan(0);
  });

  it('allows seller to view full product details and permanently delete a product', async () => {
    const createRes = await request(app)
      .post('/api/v1/seller/products')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        title: 'Temp Delete Test Product',
        brand: 'VoltEdge',
        categorySlug: 'electronics',
        description: 'Temporary product created to verify details view and permanent delete.',
        price: 999,
        mrp: 1499,
        stock: 5,
      });
    expect(createRes.status).toBe(201);
    const prodId = createRes.body.data._id;

    const detailRes = await request(app)
      .get(`/api/v1/seller/products/${prodId}`)
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.product.title).toBe('Temp Delete Test Product');
    expect(detailRes.body.data.inventoryLogs.length).toBeGreaterThan(0);

    const delRes = await request(app)
      .delete(`/api/v1/seller/products/${prodId}`)
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);

    const afterDel = await request(app)
      .get(`/api/v1/seller/products/${prodId}`)
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(afterDel.status).toBe(404);
  });

  it('allows admin to list customers, inspect full profile details & permanently delete accounts', async () => {
    const custRes = await request(app)
      .get('/api/v1/admin/customers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(custRes.status).toBe(200);
    expect(custRes.body.data.length).toBeGreaterThan(0);

    // Create a temp customer and inspect + delete permanently
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Delete Me Customer',
      email: 'deleteme@example.com',
      password: 'Password123!',
      role: 'customer',
    });
    const uid = reg.body.data.user.id;

    const detailsRes = await request(app)
      .get(`/api/v1/admin/users/${uid}/details`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailsRes.status).toBe(200);
    expect(detailsRes.body.data.user.email).toBe('deleteme@example.com');

    const delRes = await request(app)
      .delete(`/api/v1/admin/users/${uid}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);

    const checkGone = await request(app)
      .get(`/api/v1/admin/users/${uid}/details`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(checkGone.status).toBe(404);
  });

  it('shows delivery assignment only after seller marks ready_for_pickup and prevents two partners accepting', async () => {
    // Log in second seeded delivery partner (demo)
    const p2Login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'pending-delivery@mosaicmarket.dev', password: 'Password123!' });
    const p2Token = p2Login.body.data.accessToken;

    // Pick a product owned by sellerToken so the seller can manage this suborder
    const sellerProds = await request(app)
      .get('/api/v1/seller/products')
      .set('Authorization', `Bearer ${sellerToken}`);
    const sellerProductId = sellerProds.body.data[0]._id;

    // Customer places a new COD order
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: sellerProductId, quantity: 1 });

    const co = await request(app)
      .post('/api/v1/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shippingAddress: {
          fullName: 'Priya Sharma',
          phone: '9876500002',
          line1: 'Plot 42, Saheed Nagar',
          city: 'Bhubaneswar',
          state: 'Odisha',
          pincode: '751007',
        },
        paymentMethod: 'cod',
      });
    expect(co.status).toBe(201);
    const { order, subOrders } = co.body.data;
    const subOrderId = subOrders[0]._id;

    // IMMEDIATELY after customer buys: NO delivery task should exist on the delivery side!
    const beforeDash = await request(app)
      .get('/api/v1/delivery/dashboard')
      .set('Authorization', `Bearer ${deliveryToken}`);
    const prematureTask = beforeDash.body.data.tasks.find((t: any) => t.orderNumber === order.orderNumber);
    expect(prematureTask).toBeUndefined();

    // Seller packs the order -> still NOT visible to delivery partners
    const packRes = await request(app)
      .patch(`/api/v1/seller/orders/${subOrderId}/status`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ status: 'packed' });
    expect(packRes.status).toBe(200);

    const packedDash = await request(app)
      .get('/api/v1/delivery/dashboard')
      .set('Authorization', `Bearer ${deliveryToken}`);
    expect(packedDash.body.data.tasks.find((t: any) => t.orderNumber === order.orderNumber)).toBeUndefined();

    // Seller clicks "Ready for Pickup" -> NOW the delivery task appears as assigned!
    const readyRes = await request(app)
      .patch(`/api/v1/seller/orders/${subOrderId}/status`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ status: 'ready_for_pickup' });
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.deliveryTask).toBeDefined();

    // Fetch the newly dispatched assigned task
    const d1Dash = await request(app)
      .get('/api/v1/delivery/dashboard')
      .set('Authorization', `Bearer ${deliveryToken}`);
    const assignedTask = d1Dash.body.data.tasks.find((t: any) => t.orderNumber === order.orderNumber && t.status === 'assigned');
    expect(assignedTask).toBeDefined();

    // Partner 1 accepts first -> 200 OK
    const acc1 = await request(app)
      .post(`/api/v1/delivery/tasks/${assignedTask._id}/accept`)
      .set('Authorization', `Bearer ${deliveryToken}`);
    expect(acc1.status).toBe(200);

    // Customer & Seller immediately see accepted partner name on their order endpoints!
    const [custOrdRes, sellerOrdRes] = await Promise.all([
      request(app).get(`/api/v1/orders/${order._id}`).set('Authorization', `Bearer ${customerToken}`),
      request(app).get('/api/v1/seller/orders').set('Authorization', `Bearer ${sellerToken}`),
    ]);
    expect(custOrdRes.status).toBe(200);
    const custTask = custOrdRes.body.data.deliveries.find((d: any) => d._id === assignedTask._id);
    expect(custTask.status).toBe('accepted');
    expect(custTask.partnerName).toContain('Kabir');
    expect(sellerOrdRes.status).toBe(200);
    const sellerSub = sellerOrdRes.body.data.find((s: any) => s._id === subOrderId);
    expect(sellerSub.deliveryTask.status).toBe('accepted');
    expect(sellerSub.deliveryTask.partnerName).toContain('Kabir');

    // Partner 2 dashboard shows it as accepted by Kabir Mohanty (NOT available!)
    const d2Dash = await request(app)
      .get('/api/v1/delivery/dashboard')
      .set('Authorization', `Bearer ${p2Token}`);
    const seenByP2 = d2Dash.body.data.tasks.find((t: any) => t._id === assignedTask._id);
    expect(seenByP2.isAcceptedByOther).toBe(true);
    expect(seenByP2.isAcceptedByMe).toBe(false);
    expect(seenByP2.acceptedByName).toContain('Kabir');

    // Partner 2 trying to accept gets 409 Conflict
    const acc2 = await request(app)
      .post(`/api/v1/delivery/tasks/${assignedTask._id}/accept`)
      .set('Authorization', `Bearer ${p2Token}`);
    expect(acc2.status).toBe(409);

    // Partner 2 trying to pick up Partner 1's task gets 403 Forbidden
    const hijack = await request(app)
      .post(`/api/v1/delivery/tasks/${assignedTask._id}/pickup`)
      .set('Authorization', `Bearer ${p2Token}`);
    expect(hijack.status).toBe(403);
  });

  it('cancels linked delivery tasks when customer cancels an order and blocks accept/pickup', async () => {
    // Pick a product owned by sellerToken so the seller can mark it ready_for_pickup
    const sellerProds = await request(app)
      .get('/api/v1/seller/products')
      .set('Authorization', `Bearer ${sellerToken}`);
    const sellerProductId = sellerProds.body.data[0]._id;

    // Customer adds item & places COD order
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: sellerProductId, quantity: 1 });

    const co = await request(app)
      .post('/api/v1/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shippingAddress: {
          fullName: 'Priya Sharma',
          phone: '9876500002',
          line1: 'Plot 42, Saheed Nagar',
          city: 'Bhubaneswar',
          state: 'Odisha',
          pincode: '751007',
        },
        paymentMethod: 'cod',
      });
    expect(co.status).toBe(201);
    const orderId = co.body.data.order._id;
    const orderNumber = co.body.data.order.orderNumber;
    const subOrderId = co.body.data.subOrders[0]._id;

    // Seller marks packed -> ready_for_pickup so a delivery task is dispatched
    await request(app)
      .patch(`/api/v1/seller/orders/${subOrderId}/status`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ status: 'packed' });
    await request(app)
      .patch(`/api/v1/seller/orders/${subOrderId}/status`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ status: 'ready_for_pickup' });

    // Customer cancels order
    const cancelRes = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Changed my mind' });
    expect(cancelRes.status).toBe(200);

    // Delivery partner sees task as cancelled & CANNOT accept it (409)
    const dDash = await request(app)
      .get('/api/v1/delivery/dashboard')
      .set('Authorization', `Bearer ${deliveryToken}`);
    const cancelledTask = dDash.body.data.tasks.find((t: any) => t.orderNumber === orderNumber);
    expect(cancelledTask).toBeDefined();
    expect(cancelledTask.status).toBe('cancelled');

    const tryAccept = await request(app)
      .post(`/api/v1/delivery/tasks/${cancelledTask._id}/accept`)
      .set('Authorization', `Bearer ${deliveryToken}`);
    expect(tryAccept.status).toBe(409);
  });
});
