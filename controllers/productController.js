const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Review = require('../models/Review');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { persistUploadedFile } = require('../middleware/upload');
const { slugify } = require('../utils/slugify');

// Public: List products with search, category, price filter, sort, pagination
exports.listProducts = asyncHandler(async (req, res) => {
  const {
    search,
    category,
    minPrice,
    maxPrice,
    featured,
    bestseller,
    newArrival,
    sort = 'newest',
    page = 1,
    limit = 16,
  } = req.query;

  const filter = { status: 'active' };

  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { sku: regex }, { plantType: regex }];
  }

  if (category && category !== 'all') {
    if (mongoose.Types.ObjectId.isValid(category)) {
      filter.category = category;
    } else {
      const cat = await Category.findOne({ slug: String(category).toLowerCase() });
      if (cat) filter.category = cat._id;
      else return res.json({ success: true, products: [], total: 0, page: 1, totalPages: 1 });
    }
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.sellingPrice = {};
    if (minPrice !== undefined && minPrice !== '') filter.sellingPrice.$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') filter.sellingPrice.$lte = Number(maxPrice);
  }

  if (featured === 'true') filter.isFeatured = true;
  if (bestseller === 'true') filter.isBestSeller = true;
  if (newArrival === 'true') filter.isNewArrival = true;

  const sortMap = {
    newest: { createdAt: -1 },
    price_asc: { sellingPrice: 1 },
    price_desc: { sellingPrice: -1 },
    rating: { averageRating: -1 },
    name: { name: 1 },
  };

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 16));
  const skip = (pageNum - 1) * limitNum;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort(sortMap[sort] || sortMap.newest)
      .skip(skip)
      .limit(limitNum),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    products,
    total,
    page: pageNum,
    totalPages: Math.max(1, Math.ceil(total / limitNum)),
  });
});

// Public: Product Detail by ID or slug
exports.getProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id.toLowerCase() };
  const product = await Product.findOne(query).populate('category', 'name slug');
  if (!product) throw new AppError('Product not found', 404);

  const reviews = await Review.find({ product: product._id, isApproved: true })
    .sort({ createdAt: -1 })
    .limit(20);

  res.json({ success: true, product, reviews });
});

// Admin: List all products including inactive/draft
exports.adminListProducts = asyncHandler(async (req, res) => {
  const { search, category, status, lowStock, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (search) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { sku: regex }];
  }
  if (category) filter.category = category;
  if (status) filter.status = status;
  if (lowStock === 'true') filter.$expr = { $lte: ['$stockQuantity', '$lowStockThreshold'] };

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Product.countDocuments(filter),
  ]);

  res.json({ success: true, products, total, page: pageNum, totalPages: Math.ceil(total / limitNum) || 1 });
});

// Admin: Create Product
exports.createProduct = asyncHandler(async (req, res) => {
  const data = { ...req.body };
  if (!data.name || !data.category || data.regularPrice === undefined || data.sellingPrice === undefined || !data.sku) {
    throw new AppError('Name, category, regularPrice, sellingPrice, and SKU are required', 400);
  }
  data.slug = data.slug ? slugify(data.slug) : slugify(data.name);

  let uploadedImages = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    uploadedImages = await Promise.all(req.files.map((f) => persistUploadedFile(f, 'products')));
  }
  const existingImages = Array.isArray(data.images)
    ? data.images
    : typeof data.images === 'string' && data.images
    ? JSON.parse(data.images)
    : [];
  data.images = [...existingImages, ...uploadedImages].filter(Boolean);

  const product = await Product.create(data);
  await product.populate('category', 'name slug');
  res.status(201).json({ success: true, product });
});

// Admin: Update Product
exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found', 404);

  const data = { ...req.body };
  if (data.name && !data.slug) {
    // keep existing slug unless explicitly changed
  } else if (data.slug) {
    data.slug = slugify(data.slug);
  }

  let uploadedImages = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    uploadedImages = await Promise.all(req.files.map((f) => persistUploadedFile(f, 'products')));
  }

  if (data.images !== undefined) {
    const parsed = Array.isArray(data.images)
      ? data.images
      : typeof data.images === 'string' && data.images
      ? JSON.parse(data.images)
      : [];
    data.images = [...parsed, ...uploadedImages].filter(Boolean);
  } else if (uploadedImages.length > 0) {
    data.images = [...(product.images || []), ...uploadedImages];
  }

  Object.assign(product, data);
  await product.save();
  await product.populate('category', 'name slug');
  res.json({ success: true, product });
});

// Admin: Delete Product
exports.deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new AppError('Product not found', 404);
  res.json({ success: true, message: 'Product deleted' });
});
