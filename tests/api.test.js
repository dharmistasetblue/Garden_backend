const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
require('dotenv').config();

const { connectDB } = require('../config/db');
const { createApp } = require('../app');
const { runSeed } = require('../utils/seed');

let app;
let adminToken;
let customerToken;
let sampleProductId;
let createdOrderId;
let createdInvoiceId;

describe('Two Leaves Backend API Integration Tests', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/two_leaves');
    await runSeed();
    app = createApp();
  });

  after(async () => {
    await mongoose.connection.close();
  });

  it('fetches public settings, categories, products, banners, services, and pages', async () => {
    const [settingsRes, catRes, prodRes, bannerRes, svcRes, pageRes] = await Promise.all([
      request(app).get('/api/v1/settings/public'),
      request(app).get('/api/v1/categories'),
      request(app).get('/api/v1/products'),
      request(app).get('/api/v1/banners'),
      request(app).get('/api/v1/services'),
      request(app).get('/api/v1/pages/about-us'),
    ]);

    assert.equal(settingsRes.status, 200);
    assert.equal(settingsRes.body.settings.businessInfo.name, 'TWO LEAVES');
    assert.equal(catRes.status, 200);
    assert.ok(catRes.body.categories.length >= 10);
    assert.equal(prodRes.status, 200);
    assert.ok(prodRes.body.products.length >= 10);
    const inStock = prodRes.body.products.find((p) => p.stockQuantity >= 5);
    assert.ok(inStock, 'Expected at least one seeded product with stock >= 5');
    sampleProductId = inStock._id;
    assert.equal(bannerRes.status, 200);
    assert.ok(bannerRes.body.banners.length >= 2);
    assert.equal(svcRes.status, 200);
    assert.ok(svcRes.body.services.length >= 7);
    assert.equal(pageRes.status, 200);
    assert.equal(pageRes.body.page.slug, 'about-us');
  });

  it('authenticates admin and customer separately and enforces RBAC', async () => {
    const adminLogin = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@twoleaves.com', password: 'Admin@123' });
    assert.equal(adminLogin.status, 200);
    assert.ok(adminLogin.body.token);
    adminToken = adminLogin.body.token;

    const custLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'customer@twoleaves.com', password: 'Customer@123' });
    assert.equal(custLogin.status, 200);
    assert.ok(custLogin.body.token);
    customerToken = custLogin.body.token;

    // Customer must be blocked from admin endpoints
    const forbidden = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(forbidden.status, 403);

    // Admin can access dashboard stats
    const dash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dash.status, 200);
    assert.ok(dash.body.stats.totalProducts >= 10);
    assert.ok(dash.body.stats.totalOrders >= 3);
  });

  it('calculates totals on backend, places COD order, auto-issues unique invoice & generates PDF', async () => {
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        items: [{ product: sampleProductId, quantity: 2 }],
        paymentMethod: 'COD',
        shippingAddress: {
          fullName: 'Aarav Patel',
          phone: '+91 98250 11223',
          addressLine1: '12 Palm Grove',
          city: 'Ahmedabad',
          state: 'Gujarat',
          postalCode: '380015',
          country: 'India',
        },
      });

    assert.equal(orderRes.status, 201);
    assert.ok(orderRes.body.order._id);
    assert.ok(orderRes.body.invoice.invoiceNumber.startsWith('INV-'));
    createdOrderId = orderRes.body.order._id;
    createdInvoiceId = orderRes.body.invoice._id;

    // Re-triggering invoice generation for same order must NOT create a duplicate
    const dupRes = await request(app)
      .post('/api/v1/admin/invoices')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId: createdOrderId });
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.body.alreadyExisted, true);
    assert.equal(dupRes.body.invoice._id, createdInvoiceId);

    // Download Invoice PDF
    const pdfRes = await request(app)
      .get(`/api/v1/invoices/${createdInvoiceId}/download`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers['content-type'], 'application/pdf');
    assert.ok(pdfRes.body.toString('utf8', 0, 5).startsWith('%PDF-'));
  });

  it('updates dynamic website settings from admin and reflects immediately in public API', async () => {
    const updateRes = await request(app)
      .put('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessInfo: { tagline: 'Dynamic Nursery Experience' },
      });
    assert.equal(updateRes.status, 200);

    const pubRes = await request(app).get('/api/v1/settings/public');
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.body.settings.businessInfo.tagline, 'Dynamic Nursery Experience');

    // Update logo everywhere from admin
    const logoAllRes = await request(app)
      .post('/api/v1/admin/settings/logo')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ target: 'all', url: '/uploads/seed/logo.png' });
    assert.equal(logoAllRes.status, 200);
    assert.equal(logoAllRes.body.settings.logos.main, '/uploads/seed/logo.png');
    assert.equal(logoAllRes.body.settings.logos.favicon, '/uploads/seed/logo.png');
    assert.equal(logoAllRes.body.settings.invoiceSettings.logoUrl, '/uploads/seed/logo.png');

    // Set dedicated crisp favicon
    const favRes = await request(app)
      .post('/api/v1/admin/settings/favicon')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ url: '/uploads/seed/favicon.png' });
    assert.equal(favRes.status, 200);
    assert.equal(favRes.body.settings.logos.favicon, '/uploads/seed/favicon.png');

    // Restore default tagline
    await request(app)
      .put('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessInfo: { tagline: 'Bring Nature Home — Nursery, Plants & Garden Care' },
      });
  });

  it('creates a manual invoice and issues a credit note cleanly', async () => {
    const manualRes = await request(app)
      .post('/api/v1/admin/invoices')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerDetails: { name: 'Walk-in Gardener', phone: '9999988888' },
        items: [{ name: 'Custom Ceramic Planter', unitPrice: 500, quantity: 2, gstRate: 12, isTaxable: true }],
        paymentMethod: 'Manual',
        paymentStatus: 'Paid',
      });

    assert.equal(manualRes.status, 201);
    assert.equal(manualRes.body.invoice.subtotal, 1000);
    assert.equal(manualRes.body.invoice.gstBreakdown.totalTax, 120);

    const cnRes = await request(app)
      .post(`/api/v1/admin/invoices/${manualRes.body.invoice._id}/credit-note`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Test adjustment' });
    assert.equal(cnRes.status, 201);
    assert.equal(cnRes.body.creditNote.invoiceType, 'Credit Note');
    assert.ok(cnRes.body.creditNote.invoiceNumber.startsWith('CN-'));
  });

  it('creates parent menu and submenu from admin and exposes nested tree publicly', async () => {
    const parentRes = await request(app)
      .post('/api/v1/admin/menus')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        menuType: 'Other',
        menuName: 'Garden Guides',
        menuUrl: '/pages/faq',
        sortOrder: 9,
        isActive: true,
        showInHeader: true,
      });
    assert.equal(parentRes.status, 201);
    const parentId = parentRes.body.menu._id;

    const subRes = await request(app)
      .post('/api/v1/admin/menus')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        parentId,
        menuType: 'CMS',
        menuName: 'Plant Care FAQ',
        menuUrl: '/pages/faq',
        sortOrder: 1,
        isActive: true,
        showInHeader: true,
      });
    assert.equal(subRes.status, 201);

    const publicRes = await request(app).get('/api/v1/menus');
    assert.equal(publicRes.status, 200);
    const createdParent = publicRes.body.headerMenus.find((m) => m._id === parentId);
    assert.ok(createdParent);
    assert.equal(createdParent.submenus.length, 1);
    assert.equal(createdParent.submenus[0].menuName, 'Plant Care FAQ');

    // Cleanup test menu
    const delRes = await request(app)
      .delete(`/api/v1/admin/menus/${parentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(delRes.status, 200);
  });

  it('creates multi-item maintenance invoice with monthly tick, reports due notifications, and generates monthly invoice', async () => {
    // 1. Create a maintenance invoice with monthly reminder ticked
    const invRes = await request(app)
      .post('/api/v1/admin/invoices')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerDetails: { name: 'Riya Sharma', phone: '9898011122' },
        items: [
          { name: 'Lawn Trimming', unitPrice: 800, quantity: 1, gstRate: 5, isTaxable: true },
          { name: 'Soil Top-up', unitPrice: 400, quantity: 2, gstRate: 5, isTaxable: true },
        ],
        shippingChargeOverride: 0,
        enableMonthlyReminder: true,
        scheduleTitle: 'Monthly Lawn & Soil Care',
        billingDay: 5,
      });
    assert.equal(invRes.status, 201);
    assert.equal(invRes.body.invoice.items.length, 2);
    assert.equal(invRes.body.invoice.subtotal, 1600);
    assert.ok(invRes.body.recurringSchedule._id);

    // 2. Create an active schedule whose due date is in the past (1 month elapsed)
    const pastDueRes = await request(app)
      .post('/api/v1/admin/recurring-invoices')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerDetails: { name: 'Due Maintenance Client', phone: '9825099999' },
        title: 'Monthly Terrace Care',
        items: [{ name: 'Garden Maintenance', unitPrice: 1500, quantity: 1, gstRate: 5, isTaxable: true }],
        isActive: true,
        nextDueDate: new Date(Date.now() - 86400000).toISOString(),
      });
    assert.equal(pastDueRes.status, 201);
    const dueId = pastDueRes.body.schedule._id;

    // 3. Verify due notification endpoint includes it
    const dueListRes = await request(app)
      .get('/api/v1/admin/recurring-invoices/due')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dueListRes.status, 200);
    assert.ok(dueListRes.body.dueSchedules.some((s) => s._id === dueId));

    // 4. Generate monthly invoice from notification and verify it clears from due list
    const genRes = await request(app)
      .post(`/api/v1/admin/recurring-invoices/${dueId}/generate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ paymentStatus: 'Pending' });
    assert.equal(genRes.status, 201);
    assert.ok(genRes.body.invoice.invoiceNumber.startsWith('INV-'));

    const dueAfterRes = await request(app)
      .get('/api/v1/admin/recurring-invoices/due')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.ok(!dueAfterRes.body.dueSchedules.some((s) => s._id === dueId));

    // Cleanup test schedules
    await request(app)
      .delete(`/api/v1/admin/recurring-invoices/${invRes.body.recurringSchedule._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    await request(app)
      .delete(`/api/v1/admin/recurring-invoices/${dueId}`)
      .set('Authorization', `Bearer ${adminToken}`);
  });

  it('creates an Estimate with Room/Balcony areas, Pots, Plants, Labour & Extra Expense, generates PDF, and converts to Invoice', async () => {
    const estRes = await request(app)
      .post('/api/v1/admin/invoices')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        invoiceType: 'Estimate',
        includeGst: false,
        customerDetails: { name: 'Veer Vision', phone: '8155810013', address: 'L.P. Savani Road, Adajan' },
        items: [
          { area: 'Balcony', bagSize: '10x10', itemCategory: 'Pot', name: 'Ceramic Pots', unitPrice: 300, quantity: 6 },
          { area: 'Living Room', bagSize: '15x18', itemCategory: 'Plant', name: 'Areca Palm', unitPrice: 500, quantity: 4 },
          { area: 'General', bagSize: '-', isLumpSum: true, itemCategory: 'Labour / Majuri', name: 'Labor Charges (Majuri)', unitPrice: 1500, quantity: 1 },
          { area: 'General', bagSize: '-', isLumpSum: true, itemCategory: 'Fertilizer', name: 'Fertilizer & Transport', unitPrice: 700, quantity: 1 },
        ],
        shippingChargeOverride: 0,
      });

    assert.equal(estRes.status, 201);
    assert.equal(estRes.body.invoice.invoiceType, 'Estimate');
    assert.ok(estRes.body.invoice.invoiceNumber.startsWith('EST-'));
    assert.equal(estRes.body.invoice.grandTotal, 6000);
    assert.equal(estRes.body.invoice.amountInWords, 'Six Thousand only');
    assert.equal(estRes.body.invoice.items[1].bagSize, '15x18');
    assert.equal(estRes.body.invoice.items[2].isLumpSum, true);

    // Estimate PDF renders cleanly
    const pdfRes = await request(app)
      .get(`/api/v1/admin/invoices/${estRes.body.invoice._id}/download`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers['content-type'], 'application/pdf');
    assert.ok(pdfRes.body.toString('utf8', 0, 5).startsWith('%PDF-'));

    // Convert Estimate to Official Invoice
    const convRes = await request(app)
      .post(`/api/v1/admin/invoices/${estRes.body.invoice._id}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ paymentStatus: 'Pending' });
    assert.equal(convRes.status, 201);
    assert.equal(convRes.body.invoice.invoiceType, 'Tax Invoice');
    assert.ok(convRes.body.invoice.invoiceNumber.startsWith('INV-'));
    assert.equal(convRes.body.invoice.grandTotal, 6000);
  });
});
