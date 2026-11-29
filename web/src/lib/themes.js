// Shared Theme Presets, Bottom Dock Styles & Stepless Daylight Color Engine
// (used by both Cloudflare Worker & React Mini App)

export const DEFAULT_THEME_PRESET = 'rose';
export const DEFAULT_DOCK_STYLE = 'solid';

// Ink polarity flips smoothly right at mid-luminance (L_rel ~ 0.19) around 0.60 while
// background & card surfaces interpolate 100% continuously with zero brightness jump.
export const DAYLIGHT_POLARITY_PIVOT = 0.6;

export const THEME_PRESETS = [
  {
    id: 'rose',
    name: '玫瑰瓷',
    nameEn: 'Rose Porcelain',
    desc: '经典淡粉瓷白 · 柔和玫瑰丝光',
    descEn: 'Classic blush porcelain · soft rose sheen',
    swatch: '#a32952',
    swatchSoft: '#fae9ee',
    lightBg: '#faf4f5',
    darkBg: '#141012',
    patternClass: 'pat-rose',
  },
  {
    id: 'ocean',
    name: '海盐晴蓝',
    nameEn: 'Sea Salt Blue',
    desc: '清透冰川海盐 · 细密手账方格纹',
    descEn: 'Crisp glacier blue · subtle stationery grid',
    swatch: '#2c6ca8',
    swatchSoft: '#e6f1fb',
    lightBg: '#f3f7fb',
    darkBg: '#0f141a',
    patternClass: 'pat-ocean',
  },
  {
    id: 'matcha',
    name: '青瓷竹韵',
    nameEn: 'Celadon Bamboo',
    desc: '清浅薄荷青瓷 · 细腻竹露菱纹',
    descEn: 'Soft mint celadon · delicate diamond weave',
    swatch: '#348267',
    swatchSoft: '#e5f4ec',
    lightBg: '#f4f8f5',
    darkBg: '#101613',
    patternClass: 'pat-matcha',
  },
  {
    id: 'lavender',
    name: '暮紫云纱',
    nameEn: 'Twilight Lavender',
    desc: '柔雾丁香云纱 · 细腻星点斜纹',
    descEn: 'Misty lilac silk · fine starry twill',
    swatch: '#7255a8',
    swatchSoft: '#f0ebf9',
    lightBg: '#f6f3fa',
    darkBg: '#131119',
    patternClass: 'pat-lavender',
  },
  {
    id: 'mono',
    name: '极简墨白',
    nameEn: 'Minimal Ink',
    desc: '画廊点阵纸纹 · 纯净低饱和墨白',
    descEn: 'Gallery dot paper · clean low-chroma monochrome',
    swatch: '#27272c',
    swatchSoft: '#e4e4ec',
    lightBg: '#f5f5f7',
    darkBg: '#111113',
    patternClass: 'pat-mono',
  },
];

export const THEME_PRESET_IDS = THEME_PRESETS.map((p) => p.id);

export const DOCK_STYLES = [
  {
    id: 'solid',
    name: '瓷感实体',
    nameEn: 'Solid Porcelain',
    desc: '沉稳清晰，滚过图文不透底',
    descEn: 'Crisp opaque dock that stays legible over content',
  },
  {
    id: 'glass',
    name: '轻磨砂玻璃',
    nameEn: 'Frosted Glass',
    desc: '高透液态玻璃 + 边缘高光，滑动时背景柔和透出',
    descEn: 'Translucent liquid glass with soft edge highlights',
  },
];

export const DOCK_STYLE_IDS = DOCK_STYLES.map((d) => d.id);

export function normalizeThemePreset(raw) {
  const val = String(raw || '').trim().toLowerCase();
  return THEME_PRESET_IDS.includes(val) ? val : DEFAULT_THEME_PRESET;
}

export function normalizeDockStyle(raw) {
  const val = String(raw || '').trim().toLowerCase();
  return DOCK_STYLE_IDS.includes(val) ? val : DEFAULT_DOCK_STYLE;
}

export function getThemePresetMeta(id) {
  const clean = normalizeThemePreset(id);
  return THEME_PRESETS.find((p) => p.id === clean) || THEME_PRESETS[0];
}

