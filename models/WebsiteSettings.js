const mongoose = require('mongoose');

const homepageSectionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    heading: { type: String, default: '' },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    enabled: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    itemLimit: { type: Number, default: 8 },
    productIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    extraItems: [{ type: mongoose.Schema.Types.Mixed }],
  },
  { _id: false }
);

const navLinkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    url: { type: String, required: true },
    openInNewTab: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const websiteSettingsSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: 'default', unique: true },
    logos: {
      main: { type: String, default: '' },
      mobile: { type: String, default: '' },
      footer: { type: String, default: '' },
      favicon: { type: String, default: '' },
    },
    businessInfo: {
      name: { type: String, default: 'TWO LEAVES' },
      tagline: { type: String, default: 'Bring Nature Home — Nursery, Plants & Garden Care' },
      description: {
        type: String,
        default:
          'Two Leaves is your trusted gardening partner for healthy indoor and outdoor plants, handcrafted pots, organic soil, and full-service garden design.',
      },
      contactNumber: { type: String, default: '+91 98765 43210' },
      whatsappNumber: { type: String, default: '919876543210' },
      email: { type: String, default: 'hello@twoleaves.com' },
      address: { type: String, default: '24 Botanical Avenue, Green Park, Ahmedabad, Gujarat 380015' },
      gstin: { type: String, default: '24AABCT1234F1Z5' },
      businessState: { type: String, default: 'Gujarat' },
      socialLinks: {
        instagram: { type: String, default: 'https://instagram.com' },
        facebook: { type: String, default: 'https://facebook.com' },
        youtube: { type: String, default: 'https://youtube.com' },
        twitter: { type: String, default: '' },
      },
    },
    theme: {
      primaryColor: { type: String, default: '#173F32' },
      secondaryColor: { type: String, default: '#4F8B52' },
      backgroundColor: { type: String, default: '#FFFFFF' },
      accentColor: { type: String, default: '#DDEBD8' },
      textColor: { type: String, default: '#26352A' },
      buttonColor: { type: String, default: '#173F32' },
      headerBackground: { type: String, default: '#FFFFFF' },
      footerBackground: { type: String, default: '#173F32' },
    },
    header: {
      showContactBar: { type: Boolean, default: true },
      announcementText: { type: String, default: 'Free delivery on orders above ₹999 • Fresh Nursery Stock Daily' },
      showSocialLinks: { type: Boolean, default: true },
      navigationLinks: {
        type: [navLinkSchema],
        default: [
          { label: 'Home', url: '/', enabled: true },
          { label: 'Shop Plants', url: '/shop', enabled: true },
          { label: 'Services', url: '/services', enabled: true },
          { label: 'About Us', url: '/pages/about-us', enabled: true },
          { label: 'Contact', url: '/pages/contact-us', enabled: true },
        ],
      },
    },
    footer: {
      aboutText: {
        type: String,
        default: 'Cultivating greener spaces with sustainably grown plants, artisan planters, and expert landscaping.',
      },
      quickLinks: {
        type: [navLinkSchema],
        default: [
          { label: 'About Us', url: '/pages/about-us', enabled: true },
          { label: 'Gardening Services', url: '/services', enabled: true },
          { label: 'FAQ', url: '/pages/faq', enabled: true },
          { label: 'Shipping Policy', url: '/pages/shipping-policy', enabled: true },
          { label: 'Return Policy', url: '/pages/return-policy', enabled: true },
          { label: 'Privacy Policy', url: '/pages/privacy-policy', enabled: true },
          { label: 'Terms & Conditions', url: '/pages/terms-and-conditions', enabled: true },
        ],
      },
      copyrightText: { type: String, default: '© 2026 TWO LEAVES. All rights reserved.' },
      showSocialLinks: { type: Boolean, default: true },
    },
    homepageSections: {
      type: [homepageSectionSchema],
      default: [],
    },
    invoiceSettings: {
      businessName: { type: String, default: 'TWO LEAVES' },
      subtitle: { type: String, default: 'Indoor and outdoor garden development and maintenance' },
      proprietorName: { type: String, default: 'TWO LEAVES NURSERY' },
      paymentFavourOf: { type: String, default: 'TWO LEAVES' },
      signatoryName: { type: String, default: 'Authorised Signatory' },
      showWatermark: { type: Boolean, default: true },
      logoUrl: { type: String, default: '' },
      address: { type: String, default: '24 Botanical Avenue, Green Park, Ahmedabad, Gujarat 380015' },
      phone: { type: String, default: '+91 98765 43210' },
      email: { type: String, default: 'billing@twoleaves.com' },
      gstin: { type: String, default: '24AABCT1234F1Z5' },
      prefix: { type: String, default: 'INV' },
      startingNumber: { type: Number, default: 1, min: 1 },
      gstEnabled: { type: Boolean, default: true },
      defaultGstRate: { type: Number, default: 5, min: 0, max: 28 },
      shippingCharge: { type: Number, default: 79, min: 0 },
      freeShippingThreshold: { type: Number, default: 999, min: 0 },
      currency: { type: String, default: 'INR' },
      currencySymbol: { type: String, default: '₹' },
      footerText: { type: String, default: 'Thank you for growing with Two Leaves! Plants once delivered are inspected for freshness.' },
      autoIssueStage: {
        type: String,
        enum: ['OrderPlaced', 'PaymentPaid', 'OrderConfirmed'],
        default: 'OrderConfirmed',
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WebsiteSettings', websiteSettingsSchema);
