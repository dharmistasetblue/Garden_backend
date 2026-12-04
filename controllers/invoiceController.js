const jwt = require('jsonwebtoken');
const Invoice = require('../models/Invoice');
const Order = require('../models/Order');
const RecurringInvoice = require('../models/RecurringInvoice');
const { computeNextMonthDate } = require('./recurringInvoiceController');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const {
  generateInvoiceForOrder,
  createManualInvoice,
  convertEstimateToInvoice,
  issueCreditNote,
} = require('../services/invoiceService');
const { buildInvoicePdfBuffer } = require('../services/pdfService');

// Customer: My Invoices
exports.getMyInvoices = asyncHandler(async (req, res) => {
  const invoices = await Invoice.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, invoices });
});

// Admin: List Invoices with search by invoiceNumber, date range, paymentStatus
exports.adminListInvoices = asyncHandler(async (req, res) => {
  const { search, paymentStatus, status, invoiceType, fromDate, toDate, page = 1, limit = 30 } = req.query;
  const filter = {};

  if (invoiceType) filter.invoiceType = invoiceType;

  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { invoiceNumber: regex },
      { orderNumber: regex },
      { 'customerDetails.name': regex },
      { 'customerDetails.phone': regex },
    ];
  }
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (status) filter.status = status;
  if (fromDate || toDate) {
    filter.invoiceDate = {};
    if (fromDate) filter.invoiceDate.$gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      filter.invoiceDate.$lte = end;
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

  const [invoices, total] = await Promise.all([
    Invoice.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Invoice.countDocuments(filter),
  ]);

  res.json({ success: true, invoices, total, page: pageNum, totalPages: Math.ceil(total / limitNum) || 1 });
});

// Admin: Get single invoice
exports.adminGetInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).populate('order', 'orderNumber orderStatus paymentStatus');
  if (!invoice) throw new AppError('Invoice not found', 404);
  res.json({ success: true, invoice });
});

// Admin: Create manual invoice OR generate invoice for existing order
exports.adminCreateInvoice = asyncHandler(async (req, res) => {
  const { orderId, enableMonthlyReminder, scheduleTitle, billingDay, ...manualPayload } = req.body;

  if (orderId) {
    const order = await Order.findById(orderId);
    if (!order) throw new AppError('Order not found', 404);
    const { invoice, created } = await generateInvoiceForOrder(order, {
      isManual: true,
      notes: manualPayload.notes || '',
    });
    return res.status(created ? 201 : 200).json({
      success: true,
      invoice,
      alreadyExisted: !created,
    });
  }

  const invoice = await createManualInvoice(manualPayload);

  let recurringSchedule = null;
  if (enableMonthlyReminder === true || enableMonthlyReminder === 'true') {
    const day = Math.min(28, Math.max(1, Number(billingDay) || new Date().getDate()));
    recurringSchedule = await RecurringInvoice.create({
      customer: manualPayload.userId || undefined,
      customerDetails: manualPayload.customerDetails,
      title: scheduleTitle || 'Monthly Garden Maintenance',
      items: (manualPayload.items || []).map((it) => ({
        product: it.product || undefined,
        service: it.service || undefined,
        name: it.name,
        quantity: Number(it.quantity) || 1,
        unitPrice: Number(it.unitPrice) || 0,
        isTaxable: it.isTaxable !== false,
        gstRate: Number(it.gstRate ?? 5),
      })),
      shippingCharge: Number(manualPayload.shippingChargeOverride ?? 0),
      paymentMethod: manualPayload.paymentMethod || 'Manual',
      billingDay: day,
      isActive: true,
      lastInvoicedAt: new Date(),
      lastInvoice: invoice._id,
      nextDueDate: computeNextMonthDate(new Date(), day),
      notes: manualPayload.notes || '',
    });
  }

  res.status(201).json({ success: true, invoice, recurringSchedule });
});

// Admin: Issue Credit Note for an invoice (instead of silently mutating an issued invoice)
exports.adminIssueCreditNote = asyncHandler(async (req, res) => {
  const creditNote = await issueCreditNote(req.params.id, req.body.reason || 'Order cancelled / adjustment');
  res.status(201).json({ success: true, creditNote });
});

// Admin: Convert Estimate to Tax Invoice
exports.adminConvertEstimate = asyncHandler(async (req, res) => {
  const invoice = await convertEstimateToInvoice(req.params.id, req.body || {});
  res.status(201).json({ success: true, invoice });
});

// Shared Download Invoice PDF (Customer owns invoice OR Admin)
exports.downloadInvoicePdf = asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization;
  const rawToken =
    (authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null) ||
    (req.query.token ? String(req.query.token).trim() : null);

  if (!rawToken) throw new AppError('Authentication required to download invoice', 401);

  let decoded;
  try {
    decoded = jwt.verify(rawToken, process.env.JWT_SECRET || 'two_leaves_dev_jwt_secret_9a4f8b2c1d6e');
  } catch {
    throw new AppError('Invalid or expired token', 401);
  }

  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) throw new AppError('Invoice not found', 404);

  if (decoded.type === 'customer') {
    if (!invoice.user || String(invoice.user) !== String(decoded.id)) {
      throw new AppError('Forbidden: You do not have access to this invoice', 403);
    }
  } else if (decoded.type !== 'admin') {
    throw new AppError('Forbidden', 403);
  }

  const pdfBuffer = await buildInvoicePdfBuffer(invoice);
  const inline = req.query.inline === 'true';

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${invoice.invoiceNumber}.pdf"`
  );
  res.send(pdfBuffer);
});
