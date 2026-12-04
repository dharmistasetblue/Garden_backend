function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function roundCurrency(num) {
  return Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;
}

module.exports = { slugify, roundCurrency };
