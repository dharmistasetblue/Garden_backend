const mongoose = require('mongoose');

const recurringItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    isTaxable: { type: Boolean, default: true },
    gstRate: { type: Number, default: 5, min: 0 },
  },
  { _id: false }
);

const recurringInvoiceSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    customerDetails: {
      name: { type: String, required: true, trim: true },
      email: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: 'Gujarat' },
      postalCode: { type: String, trim: true, default: '' },
    },
    title: { type: String, trim: true, default: 'Monthly Garden Maintenance' },
    items: { type: [recurringItemSchema], required: true },
    shippingCharge: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, default: 'Manual' },
    billingDay: { type: Number, default: 1, min: 1, max: 28 },
    isActive: { type: Boolean, default: true, index: true },
    lastInvoicedAt: { type: Date },
    lastInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    nextDueDate: { type: Date, required: true, index: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RecurringInvoice', recurringInvoiceSchema);
