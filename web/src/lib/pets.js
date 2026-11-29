// Shared Pixel Pet & Mini Turntable widget metadata & normalizers
// (used by both Cloudflare Worker config and React Mini App)

export const DEFAULT_PET_SPECIES = 'off';
export const DEFAULT_PET_WIDGET = 'auto'; // auto (turntable + optional pet) | player (turntable only) | pet (pet only) | off
export const DEFAULT_PET_TABS = ['profile', 'sites'];

export const PET_TAB_OPTIONS = [
  { id: 'profile', label: '名片', labelEn: 'Card' },
  { id: 'sites', label: '小站', labelEn: 'Sites' },
  { id: 'probe', label: '探针', labelEn: 'Probe' },
  { id: 'visitors', label: '访客', labelEn: 'Visitors' },
];

export const PET_TAB_IDS = PET_TAB_OPTIONS.map((t) => t.id);

export const PET_SPECIES_OPTIONS = [
  {
    id: 'off',
    name: '关闭小宠物',
    nameEn: 'Pet Off',
    emoji: '✨',
    desc: '默认推荐，更省电流畅（不影响留声机）',
    descEn: 'Recommended default for lower power use (keeps turntable)',
  },
  {
    id: 'bunny',
    name: '玫瑰小兔',
    nameEn: 'Rose Bunny',
    emoji: '🐰',
    desc: '顶部滑块同款小兔，白天溜达晚上打盹',
    descEn: 'Matches the header bunny — strolls by day, naps at night',
  },
  {
    id: 'cat',
    name: '奶橘小猫',
    nameEn: 'Cream Tabby',
    emoji: '🐱',
    desc: '圆脸翘尾慢踱步，夜里蜷成暖呼呼毛球',
    descEn: 'Prowls gently by day, curls up in a cozy ball at night',
  },
  {
    id: 'shiba',
    name: '元气小柴',
    nameEn: 'Cheerful Shiba',
    emoji: '🐕',
    desc: '豆豆眉卷尾巴，听歌时会欢快摇尾巴',
    descEn: 'Bouncy brows & curled tail — wags happily to your music',
  },
  {
    id: 'ghost',
    name: '星光小灵',
    nameEn: 'Starlight Wisp',
    emoji: '👻',
    desc: '柔和漂浮微微发光，深色模式氛围绝配',
    descEn: 'Softly floats with a gentle glow — great match for dark mode',
  },
];

export const PET_SPECIES_IDS = PET_SPECIES_OPTIONS.map((p) => p.id);

export const PET_WIDGET_OPTIONS = [
  {
    id: 'auto',
    name: '留声机 + 可选小宠物',
    nameEn: 'Turntable + Optional Pet',
    desc: '歌单有 ≤20MB 可试听歌曲时展示迷你黑胶留声机，小宠物可在下方按需开启',
    descEn: 'Shows mini vinyl player for ≤20MB playable tracks; toggle pet below',
  },
  {
    id: 'player',
    name: '仅迷你黑胶留声机',
    nameEn: 'Mini Turntable Only',
    desc: '只保留纯净站内留声机，不显示像素小宠物',
    descEn: 'Clean in-app vinyl turntable without the pixel pet',
  },
  {
    id: 'pet',
    name: '仅像素小宠物',
    nameEn: 'Pixel Pet Only',
    desc: '关闭留声机，歌单点击直接发私聊听原音质',
    descEn: 'Disables turntable; tapping tracks sends original audio to DM',
  },
  {
    id: 'off',
    name: '全部关闭',
    nameEn: 'All Off',
    desc: '完全隐藏左下角留声机与小宠物，歌单点击直接发私聊听原音质',
    descEn: 'Hides both turntable and pet; tracks send directly to DM',
  },
];

export const PET_WIDGET_IDS = PET_WIDGET_OPTIONS.map((m) => m.id);

export function isTurntableWidgetEnabled(widget) {
  const clean = normalizePetWidget(widget);
  return clean === 'auto' || clean === 'player';
}

export function isPetCompanionEnabled(widget, species) {
  const cleanWidget = normalizePetWidget(widget);
  const cleanSpecies = normalizePetSpecies(species);
  return cleanWidget !== 'off' && cleanWidget !== 'player' && cleanSpecies !== 'off';
}

export function normalizePetSpecies(raw) {
  const val = String(raw || '').trim().toLowerCase();
  return PET_SPECIES_IDS.includes(val) ? val : DEFAULT_PET_SPECIES;
}

export function normalizePetWidget(raw) {
  const val = String(raw || '').trim().toLowerCase();
  return PET_WIDGET_IDS.includes(val) ? val : DEFAULT_PET_WIDGET;
}

export function normalizePetGreeting(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

export function normalizePetTabs(raw) {
  if (!Array.isArray(raw)) return [...DEFAULT_PET_TABS];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const id = String(item || '').trim().toLowerCase();
    if (PET_TAB_IDS.includes(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function getPetSpeciesMeta(id) {
  const clean = normalizePetSpecies(id);
  return PET_SPECIES_OPTIONS.find((p) => p.id === clean) || PET_SPECIES_OPTIONS[0];
}
