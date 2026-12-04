const User = require('../models/User');
const Address = require('../models/Address');
const Order = require('../models/Order');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

exports.adminListCustomers = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const filter = {};
  if (search) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 }).lean();

  const orderStats = await Order.aggregate([
    { $match: { user: { $exists: true, $ne: null } } },
    {
      $group: {
        _id: '$user',
        orderCount: { $sum: 1 },
        totalSpent: { $sum: '$grandTotal' },
      },
    },
  ]);
  const statMap = new Map(orderStats.map((s) => [String(s._id), s]));

  const customers = users.map((u) => {
    const st = statMap.get(String(u._id));
    return {
      ...u,
      orderCount: st?.orderCount || 0,
      totalSpent: st?.totalSpent || 0,
    };
  });

  res.json({ success: true, customers });
});

exports.adminGetCustomer = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) throw new AppError('Customer not found', 404);
  const [addresses, orders] = await Promise.all([
    Address.find({ user: customer._id }),
    Order.find({ user: customer._id }).sort({ createdAt: -1 }),
  ]);
  res.json({ success: true, customer, addresses, orders });
});

exports.adminUpdateCustomerStatus = asyncHandler(async (req, res) => {
  const customer = await User.findByIdAndUpdate(
    req.params.id,
    { isActive: Boolean(req.body.isActive) },
    { new: true }
  );
  if (!customer) throw new AppError('Customer not found', 404);
  res.json({ success: true, customer });
});
