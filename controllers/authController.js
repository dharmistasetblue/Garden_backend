const crypto = require('crypto');
const User = require('../models/User');
const Admin = require('../models/Admin');
const Address = require('../models/Address');
const Product = require('../models/Product');
const { signToken } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

// Customer Registration
exports.register = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !password) {
    throw new AppError('Name, email, and password are required', 400);
  }
  if (String(password).length < 6) {
    throw new AppError('Password must be at least 6 characters', 400);
  }
  const existing = await User.findOne({ email: String(email).toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }
  const user = await User.create({ name, email, phone: phone || '', password });
  const token = signToken({ id: user._id, type: 'customer', email: user.email });
  res.status(201).json({
    success: true,
    token,
    user: { id: user._id, name: user.name, email: user.email, phone: user.phone },
  });
});

// Customer Login
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive) {
    throw new AppError('Your account has been suspended. Please contact support.', 403);
  }
  const token = signToken({ id: user._id, type: 'customer', email: user.email });
  res.json({
    success: true,
    token,
    user: { id: user._id, name: user.name, email: user.email, phone: user.phone, wishlist: user.wishlist },
  });
});

// Forgot Password
exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) throw new AppError('Email is required', 400);
  const user = await User.findOne({ email: String(email).toLowerCase() });
  if (!user) {
    return res.json({
      success: true,
      message: 'If that email exists in our records, password reset instructions have been generated.',
    });
  }
  const rawToken = crypto.randomBytes(24).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'Password reset token generated (valid for 30 minutes).',
    // Returned in dev/local setup so user can test password reset flow without SMTP
    ...(process.env.NODE_ENV !== 'production' ? { resetToken: rawToken } : {}),
  });
});

// Reset Password
exports.resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) {
    throw new AppError('Reset token and new password are required', 400);
  }
  if (String(newPassword).length < 6) {
    throw new AppError('Password must be at least 6 characters', 400);
  }
  const hashed = crypto.createHash('sha256').update(String(token)).digest('hex');
  const user = await User.findOne({
    resetPasswordToken: hashed,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+password');

  if (!user) {
    throw new AppError('Reset token is invalid or has expired', 400);
  }

  user.password = newPassword;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  res.json({ success: true, message: 'Password updated successfully. You can now sign in.' });
});

// Customer Profile
exports.getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('wishlist', 'name slug sellingPrice regularPrice images stockQuantity status');
  const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  res.json({ success: true, user, addresses });
});

exports.updateMe = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { ...(name ? { name } : {}), ...(phone !== undefined ? { phone } : {}) },
    { new: true, runValidators: true }
  );
  res.json({ success: true, user });
});

// Wishlist
exports.toggleWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const product = await Product.findById(productId);
  if (!product) throw new AppError('Product not found', 404);

  const user = await User.findById(req.user._id);
  const exists = user.wishlist.some((id) => String(id) === String(productId));
  if (exists) {
    user.wishlist = user.wishlist.filter((id) => String(id) !== String(productId));
  } else {
    user.wishlist.push(product._id);
  }
  await user.save();
  await user.populate('wishlist', 'name slug sellingPrice regularPrice images stockQuantity status');
  res.json({ success: true, wishlist: user.wishlist, added: !exists });
});

// Customer Addresses
exports.getAddresses = asyncHandler(async (req, res) => {
  const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  res.json({ success: true, addresses });
});

exports.createAddress = asyncHandler(async (req, res) => {
  if (req.body.isDefault) {
    await Address.updateMany({ user: req.user._id }, { isDefault: false });
  }
  const address = await Address.create({ ...req.body, user: req.user._id });
  res.status(201).json({ success: true, address });
});

exports.updateAddress = asyncHandler(async (req, res) => {
  const existing = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!existing) throw new AppError('Address not found', 404);
  if (req.body.isDefault) {
    await Address.updateMany({ user: req.user._id }, { isDefault: false });
  }
  Object.assign(existing, req.body);
  await existing.save();
  res.json({ success: true, address: existing });
});

exports.deleteAddress = asyncHandler(async (req, res) => {
  const deleted = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) throw new AppError('Address not found', 404);
  res.json({ success: true, message: 'Address removed' });
});

// Admin Login & Profile
exports.adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }
  const admin = await Admin.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!admin || !(await admin.comparePassword(password))) {
    throw new AppError('Invalid admin credentials', 401);
  }
  if (!admin.isActive) {
    throw new AppError('Admin account is disabled', 403);
  }
  const token = signToken({ id: admin._id, type: 'admin', role: admin.role, email: admin.email });
  res.json({
    success: true,
    token,
    admin: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
  });
});

exports.getAdminMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    admin: { id: req.admin._id, name: req.admin.name, email: req.admin.email, role: req.admin.role },
  });
});
