const RecurringInvoice = require('../models/RecurringInvoice');
const User = require('../models/User');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { createManualInvoice } = require('../services/invoiceService');

function computeNextMonthDate(fromDate, billingDay) {
  const d = new Date(fromDate || Date.now());
  const day = Math.min(28, Math.max(1, Number(billingDay) || d.getDate()));
  const next = new Date(d.getFullYear(), d.getMonth() + 1, day, 9, 0, 0, 0);
  return next;
}

exports.listRecurringInvoices = asyncHandler(async (_req, res) => {
  const now = new Date();
  const schedules = await RecurringInvoice.find({})
    .populate('lastInvoice', 'invoiceNumber invoiceDate grandTotal')
    .sort({ nextDueDate: 1, createdAt: -1 })
    .lean();

  const enriched = schedules.map((s) => ({
    ...s,
    isDue: Boolean(s.isActive && new Date(s.nextDueDate) <= now),
  }));

  res.json({ success: true, schedules: enriched });
});

exports.listDueRecurringInvoices = asyncHandler(async (_req, res) => {
  const now = new Date();
  const dueSchedules = await RecurringInvoice.find({
    isActive: true,
    nextDueDate: { $lte: now },
  })
    .populate('lastInvoice', 'invoiceNumber invoiceDate grandTotal')
    .sort({ nextDueDate: 1 })
    .lean();

  res.json({
    success: true,
    count: dueSchedules.length,
    dueSchedules,
  });
});

exports.createRecurringInvoice = asyncHandler(async (req, res) => {
  const {
    customerId,
    customerDetails,
    title,
    items,
    shippingCharge = 0,
    paymentMethod = 'Manual',
    billingDay,
    isActive = true,
    nextDueDate,
    notes = '',
  } = req.body;

  let resolvedCustomer = customerDetails || {};
  if (customerId) {
    const user = await User.findById(customerId);
    if (user) {
      resolvedCustomer = {
        name: resolvedCustomer.name || user.name,
        email: resolvedCustomer.email || user.email,
        phone: resolvedCustomer.phone || user.phone,
        address: resolvedCustomer.address || '',
        city: resolvedCustomer.city || '',
        state: resolvedCustomer.state || 'Gujarat',
        postalCode: resolvedCustomer.postalCode || '',
      };
    }
  }

  if (!resolvedCustomer.name) {
    throw new AppError('Customer name is required for monthly schedule', 400);
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('At least one maintenance or work item is required', 400);
  }

  const day = Math.min(28, Math.max(1, Number(billingDay) || new Date().getDate()));
  const due = nextDueDate ? new Date(nextDueDate) : computeNextMonthDate(new Date(), day);

  const schedule = await RecurringInvoice.create({
    customer: customerId || undefined,
    customerDetails: resolvedCustomer,
    title: title || 'Monthly Garden Maintenance',
    items,
    shippingCharge: Number(shippingCharge) || 0,
    paymentMethod,
    billingDay: day,
    isActive: Boolean(isActive),
    nextDueDate: due,
    notes,
  });

  res.status(201).json({ success: true, schedule });
});

exports.updateRecurringInvoice = asyncHandler(async (req, res) => {
  const schedule = await RecurringInvoice.findById(req.params.id);
  if (!schedule) throw new AppError('Monthly schedule not found', 404);

  const allowed = ['customerDetails', 'title', 'items', 'shippingCharge', 'paymentMethod', 'billingDay', 'isActive', 'nextDueDate', 'notes'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      schedule[key] = req.body[key];
    }
  }
  await schedule.save();
  res.json({ success: true, schedule });
});

exports.deleteRecurringInvoice = asyncHandler(async (req, res) => {
  const deleted = await RecurringInvoice.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Monthly schedule not found', 404);
  res.json({ success: true, message: 'Monthly schedule deleted' });
});

exports.generateInvoiceFromSchedule = asyncHandler(async (req, res) => {
  const schedule = await RecurringInvoice.findById(req.params.id);
  if (!schedule) throw new AppError('Monthly schedule not found', 404);

  const invoice = await createManualInvoice({
    userId: schedule.customer,
    customerDetails: schedule.customerDetails,
    billingAddress: {
      fullName: schedule.customerDetails.name,
      phone: schedule.customerDetails.phone || '',
      addressLine1: schedule.customerDetails.address || 'Maintenance Site',
      city: schedule.customerDetails.city || '',
      state: schedule.customerDetails.state || 'Gujarat',
      postalCode: schedule.customerDetails.postalCode || '',
      country: 'India',
    },
    items: schedule.items.map((it) => ({
      product: it.product || undefined,
      name: it.name,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      isTaxable: it.isTaxable !== false,
      gstRate: it.gstRate ?? 5,
    })),
    paymentMethod: schedule.paymentMethod || 'Manual',
    paymentStatus: req.body.paymentStatus || 'Pending',
    shippingChargeOverride: schedule.shippingCharge ?? 0,
    notes: req.body.notes || `${schedule.title} (Monthly Billing)`,
  });

  schedule.lastInvoicedAt = new Date();
  schedule.lastInvoice = invoice._id;
  schedule.nextDueDate = computeNextMonthDate(new Date(), schedule.billingDay);
  await schedule.save();

  res.status(201).json({ success: true, invoice, schedule });
});

module.exports.computeNextMonthDate = computeNextMonthDate;
