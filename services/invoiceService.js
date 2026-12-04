const Counter = require('../models/Counter');
const Invoice = require('../models/Invoice');
const { AppError } = require('../middleware/errorHandler');
const { getOrCreateSettings } = require('./settingsService');
const { calculateOrderTotals } = require('./pricingService');
const { roundCurrency } = require('../utils/slugify');
const { amountToIndianWords } = require('../utils/numberToWords');

async function nextSequence(key, startingNumber = 1) {
  const existing = await Counter.findOne({ key });
  if (!existing) {
    try {
      const created = await Counter.create({ key, seq: startingNumber });
      return created.seq;
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  const updated = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true }
  );
  return updated.seq;
}

async function generateUniqueOrderNumber() {
  const year = new Date().getFullYear();
  const seq = await nextSequence(`order-${year}`, 1);
  return `TL-${year}-${String(seq).padStart(4, '0')}`;
}

async function generateUniqueInvoiceNumber(prefixOverride, startingNumber = 1, invoiceType = 'Tax Invoice') {
  const year = new Date().getFullYear();
  const prefix =
    invoiceType === 'Credit Note'
      ? 'CN'
      : invoiceType === 'Estimate'
      ? 'EST'
      : (prefixOverride || 'INV').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const counterKey = `invoice-${prefix}-${year}`;
  const seq = await nextSequence(counterKey, Math.max(1, Number(startingNumber) || 1));
  return `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
}

function buildBusinessSnapshot(settings) {
  const inv = settings.invoiceSettings || {};
  const biz = settings.businessInfo || {};
  return {
    businessName: inv.businessName || biz.name || 'TWO LEAVES',
    subtitle: inv.subtitle || biz.tagline || 'Indoor and outdoor garden development and maintenance',
    proprietorName: inv.proprietorName || inv.businessName || biz.name || 'TWO LEAVES',
    paymentFavourOf: inv.paymentFavourOf || inv.businessName || biz.name || 'TWO LEAVES',
    signatoryName: inv.signatoryName || 'Authorised Signatory',
    showWatermark: inv.showWatermark !== false,
    logoUrl: inv.logoUrl || settings.logos?.main || '',
    address: inv.address || biz.address || '',
    phone: inv.phone || biz.contactNumber || '',
    email: inv.email || biz.email || '',
    gstin: inv.gstin || biz.gstin || '',
    footerText: inv.footerText || '',
  };
}

/**
 * Generates an immutable Tax Invoice for an existing Order.
 * Idempotent: returns existing Tax Invoice if one has already been issued for the order.
 */
async function generateInvoiceForOrder(order, { isManual = false, notes = '' } = {}) {
  const existing = await Invoice.findOne({ order: order._id, invoiceType: 'Tax Invoice' });
  if (existing) {
    return { invoice: existing, created: false };
  }

  const settings = await getOrCreateSettings();
  const invSettings = settings.invoiceSettings || {};
  const businessState = (settings.businessInfo?.businessState || 'Gujarat').trim().toLowerCase();
  const shipState = (order.shippingAddress?.state || businessState).trim().toLowerCase();
  const isIntraState = !shipState || shipState === businessState;

  const subtotal = roundCurrency(order.subtotal);
  const discountTotal = roundCurrency(order.discount || 0);
  const totalTax = roundCurrency(order.taxAmount || 0);
  const taxableAmount = roundCurrency(Math.max(0, subtotal - discountTotal));

  const invoiceItems = (order.items || []).map((item) => {
    const proportion = subtotal > 0 ? item.lineSubtotal / subtotal : 0;
    const itemDiscount = roundCurrency(discountTotal * proportion);
    const itemTaxable = roundCurrency(Math.max(0, item.lineSubtotal - itemDiscount));
    return {
      product: item.product,
      name: item.name,
      sku: item.sku || '',
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: itemDiscount,
      taxableAmount: itemTaxable,
      isTaxable: item.isTaxable !== false,
      gstRate: item.gstRate || 0,
      gstAmount: item.taxAmount || 0,
      lineTotal: item.lineTotal,
    };
  });

  const gstBreakdown = isIntraState
    ? { cgst: roundCurrency(totalTax / 2), sgst: roundCurrency(totalTax / 2), igst: 0, totalTax }
    : { cgst: 0, sgst: 0, igst: totalTax, totalTax };

  const invoiceNumber = await generateUniqueInvoiceNumber(
    invSettings.prefix || 'INV',
    invSettings.startingNumber || 1,
    'Tax Invoice'
  );

  try {
    const invoice = await Invoice.create({
      invoiceNumber,
      invoiceType: 'Tax Invoice',
      order: order._id,
      orderNumber: order.orderNumber,
      user: order.user || undefined,
      invoiceDate: new Date(),
      businessSnapshot: buildBusinessSnapshot(settings),
      customerDetails: {
        name: order.customerSnapshot?.name || order.billingAddress?.fullName || 'Customer',
        email: order.customerSnapshot?.email || order.billingAddress?.email || '',
        phone: order.customerSnapshot?.phone || order.billingAddress?.phone || '',
      },
      billingAddress: order.billingAddress,
      shippingAddress: order.shippingAddress,
      items: invoiceItems,
      subtotal,
      discountTotal,
      taxableAmount,
      gstBreakdown,
      shippingCharge: roundCurrency(order.shippingCharge || 0),
      grandTotal: roundCurrency(order.grandTotal),
      amountInWords: amountToIndianWords(order.grandTotal),
      currency: order.currency || invSettings.currency || 'INR',
      currencySymbol: invSettings.currencySymbol || '₹',
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      status: 'Issued',
      isManual,
      notes,
    });
    return { invoice, created: true };
  } catch (err) {
    if (err.code === 11000) {
      const concurrent = await Invoice.findOne({ order: order._id, invoiceType: 'Tax Invoice' });
      if (concurrent) return { invoice: concurrent, created: false };
    }
    throw err;
  }
}

/**
 * Creates a standalone manual invoice with full backend price & GST computation.
 */
async function createManualInvoice(payload) {
  const {
    userId,
    invoiceType = 'Tax Invoice',
    validUntil,
    includeGst = true,
    customerDetails,
    billingAddress,
    shippingAddress,
    items,
    couponCode,
    paymentMethod = 'Manual',
    paymentStatus = 'Paid',
    shippingChargeOverride,
    notes = '',
  } = payload;

  if (!customerDetails || !customerDetails.name) {
    throw new AppError('Customer name is required', 400);
  }

  const resolvedType = ['Tax Invoice', 'Estimate'].includes(invoiceType) ? invoiceType : 'Tax Invoice';

  const calc = await calculateOrderTotals({
    items,
    couponCode,
    shippingState: shippingAddress?.state || billingAddress?.state,
    isManualOrder: true,
    includeGst: includeGst === true || includeGst === 'true',
  });

  const shippingCharge =
    shippingChargeOverride !== undefined && shippingChargeOverride !== null
      ? roundCurrency(Math.max(0, Number(shippingChargeOverride)))
      : calc.shippingCharge;

  const grandTotal = roundCurrency(calc.taxableAmount + calc.taxAmount + shippingCharge);
  const invSettings = calc.settings.invoiceSettings || {};
  const invoiceNumber = await generateUniqueInvoiceNumber(
    invSettings.prefix || 'INV',
    invSettings.startingNumber || 1,
    resolvedType
  );

  const invoice = await Invoice.create({
    invoiceNumber,
    invoiceType: resolvedType,
    validUntil: validUntil ? new Date(validUntil) : undefined,
    user: userId || undefined,
    invoiceDate: new Date(),
    businessSnapshot: buildBusinessSnapshot(calc.settings),
    customerDetails: {
      name: customerDetails.name,
      email: customerDetails.email || '',
      phone: customerDetails.phone || '',
    },
    billingAddress: billingAddress || {
      fullName: customerDetails.name,
      phone: customerDetails.phone || '',
      addressLine1: customerDetails.address || 'Walk-in Customer',
      city: '',
      state: calc.settings.businessInfo?.businessState || '',
      postalCode: '',
      country: 'India',
    },
    shippingAddress: shippingAddress || billingAddress || {
      fullName: customerDetails.name,
      phone: customerDetails.phone || '',
      addressLine1: customerDetails.address || 'Walk-in Customer',
      city: '',
      state: calc.settings.businessInfo?.businessState || '',
      postalCode: '',
      country: 'India',
    },
    items: calc.items,
    subtotal: calc.subtotal,
    discountTotal: calc.discount,
    taxableAmount: calc.taxableAmount,
    gstBreakdown: calc.gstBreakdown,
    shippingCharge,
    grandTotal,
    amountInWords: amountToIndianWords(grandTotal),
    currency: calc.currency,
    currencySymbol: calc.currencySymbol,
    paymentMethod,
    paymentStatus: resolvedType === 'Estimate' ? 'Pending' : paymentStatus,
    status: 'Issued',
    isManual: true,
    notes,
  });

  return invoice;
}

/**
 * Converts an Estimate / Quotation into an official immutable Tax Invoice.
 */
async function convertEstimateToInvoice(estimateId, { paymentMethod, paymentStatus, notes } = {}) {
  const estimate = await Invoice.findById(estimateId);
  if (!estimate) throw new AppError('Estimate not found', 404);
  if (estimate.invoiceType !== 'Estimate') {
    throw new AppError('Only Estimate documents can be converted to a Tax Invoice', 400);
  }
  if (estimate.status === 'Converted' && estimate.convertedToInvoice) {
    const existing = await Invoice.findById(estimate.convertedToInvoice);
    if (existing) return existing;
  }

  const settings = await getOrCreateSettings();
  const invSettings = settings.invoiceSettings || {};
  const invoiceNumber = await generateUniqueInvoiceNumber(
    invSettings.prefix || 'INV',
    invSettings.startingNumber || 1,
    'Tax Invoice'
  );

  const taxInvoice = await Invoice.create({
    invoiceNumber,
    invoiceType: 'Tax Invoice',
    convertedFromEstimate: estimate._id,
    user: estimate.user,
    invoiceDate: new Date(),
    businessSnapshot: buildBusinessSnapshot(settings),
    customerDetails: estimate.customerDetails,
    billingAddress: estimate.billingAddress,
    shippingAddress: estimate.shippingAddress,
    items: estimate.items,
    subtotal: estimate.subtotal,
    discountTotal: estimate.discountTotal,
    taxableAmount: estimate.taxableAmount,
    gstBreakdown: estimate.gstBreakdown,
    shippingCharge: estimate.shippingCharge,
    grandTotal: estimate.grandTotal,
    amountInWords: estimate.amountInWords || amountToIndianWords(estimate.grandTotal),
    currency: estimate.currency,
    currencySymbol: estimate.currencySymbol,
    paymentMethod: paymentMethod || estimate.paymentMethod || 'Manual',
    paymentStatus: paymentStatus || 'Pending',
    status: 'Issued',
    isManual: true,
    notes: notes || estimate.notes || `Converted from ${estimate.invoiceNumber}`,
  });

  estimate.status = 'Converted';
  estimate.convertedToInvoice = taxInvoice._id;
  await estimate.save();
  return taxInvoice;
}

/**
 * Issues an immutable Credit Note against an existing Tax Invoice rather than mutating issued figures.
 */
async function issueCreditNote(invoiceId, reason = 'Order cancelled / correction') {
  const original = await Invoice.findById(invoiceId);
  if (!original) {
    throw new AppError('Invoice not found', 404);
  }
  if (original.invoiceType === 'Credit Note') {
    throw new AppError('Cannot issue a credit note for a credit note', 400);
  }
  if (original.status === 'CreditNoteIssued') {
    const existingCn = await Invoice.findOne({ relatedInvoice: original._id, invoiceType: 'Credit Note' });
    if (existingCn) return existingCn;
  }

  const cnNumber = await generateUniqueInvoiceNumber('CN', 1, 'Credit Note');
  const creditNote = await Invoice.create({
    invoiceNumber: cnNumber,
    invoiceType: 'Credit Note',
    relatedInvoice: original._id,
    order: original.order,
    orderNumber: original.orderNumber,
    user: original.user,
    invoiceDate: new Date(),
    businessSnapshot: original.businessSnapshot,
    customerDetails: original.customerDetails,
    billingAddress: original.billingAddress,
    shippingAddress: original.shippingAddress,
    items: original.items,
    subtotal: original.subtotal,
    discountTotal: original.discountTotal,
    taxableAmount: original.taxableAmount,
    gstBreakdown: original.gstBreakdown,
    shippingCharge: original.shippingCharge,
    grandTotal: original.grandTotal,
    currency: original.currency,
    currencySymbol: original.currencySymbol,
    paymentMethod: original.paymentMethod,
    paymentStatus: 'Refunded',
    status: 'Issued',
    isManual: true,
    notes: reason,
  });

  original.status = 'CreditNoteIssued';
  await original.save();
  return creditNote;
}

module.exports = {
  generateUniqueOrderNumber,
  generateUniqueInvoiceNumber,
  generateInvoiceForOrder,
  createManualInvoice,
  convertEstimateToInvoice,
  issueCreditNote,
};
