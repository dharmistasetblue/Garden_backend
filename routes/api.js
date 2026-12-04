const express = require('express');
const router = express.Router();

const { protectCustomer, protectAdmin } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const authCtrl = require('../controllers/authController');
const productCtrl = require('../controllers/productController');
const categoryCtrl = require('../controllers/categoryController');
const orderCtrl = require('../controllers/orderController');
const invoiceCtrl = require('../controllers/invoiceController');
const paymentCtrl = require('../controllers/paymentController');
const settingsCtrl = require('../controllers/settingsController');
const bannerCtrl = require('../controllers/bannerController');
const pageCtrl = require('../controllers/pageController');
const serviceCtrl = require('../controllers/serviceController');
const reviewCouponCtrl = require('../controllers/reviewCouponController');
const dashboardCtrl = require('../controllers/dashboardController');
const customerAdminCtrl = require('../controllers/customerAdminController');
const menuCtrl = require('../controllers/menuController');
const recurringCtrl = require('../controllers/recurringInvoiceController');

// Health
router.get('/health', (_req, res) => res.json({ success: true, service: 'two-leaves-api' }));

// Authentication
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);
router.post('/auth/forgot-password', authCtrl.forgotPassword);
router.post('/auth/reset-password', authCtrl.resetPassword);
router.get('/auth/me', protectCustomer, authCtrl.getMe);
router.put('/auth/me', protectCustomer, authCtrl.updateMe);
router.post('/auth/wishlist/:productId', protectCustomer, authCtrl.toggleWishlist);
router.get('/auth/addresses', protectCustomer, authCtrl.getAddresses);
router.post('/auth/addresses', protectCustomer, authCtrl.createAddress);
router.put('/auth/addresses/:id', protectCustomer, authCtrl.updateAddress);
router.delete('/auth/addresses/:id', protectCustomer, authCtrl.deleteAddress);

router.post('/auth/admin/login', authCtrl.adminLogin);
router.get('/auth/admin/me', protectAdmin, authCtrl.getAdminMe);

// Products
router.get('/products', productCtrl.listProducts);
router.get('/products/:id', productCtrl.getProduct);
router.get('/admin/products', protectAdmin, productCtrl.adminListProducts);
router.post('/admin/products', protectAdmin, upload.array('images', 8), productCtrl.createProduct);
router.put('/admin/products/:id', protectAdmin, upload.array('images', 8), productCtrl.updateProduct);
router.delete('/admin/products/:id', protectAdmin, productCtrl.deleteProduct);

// Categories
router.get('/categories', categoryCtrl.listCategories);
router.post('/admin/categories', protectAdmin, upload.single('image'), categoryCtrl.createCategory);
router.put('/admin/categories/reorder', protectAdmin, categoryCtrl.reorderCategories);
router.put('/admin/categories/:id', protectAdmin, upload.single('image'), categoryCtrl.updateCategory);
router.delete('/admin/categories/:id', protectAdmin, categoryCtrl.deleteCategory);

// Orders
router.post('/orders/calculate', orderCtrl.calculateTotals);
router.post('/orders', protectCustomer, orderCtrl.createOrder);
router.get('/orders/my-orders', protectCustomer, orderCtrl.getMyOrders);
router.get('/orders/:id', protectCustomer, orderCtrl.getMyOrderById);

router.get('/admin/orders', protectAdmin, orderCtrl.adminListOrders);
router.get('/admin/orders/:id', protectAdmin, orderCtrl.adminGetOrder);
router.post('/admin/orders', protectAdmin, orderCtrl.adminCreateOrder);
router.put('/admin/orders/:id/status', protectAdmin, orderCtrl.adminUpdateOrderStatus);

// Invoices
router.get('/invoices/my-invoices', protectCustomer, invoiceCtrl.getMyInvoices);
router.get('/invoices/:id/download', invoiceCtrl.downloadInvoicePdf);
router.get('/admin/invoices', protectAdmin, invoiceCtrl.adminListInvoices);
router.get('/admin/invoices/:id', protectAdmin, invoiceCtrl.adminGetInvoice);
router.post('/admin/invoices', protectAdmin, invoiceCtrl.adminCreateInvoice);
router.post('/admin/invoices/:id/convert', protectAdmin, invoiceCtrl.adminConvertEstimate);
router.post('/admin/invoices/:id/credit-note', protectAdmin, invoiceCtrl.adminIssueCreditNote);
router.get('/admin/invoices/:id/download', invoiceCtrl.downloadInvoicePdf);

// Recurring Monthly Maintenance Invoices & Notifications
router.get('/admin/recurring-invoices', protectAdmin, recurringCtrl.listRecurringInvoices);
router.get('/admin/recurring-invoices/due', protectAdmin, recurringCtrl.listDueRecurringInvoices);
router.post('/admin/recurring-invoices', protectAdmin, recurringCtrl.createRecurringInvoice);
router.put('/admin/recurring-invoices/:id', protectAdmin, recurringCtrl.updateRecurringInvoice);
router.delete('/admin/recurring-invoices/:id', protectAdmin, recurringCtrl.deleteRecurringInvoice);
router.post('/admin/recurring-invoices/:id/generate', protectAdmin, recurringCtrl.generateInvoiceFromSchedule);

