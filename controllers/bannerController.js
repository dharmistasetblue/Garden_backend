const Banner = require('../models/Banner');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { persistUploadedFile } = require('../middleware/upload');

exports.listPublicBanners = asyncHandler(async (_req, res) => {
  const banners = await Banner.find({ enabled: true }).sort({ order: 1, createdAt: -1 });
  res.json({ success: true, banners });
});

exports.adminListBanners = asyncHandler(async (_req, res) => {
  const banners = await Banner.find({}).sort({ order: 1, createdAt: -1 });
  res.json({ success: true, banners });
});

exports.createBanner = asyncHandler(async (req, res) => {
  const data = { ...req.body };
  if (req.file) {
    data.image = await persistUploadedFile(req.file, 'banners');
  }
  if (!data.heading || !data.image) {
    throw new AppError('Banner heading and image are required', 400);
  }
  data.enabled = data.enabled !== undefined ? data.enabled === true || data.enabled === 'true' : true;
  data.order = Number(data.order) || 0;
  const banner = await Banner.create(data);
  res.status(201).json({ success: true, banner });
});

exports.updateBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findById(req.params.id);
  if (!banner) throw new AppError('Banner not found', 404);
  const updates = { ...req.body };
  if (req.file) {
    updates.image = await persistUploadedFile(req.file, 'banners');
  }
  if (updates.enabled !== undefined) {
    updates.enabled = updates.enabled === true || updates.enabled === 'true';
  }
  if (updates.order !== undefined) {
    updates.order = Number(updates.order);
  }
  Object.assign(banner, updates);
  await banner.save();
  res.json({ success: true, banner });
});

exports.deleteBanner = asyncHandler(async (req, res) => {
  const deleted = await Banner.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Banner not found', 404);
  res.json({ success: true, message: 'Banner deleted' });
});
