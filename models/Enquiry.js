const mongoose = require('mongoose');

const enquirySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['service', 'contact', 'newsletter'], default: 'service', index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
    serviceTitle: { type: String, trim: true, default: '' },
    name: { type: String, trim: true, default: '' },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    message: { type: String, trim: true, default: '' },
    preferredDate: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['New', 'In Progress', 'Resolved', 'Closed'],
      default: 'New',
      index: true,
    },
    adminNotes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Enquiry', enquirySchema);