export function getDockStyleMeta(id) {
  const clean = normalizeDockStyle(id);
  return DOCK_STYLES.find((d) => d.id === clean) || DOCK_STYLES[0];
}

// 6-stop perceptually uniform surface keyframes per palette (zero brightness cliff from 0.00 to 1.00!):
//   0.00 night   (L* ~ 6%)  — exact dark mode
//   0.30 starlit (L* ~ 18%) — soft velvety evening
//   0.50 dusk    (L* ~ 32%) — rich warm sunset twilight (tap-center sweet spot)
//   0.60 horizon (L* ~ 48%) — silky mid-tone dusty velvet (seamless ink flip, ZERO flash!)
//   0.80 mist    (L* ~ 82%) — warm eye-care morning mist (gentle on max brightness)
//   1.00 day     (L* ~ 97%) — exact light mode
const SURFACE_STOPS = [0, 0.3, 0.5, 0.6, 0.8, 1];

const DAYLIGHT_KEYFRAMES = {
  rose: {
    surfaces: [
      { bg: '#141012', elevated: '#1f181b', subtle: '#2a2024', ticket: ['#241b1f', '#1f171b', '#2a1c22'], shadowRgb: [0, 0, 0], borderRgb: [255, 224, 235], borderAlpha: 0.08 },
      { bg: '#2c1b24', elevated: '#392430', subtle: '#482e3c', ticket: ['#402835', '#37222e', '#492b3a'], shadowRgb: [24, 8, 18], borderRgb: [255, 218, 230], borderAlpha: 0.1 },
      { bg: '#4f3342', elevated: '#5b3c4d', subtle: '#6b495b', ticket: ['#634254', '#58394a', '#6d4759'], shadowRgb: [48, 16, 34], borderRgb: [255, 226, 236], borderAlpha: 0.13 },
      { bg: '#8d6f7e', elevated: '#917282', subtle: '#7f6271', ticket: ['#967787', '#8e6f7f', '#9a7a8a'], shadowRgb: [72, 32, 54], borderRgb: [255, 238, 244], borderAlpha: 0.18 },
      { bg: '#e5d1da', elevated: '#f3e5eb', subtle: '#dac2cd', ticket: ['#f6ebf0', '#f0dfe7', '#e9d3dd'], shadowRgb: [122, 46, 76], borderRgb: [163, 41, 82], borderAlpha: 0.1 },
      { bg: '#faf4f5', elevated: '#ffffff', subtle: '#f6ecef', ticket: ['#ffffff', '#fff8fa', '#fdf1f4'], shadowRgb: [140, 38, 72], borderRgb: [163, 41, 82], borderAlpha: 0.08 },
    ],
    darkInk: {
      night: { text: '#f7eef1', secondary: '#b9a6ae', muted: '#84727a', accent: '#e56b92', strong: '#f082a5', gradFrom: '#f49bb8', onAccent: '#220912' },
      dusk: { text: '#ffffff', secondary: '#fff5f8', muted: '#ead4df', accent: '#ffb4cd', strong: '#ffcadc', gradFrom: '#ffd4c2', onAccent: '#2b0b17' },
    },
    lightInk: {
      horizon: { text: '#11060b', secondary: '#1c0c14', muted: '#331b26', accent: '#650f2f', strong: '#4d0923', gradFrom: '#a6335c', onAccent: '#ffffff' },
      mist: { text: '#24161d', secondary: '#654e59', muted: '#8b727e', accent: '#ad2f5a', strong: '#8f2247', gradFrom: '#ee97b3', onAccent: '#ffffff' },
      day: { text: '#1e1619', secondary: '#6f5f66', muted: '#9f8f96', accent: '#a32952', strong: '#871d41', gradFrom: '#f095b3', onAccent: '#ffffff' },
    },
  },
  ocean: {
    surfaces: [
      { bg: '#0f141a', elevated: '#171f29', subtle: '#212c39', ticket: ['#1b2532', '#151d27', '#1e2b3c'], shadowRgb: [0, 0, 0], borderRgb: [210, 232, 255], borderAlpha: 0.09 },
      { bg: '#1a2536', elevated: '#24334a', subtle: '#2f415d', ticket: ['#293952', '#223046', '#31415e'], shadowRgb: [10, 18, 36], borderRgb: [214, 234, 255], borderAlpha: 0.11 },
      { bg: '#30435e', elevated: '#3a506f', subtle: '#486083', ticket: ['#405778', '#374c6a', '#495f82'], shadowRgb: [18, 32, 58], borderRgb: [224, 240, 255], borderAlpha: 0.14 },
      { bg: '#687c96', elevated: '#6c809a', subtle: '#5d7089', ticket: ['#7185a0', '#697d97', '#7589a4'], shadowRgb: [32, 52, 82], borderRgb: [232, 244, 255], borderAlpha: 0.18 },
      { bg: '#d6e3f0', elevated: '#ecf3fa', subtle: '#c8d9ea', ticket: ['#f1f7fd', '#e6eff8', '#dbe8f4'], shadowRgb: [36, 82, 132], borderRgb: [44, 108, 168], borderAlpha: 0.1 },
      { bg: '#f3f7fb', elevated: '#ffffff', subtle: '#eaf1f8', ticket: ['#ffffff', '#f7fbff', '#edf4fb'], shadowRgb: [32, 80, 132], borderRgb: [44, 108, 168], borderAlpha: 0.08 },
    ],
    darkInk: {
      night: { text: '#edf4fb', secondary: '#a2b5c8', muted: '#72869a', accent: '#75b4f4', strong: '#92c5f8', gradFrom: '#a6d2fc', onAccent: '#091522' },
      dusk: { text: '#ffffff', secondary: '#f2f7fd', muted: '#d6e3f2', accent: '#bddbff', strong: '#d4e8ff', gradFrom: '#e0cef7', onAccent: '#091626' },
    },
    lightInk: {
      horizon: { text: '#070e17', secondary: '#111e2e', muted: '#273a50', accent: '#154476', strong: '#0d345e', gradFrom: '#4b86c4', onAccent: '#ffffff' },
      mist: { text: '#16212d', secondary: '#4d6073', muted: '#72869a', accent: '#2c6ea9', strong: '#21588c', gradFrom: '#84bdf2', onAccent: '#ffffff' },
      day: { text: '#151e28', secondary: '#556677', muted: '#8596a7', accent: '#2c6ca8', strong: '#22568a', gradFrom: '#7cb9f2', onAccent: '#ffffff' },
    },
  },
  matcha: {
    surfaces: [
      { bg: '#101613', elevated: '#17211c', subtle: '#212f28', ticket: ['#1b2822', '#151f1a', '#1e2e26'], shadowRgb: [0, 0, 0], borderRgb: [212, 246, 230], borderAlpha: 0.09 },
      { bg: '#1b2b25', elevated: '#243931', subtle: '#304b40', ticket: ['#294037', '#22362e', '#31473e'], shadowRgb: [10, 26, 20], borderRgb: [216, 246, 232], borderAlpha: 0.11 },
      { bg: '#314b42', elevated: '#3b584e', subtle: '#496a5e', ticket: ['#416055', '#38544a', '#4b685c'], shadowRgb: [18, 42, 34], borderRgb: [226, 250, 239], borderAlpha: 0.14 },
      { bg: '#658177', elevated: '#668177', subtle: '#59736a', ticket: ['#6b877d', '#647f75', '#6f8b81'], shadowRgb: [30, 62, 50], borderRgb: [234, 252, 244], borderAlpha: 0.18 },
      { bg: '#d6e9e0', elevated: '#ecf6f1', subtle: '#c7e0d4', ticket: ['#f2faf6', '#e6f3ec', '#dbece3'], shadowRgb: [36, 98, 76], borderRgb: [52, 130, 103], borderAlpha: 0.1 },
      { bg: '#f4f8f5', elevated: '#ffffff', subtle: '#e8f3ed', ticket: ['#ffffff', '#f6fcf9', '#ebf6f0'], shadowRgb: [36, 102, 78], borderRgb: [52, 130, 103], borderAlpha: 0.08 },
    ],
    darkInk: {
      night: { text: '#eef7f3', secondary: '#a2bab0', muted: '#738b81', accent: '#6fd0aa', strong: '#8addbc', gradFrom: '#a2e7cc', onAccent: '#091b14' },
      dusk: { text: '#ffffff', secondary: '#f2fbf7', muted: '#d6eae2', accent: '#b4f2da', strong: '#cef8e8', gradFrom: '#e6ecd0', onAccent: '#092017' },
    },
    lightInk: {
      horizon: { text: '#060f0b', secondary: '#11221c', muted: '#273e36', accent: '#13503b', strong: '#0b3e2d', gradFrom: '#489b7e', onAccent: '#ffffff' },
      mist: { text: '#17231e', secondary: '#4d635a', muted: '#748a81', accent: '#338367', strong: '#266a52', gradFrom: '#85d6b7', onAccent: '#ffffff' },
      day: { text: '#15201b', secondary: '#556961', muted: '#849890', accent: '#348267', strong: '#286a53', gradFrom: '#7fd4b4', onAccent: '#ffffff' },
    },
  },
  lavender: {
    surfaces: [
      { bg: '#131119', elevated: '#1c1925', subtle: '#272334', ticket: ['#221e2e', '#1a1724', '#272138'], shadowRgb: [0, 0, 0], borderRgb: [228, 218, 255], borderAlpha: 0.09 },
      { bg: '#261f36', elevated: '#322947', subtle: '#40345a', ticket: ['#382d50', '#2f2644', '#423259'], shadowRgb: [18, 12, 34], borderRgb: [232, 222, 255], borderAlpha: 0.11 },
      { bg: '#463a5f', elevated: '#51446f', subtle: '#605283', ticket: ['#584a78', '#4e416a', '#624f82'], shadowRgb: [36, 24, 62], borderRgb: [240, 232, 255], borderAlpha: 0.14 },
      { bg: '#807498', elevated: '#85799d', subtle: '#74688c', ticket: ['#8a7ea3', '#817599', '#8e82a7'], shadowRgb: [56, 44, 88], borderRgb: [244, 238, 255], borderAlpha: 0.18 },
      { bg: '#e0d8ec', elevated: '#f2edf9', subtle: '#d3c8e4', ticket: ['#f6f2fb', '#ece6f6', '#e3daf1'], shadowRgb: [82, 58, 130], borderRgb: [114, 85, 168], borderAlpha: 0.1 },
      { bg: '#f6f3fa', elevated: '#ffffff', subtle: '#eeeaf5', ticket: ['#ffffff', '#faf8fd', '#f2edf9'], shadowRgb: [86, 62, 136], borderRgb: [114, 85, 168], borderAlpha: 0.08 },
    ],
    darkInk: {
      night: { text: '#f4f0fb', secondary: '#b3aac6', muted: '#827996', accent: '#b194ec', strong: '#c5acf4', gradFrom: '#d2bef8', onAccent: '#130d21' },
      dusk: { text: '#ffffff', secondary: '#f7f3fd', muted: '#e1d8f0', accent: '#dcc9ff', strong: '#eadcff', gradFrom: '#f7c6de', onAccent: '#170f2b' },
    },
    lightInk: {
      horizon: { text: '#0b0815', secondary: '#1a132a', muted: '#34294a', accent: '#44247e', strong: '#331964', gradFrom: '#8666c4', onAccent: '#ffffff' },
      mist: { text: '#201b2a', secondary: '#5c536e', muted: '#827995', accent: '#7256a9', strong: '#5d4390', gradFrom: '#bea6ed', onAccent: '#ffffff' },
      day: { text: '#1c1824', secondary: '#625b72', muted: '#928ba3', accent: '#7255a8', strong: '#5d4291', gradFrom: '#baa2ed', onAccent: '#ffffff' },
    },
  },
  mono: {
    surfaces: [
      { bg: '#111113', elevated: '#1b1b1e', subtle: '#26262b', ticket: ['#212125', '#19191d', '#25252b'], shadowRgb: [0, 0, 0], borderRgb: [255, 255, 255], borderAlpha: 0.09 },
      { bg: '#252429', elevated: '#323037', subtle: '#403e47', ticket: ['#38363e', '#2f2d34', '#3d3942'], shadowRgb: [14, 14, 18], borderRgb: [248, 246, 252], borderAlpha: 0.11 },
      { bg: '#45434b', elevated: '#504d57', subtle: '#605d68', ticket: ['#57545e', '#4d4a54', '#5f5b66'], shadowRgb: [28, 28, 34], borderRgb: [252, 250, 255], borderAlpha: 0.14 },
      { bg: '#7b7982', elevated: '#7f7d86', subtle: '#706e76', ticket: ['#84828b', '#7c7a83', '#88868f'], shadowRgb: [46, 46, 54], borderRgb: [255, 255, 255], borderAlpha: 0.18 },
      { bg: '#dcdce4', elevated: '#f0f0f5', subtle: '#cfcfe0', ticket: ['#f4f4f8', '#eaeaf1', '#e0e0ea'], shadowRgb: [24, 24, 30], borderRgb: [39, 39, 44], borderAlpha: 0.1 },
      { bg: '#f5f5f7', elevated: '#ffffff', subtle: '#ebebef', ticket: ['#ffffff', '#fafafa', '#f2f2f5'], shadowRgb: [24, 24, 28], borderRgb: [39, 39, 44], borderAlpha: 0.08 },
    ],
    darkInk: {
      night: { text: '#f4f4f6', secondary: '#a8a8b2', muted: '#787882', accent: '#e0e0e8', strong: '#f2f2f6', gradFrom: '#9b9ba6', onAccent: '#141417' },
      dusk: { text: '#ffffff', secondary: '#f5f4f8', muted: '#dcd8e2', accent: '#f6f4fb', strong: '#ffffff', gradFrom: '#dad2e0', onAccent: '#17161b' },
    },
    lightInk: {
      horizon: { text: '#0b0b0e', secondary: '#19191f', muted: '#33333c', accent: '#1a1a21', strong: '#0d0d11', gradFrom: '#4d4d59', onAccent: '#ffffff' },
      mist: { text: '#1a1a1e', secondary: '#52525c', muted: '#787884', accent: '#2c2c34', strong: '#16161a', gradFrom: '#6c6c78', onAccent: '#ffffff' },
      day: { text: '#161618', secondary: '#5c5c63', muted: '#8c8c94', accent: '#27272c', strong: '#111114', gradFrom: '#64646e', onAccent: '#ffffff' },
    },
  },
};

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0.5;
  return Math.min(1, Math.max(0, n));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  const clean = String(hex || '#000000').replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

