require('dotenv').config();
const { connectDB } = require('../config/db');
const Admin = require('../models/Admin');
const User = require('../models/User');
const Address = require('../models/Address');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Banner = require('../models/Banner');
const Page = require('../models/Page');
const Service = require('../models/Service');
const Coupon = require('../models/Coupon');
const Review = require('../models/Review');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const WebsiteSettings = require('../models/WebsiteSettings');
const Menu = require('../models/Menu');
const RecurringInvoice = require('../models/RecurringInvoice');
const { DEFAULT_HOMEPAGE_SECTIONS } = require('../services/settingsService');
const { generateUniqueOrderNumber, generateInvoiceForOrder } = require('../services/invoiceService');
const { ensureSeedAssets } = require('./seedAssets');

async function runSeed() {
  ensureSeedAssets();
  await connectDB();

  // 1. Admin Account
  let admin = await Admin.findOne({ email: 'admin@twoleaves.com' });
  if (!admin) {
    admin = await Admin.create({
      name: 'Two Leaves Admin',
      email: 'admin@twoleaves.com',
      password: 'Admin@123',
      role: 'super_admin',
    });
  }

  // 2. Demo Customer & Address
  let customer = await User.findOne({ email: 'customer@twoleaves.com' });
  if (!customer) {
    customer = await User.create({
      name: 'Aarav Patel',
      email: 'customer@twoleaves.com',
      phone: '+91 98250 11223',
      password: 'Customer@123',
    });
    await Address.create({
      user: customer._id,
      label: 'Home',
      fullName: 'Aarav Patel',
      phone: '+91 98250 11223',
      addressLine1: '12 Palm Grove Residency, Satellite Road',
      addressLine2: 'Near Botanical Park',
      city: 'Ahmedabad',
      state: 'Gujarat',
      postalCode: '380015',
      country: 'India',
      isDefault: true,
    });
  }

  // 3. Initial 10 Categories
  const categoryData = [
    { name: 'Indoor Plants', slug: 'indoor-plants', description: 'Lush foliage curated for living rooms and desks.', image: '/uploads/seed/prod-monstera.jpg', displayOrder: 1 },
    { name: 'Outdoor Plants', slug: 'outdoor-plants', description: 'Hardy sun-loving greens for gardens and patios.', image: '/uploads/seed/svc-design.jpg', displayOrder: 2 },
    { name: 'Flowering Plants', slug: 'flowering-plants', description: 'Seasonal and perennial blooms full of color.', image: '/uploads/seed/prod-rose.jpg', displayOrder: 3 },
    { name: 'Air Purifying Plants', slug: 'air-purifying-plants', description: 'Natural oxygenators for cleaner indoor air.', image: '/uploads/seed/prod-peace-lily.jpg', displayOrder: 4 },
    { name: 'Succulents', slug: 'succulents', description: 'Sculptural, drought-tolerant tabletop companions.', image: '/uploads/seed/prod-jade.jpg', displayOrder: 5 },
    { name: 'Seeds', slug: 'seeds', description: 'High-germination herb, vegetable, and flower seeds.', image: '/uploads/seed/prod-seeds.jpg', displayOrder: 6 },
    { name: 'Gardening Pots', slug: 'gardening-pots', description: 'Breathable terracotta and handcrafted ceramic pots.', image: '/uploads/seed/prod-pot.jpg', displayOrder: 7 },
    { name: 'Gardening Tools', slug: 'gardening-tools', description: 'Ergonomic pruning shears, trowels, and watering cans.', image: '/uploads/seed/prod-trowel.jpg', displayOrder: 8 },
    { name: 'Fertilizers', slug: 'fertilizers', description: 'Organic boosters for vibrant roots and blooms.', image: '/uploads/seed/prod-compost.jpg', displayOrder: 9 },
    { name: 'Soil & Plant Care', slug: 'soil-and-plant-care', description: 'Aeration potting mixes, neem oil, and coco peat.', image: '/uploads/seed/prod-neem.jpg', displayOrder: 10 },
  ];

  const categoryMap = {};
  for (const cat of categoryData) {
    let doc = await Category.findOne({ slug: cat.slug });
    if (!doc) {
      doc = await Category.create(cat);
    } else if (!doc.image || doc.image.endsWith('.svg')) {
      doc.image = cat.image;
      await doc.save();
    }
    categoryMap[cat.slug] = doc;
  }

  // 4. Products
  const productData = [
    {
      name: 'Monstera Deliciosa (Swiss Cheese Plant)',
      slug: 'monstera-deliciosa',
      category: categoryMap['indoor-plants']._id,
      images: ['/uploads/seed/prod-monstera.jpg'],
      description: 'Iconic tropical indoor plant featuring dramatic split leaves that bring bold botanical elegance to any bright corner.',
      regularPrice: 899,
      sellingPrice: 699,
      stockQuantity: 28,
      sku: 'TL-IND-001',
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      gstRate: 0,
      isTaxable: false,
      plantType: 'Tropical Evergreen',
      sunlightRequirements: 'Bright indirect sunlight',
      wateringRequirements: 'Once a week when top 2 inches feel dry',
      plantHeight: '18 - 24 inches',
      potSize: '6 inch Nursery Pot',
      careInstructions: 'Wipe leaves monthly with a damp cloth; mist occasionally in dry weather.',
    },
    {
      name: 'Snake Plant Laurentii',
      slug: 'snake-plant-laurentii',
      category: categoryMap['air-purifying-plants']._id,
      images: ['/uploads/seed/prod-snake.jpg'],
      description: 'Hardy architectural air purifier with golden-edged upright blades. Releases oxygen even at night and thrives on neglect.',
      regularPrice: 599,
      sellingPrice: 449,
      stockQuantity: 45,
      sku: 'TL-AIR-002',
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      gstRate: 0,
      isTaxable: false,
      plantType: 'Air Purifying Succulent',
      sunlightRequirements: 'Low to bright indirect light',
      wateringRequirements: 'Every 10-14 days',
      plantHeight: '14 - 18 inches',
      potSize: '5 inch Ceramic-Look Pot',
      careInstructions: 'Avoid overwatering; ensure fast-draining potting mix.',
    },
    {
      name: 'Desi Gulab Flowering Rose Plant',
      slug: 'desi-gulab-rose-plant',
      category: categoryMap['flowering-plants']._id,
      images: ['/uploads/seed/prod-rose.jpg'],
      description: 'Fragrant heritage Indian rose bush bearing velvety pink blooms year-round with regular sunlight.',
      regularPrice: 249,
      sellingPrice: 179,
      stockQuantity: 50,
      sku: 'TL-FLW-003',
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      gstRate: 0,
      isTaxable: false,
      plantType: 'Outdoor Flowering Shrub',
      sunlightRequirements: 'Full direct sunlight (5-6 hours)',
      wateringRequirements: 'Every 2-3 days in morning',
      plantHeight: '12 - 16 inches',
      potSize: '6 inch Grower Pot',
      careInstructions: 'Deadhead spent flowers and feed organic rose fertilizer monthly.',
    },
    {
      name: 'Golden Money Plant (Pothos)',
      slug: 'golden-money-plant',
      category: categoryMap['air-purifying-plants']._id,
      images: ['/uploads/seed/prod-money.jpg'],
      description: 'Fast-growing trailing vine with heart-shaped variegated foliage. Ideal for shelves, hanging baskets, and study desks.',
      regularPrice: 299,
      sellingPrice: 199,
      stockQuantity: 60,
      sku: 'TL-AIR-004',
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      gstRate: 0,
      isTaxable: false,
      plantType: 'Trailing Indoor Vine',
      sunlightRequirements: 'Low to medium indirect light',
      wateringRequirements: 'Twice a week',
      plantHeight: '10 - 14 inches trailing',
      potSize: '5 inch Nursery Pot',
      careInstructions: 'Trim leggy stems to encourage bushier growth.',
    },
    {
      name: 'Crassula Ovata Jade Succulent',
      slug: 'crassula-jade-succulent',
      category: categoryMap['succulents']._id,
      images: ['/uploads/seed/prod-jade.jpg'],
      description: 'Symbol of prosperity with glossy coin-shaped leaves on sturdy miniature trunks.',
      regularPrice: 399,
      sellingPrice: 299,
      stockQuantity: 35,
      sku: 'TL-SUC-005',
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: true,
      gstRate: 0,
      isTaxable: false,
      plantType: 'Succulent',
      sunlightRequirements: 'Bright morning sunlight',
      wateringRequirements: 'Every 7-10 days',
      plantHeight: '6 - 8 inches',
      potSize: '4 inch Minimalist Pot',
      careInstructions: 'Water deeply only when soil dries completely.',
    },
    {
      name: 'Handcrafted Terracotta Ribbed Pot (8 Inch)',
      slug: 'handcrafted-terracotta-ribbed-pot',
      category: categoryMap['gardening-pots']._id,
      images: ['/uploads/seed/prod-pot.jpg'],
      description: 'Breathable artisan clay pot with pre-drilled drainage hole to keep plant roots cool and oxygenated.',
      regularPrice: 449,
      sellingPrice: 349,
      stockQuantity: 40,
      sku: 'TL-POT-006',
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      gstRate: 12,
      isTaxable: true,
      potSize: '8 inch diameter x 7.5 inch height',
      careInstructions: 'Soak pot in water for 10 minutes before first potting.',
    },
    {
      name: 'Forged Carbon Steel Hand Trowel',
      slug: 'forged-hand-trowel',
      category: categoryMap['gardening-tools']._id,
      images: ['/uploads/seed/prod-trowel.jpg'],
      description: 'Rust-resistant heavy-duty trowel with ergonomic ashwood grip for effortless repotting and bed digging.',
      regularPrice: 499,
      sellingPrice: 379,
      stockQuantity: 22,
      sku: 'TL-TOL-007',
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      gstRate: 18,
      isTaxable: true,
      careInstructions: 'Wipe dry after soil use and oil metal lightly.',
    },
    {
      name: '100% Organic Vermicompost (5 Kg)',
      slug: 'organic-vermicompost-5kg',
      category: categoryMap['fertilizers']._id,
      images: ['/uploads/seed/prod-compost.jpg'],
      description: 'Rich black-gold earthworm compost packed with beneficial microbes and slow-release plant nutrients.',
      regularPrice: 350,
      sellingPrice: 279,
      stockQuantity: 75,
      sku: 'TL-FRT-008',
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      gstRate: 5,
      isTaxable: true,
      careInstructions: 'Top-dress 2 handfuls per pot every 30 days.',
    },
    {
      name: 'Peace Lily (Spathiphyllum)',
      slug: 'peace-lily-spathiphyllum',
      category: categoryMap['indoor-plants']._id,
      images: ['/uploads/seed/prod-peace-lily.jpg'],
      description: 'Graceful white spathe blooms paired with deep emerald leaves. Thrives indoors and signals when thirsty.',
      regularPrice: 549,
      sellingPrice: 429,
      stockQuantity: 30,
      sku: 'TL-IND-009',
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      gstRate: 0,
      isTaxable: false,
      plantType: 'Flowering Indoor Plant',
      sunlightRequirements: 'Medium to low indirect light',
      wateringRequirements: '2-3 times a week',
      plantHeight: '14 - 18 inches',
      potSize: '6 inch Nursery Pot',
      careInstructions: 'Keep soil lightly moist; avoid harsh midday sun.',
    },
    {
      name: 'Red Hibiscus Outdoor Shrub',
      slug: 'red-hibiscus-shrub',
      category: categoryMap['outdoor-plants']._id,
      images: ['/uploads/seed/prod-hibiscus.jpg'],
      description: 'Vibrant crimson tropical hibiscus grown organically for sunny balconies and home gardens.',
      regularPrice: 329,
      sellingPrice: 249,
      stockQuantity: 4, // Deliberately low stock so Admin Dashboard Low Stock widget shows real data!
      sku: 'TL-OUT-010',
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      gstRate: 0,
      isTaxable: false,
      plantType: 'Outdoor Flowering Shrub',
      sunlightRequirements: 'Full sun (6+ hours)',
      wateringRequirements: 'Daily in summer, alternate days in winter',
      plantHeight: '16 - 22 inches',
      potSize: '7 inch Grower Bag',
      careInstructions: 'Feed potassium-rich organic fertilizer every 3 weeks.',
    },
    {
      name: 'Kitchen Herb Seeds Combo (6 Varieties)',
      slug: 'kitchen-herb-seeds-combo',
      category: categoryMap['seeds']._id,
      images: ['/uploads/seed/prod-seeds.jpg'],
      description: 'Heirloom non-GMO seed pack containing Sweet Basil, Coriander, Mint, Parsley, Oregano, and Thyme.',
      regularPrice: 299,
      sellingPrice: 219,
      stockQuantity: 90,
      sku: 'TL-SED-011',
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: false,
      gstRate: 5,
      isTaxable: true,
      careInstructions: 'Sow 1/4 inch deep in moist coco-peat seed starter mix.',
    },
    {
      name: 'Cold-Pressed Neem Oil Plant Spray (500 ml)',
      slug: 'cold-pressed-neem-oil-500ml',
      category: categoryMap['soil-and-plant-care']._id,
      images: ['/uploads/seed/prod-neem.jpg'],
      description: 'Pure organic botanical defense against aphids, mealybugs, and fungal leaf spots.',
      regularPrice: 399,
      sellingPrice: 319,
      stockQuantity: 3, // Also low stock alert!
      sku: 'TL-CAR-012',
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: false,
      gstRate: 12,
      isTaxable: true,
      careInstructions: 'Dilute 5ml per liter of water and spray at dusk weekly.',
    },
  ];

  const createdProducts = [];
  for (const prod of productData) {
    let doc = await Product.findOne({ sku: prod.sku });
    if (!doc) {
      doc = await Product.create(prod);
    } else if (!doc.images?.[0] || doc.images[0].endsWith('.svg')) {
      doc.images = prod.images;
      await doc.save();
    }
    createdProducts.push(doc);
  }

  // 5. Banners
  const bannerData = [
    {
      badgeText: 'Season Fresh Nursery Stock',
      heading: 'Bring Living Greenery Into Every Room',
      description: 'Explore nursery-acclimatized indoor plants, artisan planters, and organic soil blends delivered safely to your doorstep.',
      image: '/uploads/seed/banner-1.jpg',
      buttonText: 'Shop Plants',
      buttonLink: '/shop',
      enabled: true,
      order: 1,
    },
    {
      badgeText: 'Custom Landscaping & Care',
      heading: 'Transform Your Balcony or Terrace Garden',
      description: 'Book our horticulturists for end-to-end terrace design, plant installation, and monthly garden maintenance.',
      image: '/uploads/seed/banner-2.jpg',
      buttonText: 'Explore Services',
      buttonLink: '/services',
      enabled: true,
      order: 2,
    },
  ];
  const existingBanners = await Banner.find({}).sort({ order: 1 });
  if (existingBanners.length === 0) {
    await Banner.insertMany(bannerData);
  } else {
    for (let i = 0; i < existingBanners.length && i < bannerData.length; i++) {
      if (existingBanners[i].image?.endsWith('.svg')) {
        existingBanners[i].image = bannerData[i].image;
        await existingBanners[i].save();
      }
    }
  }

  // 6. Services (7 initial services from Section 9)
  const servicesData = [
    { title: 'Garden Maintenance', slug: 'garden-maintenance', shortDescription: 'Scheduled pruning, weeding, fertilization, and organic pest care.', description: 'Keep your garden vibrant all year round with weekly, bi-weekly, or monthly visits from trained Two Leaves horticulturists.', priceLabel: 'From ₹1,499 / visit', basePrice: 1499, image: '/uploads/seed/svc-maintenance.jpg', features: ['Seasonal pruning & shaping', 'Organic compost top-dressing', 'Neem & bio-pest protection', 'Lawn mowing & edging'], order: 1 },
    { title: 'Garden Design', slug: 'garden-design', shortDescription: 'Bespoke botanical layouts tailored to sunlight, climate, and architecture.', description: 'Our landscape architects craft custom 2D/3D planting concepts balancing color, texture, and low-maintenance sustainability.', priceLabel: 'From ₹4,999', basePrice: 4999, image: '/uploads/seed/svc-design.jpg', features: ['On-site sunlight & soil audit', 'Custom plant palette blueprint', 'Drip irrigation planning', 'End-to-end execution'], order: 2 },
    { title: 'Terrace Gardening', slug: 'terrace-gardening', shortDescription: 'Turn sunlit rooftops into lush retreats or organic kitchen gardens.', description: 'Waterproof-safe raised beds, lightweight soil mixes, pergolas, and edible herb zones designed for Indian rooftops.', priceLabel: 'From ₹12,500', basePrice: 12500, image: '/uploads/seed/svc-terrace.jpg', features: ['Lightweight coco-peat mixes', 'Waterproofing-safe planter stands', 'Kitchen vegetable & herb beds', 'Automated drip watering'], order: 3 },
    { title: 'Balcony Gardening', slug: 'balcony-gardening', shortDescription: 'Space-saving vertical gardens, railings, and cozy green corners.', description: 'Maximize compact apartment balconies with vertical planters, shade-tolerant foliage, and soothing seating accents.', priceLabel: 'From ₹3,999', basePrice: 3999, image: '/uploads/seed/svc-balcony.jpg', features: ['Vertical wall & railing planters', 'Wind & sun-matched plants', 'Clean drip-tray setups', 'Zero-mess installation'], order: 4 },
    { title: 'Plant Installation', slug: 'plant-installation', shortDescription: 'White-glove delivery, potting, and placement for homes & offices.', description: 'We deliver mature specimen plants, pot them in artisan planters on-site, and arrange them for maximum visual harmony.', priceLabel: 'From ₹1,999', basePrice: 1999, image: '/uploads/seed/svc-maintenance.jpg', features: ['On-site potting & mulching', 'Office & studio greenery setups', '15-day plant health check'], order: 5 },
    { title: 'Landscaping', slug: 'landscaping', shortDescription: 'Full-scale residential, villa, and commercial outdoor transformations.', description: 'Complete softscape and hardscape execution including turfing, hedges, stone pathways, and flowering borders.', priceLabel: 'Custom Quote', basePrice: 25000, image: '/uploads/seed/svc-design.jpg', features: ['Turf lawn installation', 'Specimen trees & privacy hedges', 'Garden pathway lighting'], order: 6 },
    { title: 'Plant Care Consultation', slug: 'plant-care-consultation', shortDescription: '1-on-1 diagnostic session with a Two Leaves plant doctor.', description: 'Struggling with yellowing leaves or pests? Book an on-site or video consultation for a personalized recovery plan.', priceLabel: '₹499 / session', basePrice: 499, image: '/uploads/seed/svc-balcony.jpg', features: ['Pest & root rot diagnosis', 'Custom watering & light chart', 'Soil pH & nutrition guidance'], order: 7 },
  ];

  for (const svc of servicesData) {
    const exists = await Service.findOne({ slug: svc.slug });
    if (!exists) {
      await Service.create(svc);
    } else if (!exists.image || exists.image.endsWith('.svg')) {
      exists.image = svc.image;
      await exists.save();
    }
  }

  // 7. Dynamic Content Pages (Section 6.7)
  const pagesData = [
    {
      slug: 'about-us',
      title: 'About Two Leaves',
      subtitle: 'Nurturing greener homes, balconies, and gardens since day one.',
      heroImage: '/uploads/seed/about-garden.jpg',
      isSystemPage: true,
      content: `Welcome to TWO LEAVES — a modern plant nursery and full-service gardening studio rooted in organic horticulture.\n\nEvery plant in our greenhouse is nurtured in balanced coco-peat and vermicompost mixes, acclimatized for Indian homes, and packed carefully so it arrives vibrant and healthy.\n\nBeyond our curated collection of indoor plants, flowering shrubs, seeds, pots, and tools, our landscaping specialists help homeowners and businesses design, install, and maintain thriving green spaces.`,
    },
    {
      slug: 'privacy-policy',
      title: 'Privacy Policy',
      subtitle: 'How Two Leaves collects, uses, and protects your information.',
      isSystemPage: true,
      content: `Two Leaves respects your privacy. Information collected during registration, checkout, or service enquiries—such as your name, email address, phone number, and delivery address—is used strictly to fulfill orders, issue tax invoices, provide plant care support, and improve our nursery experience.\n\nAll online payments are processed securely through Razorpay. Two Leaves never stores your card or UPI credentials.`,
    },
    {
      slug: 'terms-and-conditions',
      title: 'Terms & Conditions',
      subtitle: 'Guidelines for purchasing plants, products, and gardening services.',
      isSystemPage: true,
      content: `By placing an order on Two Leaves, you agree to provide accurate delivery and contact information. Natural variations in plant height, leaf count, and bloom stage are normal characteristics of living plants.\n\nAll orders are subject to stock availability. Issued tax invoices reflect authoritative backend pricing, applicable GST, and shipping charges.`,
    },
    {
      slug: 'return-policy',
      title: 'Return & Replacement Policy',
      subtitle: 'Our 48-hour Fresh Plant Guarantee.',
      isSystemPage: true,
      content: `If your plant arrives damaged in transit, please share a clear photo within 48 hours of delivery via WhatsApp or email with your order number. We will arrange a free replacement or store credit.\n\nUnused pots, tools, and accessories may be returned in original packaging within 7 days of delivery.`,
    },
    {
      slug: 'shipping-policy',
      title: 'Shipping Policy',
      subtitle: 'Breathable packaging and timely doorstep dispatch.',
      isSystemPage: true,
      content: `Orders are carefully packed in ventilated, moisture-secured boxes and dispatched within 24-48 business hours. Standard delivery takes 2-5 business days depending on your city.\n\nShipping rates and free-shipping thresholds are dynamically configured and clearly displayed at checkout before payment.`,
    },
    {
      slug: 'contact-us',
      title: 'Contact Us',
      subtitle: 'Visit our nursery or message our plant specialists.',
      isSystemPage: true,
      content: `Have questions about choosing the right plant for your sunlight, tracking an order, or booking a terrace garden makeover? Reach out using the contact form below, call us, or chat directly on WhatsApp.`,
    },
    {
      slug: 'faq',
      title: 'Frequently Asked Questions',
      subtitle: 'Quick answers about plant delivery, care, and services.',
      isSystemPage: true,
      content: 'Find answers to our most commonly asked questions below.',
      faqs: [
        { question: 'How are live plants packed for delivery?', answer: 'Each pot is secured with moisture-retaining wraps and cushioned inside ventilated corrugated boxes so foliage stays upright and fresh.' },
        { question: 'Can I download a GST invoice for my order?', answer: 'Yes! Once your order is confirmed, an immutable Tax Invoice PDF is automatically generated and available in your Account > Orders & Invoices section.' },
        { question: 'Do you offer Cash on Delivery and UPI?', answer: 'Yes, we support Cash on Delivery as well as UPI, Cards, Net Banking, and Wallets via Razorpay.' },
        { question: 'How do I book Terrace or Balcony Gardening services?', answer: 'Visit our Services page, choose the service you need, and submit a quick enquiry with your preferred date.' },
      ],
    },
  ];

  for (const pg of pagesData) {
    const exists = await Page.findOne({ slug: pg.slug });
    if (!exists) await Page.create(pg);
  }

  // 8. Coupons
  const existingCoupon = await Coupon.findOne({ code: 'LEAF10' });
  if (!existingCoupon) {
    await Coupon.create({
      code: 'LEAF10',
      description: '10% off on orders above ₹500 (max ₹250)',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmount: 500,
      maxDiscountAmount: 250,
      isActive: true,
    });
  }

  // 9. Reviews / Testimonials
  if ((await Review.countDocuments()) === 0 && createdProducts.length >= 3) {
    await Review.insertMany([
      {
        product: createdProducts[0]._id,
        user: customer._id,
        authorName: 'Meera Shah',
        rating: 5,
        title: 'Healthy leaves & careful packaging',
        comment: 'My Monstera arrived lush and spotless! The breathable box kept every leaf intact and the care card was super helpful.',
        isApproved: true,
        isFeaturedTestimonial: true,
      },
      {
        product: createdProducts[1]._id,
        user: customer._id,
        authorName: 'Rohan Desai',
        rating: 5,
        title: 'Perfect for my bedroom',
        comment: 'The Snake Plant looks sculptural in my room and needed zero fuss. Two Leaves also helped us set up 12 balcony pots.',
        isApproved: true,
        isFeaturedTestimonial: true,
      },
      {
        product: createdProducts[2]._id,
        user: customer._id,
        authorName: 'Priya Nair',
        rating: 5,
        title: 'Already blooming!',
        comment: 'Ordered Desi Gulab and Money Plant—both arrived with fresh buds and rich organic soil. Will definitely order again.',
        isApproved: true,
        isFeaturedTestimonial: true,
      },
    ]);
    for (const p of createdProducts.slice(0, 3)) {
      p.averageRating = 5;
      p.reviewCount = 1;
      await p.save();
    }
  }

  // 10. WebsiteSettings (Ensure seeded logos & featured product IDs)
  let settings = await WebsiteSettings.findOne({ singletonKey: 'default' });
  if (!settings) {
    const sections = DEFAULT_HOMEPAGE_SECTIONS.map((sec) =>
      sec.key === 'about'
        ? { ...sec, image: '/uploads/seed/about-garden.jpg' }
        : sec.key === 'featured'
        ? { ...sec, productIds: createdProducts.filter((p) => p.isFeatured).slice(0, 8).map((p) => p._id) }
        : sec
    );
    settings = await WebsiteSettings.create({
      singletonKey: 'default',
      logos: {
        main: '/uploads/seed/logo.png',
        mobile: '/uploads/seed/logo.png',
        footer: '/uploads/seed/logo.png',
        favicon: '/uploads/seed/favicon.png',
      },
      homepageSections: sections,
    });
  } else if (settings.logos?.main?.endsWith('.svg') || settings.logos?.main === '/uploads/seed/logo.jpg') {
    settings.logos = {
      main: '/uploads/seed/logo.png',
      mobile: '/uploads/seed/logo.png',
      footer: '/uploads/seed/logo.png',
      favicon: '/uploads/seed/favicon.png',
    };
    settings.invoiceSettings.logoUrl = '/uploads/seed/logo.png';
    settings.homepageSections = (settings.homepageSections || []).map((sec) =>
      sec.key === 'about' ? { ...sec.toObject?.() || sec, image: '/uploads/seed/about-garden.jpg' } : sec
    );
    await settings.save();
  }

  // 11. Sample Orders & Invoices (so Dashboard charts & Order/Invoice lists are populated on first launch)
  if ((await Order.countDocuments()) === 0 && createdProducts.length >= 6) {
    const sampleAddr = {
      fullName: 'Aarav Patel',
      phone: '+91 98250 11223',
      email: 'customer@twoleaves.com',
      addressLine1: '12 Palm Grove Residency, Satellite Road',
      addressLine2: 'Near Botanical Park',
      city: 'Ahmedabad',
      state: 'Gujarat',
      postalCode: '380015',
      country: 'India',
    };

    const sampleOrdersSpec = [
      {
        monthsAgo: 2,
        paymentMethod: 'Razorpay',
        paymentStatus: 'Paid',
        orderStatus: 'Delivered',
        items: [
          { product: createdProducts[0], qty: 1 },
          { product: createdProducts[5], qty: 2 },
        ],
      },
      {
        monthsAgo: 1,
        paymentMethod: 'COD',
        paymentStatus: 'Paid',
        orderStatus: 'Delivered',
        items: [
          { product: createdProducts[1], qty: 2 },
          { product: createdProducts[7], qty: 1 },
        ],
      },
      {
        monthsAgo: 0,
        paymentMethod: 'Razorpay',
        paymentStatus: 'Paid',
        orderStatus: 'Confirmed',
        items: [
          { product: createdProducts[2], qty: 2 },
          { product: createdProducts[3], qty: 3 },
        ],
      },
    ];

    for (const spec of sampleOrdersSpec) {
      const orderDate = new Date();
      orderDate.setMonth(orderDate.getMonth() - spec.monthsAgo);

      let subtotal = 0;
      let taxAmount = 0;
      const items = spec.items.map(({ product, qty }) => {
        const lineSubtotal = product.sellingPrice * qty;
        const rate = product.isTaxable ? product.gstRate : 0;
        const itemTax = Math.round(((lineSubtotal * rate) / 100) * 100) / 100;
        subtotal += lineSubtotal;
        taxAmount += itemTax;
        return {
          product: product._id,
          name: product.name,
          sku: product.sku,
          image: product.images[0] || '',
          quantity: qty,
          unitPrice: product.sellingPrice,
          isTaxable: product.isTaxable,
          gstRate: rate,
          lineSubtotal,
          taxAmount: itemTax,
          lineTotal: lineSubtotal + itemTax,
        };
      });

      const shippingCharge = subtotal >= 999 ? 0 : 79;
      const grandTotal = subtotal + taxAmount + shippingCharge;
      const orderNumber = await generateUniqueOrderNumber();

      const order = await Order.create({
        orderNumber,
        user: customer._id,
        customerSnapshot: { name: customer.name, email: customer.email, phone: customer.phone },
        items,
        billingAddress: sampleAddr,
        shippingAddress: sampleAddr,
        subtotal,
        discount: 0,
        taxAmount,
        shippingCharge,
        grandTotal,
        currency: 'INR',
        paymentMethod: spec.paymentMethod,
        paymentStatus: spec.paymentStatus,
        orderStatus: spec.orderStatus,
        createdAt: orderDate,
        updatedAt: orderDate,
        statusHistory: [{ status: spec.orderStatus, note: 'Seeded order', updatedAt: orderDate }],
      });

      await Payment.create({
        order: order._id,
        user: customer._id,
        gateway: spec.paymentMethod === 'COD' ? 'COD' : 'Razorpay',
        method: spec.paymentMethod,
        amount: grandTotal,
        status: spec.paymentStatus,
      });

      await generateInvoiceForOrder(order);
    }
  }

  // 12. Hierarchical Menus & Submenus
  if ((await Menu.countDocuments()) === 0) {
    await Menu.create({
      menuType: 'Other',
      menuName: 'Home',
      menuUrl: '/',
      title: 'Home',
      sortOrder: 1,
      isActive: true,
      showInHeader: true,
      showInFooter: false,
    });

    const shopMenu = await Menu.create({
      menuType: 'Other',
      menuName: 'Shop Plants',
      menuUrl: '/shop',
      title: 'Shop Plants & Essentials',
      subTitle: 'Nursery-direct plants, pots, seeds & organic care',
      sortOrder: 2,
      isActive: true,
      showInHeader: true,
      showInFooter: true,
    });

    const shopSubmenus = [
      { menuName: 'Indoor Plants', menuUrl: '/shop?category=indoor-plants', subTitle: 'Lush living room & desk plants', sortOrder: 1, desktopImg: '/uploads/seed/prod-monstera.jpg' },
      { menuName: 'Outdoor Plants', menuUrl: '/shop?category=outdoor-plants', subTitle: 'Sun-loving garden greens', sortOrder: 2, desktopImg: '/uploads/seed/svc-design.jpg' },
      { menuName: 'Flowering Plants', menuUrl: '/shop?category=flowering-plants', subTitle: 'Vibrant blooms all season', sortOrder: 3, desktopImg: '/uploads/seed/prod-rose.jpg' },
      { menuName: 'Air Purifying Plants', menuUrl: '/shop?category=air-purifying-plants', subTitle: 'Natural oxygenators', sortOrder: 4, desktopImg: '/uploads/seed/prod-peace-lily.jpg' },
      { menuName: 'Pots & Planters', menuUrl: '/shop?category=gardening-pots', subTitle: 'Artisan clay & ceramic pots', sortOrder: 5, desktopImg: '/uploads/seed/prod-pot.jpg' },
    ];
    for (const sub of shopSubmenus) {
      await Menu.create({
        parentId: shopMenu._id,
        menuType: 'Category',
        ...sub,
        title: sub.menuName,
        isActive: true,
        showInHeader: true,
        showInFooter: false,
      });
    }

    const servicesMenu = await Menu.create({
      menuType: 'Service',
      menuName: 'Services',
      menuUrl: '/services',
      title: 'Gardening Services',
      subTitle: 'Design, installation & ongoing plant care',
      sortOrder: 3,
      isActive: true,
      showInHeader: true,
      showInFooter: true,
    });

    const svcSubmenus = [
      { menuName: 'Garden Maintenance', menuUrl: '/services', sortOrder: 1, desktopImg: '/uploads/seed/svc-maintenance.jpg' },
      { menuName: 'Terrace Gardening', menuUrl: '/services', sortOrder: 2, desktopImg: '/uploads/seed/svc-terrace.jpg' },
      { menuName: 'Balcony Gardening', menuUrl: '/services', sortOrder: 3, desktopImg: '/uploads/seed/svc-balcony.jpg' },
    ];
    for (const sub of svcSubmenus) {
      await Menu.create({
        parentId: servicesMenu._id,
        menuType: 'Service',
        ...sub,
        title: sub.menuName,
        isActive: true,
        showInHeader: true,
        showInFooter: false,
      });
    }

    await Menu.create({
      menuType: 'CMS',
      menuName: 'About Us',
      menuUrl: '/pages/about-us',
      title: 'About Two Leaves',
      sortOrder: 4,
      isActive: true,
      showInHeader: true,
      showInFooter: true,
    });

    await Menu.create({
      menuType: 'CMS',
      menuName: 'Contact Us',
      menuUrl: '/pages/contact-us',
      title: 'Contact Two Leaves',
      sortOrder: 5,
      isActive: true,
      showInHeader: true,
      showInFooter: true,
    });
  } else {
    // Upgrade existing seeded .svg submenu images to .jpg
    const menuMap = {
      'Indoor Plants': '/uploads/seed/prod-monstera.jpg',
      'Outdoor Plants': '/uploads/seed/svc-design.jpg',
      'Flowering Plants': '/uploads/seed/prod-rose.jpg',
      'Air Purifying Plants': '/uploads/seed/prod-peace-lily.jpg',
      'Pots & Planters': '/uploads/seed/prod-pot.jpg',
      'Garden Maintenance': '/uploads/seed/svc-maintenance.jpg',
      'Terrace Gardening': '/uploads/seed/svc-terrace.jpg',
      'Balcony Gardening': '/uploads/seed/svc-balcony.jpg',
    };
    for (const [mName, img] of Object.entries(menuMap)) {
      await Menu.updateMany({ menuName: mName, desktopImg: /\.svg$/ }, { desktopImg: img });
    }
  }

  // Upgrade about-us page image if still .svg
  await Page.updateOne({ slug: 'about-us', heroImage: /\.svg$/ }, { heroImage: '/uploads/seed/about-garden.jpg' });

  // 13. Sample Monthly Maintenance Recurring Schedules
  if ((await RecurringInvoice.countDocuments()) === 0) {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    await RecurringInvoice.insertMany([
      {
        customer: customer._id,
        customerDetails: {
          name: 'Aarav Patel',
          email: 'customer@twoleaves.com',
          phone: '+91 98250 11223',
          address: '12 Palm Grove Residency, Satellite Road, Ahmedabad',
        },
        title: 'Monthly Terrace & Lawn Maintenance',
        items: [
          { name: 'Monthly Garden Maintenance Visit', quantity: 2, unitPrice: 1499, gstRate: 5, isTaxable: true },
          { name: 'Organic Vermicompost & Neem Care', quantity: 1, unitPrice: 450, gstRate: 5, isTaxable: true },
        ],
        shippingCharge: 0,
        billingDay: new Date().getDate() > 28 ? 28 : new Date().getDate(),
        isActive: true,
        nextDueDate: yesterday, // Due today so monthly notification shows immediately
        notes: 'Monthly recurring maintenance contract (2 visits/month)',
      },
      {
        customerDetails: {
          name: 'Kiran Mehta (Green Villa)',
          email: 'kiran.mehta@example.com',
          phone: '+91 98791 44556',
          address: '48 Gulmohar Park, Bodakdev, Ahmedabad',
        },
        title: 'Balcony Plants Trimming & Nutrition',
        items: [
          { name: 'Balcony Plant Care & Pruning', quantity: 1, unitPrice: 899, gstRate: 5, isTaxable: true },
        ],
        shippingCharge: 0,
        billingDay: 15,
        isActive: true,
        nextDueDate: nextMonth,
        notes: 'Scheduled for next month',
      },
    ]);
  }

  console.log('Seed completed successfully.');
  console.log('Admin login: admin@twoleaves.com / Admin@123');
  console.log('Customer login: customer@twoleaves.com / Customer@123');
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { runSeed };
