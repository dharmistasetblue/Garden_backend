const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { AppError } = require('../middleware/errorHandler');
const { roundCurrency } = require('../utils/slugify');
const { getOrCreateSettings } = require('./settingsService');

/**
 * Authoritative backend calculation for cart/order items, discounts, GST, and shipping.
 * Never trusts prices or totals supplied by the client.
 */
async function calculateOrderTotals({ items, couponCode, shippingState, isManualOrder = false, includeGst = true }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Order must include at least one item', 400);
  }

  const settings = await getOrCreateSettings();
  const invSettings = settings.invoiceSettings || {};
  const gstEnabled = includeGst && invSettings.gstEnabled !== false;
  const defaultGstRate = Number(invSettings.defaultGstRate ?? 5);
  const businessState = (settings.businessInfo?.businessState || 'Gujarat').trim().toLowerCase();
  const destState = (shippingState || businessState).trim().toLowerCase();
  const isIntraState = !destState || destState === businessState;

  const resolvedItems = [];
  let subtotal = 0;

  for (const rawItem of items) {
    const qty = Math.max(1, parseInt(rawItem.quantity, 10) || 0);
    if (!qty || qty < 1) {
      throw new AppError('Item quantity must be at least 1', 400);
    }

    if (rawItem.product) {
      const product = await Product.findById(rawItem.product);
      if (!product) {
        throw new AppError(`Product not found: ${rawItem.product}`, 404);
      }
      if (!isManualOrder && product.status !== 'active') {
        throw new AppError(`Product is currently unavailable: ${product.name}`, 400);
      }
      if (!isManualOrder && product.stockQuantity < qty) {
        throw new AppError(`Insufficient stock for ${product.name} (available: ${product.stockQuantity})`, 400);
      }

      const unitPrice =
        isManualOrder && rawItem.unitPrice !== undefined
          ? roundCurrency(Math.max(0, Number(rawItem.unitPrice)))
          : roundCurrency(product.sellingPrice);
      const lineSubtotal = roundCurrency(unitPrice * qty);
      const isTaxable = isManualOrder && rawItem.isTaxable !== undefined ? rawItem.isTaxable !== false : product.isTaxable !== false;
      const gstRate =
        gstEnabled && isTaxable
          ? Number(isManualOrder && rawItem.gstRate !== undefined ? rawItem.gstRate : product.gstRate ?? defaultGstRate)
          : 0;

      subtotal = roundCurrency(subtotal + lineSubtotal);
      resolvedItems.push({
        product: product._id,
        area: rawItem.area ? String(rawItem.area).trim() : '',
        bagSize: rawItem.bagSize ? String(rawItem.bagSize).trim() : (product.potSize || ''),
        isLumpSum: Boolean(rawItem.isLumpSum),
        itemCategory: rawItem.itemCategory ? String(rawItem.itemCategory).trim() : 'Product',
        name: rawItem.name ? String(rawItem.name).trim() : product.name,
        sku: product.sku,
        image: product.images?.[0] || '',
        quantity: qty,
        unitPrice,
        isTaxable,
        gstRate,
        lineSubtotal,
      });
    } else if (isManualOrder && rawItem.name && rawItem.unitPrice !== undefined) {
      const unitPrice = roundCurrency(Math.max(0, Number(rawItem.unitPrice)));
      const lineSubtotal = roundCurrency(unitPrice * qty);
      const isTaxable = rawItem.isTaxable !== false;
      const gstRate = gstEnabled && isTaxable ? Number(rawItem.gstRate ?? defaultGstRate) : 0;

      subtotal = roundCurrency(subtotal + lineSubtotal);
      resolvedItems.push({
        product: undefined,
        area: rawItem.area ? String(rawItem.area).trim() : '',
        bagSize: rawItem.bagSize ? String(rawItem.bagSize).trim() : '',
        isLumpSum: Boolean(rawItem.isLumpSum),
        itemCategory: rawItem.itemCategory ? String(rawItem.itemCategory).trim() : 'Service',
        name: String(rawItem.name).trim(),
        sku: rawItem.sku ? String(rawItem.sku).trim() : 'CUSTOM',
        image: '',
        quantity: qty,
        unitPrice,
        isTaxable,
        gstRate,
        lineSubtotal,
      });
    } else {
      throw new AppError('Each order item must reference a valid product', 400);
    }
  }

  // Coupon validation & discount calculation
  let discount = 0;
  let appliedCoupon = '';
  if (couponCode && String(couponCode).trim()) {
    const code = String(couponCode).trim().toUpperCase();
    const coupon = await Coupon.findOne({ code, isActive: true });
    if (!coupon) {
      throw new AppError('Invalid or inactive coupon code', 400);
    }
    const now = new Date();
    if (coupon.startDate && coupon.startDate > now) {
      throw new AppError('This coupon is not active yet', 400);
    }
    if (coupon.endDate && coupon.endDate < now) {
      throw new AppError('This coupon has expired', 400);
    }
    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
      throw new AppError('Coupon usage limit has been reached', 400);
    }
    if (subtotal < coupon.minOrderAmount) {
      throw new AppError(`Minimum order amount of ₹${coupon.minOrderAmount} required for this coupon`, 400);
    }

    if (coupon.discountType === 'percentage') {
      discount = roundCurrency((subtotal * coupon.discountValue) / 100);
      if (coupon.maxDiscountAmount > 0) {
        discount = Math.min(discount, coupon.maxDiscountAmount);
      }
    } else {
      discount = roundCurrency(coupon.discountValue);
    }
    discount = Math.min(discount, subtotal);
    appliedCoupon = coupon.code;
  }

  // Allocate discount proportionally across line items before tax
  let totalTax = 0;
  let totalTaxable = 0;
  const finalizedItems = resolvedItems.map((item) => {
    const proportion = subtotal > 0 ? item.lineSubtotal / subtotal : 0;
    const itemDiscount = roundCurrency(discount * proportion);
    const taxableAmount = roundCurrency(Math.max(0, item.lineSubtotal - itemDiscount));
    const taxAmount = roundCurrency((taxableAmount * item.gstRate) / 100);
    const lineTotal = roundCurrency(taxableAmount + taxAmount);

    totalTaxable = roundCurrency(totalTaxable + taxableAmount);
    totalTax = roundCurrency(totalTax + taxAmount);

    return {
      ...item,
      discount: itemDiscount,
      taxableAmount,
      taxAmount,
      gstAmount: taxAmount,
      lineTotal,
    };
  });

  // Shipping charge calculation
  const baseShipping = Number(invSettings.shippingCharge ?? 79);
  const freeThreshold = Number(invSettings.freeShippingThreshold ?? 999);
  const netAfterDiscount = roundCurrency(subtotal - discount);
  const shippingCharge =
    freeThreshold > 0 && netAfterDiscount >= freeThreshold ? 0 : roundCurrency(baseShipping);

  const grandTotal = roundCurrency(totalTaxable + totalTax + shippingCharge);

  const gstBreakdown = isIntraState
    ? {
        cgst: roundCurrency(totalTax / 2),
        sgst: roundCurrency(totalTax / 2),
        igst: 0,
        totalTax,
      }
    : {
        cgst: 0,
        sgst: 0,
        igst: totalTax,
        totalTax,
      };

  return {
    items: finalizedItems,
    subtotal,
    discount,
    couponCode: appliedCoupon,
    taxableAmount: totalTaxable,
    taxAmount: totalTax,
    gstBreakdown,
    shippingCharge,
    grandTotal,
    currency: invSettings.currency || 'INR',
    currencySymbol: invSettings.currencySymbol || '₹',
    settings,
  };
}

module.exports = { calculateOrderTotals };