// Payments
router.post('/payments/create-order', protectCustomer, paymentCtrl.createPaymentOrder);
router.post('/payments/verify', protectCustomer, paymentCtrl.verifyPayment);
router.post('/payments/webhook', paymentCtrl.handleWebhook);

// Website Settings
router.get('/settings/public', settingsCtrl.getPublicSettings);
router.get('/admin/settings', protectAdmin, settingsCtrl.getAdminSettings);
router.put('/admin/settings', protectAdmin, settingsCtrl.updateAdminSettings);
router.post('/admin/settings/logo', protectAdmin, upload.single('file'), settingsCtrl.updateLogo);
router.post('/admin/settings/favicon', protectAdmin, upload.single('file'), settingsCtrl.updateFavicon);
router.post('/admin/media/upload', protectAdmin, upload.single('file'), settingsCtrl.uploadMedia);

// Banners
router.get('/banners', bannerCtrl.listPublicBanners);
router.get('/admin/banners', protectAdmin, bannerCtrl.adminListBanners);
router.post('/admin/banners', protectAdmin, upload.single('image'), bannerCtrl.createBanner);
router.put('/admin/banners/:id', protectAdmin, upload.single('image'), bannerCtrl.updateBanner);
router.delete('/admin/banners/:id', protectAdmin, bannerCtrl.deleteBanner);

// Menus & Submenus
const menuUploads = upload.fields([
  { name: 'desktopImg', maxCount: 1 },
  { name: 'mobileImg', maxCount: 1 },
]);
router.get('/menus', menuCtrl.listPublicMenus);
router.get('/admin/menus', protectAdmin, menuCtrl.adminListMenus);
router.get('/admin/menus/:id', protectAdmin, menuCtrl.adminGetMenu);
router.post('/admin/menus', protectAdmin, menuUploads, menuCtrl.adminCreateMenu);
router.put('/admin/menus/:id', protectAdmin, menuUploads, menuCtrl.adminUpdateMenu);
router.delete('/admin/menus/:id', protectAdmin, menuCtrl.adminDeleteMenu);

// Dynamic Pages
router.get('/pages', pageCtrl.listPublicPages);
router.get('/pages/:slug', pageCtrl.getPublicPageBySlug);
router.get('/admin/pages', protectAdmin, pageCtrl.adminListPages);
router.post('/admin/pages', protectAdmin, pageCtrl.adminCreatePage);
router.put('/admin/pages/:id', protectAdmin, pageCtrl.adminUpdatePage);
router.delete('/admin/pages/:id', protectAdmin, pageCtrl.adminDeletePage);

// Services & Enquiries
router.get('/services', serviceCtrl.listPublicServices);
router.post('/service-enquiries', serviceCtrl.submitEnquiry);
router.get('/admin/services', protectAdmin, serviceCtrl.adminListServices);
router.post('/admin/services', protectAdmin, upload.single('image'), serviceCtrl.adminCreateService);
router.put('/admin/services/:id', protectAdmin, upload.single('image'), serviceCtrl.adminUpdateService);
router.delete('/admin/services/:id', protectAdmin, serviceCtrl.adminDeleteService);
router.get('/admin/enquiries', protectAdmin, serviceCtrl.adminListEnquiries);
router.put('/admin/enquiries/:id', protectAdmin, serviceCtrl.adminUpdateEnquiry);

// Reviews & Coupons
router.get('/testimonials', reviewCouponCtrl.listTestimonials);
router.post('/reviews', protectCustomer, reviewCouponCtrl.createProductReview);
router.get('/admin/reviews', protectAdmin, reviewCouponCtrl.adminListReviews);
router.put('/admin/reviews/:id', protectAdmin, reviewCouponCtrl.adminUpdateReview);
router.delete('/admin/reviews/:id', protectAdmin, reviewCouponCtrl.adminDeleteReview);

router.post('/coupons/validate', reviewCouponCtrl.validateCoupon);
router.get('/admin/coupons', protectAdmin, reviewCouponCtrl.adminListCoupons);
router.post('/admin/coupons', protectAdmin, reviewCouponCtrl.adminCreateCoupon);
router.put('/admin/coupons/:id', protectAdmin, reviewCouponCtrl.adminUpdateCoupon);
router.delete('/admin/coupons/:id', protectAdmin, reviewCouponCtrl.adminDeleteCoupon);

// Admin Dashboard & Customers
router.get('/admin/dashboard', protectAdmin, dashboardCtrl.getDashboardStats);
router.get('/admin/customers', protectAdmin, customerAdminCtrl.adminListCustomers);
router.get('/admin/customers/:id', protectAdmin, customerAdminCtrl.adminGetCustomer);
router.put('/admin/customers/:id/status', protectAdmin, customerAdminCtrl.adminUpdateCustomerStatus);

module.exports = router;
