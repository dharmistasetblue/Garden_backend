const Service = require('../models/Service');
const Enquiry = require('../models/Enquiry');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { persistUploadedFile } = require('../middleware/upload');
const { slugify } = require('../utils/slugify');

// Public: List enabled services
exports.listPublicServices = asyncHandler(async (_req, res) => {
  const services = await Service.find({ enabled: true }).sort({ order: 1, title: 1 });
  res.json({ success: true, services });
});

// Public: Submit Service / Contact / Newsletter Enquiry
exports.submitEnquiry = asyncHandler(async (req, res) => {
  const { type = 'service', serviceId, serviceTitle, name, email, phone, address, message, preferredDate } = req.body;
  if (!email) throw new AppError('Email address is required', 400);

  let resolvedTitle = serviceTitle || '';
  if (serviceId) {
    const svc = await Service.findById(serviceId);
    if (svc) resolvedTitle = svc.title;
  }

  const enquiry = await Enquiry.create({
    type,
    service: serviceId || undefined,
    serviceTitle: resolvedTitle,
    name: name || '',
    email,
    phone: phone || '',
    address: address || '',
    message: message || '',
    preferredDate: preferredDate || '',
  });

  res.status(201).json({
    success: true,
    message: type === 'newsletter' ? 'Subscribed to our newsletter!' : 'Thank you! Your enquiry has been submitted.',
    enquiry,
  });
});

// Admin: Services CRUD
exports.adminListServices = asyncHandler(async (_req, res) => {
  const services = await Service.find({}).sort({ order: 1, title: 1 });
  res.json({ success: true, services });
});

exports.adminCreateService = asyncHandler(async (req, res) => {
  const data = { ...req.body };
  if (!data.title) throw new AppError('Service title is required', 400);
  data.slug = slugify(data.slug || data.title);
  if (req.file) {
    data.image = await persistUploadedFile(req.file, 'services');
  }
  if (typeof data.features === 'string') {
    try {
      data.features = JSON.parse(data.features);
    } catch {
      data.features = data.features.split('\n').map((s) => s.trim()).filter(Boolean);
    }
  }
  if (data.enabled !== undefined) data.enabled = data.enabled === true || data.enabled === 'true';
  const service = await Service.create(data);
  res.status(201).json({ success: true, service });
});

exports.adminUpdateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw new AppError('Service not found', 404);
  const updates = { ...req.body };
  if (updates.slug) updates.slug = slugify(updates.slug);
  if (req.file) {
    updates.image = await persistUploadedFile(req.file, 'services');
  }
  if (typeof updates.features === 'string') {
    try {
      updates.features = JSON.parse(updates.features);
    } catch {
      updates.features = updates.features.split('\n').map((s) => s.trim()).filter(Boolean);
    }
  }
  if (updates.enabled !== undefined) updates.enabled = updates.enabled === true || updates.enabled === 'true';
  Object.assign(service, updates);
  await service.save();
  res.json({ success: true, service });
});

exports.adminDeleteService = asyncHandler(async (req, res) => {
  const deleted = await Service.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Service not found', 404);
  res.json({ success: true, message: 'Service deleted' });
});

// Admin: Enquiries management
exports.adminListEnquiries = asyncHandler(async (req, res) => {
  const { type, status } = req.query;
  const filter = {};
  if (type) filter.type = type;
  if (status) filter.status = status;
  const enquiries = await Enquiry.find(filter).populate('service', 'title').sort({ createdAt: -1 });
  res.json({ success: true, enquiries });
});

exports.adminUpdateEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await Enquiry.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status, adminNotes: req.body.adminNotes },
    { new: true, runValidators: true }
  );
  if (!enquiry) throw new AppError('Enquiry not found', 404);
  res.json({ success: true, enquiry });
});
