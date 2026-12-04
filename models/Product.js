const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: 'text' },
    slug: { type: String, required: true, trim: true, unique: true, lowercase: true, index: true },
    images: [{ type: String }],
    description: { type: String, required: true, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    regularPrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0, index: true },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    stockQuantity: { type: Number, required: true, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
    sku: { type: String, required: true, trim: true, unique: true, uppercase: true, index: true },
    status: { type: String, enum: ['active', 'inactive', 'draft'], default: 'active', index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    isBestSeller: { type: Boolean, default: false, index: true },
    isNewArrival: { type: Boolean, default: false, index: true },

    // Tax classification for backend GST calculation
    isTaxable: { type: Boolean, default: true },
    gstRate: { type: Number, default: 5, min: 0, max: 28 },
    hsnCode: { type: String, trim: true, default: '' },

    // Optional Gardening & Plant attributes
    plantType: { type: String, trim: true, default: '' },
    sunlightRequirements: { type: String, trim: true, default: '' },
    wateringRequirements: { type: String, trim: true, default: '' },
    plantHeight: { type: String, trim: true, default: '' },
    potSize: { type: String, trim: true, default: '' },
    careInstructions: { type: String, trim: true, default: '' },

    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

productSchema.pre('save', function (next) {
  if (this.regularPrice > 0 && this.sellingPrice <= this.regularPrice) {
    this.discountPercent = Math.round(((this.regularPrice - this.sellingPrice) / this.regularPrice) * 100);
  } else {
    this.discountPercent = 0;
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);
