const Page = require('../models/Page');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { slugify } = require('../utils/slugify');

exports.listPublicPages = asyncHandler(async (_req, res) => {
  const pages = await Page.find({ isActive: true }).select('slug title subtitle');
  res.json({ success: true, pages });
});

exports.getPublicPageBySlug = asyncHandler(async (req, res) => {
  const page = await Page.findOne({ slug: req.params.slug.toLowerCase(), isActive: true });
  if (!page) throw new AppError('Page not found', 404);
  res.json({ success: true, page });
});

exports.adminListPages = asyncHandler(async (_req, res) => {
  const pages = await Page.find({}).sort({ title: 1 });
  res.json({ success: true, pages });
});

exports.adminCreatePage = asyncHandler(async (req, res) => {
  const { title, slug, subtitle, content, heroImage, faqs, seoTitle, seoDescription, isActive } = req.body;
  if (!title) throw new AppError('Page title is required', 400);
  const page = await Page.create({
    title,
    slug: slugify(slug || title),
    subtitle: subtitle || '',
    content: content || '',
    heroImage: heroImage || '',
    faqs: Array.isArray(faqs) ? faqs : [],
    seoTitle: seoTitle || '',
    seoDescription: seoDescription || '',
    isActive: isActive !== undefined ? Boolean(isActive) : true,
  });
  res.status(201).json({ success: true, page });
});

exports.adminUpdatePage = asyncHandler(async (req, res) => {
  const page = await Page.findById(req.params.id);
  if (!page) throw new AppError('Page not found', 404);
  const updates = { ...req.body };
  if (updates.slug) updates.slug = slugify(updates.slug);
  Object.assign(page, updates);
  await page.save();
  res.json({ success: true, page });
});

exports.adminDeletePage = asyncHandler(async (req, res) => {
  const page = await Page.findById(req.params.id);
  if (!page) throw new AppError('Page not found', 404);
  if (page.isSystemPage) throw new AppError('System pages cannot be deleted, only disabled or edited', 400);
  await page.deleteOne();
  res.json({ success: true, message: 'Page deleted' });
});
