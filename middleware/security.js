function sanitizeValue(value) {
  if (typeof value === 'string') {
    // Strip dangerous script tags and inline JS handlers while preserving normal text/punctuation
    return value
      .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '');
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      // Prevent MongoDB operator injection ($gt, $where, dotted paths)
      if (k.startsWith('$') || k.includes('.')) continue;
      clean[k] = sanitizeValue(v);
    }
    return clean;
  }
  return value;
}

function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const cleaned = sanitizeValue(req.query);
    Object.keys(req.query).forEach((key) => {
      if (!(key in cleaned)) delete req.query[key];
      else req.query[key] = cleaned[key];
    });
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  next();
}

module.exports = { sanitizeRequest };
