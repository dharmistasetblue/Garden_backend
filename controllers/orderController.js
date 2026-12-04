const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Payment = require('../models/Payment');
const Invoice = require('../models/Invoice');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { calculateOrderTotals } = require('../services/pricingService');
const { generateUniqueOrderNumber, generateInvoiceForOrder } = require('../services/invoiceService');

async function shouldAutoIssueInvoice(order, settings) {
  const stage = settings?.invoiceSettings?.autoIssueStage || 'OrderConfirmed';
  if (stage === 'OrderPlaced') return true;
  if (stage === 'PaymentPaid') return order.paymentStatus === 'Paid';
  return ['Confirmed', 'Processing', 'Shipped', 'Delivered'].includes(order.orderStatus);
}

// Customer/Public: Preview authoritative backend calculation
exports.calculateTotals = asyncHandler(async (req, res) => {
  const { items, couponCode, shippingState } = req.body;
  const calc = await calculateOrderTotals({ items, couponCode, shippingState });
  res.json({
    success: true,
    summary: {
      items: calc.items,
      subtotal: calc.subtotal,
      discount: calc.discount,
      couponCode: calc.couponCode,
      taxableAmount: calc.taxableAmount,
      taxAmount: calc.taxAmount,
      gstBreakdown: calc.gstBreakdown,
      shippingCharge: calc.shippingCharge,
      grandTotal: calc.grandTotal,
      currency: calc.currency,
      currencySymbol: calc.currencySymbol,
    },
  });
});

// Customer: Place Order
exports.createOrder = asyncHandler(async (req, res) => {
  const { items, shippingAddress, billingAddress, couponCode, paymentMethod = 'COD', notes = '' } = req.body;

  if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.phone || !shippingAddress.addressLine1 || !shippingAddress.city || !shippingAddress.state || !shippingAddress.postalCode) {
    throw new AppError('Complete shipping address is required', 400);
  }

  const calc = await calculateOrderTotals({
    items,
    couponCode,
    shippingState: shippingAddress.state,
  });

  // Deduct stock atomically per product
  for (const item of calc.items) {
    if (item.product) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.product, stockQuantity: { $gte: item.quantity } },
        { $inc: { stockQuantity: -item.quantity } },
        { new: true }
      );
      if (!updated) {
        throw new AppError(`Insufficient stock for ${item.name}`, 400);
      }
    }
  }

  if (calc.couponCode) {
    await Coupon.findOneAndUpdate({ code: calc.couponCode }, { $inc: { usedCount: 1 } });
  }

  const orderNumber = await generateUniqueOrderNumber();
  const isCod = paymentMethod === 'COD';
  const initialStatus = isCod ? 'Confirmed' : 'Pending';

  const order = await Order.create({
    orderNumber,
    user: req.user._id,
    customerSnapshot: {
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone || shippingAddress.phone,
    },
    items: calc.items,
    billingAddress: billingAddress || shippingAddress,
    shippingAddress,
    subtotal: calc.subtotal,
    discount: calc.discount,
    couponCode: calc.couponCode,
    taxAmount: calc.taxAmount,
    shippingCharge: calc.shippingCharge,
    grandTotal: calc.grandTotal,
    currency: calc.currency,
    paymentMethod,
    paymentStatus: 'Pending',
    orderStatus: initialStatus,
    notes,
    statusHistory: [{ status: initialStatus, note: isCod ? 'Cash on Delivery order confirmed' : 'Awaiting online payment' }],
  });

  await Payment.create({
    order: order._id,
    user: req.user._id,
    gateway: isCod ? 'COD' : 'Razorpay',
    method: paymentMethod,
    amount: order.grandTotal,
    currency: order.currency,
    status: 'Pending',
  });

  let invoice = null;
  if (await shouldAutoIssueInvoice(order, calc.settings)) {
    const result = await generateInvoiceForOrder(order);
    invoice = result.invoice;
  }

  res.status(201).json({ success: true, order, invoice });
});

// Customer: My Orders
exports.getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  const orderIds = orders.map((o) => o._id);
  const invoices = await Invoice.find({ order: { $in: orderIds }, invoiceType: 'Tax Invoice' }).select(
    '_id invoiceNumber order grandTotal status'
  );
  const invoiceMap = new Map(invoices.map((inv) => [String(inv.order), inv]));

  const enriched = orders.map((o) => ({
    ...o.toObject(),
    invoice: invoiceMap.get(String(o._id)) || null,
  }));

  res.json({ success: true, orders: enriched });
});

// Customer: Get single own order
exports.getMyOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new AppError('Order not found', 404);
  const invoice = await Invoice.findOne({ order: order._id, invoiceType: 'Tax Invoice' });
  res.json({ success: true, order, invoice });
});

