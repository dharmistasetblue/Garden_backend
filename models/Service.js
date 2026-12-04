const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    shortDescription: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    priceLabel: { type: String, trim: true, default: 'Starting ₹999' },
    basePrice: { type: Number, default: 0, min: 0 },
    image: { type: String, default: '' },
    features: [{ type: String }],
    enabled: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Service', serviceSchema);
