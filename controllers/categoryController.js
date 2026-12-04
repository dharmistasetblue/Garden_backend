const Category = require('../models/Category');
const Product = require('../models/Product');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { persistUploadedFile } = require('../middleware/upload');
const { slugify } = require('../utils/slugify');

exports.listCategories = asyncHandler(async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true';
  const filter = includeInactive ? {} : { isActive: true };
  const categories = await Category.find(filter).sort({ displayOrder: 1, name: 1 });
  res.json({ success: true, categories });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const { name, description, displayOrder, isActive, image } = req.body;
  if (!name) throw new AppError('Category name is required', 400);
  const slug = slugify(req.body.slug || name);
  const uploadedUrl = req.file ? await persistUploadedFile(req.file, 'categories') : '';
  const category = await Category.create({
    name,
    slug,
    description: description || '',
    displayOrder: Number(displayOrder) || 0,
    isActive: isActive !== undefined ? isActive === true || isActive === 'true' : true,
    image: uploadedUrl || image || '',
  });
  res.status(201).json({ success: true, category });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new AppError('Category not found', 404);

  const updates = { ...req.body };
  if (updates.slug) updates.slug = slugify(updates.slug);
  if (req.file) {
    updates.image = await persistUploadedFile(req.file, 'categories');
  }
  Object.assign(category, updates);
  await category.save();
  res.json({ success: true, category });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const inUse = await Product.countDocuments({ category: req.params.id });
  if (inUse > 0) {
    throw new AppError(`Cannot delete category assigned to ${inUse} product(s). Reassign them first.`, 400);
  }
  const deleted = await Category.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Category not found', 404);
  res.json({ success: true, message: 'Category deleted' });
});

exports.reorderCategories = asyncHandler(async (req, res) => {
  const { orderedIds } = req.body;
  if (!Array.isArray(orderedIds)) throw new AppError('orderedIds array is required', 400);
  await Promise.all(
    orderedIds.map((id, idx) => Category.findByIdAndUpdate(id, { displayOrder: idx }))
  );
  const categories = await Category.find({}).sort({ displayOrder: 1, name: 1 });
  res.json({ success: true, categories });
});