function rgbToHex([r, g, b]) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function mixRgb(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function mixHex(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return rgbToHex(mixRgb(hexToRgb(a), hexToRgb(b), t));
}

function fmtRgb(rgb) {
  return `${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}`;
}

export function normalizeDaylightPos(raw, fallback = 0.5) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return clamp01(fallback);
  return Math.round(clamp01(n) * 1000) / 1000;
}

// Gentle magnetic alignment only at pure Night (0), Sunset Dusk (0.5), and Bright Day (1);
// everywhere else is 100% stepless because surfaces have zero brightness jump and every stop is readable.
export function settleDaylightPos(raw) {
  const p = clamp01(raw);
  if (p < 0.025) return 0;
  if (p > 0.975) return 1;
  if (Math.abs(p - 0.5) < 0.025) return 0.5;
  return Math.round(p * 1000) / 1000;
}

export function isDaylightDark(pos) {
  return clamp01(pos) < DAYLIGHT_POLARITY_PIVOT;
}

export function describeDaylightStage(pos, lang = 'zh') {
  const p = clamp01(pos);
  const totalMinutes = Math.round(lerp(0, 12 * 60, p) / 5) * 5;
  const hh = String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  const clock = `${hh}:${mm}`;
  const isEn = lang === 'en';

  if (p <= 0.14) return { id: 'night', icon: '🌙', label: isEn ? 'Midnight · Dark' : '午夜 · 深色', short: isEn ? 'Night' : '午夜', clock };
  if (p <= 0.36) return { id: 'starlit', icon: '✨', label: isEn ? 'Starlit · Dim' : '星夜 · 微暗', short: isEn ? 'Starlit' : '星夜', clock };
  if (p < DAYLIGHT_POLARITY_PIVOT) return { id: 'dusk', icon: '🌅', label: isEn ? 'Dusk · Sunset' : '黄昏 · 暮色', short: isEn ? 'Dusk' : '黄昏', clock };
  if (p <= 0.72) return { id: 'dawn', icon: '🌷', label: isEn ? 'Dawn · Rose Mist' : '破晓 · 玫瑰雾', short: isEn ? 'Dawn' : '破晓', clock };
  if (p <= 0.88) return { id: 'mist', icon: '🌤', label: isEn ? 'Morning · Soft' : '晨雾 · 柔光', short: isEn ? 'Mist' : '晨雾', clock };
  return { id: 'day', icon: '☀️', label: isEn ? 'Day · Bright' : '白天 · 晴朗', short: isEn ? 'Day' : '白天', clock };
}

