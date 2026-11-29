// Shared Profile Status Tones, Built-in Animated Pixel Status Stickers & Quick Scene Presets
// Used by both Cloudflare Worker (`config.js`, `api.js`) and React Mini App (`TicketTab`, `SettingsDrawer`).

export const STATUS_TONES = ['online', 'busy', 'away'];

export const STATUS_TONE_OPTIONS = [
  { id: 'online', label: '在线', labelEn: 'Online', dotClass: 'green' },
  { id: 'busy', label: '忙碌', labelEn: 'Busy', dotClass: 'amber' },
  { id: 'away', label: '离开', labelEn: 'Away', dotClass: 'red' },
];

export const STATUS_STICKERS = [
  { id: 'sparkle', label: '闪亮', labelEn: 'Sparkle' },
  { id: 'rose', label: '玫瑰', labelEn: 'Rose' },
  { id: 'sakura', label: '樱花', labelEn: 'Sakura' },
  { id: 'star', label: '星星', labelEn: 'Star' },
  { id: 'heart', label: '爱心', labelEn: 'Heart' },
  { id: 'flower', label: '小花', labelEn: 'Flower' },
  { id: 'butterfly', label: '蝴蝶', labelEn: 'Butterfly' },
  { id: 'comet', label: '流星', labelEn: 'Comet' },
  { id: 'tulip', label: '郁金香', labelEn: 'Tulip' },
  { id: 'mail', label: '信封', labelEn: 'Mail' },
  { id: 'lock', label: '勿扰锁', labelEn: 'DND Lock' },
  { id: 'ok', label: 'OK', labelEn: 'OK' },
];

export const STATUS_STICKER_IDS = STATUS_STICKERS.map((s) => s.id);

export const STATUS_SCENE_PRESETS = [
  {
    id: 'online',
    label: '正常营业',
    labelEn: 'Available',
    hint: '绿灯 · 关闭临时回执',
    hintEn: 'Green · Temp auto-reply off',
    statusTone: 'online',
    statusText: '在线营业中',
    statusTextEn: 'Online & Available',
    statusSticker: '',
    statusAutoReplyEnabled: false,
    statusAutoReplyText: '',
    statusAutoReplyTextEn: '',
  },
  {
    id: 'coding',
    label: '写代码中',
    labelEn: 'Coding',
    hint: '黄灯 · 开启临时回执',
    hintEn: 'Amber · Temp auto-reply on',
    statusTone: 'busy',
    statusText: '写代码中',
    statusTextEn: 'Coding',
    statusSticker: 'sparkle',
    statusAutoReplyEnabled: true,
    statusAutoReplyText: '正在专心写代码，看到消息后会尽快回复你～',
    statusAutoReplyTextEn: 'Currently deep in code — I will reply as soon as I see your message!',
  },
  {
    id: 'vacation',
    label: '度假中',
    labelEn: 'On Vacation',
    hint: '红灯 · 开启临时回执',
    hintEn: 'Red · Temp auto-reply on',
    statusTone: 'away',
    statusText: '度假中',
    statusTextEn: 'On Vacation',
    statusSticker: 'sakura',
    statusAutoReplyEnabled: true,
    statusAutoReplyText: '正在休假中，回复会慢一点，有急事请直接说明来意～',
    statusAutoReplyTextEn: 'Away on vacation — replies may be slower. Please mention if urgent!',
  },
  {
    id: 'dnd',
    label: '勿扰休息',
    labelEn: 'Do Not Disturb',
    hint: '红灯 · 开启临时回执',
    hintEn: 'Red · Temp auto-reply on',
    statusTone: 'away',
    statusText: '勿扰休息中',
    statusTextEn: 'Do Not Disturb',
    statusSticker: 'lock',
    statusAutoReplyEnabled: true,
    statusAutoReplyText: '暂时勿扰休息中，方便时会第一时间回复你～',
    statusAutoReplyTextEn: 'Currently offline / resting — I will get back to you when available!',
  },
];

export function normalizeStatusTone(raw) {
  const val = String(raw || '').trim().toLowerCase();
  return STATUS_TONES.includes(val) ? val : 'online';
}

export function normalizeStatusSticker(raw) {
  const val = String(raw || '').trim().toLowerCase();
  return STATUS_STICKER_IDS.includes(val) ? val : '';
}

export function getStatusStickerUrl(id) {
  const clean = normalizeStatusSticker(id);
  return clean ? `/status-stickers/${clean}.webp` : '';
}
