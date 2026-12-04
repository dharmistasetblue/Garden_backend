const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Admin = require('../models/Admin');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'two_leaves_dev_jwt_secret_9a4f8b2c1d6e';
}

function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query && typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

async function protectCustomer(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.type !== 'customer') {
      return res.status(403).json({ success: false, message: 'Customer access required' });
    }
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Account not found or inactive' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

async function optionalCustomer(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.type === 'customer') {
      const user = await User.findById(decoded.id);
      if (user && user.isActive) req.user = user;
    }
  } catch (_) {
    // ignore invalid optional token
  }
  next();
}

async function protectAdmin(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ success: false, message: 'Admin authentication required' });
    }
    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.type !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden: Admin privileges required' });
    }
    const admin = await Admin.findById(decoded.id);
    if (!admin || !admin.isActive) {
      return res.status(401).json({ success: false, message: 'Admin account not found or inactive' });
    }
    req.admin = admin;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired admin token' });
  }
}

function authorizeAdminRoles(...roles) {
  return (req, res, next) => {
    if (!req.admin || !roles.includes(req.admin.role)) {
      return res.status(403).json({ success: false, message: 'Insufficient role permissions' });
    }
    next();
  };
}

module.exports = {
  signToken,
  protectCustomer,
  optionalCustomer,
  protectAdmin,
  authorizeAdminRoles,
};
