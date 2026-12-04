const Order = require('../models/Order');
const Payment = require('../models/Payment');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const {
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} = require('../services/paymentService');
const { generateInvoiceForOrder } = require('../services/invoiceService');

// Customer: Create Razorpay Order for a placed Order
exports.createPaymentOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.body;
  if (!orderId) throw new AppError('orderId is required', 400);

  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order) throw new AppError('Order not found', 404);
  if (order.paymentStatus === 'Paid') {
    throw new AppError('Order is already paid', 400);
  }

  const rpOrder = await createRazorpayOrder({
    amountInRupees: order.grandTotal,
    currency: order.currency || 'INR',
    receipt: order.orderNumber,
  });

  await Payment.findOneAndUpdate(
    { order: order._id },
    {
      razorpayOrderId: rpOrder.id,
      amount: order.grandTotal,
      currency: order.currency || 'INR',
      gateway: 'Razorpay',
    },
    { upsert: true, new: true }
  );

  res.json({
    success: true,
    keyId: process.env.RAZORPAY_KEY_ID || '',
    razorpayConfigured: isRazorpayConfigured(),
    razorpayOrder: rpOrder,
    order: {
      id: order._id,
      orderNumber: order.orderNumber,
      grandTotal: order.grandTotal,
      currency: order.currency,
      customer: order.customerSnapshot,
    },
  });
});

// Customer: Verify Razorpay Payment Signature
exports.verifyPayment = asyncHandler(async (req, res) => {
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature, simulateSuccess } = req.body;

  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order) throw new AppError('Order not found', 404);

  let verified = false;
  if (isRazorpayConfigured()) {
    verified = verifyRazorpayPaymentSignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });
  } else if (process.env.NODE_ENV !== 'production' && simulateSuccess === true) {
    // Only allowed in non-production when Razorpay keys are unconfigured
    verified = true;
  }

  if (!verified) {
    await Payment.findOneAndUpdate({ order: order._id }, { status: 'Failed' });
    order.paymentStatus = 'Failed';
    await order.save();
    throw new AppError('Payment signature verification failed', 400);
  }

  order.paymentStatus = 'Paid';
  if (order.orderStatus === 'Pending') {
    order.orderStatus = 'Confirmed';
    order.statusHistory.push({
      status: 'Confirmed',
      note: 'Online payment verified',
      updatedAt: new Date(),
    });
  }
  await order.save();

  await Payment.findOneAndUpdate(
    { order: order._id },
    {
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id || `pay_dev_${Date.now()}`,
      razorpaySignature: razorpay_signature || 'dev_verified',
      status: 'Paid',
    }
  );

  const { invoice } = await generateInvoiceForOrder(order);

  res.json({
    success: true,
    message: 'Payment verified successfully',
    order,
    invoice,
  });
});

// Razorpay Webhook (expects raw body buffer for signature verification)
exports.handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody;

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
  }

  const event = req.body;
  const entity = event?.payload?.payment?.entity;
  if (entity?.order_id) {
    const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
    if (payment) {
      const order = await Order.findById(payment.order);
      if (event.event === 'payment.captured' && order) {
        payment.status = 'Paid';
        payment.razorpayPaymentId = entity.id;
        payment.method = entity.method || payment.method;
        payment.rawPayload = event;
        await payment.save();

        order.paymentStatus = 'Paid';
        if (order.orderStatus === 'Pending') {
          order.orderStatus = 'Confirmed';
          order.statusHistory.push({ status: 'Confirmed', note: 'Payment captured via webhook' });
        }
        await order.save();
        await generateInvoiceForOrder(order);
      } else if (event.event === 'payment.failed' && order) {
        payment.status = 'Failed';
        payment.rawPayload = event;
        await payment.save();
        if (order.paymentStatus !== 'Paid') {
          order.paymentStatus = 'Failed';
          await order.save();
        }
      }
    }
  }

  res.json({ success: true, received: true });
});
