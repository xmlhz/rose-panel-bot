// Shared Panel Language Configuration, Resolution & Built-in Default Field Translations
// (used by both Cloudflare Worker & React Mini App)

export const DEFAULT_LANGUAGE = 'auto'; // auto (follow Telegram / browser) | zh | en
export const LANGUAGE_IDS = ['auto', 'zh', 'en'];

export const LANGUAGE_OPTIONS = [
  {
    id: 'auto',
    label: '跟随 Telegram / 系统',
    labelEn: 'Auto (Telegram / System)',
    short: '自动',
    shortEn: 'Auto',
    desc: '中文客户端显示简体中文，其他语言自动切换为 English',
    descEn: 'Shows Chinese for zh clients and English for everyone else',
  },
  {
    id: 'zh',
    label: '简体中文',
    labelEn: '简体中文',
    short: '中文',
    shortEn: '中文',
    desc: '所有访客默认看到简体中文界面（访客仍可临时切换）',
    descEn: 'Default to Simplified Chinese for all visitors (local toggle still available)',
  },
  {
    id: 'en',
    label: 'English',
    labelEn: 'English',
    short: 'EN',
    shortEn: 'EN',
    desc: '所有访客默认看到英文界面（访客仍可临时切换）',
    descEn: 'Default to English for all visitors (local toggle still available)',
  },
];

export function normalizeLanguage(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'zh-cn' || val === 'zh-hans' || val === 'zh-tw' || val === 'zh-hk' || val === 'zh-hant') {
    return 'zh';
  }
  if (val === 'en-us' || val === 'en-gb') {
    return 'en';
  }
  return LANGUAGE_IDS.includes(val) ? val : DEFAULT_LANGUAGE;
}

export function getLanguageOptionMeta(id) {
  const clean = normalizeLanguage(id);
  return LANGUAGE_OPTIONS.find((item) => item.id === clean) || LANGUAGE_OPTIONS[0];
}

function classifyLocaleTag(tag) {
  const clean = String(tag || '').trim().toLowerCase();
  if (!clean) return '';
  if (clean === 'zh' || clean.startsWith('zh-') || clean.startsWith('zh_')) {
    return 'zh';
  }
  return 'en';
}

/**
 * Detects display language ('zh' | 'en') from Telegram WebApp `user.language_code`
 * and browser `navigator.languages` / `navigator.language`.
 */
export function detectClientLanguage(tgLanguageCode = '', browserLanguages = []) {
  const fromTg = classifyLocaleTag(tgLanguageCode);
  if (fromTg) return fromTg;

  const list = Array.isArray(browserLanguages)
    ? browserLanguages
    : browserLanguages
      ? [browserLanguages]
      : [];
  for (const tag of list) {
    const resolved = classifyLocaleTag(tag);
    if (resolved) return resolved;
  }
  return 'zh';
}

/**
 * Resolves the active UI display language ('zh' | 'en').
 * Priority: explicit preview override > visitor local override > server config ('zh'/'en' or 'auto').
 */
export function resolveEffectiveLanguage({
  configLanguage = DEFAULT_LANGUAGE,
  localOverride = '',
  previewLanguage = '',
  tgLanguageCode = '',
  browserLanguages = [],
} = {}) {
  if (previewLanguage) {
    const cleanPreview = normalizeLanguage(previewLanguage);
    if (cleanPreview === 'zh' || cleanPreview === 'en') return cleanPreview;
    return detectClientLanguage(tgLanguageCode, browserLanguages);
  }

  const cleanLocal = String(localOverride || '').trim().toLowerCase();
  if (cleanLocal === 'zh' || cleanLocal === 'en') {
    return cleanLocal;
  }

  const cleanConfig = normalizeLanguage(configLanguage);
  if (cleanConfig === 'zh' || cleanConfig === 'en') {
    return cleanConfig;
  }

  return detectClientLanguage(tgLanguageCode, browserLanguages);
}