function sampleSurface(surfaces, p) {
  let seg = 0;
  for (let i = 0; i < SURFACE_STOPS.length - 1; i += 1) {
    if (p >= SURFACE_STOPS[i]) seg = i;
  }
  const s0 = SURFACE_STOPS[seg];
  const s1 = SURFACE_STOPS[seg + 1];
  const t = s1 > s0 ? clamp01((p - s0) / (s1 - s0)) : 0;
  const a = surfaces[seg];
  const b = surfaces[seg + 1];
  return {
    bg: mixHex(a.bg, b.bg, t),
    elevated: mixHex(a.elevated, b.elevated, t),
    subtle: mixHex(a.subtle, b.subtle, t),
    ticket: [
      mixHex(a.ticket[0], b.ticket[0], t),
      mixHex(a.ticket[1], b.ticket[1], t),
      mixHex(a.ticket[2], b.ticket[2], t),
    ],
    shadowRgb: mixRgb(a.shadowRgb, b.shadowRgb, t),
    borderRgb: mixRgb(a.borderRgb, b.borderRgb, t),
    borderAlpha: Number(lerp(a.borderAlpha, b.borderAlpha, t).toFixed(3)),
  };
}

function mixInk(a, b, t) {
  return {
    text: mixHex(a.text, b.text, t),
    secondary: mixHex(a.secondary, b.secondary, t),
    muted: mixHex(a.muted, b.muted, t),
    accent: mixHex(a.accent, b.accent, t),
    strong: mixHex(a.strong, b.strong, t),
    gradFrom: mixHex(a.gradFrom, b.gradFrom, t),
    onAccent: mixHex(a.onAccent, b.onAccent, t),
  };
}