// Admin: List Orders
exports.adminListOrders = asyncHandler(async (req, res) => {
  const { status, paymentStatus, search, page = 1, limit = 30 } = req.query;
  const filter = {};
  if (status) filter.orderStatus = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (search) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { orderNumber: regex },
      { 'customerSnapshot.name': regex },
      { 'customerSnapshot.email': regex },
      { 'customerSnapshot.phone': regex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Order.countDocuments(filter),
  ]);

  res.json({ success: true, orders, total, page: pageNum, totalPages: Math.ceil(total / limitNum) || 1 });
});

// Admin: Get Order Details
exports.adminGetOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) throw new AppError('Order not found', 404);
  const [invoice, payments] = await Promise.all([
    Invoice.findOne({ order: order._id, invoiceType: 'Tax Invoice' }),
    Payment.find({ order: order._id }).sort({ createdAt: -1 }),
  ]);
  res.json({ success: true, order, invoice, payments });
});

// Admin: Create Manual Order
exports.adminCreateOrder = asyncHandler(async (req, res) => {
  const {
    customerSnapshot,
    userId,
    items,
    shippingAddress,
    billingAddress,
    couponCode,
    paymentMethod = 'Manual',
    paymentStatus = 'Paid',
    orderStatus = 'Confirmed',
    notes = '',
    generateInvoice = true,
  } = req.body;

  if (!customerSnapshot?.name || !shippingAddress?.addressLine1) {
    throw new AppError('Customer details and shipping address are required', 400);
  }

  const calc = await calculateOrderTotals({
    items,
    couponCode,
    shippingState: shippingAddress.state,
    isManualOrder: true,
  });

  // Deduct stock for product-backed items when available
  for (const item of calc.items) {
    if (item.product) {
      await Product.findByIdAndUpdate(item.product, { $inc: { stockQuantity: -item.quantity } });
    }
  }

  const orderNumber = await generateUniqueOrderNumber();
  const order = await Order.create({
    orderNumber,
    user: userId || undefined,
    customerSnapshot,
    items: calc.items,
    billingAddress: billingAddress || shippingAddress,
    shippingAddress,
    subtotal: calc.subtotal,
    discount: calc.discount,
    couponCode: calc.couponCode,
    taxAmount: calc.taxAmount,
    shippingCharge: calc.shippingCharge,
    grandTotal: calc.grandTotal,
    currency: calc.currency,
    paymentMethod,
    paymentStatus,
    orderStatus,
    isManualOrder: true,
    notes,
    statusHistory: [{ status: orderStatus, note: 'Manual order created by Admin' }],
  });

  await Payment.create({
    order: order._id,
    user: userId || undefined,
    gateway: 'Manual',
    method: paymentMethod,
    amount: order.grandTotal,
    currency: order.currency,
    status: paymentStatus,
  });

  let invoice = null;
  if (generateInvoice || (await shouldAutoIssueInvoice(order, calc.settings))) {
    const result = await generateInvoiceForOrder(order, { isManual: true });
    invoice = result.invoice;
  }

  res.status(201).json({ success: true, order, invoice });
});

// Admin: Update Order Status, Payment Status, Shipping Details
exports.adminUpdateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found', 404);

  const { orderStatus, paymentStatus, shippingDetails, note } = req.body;
  const previousStatus = order.orderStatus;

  if (orderStatus && orderStatus !== previousStatus) {
    order.orderStatus = orderStatus;
    order.statusHistory.push({
      status: orderStatus,
      note: note || `Status updated to ${orderStatus}`,
      updatedAt: new Date(),
    });

    // Restore stock on cancellation if previously not cancelled/returned
    if (orderStatus === 'Cancelled' && !['Cancelled', 'Returned'].includes(previousStatus)) {
      for (const item of order.items) {
        if (item.product) {
          await Product.findByIdAndUpdate(item.product, { $inc: { stockQuantity: item.quantity } });
        }
      }
    }
  }

  if (paymentStatus) {
    order.paymentStatus = paymentStatus;
    await Payment.findOneAndUpdate({ order: order._id }, { status: paymentStatus }, { sort: { createdAt: -1 } });
  }

  if (shippingDetails) {
    order.shippingDetails = { ...(order.shippingDetails?.toObject?.() || order.shippingDetails || {}), ...shippingDetails };
  }

  await order.save();

  // Auto-generate invoice if eligible stage reached
  const { getOrCreateSettings } = require('../services/settingsService');
  const settings = await getOrCreateSettings();
  let invoice = await Invoice.findOne({ order: order._id, invoiceType: 'Tax Invoice' });
  if (!invoice && (await shouldAutoIssueInvoice(order, settings))) {
    const generated = await generateInvoiceForOrder(order);
    invoice = generated.invoice;
  }

  res.json({ success: true, order, invoice });
});
