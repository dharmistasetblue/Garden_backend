const WebsiteSettings = require('../models/WebsiteSettings');

const DEFAULT_HOMEPAGE_SECTIONS = [
  {
    key: 'hero',
    label: 'Hero Banner Slider',
    heading: 'Grow Your Sanctuary',
    description: 'Hand-picked plants, handcrafted planters, and complete garden care.',
    enabled: true,
    order: 1,
    itemLimit: 5,
  },
  {
    key: 'categories',
    label: 'Shop by Category',
    heading: 'Shop by Category',
    description: 'Explore lush indoor greens, flowering beauties, pots, soils, and tools.',
    enabled: true,
    order: 2,
    itemLimit: 10,
  },
  {
    key: 'featured',
    label: 'Featured Products',
    heading: 'Featured Nursery Picks',
    description: 'Curated plants and essentials loved by home gardeners.',
    enabled: true,
    order: 3,
    itemLimit: 8,
  },
  {
    key: 'bestsellers',
    label: 'Best Selling Products',
    heading: 'Best Sellers',
    description: 'Our most popular plants and gardening companions.',
    enabled: true,
    order: 4,
    itemLimit: 8,
  },
  {
    key: 'new_arrivals',
    label: 'New Arrivals',
    heading: 'Fresh Arrivals',
    description: 'Newly potted seasonal varieties straight from our nursery.',
    enabled: true,
    order: 5,
    itemLimit: 8,
  },
  {
    key: 'services',
    label: 'Gardening Services',
    heading: 'Expert Gardening Services',
    description: 'From balcony makeovers to full terrace landscaping and routine care.',
    enabled: true,
    order: 6,
    itemLimit: 6,
  },
  {
    key: 'about',
    label: 'About Two Leaves',
    heading: 'Rooted in Care & Sustainability',
    description:
      'At Two Leaves, every sapling is nurtured organically in nutrient-rich mixes before arriving safely at your doorstep. Whether you are starting with a single desk succulent or designing a full terrace garden, our horticulturists are with you at every leaf.',
    image: '/uploads/seed/about-garden.jpg',
    enabled: true,
    order: 7,
    itemLimit: 1,
  },
  {
    key: 'why_choose_us',
    label: 'Why Choose Us',
    heading: 'Why Choose Two Leaves',
    description: 'Nursery-direct freshness backed by real horticultural expertise.',
    enabled: true,
    order: 8,
    itemLimit: 4,
    extraItems: [
      { title: 'Nursery-Direct Freshness', description: 'Healthy acclimatized plants shipped in breathable protective packaging.' },
      { title: '100% Organic Care', description: 'Grown without harsh chemicals using rich coco-peat and vermicompost blends.' },
      { title: 'Expert Plant Support', description: 'Dedicated care guides and horticulturist consultations for every order.' },
      { title: 'Safe Doorstep Delivery', description: 'Damage-free replacement guarantee and transparent order tracking.' },
    ],
  },
  {
    key: 'testimonials',
    label: 'Customer Testimonials',
    heading: 'Loved by Plant Parents',
    description: 'Real stories from balconies, living rooms, and gardens across India.',
    enabled: true,
    order: 9,
    itemLimit: 6,
  },
  {
    key: 'contact',
    label: 'Contact Section',
    heading: 'Visit or Reach Out to Us',
    description: 'Have questions about plant care or custom landscaping? Our team is happy to help.',
    enabled: true,
    order: 10,
    itemLimit: 1,
  },
  {
    key: 'newsletter',
    label: 'Newsletter Section',
    heading: 'Join the Green Letter',
    description: 'Receive seasonal planting guides, care reminders, and exclusive nursery offers.',
    enabled: true,
    order: 11,
    itemLimit: 1,
  },
];

async function getOrCreateSettings() {
  let settings = await WebsiteSettings.findOne({ singletonKey: 'default' });
  if (!settings) {
    settings = await WebsiteSettings.create({
      singletonKey: 'default',
      homepageSections: DEFAULT_HOMEPAGE_SECTIONS,
    });
  } else if (!settings.homepageSections || settings.homepageSections.length === 0) {
    settings.homepageSections = DEFAULT_HOMEPAGE_SECTIONS;
    await settings.save();
  }
  return settings;
}

module.exports = { getOrCreateSettings, DEFAULT_HOMEPAGE_SECTIONS };
