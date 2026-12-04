const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema(
  {
    badgeText: { type: String, trim: true, default: '' },
    heading: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    image: { type: String, required: true },
    buttonText: { type: String, trim: true, default: 'Shop Now' },
    buttonLink: { type: String, trim: true, default: '/shop' },
    enabled: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Banner', bannerSchema);
