const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { persistUploadedFile } = require('../middleware/upload');
const { getOrCreateSettings } = require('../services/settingsService');

// Public: return website branding, theme, header, footer, homepage sections, and public shipping/tax info
exports.getPublicSettings = asyncHandler(async (_req, res) => {
  const settings = await getOrCreateSettings();
  const obj = settings.toObject();
  res.json({
    success: true,
    settings: {
      logos: obj.logos,
      businessInfo: obj.businessInfo,
      theme: obj.theme,
      header: obj.header,
      footer: obj.footer,
      homepageSections: (obj.homepageSections || []).sort((a, b) => a.order - b.order),
      checkoutConfig: {
        currency: obj.invoiceSettings?.currency || 'INR',
        currencySymbol: obj.invoiceSettings?.currencySymbol || '₹',
        shippingCharge: obj.invoiceSettings?.shippingCharge ?? 79,
        freeShippingThreshold: obj.invoiceSettings?.freeShippingThreshold ?? 999,
        gstEnabled: obj.invoiceSettings?.gstEnabled !== false,
      },
    },
  });
});

// Admin: full settings including invoiceSettings
exports.getAdminSettings = asyncHandler(async (_req, res) => {
  const settings = await getOrCreateSettings();
  res.json({ success: true, settings });
});

// Admin: update settings
exports.updateAdminSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings();
  const allowedKeys = ['businessInfo', 'theme', 'header', 'footer', 'homepageSections', 'invoiceSettings', 'logos'];

  for (const key of allowedKeys) {
    if (req.body[key] !== undefined) {
      if (Array.isArray(req.body[key])) {
        settings[key] = req.body[key];
      } else if (typeof req.body[key] === 'object' && req.body[key] !== null) {
        const current = settings[key]?.toObject ? settings[key].toObject() : settings[key] || {};
        settings[key] = { ...current, ...req.body[key] };
      }
    }
  }

  await settings.save();
  res.json({ success: true, settings });
});

// Admin: Upload / Delete Logo (main | mobile | footer | invoice | all)
exports.updateLogo = asyncHandler(async (req, res) => {
  const target = req.body.target || 'main';
  if (!['main', 'mobile', 'footer', 'invoice', 'all'].includes(target)) {
    throw new AppError('Invalid logo target. Use main, mobile, footer, invoice, or all.', 400);
  }

  const settings = await getOrCreateSettings();

  if (req.body.action === 'delete') {
    if (target === 'all') {
      settings.logos = { main: '', mobile: '', footer: '', favicon: '' };
      settings.invoiceSettings.logoUrl = '';
    } else if (target === 'invoice') {
      settings.invoiceSettings.logoUrl = '';
    } else {
      settings.logos[target] = '';
    }
    await settings.save();
    return res.json({ success: true, settings });
  }

  if (!req.file && !req.body.url) {
    throw new AppError('Logo image file or URL is required', 400);
  }

  const url = req.file ? await persistUploadedFile(req.file, 'branding') : req.body.url;
  if (target === 'all') {
    settings.logos = { main: url, mobile: url, footer: url, favicon: url };
    settings.invoiceSettings.logoUrl = url;
  } else if (target === 'invoice') {
    settings.invoiceSettings.logoUrl = url;
  } else {
    settings.logos[target] = url;
  }
  await settings.save();
  res.json({ success: true, url, settings });
});

// Admin: Upload / Delete Favicon
exports.updateFavicon = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings();
  if (req.body.action === 'delete') {
    settings.logos.favicon = '';
    await settings.save();
    return res.json({ success: true, settings });
  }
  if (!req.file && !req.body.url) {
    throw new AppError('Favicon image file or URL is required', 400);
  }
  const url = req.file ? await persistUploadedFile(req.file, 'branding') : req.body.url;
  settings.logos.favicon = url;
  await settings.save();
  res.json({ success: true, url, settings });
});

// Admin: Upload generic section/CMS image
exports.uploadMedia = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Image file is required', 400);
  const folder = String(req.body.folder || 'media').replace(/[^a-z0-9_-]/gi, '');
  const url = await persistUploadedFile(req.file, folder || 'media');
  res.json({ success: true, url });
});
