const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    area: { type: String, trim: true, default: '' },
    bagSize: { type: String, trim: true, default: '' },
    isLumpSum: { type: Boolean, default: false },
    itemCategory: { type: String, trim: true, default: 'Item' },
    name: { type: String, required: true },
    sku: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    isTaxable: { type: Boolean, default: true },
    gstRate: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    invoiceType: {
      type: String,
      enum: ['Tax Invoice', 'Credit Note', 'Estimate'],
      default: 'Tax Invoice',
    },
    relatedInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    convertedFromEstimate: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    convertedToInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    validUntil: { type: Date },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', index: true },
    orderNumber: { type: String, default: '', index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    invoiceDate: { type: Date, default: Date.now, index: true },

    businessSnapshot: {
      businessName: { type: String, required: true },
      subtitle: { type: String, default: '' },
      proprietorName: { type: String, default: '' },
      paymentFavourOf: { type: String, default: '' },
      signatoryName: { type: String, default: '' },
      showWatermark: { type: Boolean, default: true },
      logoUrl: { type: String, default: '' },
      address: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
      gstin: { type: String, default: '' },
      footerText: { type: String, default: '' },
    },

    customerDetails: {
      name: { type: String, required: true },
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
    },

    billingAddress: {
      fullName: String,
      phone: String,
      addressLine1: String,
      addressLine2: String,
      city: String,
      state: String,
      postalCode: String,
      country: String,
    },

    shippingAddress: {
      fullName: String,
      phone: String,
      addressLine1: String,
      addressLine2: String,
      city: String,
      state: String,
      postalCode: String,
      country: String,
    },

    items: { type: [invoiceItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    gstBreakdown: {
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
      igst: { type: Number, default: 0 },
      totalTax: { type: Number, default: 0 },
    },
    shippingCharge: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    amountInWords: { type: String, default: '' },
    currency: { type: String, default: 'INR' },
    currencySymbol: { type: String, default: '₹' },
    paymentMethod: { type: String, default: 'COD' },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Failed', 'Refunded', 'Partially Refunded'],
      default: 'Pending',
      index: true,
    },
    status: {
      type: String,
      enum: ['Issued', 'Cancelled', 'CreditNoteIssued', 'Converted'],
      default: 'Issued',
      index: true,
    },
    isManual: { type: Boolean, default: false },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

// Prevent duplicate active Tax Invoices for the same order
invoiceSchema.index(
  { order: 1, invoiceType: 1 },
  {
    unique: true,
    partialFilterExpression: {
      order: { $exists: true, $type: 'objectId' },
      invoiceType: 'Tax Invoice',
    },
  }
);

module.exports = mongoose.model('Invoice', invoiceSchema);
