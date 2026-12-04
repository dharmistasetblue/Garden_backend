const Menu = require('../models/Menu');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { persistUploadedFile } = require('../middleware/upload');

// Public: returns nested tree of active menus (and flat footer items)
exports.listPublicMenus = asyncHandler(async (_req, res) => {
  const all = await Menu.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean();
  const topLevel = all.filter((m) => !m.parentId);
  const childrenByParent = new Map();

  for (const item of all) {
    if (item.parentId) {
      const key = String(item.parentId);
      if (!childrenByParent.has(key)) childrenByParent.set(key, []);
      childrenByParent.get(key).push(item);
    }
  }

  const headerMenus = topLevel
    .filter((m) => m.showInHeader !== false)
    .map((m) => ({
      ...m,
      submenus: (childrenByParent.get(String(m._id)) || []).filter((c) => c.showInHeader !== false),
    }));

  const footerMenus = all.filter((m) => m.showInFooter === true);

  res.json({ success: true, headerMenus, footerMenus });
});

// Admin: list top-level menus (with submenuCount) OR submenus for a parentId
exports.adminListMenus = asyncHandler(async (req, res) => {
  const { parentId } = req.query;

  if (parentId) {
    const parent = await Menu.findById(parentId);
    if (!parent) throw new AppError('Parent menu not found', 404);
    const submenus = await Menu.find({ parentId }).sort({ sortOrder: 1, createdAt: 1 });
    return res.json({ success: true, parent, menus: submenus });
  }

  const [menus, counts] = await Promise.all([
    Menu.find({ parentId: null }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
    Menu.aggregate([
      { $match: { parentId: { $ne: null } } },
      { $group: { _id: '$parentId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  const enriched = menus.map((m) => ({
    ...m,
    submenuCount: countMap.get(String(m._id)) || 0,
  }));

  res.json({ success: true, menus: enriched });
});

// Admin: get single menu by ID
exports.adminGetMenu = asyncHandler(async (req, res) => {
  const menu = await Menu.findById(req.params.id);
  if (!menu) throw new AppError('Menu not found', 404);
  res.json({ success: true, menu });
});

function parseBool(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  return val === 'true' || val === '1';
}

// Admin: create Menu or Sub Menu
exports.adminCreateMenu = asyncHandler(async (req, res) => {
  const body = req.body;
  if (!body.menuName || !body.menuUrl) {
    throw new AppError('Menu Name and Menu URL are required', 400);
  }

  const desktopFile = req.files?.desktopImg?.[0];
  const mobileFile = req.files?.mobileImg?.[0];

  const desktopImg = desktopFile ? await persistUploadedFile(desktopFile, 'menus') : body.desktopImg || '';
  const mobileImg = mobileFile ? await persistUploadedFile(mobileFile, 'menus') : body.mobileImg || '';

  const menu = await Menu.create({
    parentId: body.parentId && body.parentId !== 'null' ? body.parentId : null,
    menuType: body.menuType || 'Other',
    targetId: body.targetId || '',
    menuName: body.menuName,
    menuUrl: body.menuUrl,
    title: body.title || '',
    subTitle: body.subTitle || '',
    sortOrder: Number(body.sortOrder) || 0,
    desktopImg,
    mobileImg,
    metaTitle: body.metaTitle || '',
    metaDescription: body.metaDescription || '',
    metaKeyword: body.metaKeyword || '',
    isActive: parseBool(body.isActive, true),
    showInHeader: parseBool(body.showInHeader, true),
    showInFooter: parseBool(body.showInFooter, false),
  });

  res.status(201).json({ success: true, menu });
});

// Admin: update Menu or Sub Menu (supports inline status toggle or full edit)
exports.adminUpdateMenu = asyncHandler(async (req, res) => {
  const menu = await Menu.findById(req.params.id);
  if (!menu) throw new AppError('Menu not found', 404);

  const body = req.body;
  const desktopFile = req.files?.desktopImg?.[0];
  const mobileFile = req.files?.mobileImg?.[0];

  if (body.parentId !== undefined) {
    menu.parentId = body.parentId && body.parentId !== 'null' ? body.parentId : null;
  }
  if (body.menuType !== undefined) menu.menuType = body.menuType;
  if (body.targetId !== undefined) menu.targetId = body.targetId;
  if (body.menuName !== undefined) menu.menuName = body.menuName;
  if (body.menuUrl !== undefined) menu.menuUrl = body.menuUrl;
  if (body.title !== undefined) menu.title = body.title;
  if (body.subTitle !== undefined) menu.subTitle = body.subTitle;
  if (body.sortOrder !== undefined) menu.sortOrder = Number(body.sortOrder) || 0;
  if (body.metaTitle !== undefined) menu.metaTitle = body.metaTitle;
  if (body.metaDescription !== undefined) menu.metaDescription = body.metaDescription;
  if (body.metaKeyword !== undefined) menu.metaKeyword = body.metaKeyword;
  if (body.isActive !== undefined) menu.isActive = parseBool(body.isActive, menu.isActive);
  if (body.showInHeader !== undefined) menu.showInHeader = parseBool(body.showInHeader, menu.showInHeader);
  if (body.showInFooter !== undefined) menu.showInFooter = parseBool(body.showInFooter, menu.showInFooter);

  if (desktopFile) {
    menu.desktopImg = await persistUploadedFile(desktopFile, 'menus');
  } else if (body.desktopImg !== undefined) {
    menu.desktopImg = body.desktopImg;
  }

  if (mobileFile) {
    menu.mobileImg = await persistUploadedFile(mobileFile, 'menus');
  } else if (body.mobileImg !== undefined) {
    menu.mobileImg = body.mobileImg;
  }

  await menu.save();
  res.json({ success: true, menu });
});

// Admin: delete Menu (also deletes child submenus)
exports.adminDeleteMenu = asyncHandler(async (req, res) => {
  const menu = await Menu.findById(req.params.id);
  if (!menu) throw new AppError('Menu not found', 404);
  await Menu.deleteMany({ parentId: menu._id });
  await menu.deleteOne();
  res.json({ success: true, message: 'Menu deleted' });
});
