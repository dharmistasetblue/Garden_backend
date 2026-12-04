const fs = require('fs');
const path = require('path');

function createBotanicalSvg({ title, subtitle, bg1 = '#E8F2E4', bg2 = '#CFE3CA', accent = '#173F32', leaf = '#4F8B52', shape = 'plant' }) {
  const shapes = {
    plant: `
      <ellipse cx="300" cy="365" rx="75" ry="18" fill="#173F32" opacity="0.12"/>
      <path d="M245 270 L355 270 L340 360 Q300 374 260 360 Z" fill="#C97B53"/>
      <rect x="236" y="256" width="128" height="22" rx="8" fill="#D98C64"/>
      <path d="M300 258 Q298 180 260 120" stroke="${accent}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M300 258 Q305 160 348 110" stroke="${accent}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M300 258 Q300 165 300 92" stroke="${accent}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M260 120 C215 110, 200 165, 255 180 C275 160, 275 135, 260 120 Z" fill="${leaf}"/>
      <path d="M348 110 C395 102, 405 160, 350 175 C330 155, 330 130, 348 110 Z" fill="${accent}"/>
      <path d="M300 92 C265 55, 335 45, 300 92 Z" fill="${leaf}"/>
      <path d="M300 88 C275 120, 285 160, 302 175 C322 155, 326 115, 300 88 Z" fill="#63A366"/>
    `,
    flower: `
      <ellipse cx="300" cy="365" rx="72" ry="16" fill="#173F32" opacity="0.12"/>
      <path d="M250 272 L350 272 L338 358 Q300 370 262 358 Z" fill="#E3D7C3"/>
      <path d="M300 272 L300 150" stroke="${accent}" stroke-width="6" stroke-linecap="round"/>
      <path d="M300 225 C255 215, 248 248, 296 245 Z" fill="${leaf}"/>
      <path d="M300 205 C345 195, 352 228, 304 225 Z" fill="${leaf}"/>
      <circle cx="300" cy="128" r="24" fill="#E45C73"/>
      <circle cx="278" cy="142" r="22" fill="#EC7A8D"/>
      <circle cx="322" cy="142" r="22" fill="#EC7A8D"/>
      <circle cx="300" cy="156" r="22" fill="#D84660"/>
      <circle cx="300" cy="140" r="14" fill="#F5C451"/>
    `,
    pot: `
      <ellipse cx="300" cy="360" rx="90" ry="18" fill="#173F32" opacity="0.14"/>
      <path d="M218 185 L382 185 L354 352 Q300 372 246 352 Z" fill="#C47A53"/>
      <rect x="208" y="162" width="184" height="32" rx="10" fill="#D88E67"/>
      <path d="M235 235 Q300 260 365 235" stroke="#F4EFE6" stroke-width="5" fill="none" opacity="0.7"/>
      <path d="M242 275 Q300 300 358 275" stroke="#F4EFE6" stroke-width="4" fill="none" opacity="0.6"/>
    `,
    tool: `
      <ellipse cx="300" cy="360" rx="85" ry="15" fill="#173F32" opacity="0.12"/>
      <rect x="288" y="210" width="24" height="135" rx="12" fill="#8C5A3C"/>
      <path d="M250 110 C250 85, 350 85, 350 110 L335 215 L265 215 Z" fill="${accent}"/>
      <circle cx="300" cy="322" r="5" fill="#E8F2E4"/>
    `,
    banner: `
      <circle cx="520" cy="140" r="160" fill="${leaf}" opacity="0.18"/>
      <circle cx="140" cy="340" r="190" fill="${accent}" opacity="0.12"/>
      <path d="M680 390 Q730 240 820 120" stroke="${accent}" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M820 120 C750 110, 725 210, 810 230 C845 190, 845 150, 820 120 Z" fill="${leaf}"/>
      <path d="M740 240 C665 225, 650 315, 735 335 C765 300, 765 265, 740 240 Z" fill="${accent}"/>
      <path d="M830 220 C900 210, 915 305, 835 325 C805 290, 805 245, 830 220 Z" fill="#63A366"/>
    `,
    logo: `
      <rect width="200" height="200" rx="44" fill="${accent}"/>
      <path d="M100 150 C60 132, 52 78, 96 52 C116 80, 116 122, 100 150 Z" fill="#DDEBD8"/>
      <path d="M100 150 C142 138, 154 90, 118 64 C96 90, 94 126, 100 150 Z" fill="${leaf}"/>
    `,
  };

  if (shape === 'logo') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${shapes.logo}</svg>`;
  }

  if (shape === 'banner') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 480">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="480" fill="url(#g)"/>
      ${shapes.banner}
    </svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="600" height="450" rx="24" fill="url(#bg)"/>
    <circle cx="490" cy="90" r="70" fill="${leaf}" opacity="0.12"/>
    ${shapes[shape] || shapes.plant}
    <text x="300" y="405" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="bold" fill="${accent}">${title}</text>
    ${subtitle ? `<text x="300" y="430" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#465C4B">${subtitle}</text>` : ''}
  </svg>`;
}

function ensureSeedAssets() {
  const seedDir = path.join(__dirname, '..', 'uploads', 'seed');
  if (!fs.existsSync(seedDir)) {
    fs.mkdirSync(seedDir, { recursive: true });
  }

  const assets = [
    { file: 'logo.svg', shape: 'logo', title: 'TWO LEAVES' },
    { file: 'banner-1.svg', shape: 'banner', bg1: '#173F32', bg2: '#2B5B46', accent: '#DDEBD8', leaf: '#6BB36F' },
    { file: 'banner-2.svg', shape: 'banner', bg1: '#234D38', bg2: '#4F8B52', accent: '#F4F8F2', leaf: '#A7D79E' },
    { file: 'about-garden.svg', shape: 'plant', title: 'TWO LEAVES NURSERY', subtitle: 'Grown With Organic Care' },
    { file: 'cat-indoor.svg', shape: 'plant', title: 'Indoor Plants', subtitle: 'Lush Living Spaces' },
    { file: 'cat-outdoor.svg', shape: 'plant', title: 'Outdoor Plants', subtitle: 'Sun-Loving Greens', bg1: '#E5EFE0', bg2: '#C8DEC0' },
    { file: 'cat-flowering.svg', shape: 'flower', title: 'Flowering Plants', subtitle: 'Vibrant Blooms' },
    { file: 'cat-air.svg', shape: 'plant', title: 'Air Purifying', subtitle: 'Fresh Clean Air' },
    { file: 'cat-succulents.svg', shape: 'plant', title: 'Succulents', subtitle: 'Low Maintenance Gems' },
    { file: 'cat-seeds.svg', shape: 'flower', title: 'Seeds', subtitle: 'Heirloom Varieties' },
    { file: 'cat-pots.svg', shape: 'pot', title: 'Gardening Pots', subtitle: 'Artisan Ceramic & Clay' },
    { file: 'cat-tools.svg', shape: 'tool', title: 'Gardening Tools', subtitle: 'Durable Precision Gear' },
    { file: 'cat-fertilizers.svg', shape: 'pot', title: 'Fertilizers', subtitle: 'Organic Plant Nutrition' },
    { file: 'cat-soil.svg', shape: 'pot', title: 'Soil & Plant Care', subtitle: 'Balanced Potting Mixes' },
    { file: 'prod-monstera.svg', shape: 'plant', title: 'Monstera Deliciosa', subtitle: 'Tropical Indoor Star' },
    { file: 'prod-snake.svg', shape: 'plant', title: 'Snake Plant Laurentii', subtitle: 'Air Purifier Champion' },
    { file: 'prod-rose.svg', shape: 'flower', title: 'Desi Gulab Rose', subtitle: 'Fragrant Garden Bloom' },
    { file: 'prod-money.svg', shape: 'plant', title: 'Golden Money Plant', subtitle: 'Lucky Trailing Vine' },
    { file: 'prod-jade.svg', shape: 'plant', title: 'Crassula Jade', subtitle: 'Easy-Care Succulent' },
    { file: 'prod-pot.svg', shape: 'pot', title: 'Terracotta Planter', subtitle: 'Breathable Clay Pot' },
    { file: 'prod-trowel.svg', shape: 'tool', title: 'Forged Hand Trowel', subtitle: 'Ashwood Handle' },
    { file: 'prod-compost.svg', shape: 'pot', title: 'Organic Vermicompost', subtitle: '5kg Nutrient Blend' },
    { file: 'prod-peace-lily.svg', shape: 'flower', title: 'Peace Lily', subtitle: 'Shade Loving & Air Clean' },
    { file: 'prod-hibiscus.svg', shape: 'flower', title: 'Red Hibiscus', subtitle: 'Tropical Flowering Shrub' },
    { file: 'prod-seeds.svg', shape: 'flower', title: 'Kitchen Herb Seeds', subtitle: 'Basil, Mint, Coriander' },
    { file: 'prod-neem.svg', shape: 'pot', title: 'Cold-Pressed Neem Oil', subtitle: 'Natural Pest Protection' },
    { file: 'svc-maintenance.svg', shape: 'plant', title: 'Garden Maintenance', subtitle: 'Weekly & Monthly Care' },
    { file: 'svc-design.svg', shape: 'banner', title: 'Garden Design', subtitle: 'Custom Layouts' },
    { file: 'svc-terrace.svg', shape: 'plant', title: 'Terrace Gardening', subtitle: 'Rooftop Oasis' },
    { file: 'svc-balcony.svg', shape: 'flower', title: 'Balcony Gardening', subtitle: 'Compact Green Corners' },
  ];

  for (const item of assets) {
    const filePath = path.join(seedDir, item.file);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, createBotanicalSvg(item), 'utf8');
    }
  }
}

module.exports = { ensureSeedAssets };
