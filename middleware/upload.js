const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { cloudinary, isCloudinaryConfigured, configureCloudinary } = require('../config/cloudinary');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const TMP_UPLOAD_DIR = '/tmp/two-leaves-uploads';

try {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
} catch {
  // Read-only filesystem in serverless environments
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new Error('Unsupported file type. Only JPEG, PNG, WebP, GIF, SVG, and ICO images are allowed.'));
    }
    cb(null, true);
  },
});

function extFromMime(mime, originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (ext && ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.ico'].includes(ext)) {
    return ext;
  }
  const map = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/svg+xml': '.svg',
    'image/x-icon': '.ico',
    'image/vnd.microsoft.icon': '.ico',
  };
  return map[mime] || '.png';
}

async function persistUploadedFile(file, folder = 'general') {
  if (!file) return null;

  if (isCloudinaryConfigured()) {
    configureCloudinary();
    const base64 = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
    const result = await cloudinary.uploader.upload(base64, {
      folder: `two-leaves/${folder}`,
      resource_type: 'image',
    });
    return result.secure_url;
  }

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${extFromMime(file.mimetype, file.originalname)}`;
  const primaryDir = path.join(UPLOAD_DIR, folder);
  try {
    if (!fs.existsSync(primaryDir)) {
      fs.mkdirSync(primaryDir, { recursive: true });
    }
    await fs.promises.writeFile(path.join(primaryDir, filename), file.buffer);
    return `/uploads/${folder}/${filename}`;
  } catch {
    const fallbackDir = path.join(TMP_UPLOAD_DIR, folder);
    if (!fs.existsSync(fallbackDir)) {
      fs.mkdirSync(fallbackDir, { recursive: true });
    }
    await fs.promises.writeFile(path.join(fallbackDir, filename), file.buffer);
    return `/uploads/${folder}/${filename}`;
  }
}

module.exports = { upload, persistUploadedFile, UPLOAD_DIR, TMP_UPLOAD_DIR };