// Built-in default Chinese config values mapped to natural English when the owner has NOT customized them.
const DEFAULT_FIELD_EN_MAP = {
  statusText: {
    '在线营业中': 'Online & Available',
    '写代码中': 'Coding',
    '度假中': 'On Vacation',
    '勿扰休息中': 'Do Not Disturb',
  },
  ownerTag: {
    '个人名片': 'Personal Card',
  },
  tagline: {
    '欢迎来到我的个人面板，这里汇集了我的个人小站与节点探针。':
      'Welcome to my personal panel — featuring my sites and server status.',
  },
  noteTitle: {
    '来信礼仪': 'Contact Etiquette',
  },
  noteLines: {
    '初次私聊请直接说明来意，不用只发「在吗」\n欢迎技术交流、友链与合作，谢绝广告推销\n看到消息后会尽快回复，请稍作等待 🌙':
      'Please state your purpose directly in your first message instead of just "hi"\nTech chats, blogroll exchanges & collaborations are welcome — no spam or ads\nI will reply as soon as I see your message 🌙',
  },
  splashText: {
    '正在打开个人面板…': 'Opening personal panel…',
  },
  musicTitle: {
    '最近在听': 'Recently Played',
  },
  probeTitle: {
    '节点探针': 'Server Probe',
  },
  currencyName: {
    '积分': 'Points',
  },
  groupTitle: {
    '群友票根': 'Member Pass',
  },
  siteName: {
    '个人博客': 'Personal Blog',
    '个人导航站': 'Personal Directory',
  },
  siteDescription: {
    '记录技术笔记、折腾日志与生活随想': 'Tech notes, tinkering logs, and everyday thoughts',
    '常用服务、自托管应用与精选书签入口': 'Frequently used services, self-hosted apps, and curated bookmarks',
  },
  siteCategory: {
    '博客': 'Blog',
    '导航': 'Links',
    '常用': 'General',
    '工具': 'Tools',
  },
  siteBadge: {
    '主站': 'Main',
    '直达': 'Direct',
  },
};

export function localizeDefaultField(field, value, lang = 'zh') {
  const str = String(value ?? '');
  if (lang !== 'en' || !str) return str;
  const map = DEFAULT_FIELD_EN_MAP[field];
  if (!map) return str;
  const normalized = str.replace(/\r\n/g, '\n');
  return map[normalized] || map[normalized.trim()] || str;
}

const LEVEL_TITLES_EN = {
  1: 'Newcomer',
  2: 'Wanderer',
  3: 'Lightchaser',
  4: 'Insider',
  5: 'Connoisseur',
  6: 'Nightwatcher',
  7: 'Starlord',
};

export function localizeLevelTitle(levelObj, lang = 'zh') {
  if (!levelObj) return '';
  if (lang !== 'en') return levelObj.title || '';
  return LEVEL_TITLES_EN[Number(levelObj.level)] || levelObj.title || '';
}

const BADGE_EN = {
  first_checkin: { name: 'First Mark', desc: 'Complete your first daily check-in' },
  streak_3: { name: '3d Pact', desc: 'Reach a 3-day check-in streak' },
  streak_7: { name: '7d Spark', desc: 'Reach a 7-day check-in streak' },
  streak_30: { name: 'Full Moon', desc: 'Reach a 30-day check-in streak' },
  points_500: { name: 'Collector', desc: 'Earn 500 total points' },
  points_2000: { name: 'Patron', desc: 'Earn 2,000 total points' },
  early_bird: { name: 'Early Bird', desc: 'Check in between 05:00 and 08:30' },
  loyal_10: { name: 'Regular', desc: 'Check in on 10 total days' },
};

export function localizeBadge(badge, lang = 'zh') {
  if (!badge) return badge;
  if (lang !== 'en') return badge;
  const en = BADGE_EN[badge.id];
  let progressText = badge.progressText || '';
  if (progressText === '已点亮') progressText = 'Unlocked';
  else if (progressText === '已达成') progressText = 'Achieved';
  else if (/^\d+\/\d+\s*天$/.test(progressText)) progressText = progressText.replace(/\s*天$/, 'd');
  else if (/^\d+\/\d+\s*次$/.test(progressText)) progressText = progressText.replace(/\s*次$/, '');
  return {
    ...badge,
    name: en?.name || badge.name,
    desc: en?.desc || badge.desc,
    progressText,
  };
}

export function localizeCheckinLogReason(reason, lang = 'zh') {
  const raw = String(reason || '');
  if (lang !== 'en' || !raw) return raw;
  return raw
    .replace(/每日签到/g, 'Daily check-in')
    .replace(/连签\s*(\d+)\s*天奖励/g, '$1-day streak bonus')
    .replace(/连签奖励/g, 'Streak bonus')
    .replace(/7\s*天里程碑/g, '7-day milestone')
    .replace(/30\s*天里程碑/g, '30-day milestone')
    .replace(/基础/g, 'Base')
    .replace(/（/g, ' (')
    .replace(/）/g, ')')
    .replace(/，/g, ', ');
}
