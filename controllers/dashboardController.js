const Order = require('../models/Order');
const User = require('../models/User');
const Product = require('../models/Product');
const Invoice = require('../models/Invoice');
const { asyncHandler } = require('../middleware/errorHandler');

exports.getDashboardStats = asyncHandler(async (_req, res) => {
  const currentYear = new Date().getFullYear();
  const startOfYear = new Date(currentYear, 0, 1);

  const [
    revenueAgg,
    totalOrders,
    pendingOrders,
    completedOrders,
    totalCustomers,
    totalProducts,
    lowStockProducts,
    recentOrders,
    recentInvoices,
    monthlyAgg,
    yearlyAgg,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { orderStatus: { $nin: ['Cancelled', 'Returned'] } } },
      { $group: { _id: null, totalRevenue: { $sum: '$grandTotal' } } },
    ]),
    Order.countDocuments({}),
    Order.countDocuments({ orderStatus: { $in: ['Pending', 'Confirmed', 'Processing'] } }),
    Order.countDocuments({ orderStatus: 'Delivered' }),
    User.countDocuments({}),
    Product.countDocuments({}),
    Product.find({ $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] } })
      .populate('category', 'name')
      .sort({ stockQuantity: 1 })
      .limit(10),
    Order.find({}).sort({ createdAt: -1 }).limit(8),
    Invoice.find({}).sort({ createdAt: -1 }).limit(8),
    Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startOfYear },
          orderStatus: { $nin: ['Cancelled', 'Returned'] },
        },
      },
      {
        $group: {
          _id: { $month: '$createdAt' },
          revenue: { $sum: '$grandTotal' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $match: { orderStatus: { $nin: ['Cancelled', 'Returned'] } } },
      {
        $group: {
          _id: { $year: '$createdAt' },
          revenue: { $sum: '$grandTotal' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthMap = new Map(monthlyAgg.map((m) => [m._id, m]));
  const monthlySales = monthNames.map((name, idx) => {
    const entry = monthMap.get(idx + 1);
    return {
      month: name,
      revenue: entry ? Math.round(entry.revenue) : 0,
      orders: entry ? entry.orders : 0,
    };
  });

  const yearlySales = yearlyAgg.map((y) => ({
    year: String(y._id),
    revenue: Math.round(y.revenue),
    orders: y.orders,
  }));

  res.json({
    success: true,
    stats: {
      totalRevenue: revenueAgg[0]?.totalRevenue || 0,
      totalOrders,
      pendingOrders,
      completedOrders,
      totalCustomers,
      totalProducts,
      lowStockProducts,
      recentOrders,
      recentInvoices,
      monthlySales,
      yearlySales,
    },
  });
});
