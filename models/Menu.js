const mongoose = require('mongoose');

const menuSchema = new mongoose.Schema(
  {
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Menu',
      default: null,
      index: true,
    },
    menuType: {
      type: String,
      enum: ['CMS', 'Category', 'Service', 'Other'],
      default: 'Other',
    },
    targetId: { type: String, default: '' },
    menuName: { type: String, required: true, trim: true },
    menuUrl: { type: String, required: true, trim: true },
    title: { type: String, trim: true, default: '' },
    subTitle: { type: String, trim: true, default: '' },
    sortOrder: { type: Number, default: 0, index: true },
    desktopImg: { type: String, default: '' },
    mobileImg: { type: String, default: '' },
    metaTitle: { type: String, trim: true, default: '' },
    metaDescription: { type: String, trim: true, default: '' },
    metaKeyword: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    showInHeader: { type: Boolean, default: true },
    showInFooter: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Menu', menuSchema);