/**
 * Computes full CSS custom properties for any stepless daylight position `pos` in `[0, 1]`.
 * Surfaces follow a 100% continuous 6-stop perceptual ramp (zero sudden flash at dawn), while
 * ink colors track each half's contrast envelope so every stop remains crisp & readable.
 */
export function computeDaylightTokens(pos, presetId = DEFAULT_THEME_PRESET) {
  const p = clamp01(pos);
  const preset = normalizeThemePreset(presetId);
  const kf = DAYLIGHT_KEYFRAMES[preset] || DAYLIGHT_KEYFRAMES.rose;
  const dark = isDaylightDark(p);

  const surf = sampleSurface(kf.surfaces, p);
  let ink;
  if (dark) {
    ink = mixInk(kf.darkInk.night, kf.darkInk.dusk, clamp01(p / DAYLIGHT_POLARITY_PIVOT));
  } else if (p < 0.8) {
    const t = clamp01((p - DAYLIGHT_POLARITY_PIVOT) / (0.8 - DAYLIGHT_POLARITY_PIVOT));
    ink = mixInk(kf.lightInk.horizon, kf.lightInk.mist, t);
  } else {
    const t = clamp01((p - 0.8) / 0.2);
    ink = mixInk(kf.lightInk.mist, kf.lightInk.day, t);
  }

  const accentRgb = hexToRgb(ink.accent);
  const onAccentRgb = hexToRgb(ink.onAccent);
  const elevatedRgb = hexToRgb(surf.elevated);

  const accentSoft = dark
    ? `rgba(${fmtRgb(accentRgb)}, ${lerp(0.15, 0.13, clamp01(p / DAYLIGHT_POLARITY_PIVOT)).toFixed(3)})`
    : mixHex(
        surf.elevated,
        ink.accent,
        lerp(0.14, 0.1, clamp01((p - DAYLIGHT_POLARITY_PIVOT) / (1 - DAYLIGHT_POLARITY_PIVOT))),
      );
  const accentSoftHover = dark
    ? `rgba(${fmtRgb(accentRgb)}, ${lerp(0.24, 0.2, clamp01(p / DAYLIGHT_POLARITY_PIVOT)).toFixed(3)})`
    : mixHex(
        surf.elevated,
        ink.accent,
        lerp(0.2, 0.16, clamp01((p - DAYLIGHT_POLARITY_PIVOT) / (1 - DAYLIGHT_POLARITY_PIVOT))),
      );

  const vars = {
    '--bg': surf.bg,
    '--bg-elevated': surf.elevated,
    '--bg-subtle': surf.subtle,
    '--bg-ticket': `linear-gradient(145deg, ${surf.ticket[0]} 0%, ${surf.ticket[1]} ${dark ? '70%' : '65%'}, ${surf.ticket[2]} 100%)`,
    '--text': ink.text,
    '--text-secondary': ink.secondary,
    '--text-muted': ink.muted,
    '--accent': ink.accent,
    '--accent-strong': ink.strong,
    '--accent-soft-ink': dark ? ink.text : p < 0.76 ? ink.text : ink.strong,
    '--accent-grad-from': ink.gradFrom,
    '--accent-rgb': fmtRgb(accentRgb),
    '--shadow-rgb': fmtRgb(surf.shadowRgb),
    '--on-accent': ink.onAccent,
    '--on-accent-rgb': fmtRgb(onAccentRgb),
    '--accent-soft': accentSoft,
    '--accent-soft-hover': accentSoftHover,
    '--accent-line': `rgba(${fmtRgb(accentRgb)}, ${dark ? '0.24' : '0.18'})`,
    '--border': `rgba(${fmtRgb(surf.borderRgb)}, ${surf.borderAlpha})`,
    '--dock-bg': `rgba(${fmtRgb(elevatedRgb)}, 0.96)`,
    '--shadow': dark
      ? `0 8px 26px rgba(${fmtRgb(surf.shadowRgb)}, ${lerp(0.35, 0.24, clamp01(p / DAYLIGHT_POLARITY_PIVOT)).toFixed(2)})`
      : `0 6px 24px rgba(${fmtRgb(surf.shadowRgb)}, ${lerp(0.14, 0.06, clamp01((p - DAYLIGHT_POLARITY_PIVOT) / (1 - DAYLIGHT_POLARITY_PIVOT))).toFixed(3)}), 0 1px 3px rgba(${fmtRgb(surf.shadowRgb)}, 0.04)`,
    '--shadow-dock': dark
      ? `0 12px 36px rgba(${fmtRgb(surf.shadowRgb)}, ${lerp(0.52, 0.36, clamp01(p / DAYLIGHT_POLARITY_PIVOT)).toFixed(2)})`
      : `0 10px 34px rgba(${fmtRgb(surf.shadowRgb)}, ${lerp(0.22, 0.13, clamp01((p - DAYLIGHT_POLARITY_PIVOT) / (1 - DAYLIGHT_POLARITY_PIVOT))).toFixed(2)}), 0 2px 8px rgba(${fmtRgb(surf.shadowRgb)}, 0.06)`,
  };

  return {
    pos: p,
    preset,
    theme: dark ? 'dark' : 'light',
    chromeBg: surf.bg,
    stage: describeDaylightStage(p),
    vars,
  };
}

export const DAYLIGHT_VAR_KEYS = Object.keys(computeDaylightTokens(0.5, DEFAULT_THEME_PRESET).vars);

export function applyDaylightThemeToDocument(pos, presetId = DEFAULT_THEME_PRESET) {
  const result = computeDaylightTokens(pos, presetId);
  if (typeof document === 'undefined') return result;
  const root = document.documentElement;
  root.setAttribute('data-theme', result.theme);
  root.setAttribute('data-daylight-stage', result.stage.id);
  root.style.setProperty('--daylight', String(result.pos));
  if (result.pos <= 0.001 || result.pos >= 0.999) {
    for (const key of DAYLIGHT_VAR_KEYS) {
      root.style.removeProperty(key);
    }
  } else {
    for (const [key, val] of Object.entries(result.vars)) {
      root.style.setProperty(key, val);
    }
  }
  return result;
}

export function getThemeChromeBg(theme = 'light', presetId = DEFAULT_THEME_PRESET) {
  if (typeof theme === 'number' && Number.isFinite(theme)) {
    return computeDaylightTokens(theme, presetId).chromeBg;
  }
  const meta = getThemePresetMeta(presetId);
  return theme === 'dark' ? meta.darkBg : meta.lightBg;
}
