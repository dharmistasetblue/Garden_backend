const Review = require('../models/Review');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

// Public: Featured Testimonials for homepage
exports.listTestimonials = asyncHandler(async (_req, res) => {
  const testimonials = await Review.find({ isApproved: true, isFeaturedTestimonial: true })
    .populate('product', 'name slug')
    .sort({ createdAt: -1 })
    .limit(12);
  res.json({ success: true, testimonials });
});

// Customer: Submit a product review
exports.createProductReview = asyncHandler(async (req, res) => {
  const { productId, rating, title, comment } = req.body;
  if (!productId || !rating || !comment) {
    throw new AppError('Product, rating, and comment are required', 400);
  }
  const product = await Product.findById(productId);
  if (!product) throw new AppError('Product not found', 404);

  const review = await Review.create({
    product: product._id,
    user: req.user._id,
    authorName: req.user.name,
    rating: Math.min(5, Math.max(1, Number(rating))),
    title: title || '',
    comment,
    isApproved: true,
  });

  const stats = await Review.aggregate([
    { $match: { product: product._id, isApproved: true } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (stats[0]) {
    product.averageRating = Math.round(stats[0].avg * 10) / 10;
    product.reviewCount = stats[0].count;
    await product.save();
  }

  res.status(201).json({ success: true, review });
});

// Admin: Reviews
exports.adminListReviews = asyncHandler(async (_req, res) => {
  const reviews = await Review.find({})
    .populate('product', 'name slug')
    .sort({ createdAt: -1 });
  res.json({ success: true, reviews });
});

exports.adminUpdateReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    {
      ...(req.body.isApproved !== undefined ? { isApproved: Boolean(req.body.isApproved) } : {}),
      ...(req.body.isFeaturedTestimonial !== undefined
        ? { isFeaturedTestimonial: Boolean(req.body.isFeaturedTestimonial) }
        : {}),
    },
    { new: true }
  );
  if (!review) throw new AppError('Review not found', 404);
  res.json({ success: true, review });
});

exports.adminDeleteReview = asyncHandler(async (req, res) => {
  const deleted = await Review.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Review not found', 404);
  res.json({ success: true, message: 'Review deleted' });
});

// Public: Validate coupon
exports.validateCoupon = asyncHandler(async (req, res) => {
  const { code, subtotal = 0 } = req.body;
  if (!code) throw new AppError('Coupon code is required', 400);
  const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase(), isActive: true });
  if (!coupon) throw new AppError('Invalid or inactive coupon code', 404);

  const now = new Date();
  if (coupon.endDate && coupon.endDate < now) throw new AppError('Coupon has expired', 400);
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError('Coupon usage limit exceeded', 400);
  }
  if (Number(subtotal) < coupon.minOrderAmount) {
    throw new AppError(`Minimum order amount of ₹${coupon.minOrderAmount} required`, 400);
  }

  res.json({ success: true, coupon });
});

// Admin: Coupons CRUD
exports.adminListCoupons = asyncHandler(async (_req, res) => {
  const coupons = await Coupon.find({}).sort({ createdAt: -1 });
  res.json({ success: true, coupons });
});

exports.adminCreateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.create(req.body);
  res.status(201).json({ success: true, coupon });
});

exports.adminUpdateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!coupon) throw new AppError('Coupon not found', 404);
  res.json({ success: true, coupon });
});

exports.adminDeleteCoupon = asyncHandler(async (req, res) => {
  const deleted = await Coupon.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Coupon not found', 404);
  res.json({ success: true, message: 'Coupon deleted' });
});
