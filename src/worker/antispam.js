// 4-Layer Anti-Spam Shield for RosePanel Bot:
// 1. Combot Anti-Spam (CAS) global blacklist lookup with KV caching (fail-open)
// 2. Unicode de-obfuscation (zero-width stripping, NFKC full-width folding, Cyrillic homoglyph folding)
// 3. Heuristic risk scoring (forwarded ads, external/t.me links, zero-width tricks, ad profile names, blocked keywords)
// 4. Intercepted spam counter in KV for admin visibility

import { ensureSchema } from './store/d1Schema.js';

const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

// Common Cyrillic/Greek homoglyphs spammers use to bypass Latin keyword/link filters
const HOMOGLYPH_MAP = {
  а: 'a',
  е: 'e',
  о: 'o',
  р: 'p',
  с: 'c',
  у: 'y',
  х: 'x',
  к: 'k',
  м: 'm',
  т: 't',
  н: 'h',
  в: 'b',
  і: 'i',
  ј: 'j',
  ѕ: 's',
  ԁ: 'd',
  ɡ: 'g',
  ν: 'v',
};

const SPAM_STATS_KEY = 'stats:blocked_spam';
const D1_SPAM_TOTAL_KEY = 'stats:blocked_spam:d1';
const D1_SPAM_DAILY_PREFIX = 'stats:blocked:d1:';
const D1_BLOCKED_KV_SYNC_KEY = 'stats:blocked_kv_sync_sig';
export const BLOCKED_LOG_KEY = 'stats:blocked_log';
export const MAX_BLOCKED_LOGS = 20;
export const MAX_KV_BLOCKED_UIDS = 500;
export const BLOCKED_LOG_COOLDOWN_MS = 60 * 1000;
export const BLOCKED_DAILY_TTL_SECONDS = 3 * 86400; // 3 days

const VALID_BLOCKED_REASONS = new Set([
  'cas',
  'keyword',
  'honeypot',
  'curve_fail',
  'verify_fail',
  'probation_ban',
  'edit_guard',
  'other',
]);

// Strip ASCII/C1 control chars, Unicode bidi overrides, and zero-width characters from attacker-controlled log fields
const UNSAFE_LOG_CHARS_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

export function sanitizeBlockedLogText(raw = '', maxChars = 80) {
  const cleaned = String(raw || '')
    .replace(UNSAFE_LOG_CHARS_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const chars = Array.from(cleaned);
  if (chars.length <= maxChars) return cleaned;
  return `${chars.slice(0, Math.max(1, maxChars - 1)).join('')}…`;
}

function makeBlockedLogId(nowMs) {
  const tsPart = String(Math.max(0, Math.trunc(nowMs))).padStart(13, '0');
  const rand = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, '0');
  return `${tsPart}_${rand}`;
}

function normalizeBlockedEntry(rawEntry, nowMs) {
  if (!rawEntry || typeof rawEntry !== 'object') return null;
  const userObj = rawEntry.user && typeof rawEntry.user === 'object' ? rawEntry.user : null;
  const rawUid = String(rawEntry.uid ?? userObj?.id ?? '').trim();
  const uid = /^\d+$/.test(rawUid) ? rawUid : '';
  const rawName =
    rawEntry.name ||
    [userObj?.first_name, userObj?.last_name].filter(Boolean).join(' ') ||
    '';
  const rawUsername = String(rawEntry.username ?? userObj?.username ?? '')
    .trim()
    .replace(/^@+/, '');
  const rawReason = String(rawEntry.reason || 'other').trim().toLowerCase();
  const reason = VALID_BLOCKED_REASONS.has(rawReason) ? rawReason : 'other';

  return {
    id: rawEntry.id ? sanitizeBlockedLogText(rawEntry.id, 40) : makeBlockedLogId(nowMs),
    uid,
    name: sanitizeBlockedLogText(rawName, 48),
    username: sanitizeBlockedLogText(rawUsername, 40),
    reason,
    detail: sanitizeBlockedLogText(rawEntry.detail || '', 48),
    preview: sanitizeBlockedLogText(rawEntry.preview || '', 80),
    at: nowMs,
  };
}

function normalizeKvBlockedLog(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { uniqueCount: 0, uids: [], logs: [], capped: false, exists: false };
  }
  const uids = Array.isArray(parsed.uids)
    ? parsed.uids
        .map((u) => String(u || '').trim())
        .filter((u, idx, arr) => /^\d+$/.test(u) && arr.indexOf(u) === idx)
        .slice(0, MAX_KV_BLOCKED_UIDS)
    : [];
  const logs = Array.isArray(parsed.logs)
    ? parsed.logs
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          id: String(item.id || makeBlockedLogId(Number(item.at) || 0)),
          uid: /^\d+$/.test(String(item.uid || '')) ? String(item.uid) : '',
          name: sanitizeBlockedLogText(item.name || '', 48),
          username: sanitizeBlockedLogText(String(item.username || '').replace(/^@+/, ''), 40),
          reason: VALID_BLOCKED_REASONS.has(String(item.reason || '')) ? String(item.reason) : 'other',
          detail: sanitizeBlockedLogText(item.detail || '', 48),
          preview: sanitizeBlockedLogText(item.preview || '', 80),
          at: Number.isFinite(Number(item.at)) ? Math.trunc(Number(item.at)) : 0,
        }))
        .slice(0, MAX_BLOCKED_LOGS)
    : [];
  const rawUnique = Number(parsed.uniqueCount);
  const uniqueCount = Number.isFinite(rawUnique) && rawUnique >= uids.length ? Math.trunc(rawUnique) : uids.length;
  return {
    uniqueCount,
    uids,
    logs,
    capped: Boolean(parsed.capped),
    exists: true,
  };
}

async function readKvBlockedLog(env) {
  if (!env?.TOPIC_MAP) {
    return { uniqueCount: 0, uids: [], logs: [], capped: false, exists: false };
  }
  try {
    const raw = await env.TOPIC_MAP.get(BLOCKED_LOG_KEY);
    if (!raw) return { uniqueCount: 0, uids: [], logs: [], capped: false, exists: false };
    return normalizeKvBlockedLog(JSON.parse(raw));
  } catch {
    return { uniqueCount: 0, uids: [], logs: [], capped: false, exists: false };
  }
}

function buildKvSyncSignature(kvLog) {
  if (!kvLog?.exists) return '';
  return `${kvLog.uniqueCount}:${kvLog.uids.length}:${kvLog.uids[0] || ''}:${kvLog.logs.length}:${kvLog.logs[0]?.id || ''}:${kvLog.capped ? 1 : 0}`;
}

async function syncKvBlockedLogToD1(env, kvLog) {
  if (!env?.DB || !kvLog?.exists) return;
  if (kvLog.uids.length === 0 && kvLog.logs.length === 0) return;

  const sig = buildKvSyncSignature(kvLog);
  const metaRow = await env.DB.prepare(`SELECT value FROM meta WHERE key = ?`)
    .bind(D1_BLOCKED_KV_SYNC_KEY)
    .first();
  if (metaRow?.value === sig) return;

  const stmts = [];
  const fallbackTs = Date.now();
  for (const uid of kvLog.uids) {
    const logForUid = kvLog.logs.find((l) => l.uid === uid);
    const ts = logForUid?.at || fallbackTs;
    stmts.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO blocked_users (uid, first_blocked_at, last_blocked_at, hit_count)
         VALUES (?, ?, ?, 1)`
      ).bind(uid, ts, ts)
    );
  }
  for (const log of kvLog.logs) {
    stmts.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO blocked_logs (id, uid, name, username, reason, detail, preview, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(log.id, log.uid, log.name, log.username, log.reason, log.detail, log.preview, log.at || fallbackTs)
    );
  }
  stmts.push(
    env.DB.prepare(
      `DELETE FROM blocked_logs
       WHERE seq NOT IN (
         SELECT seq FROM blocked_logs ORDER BY created_at DESC, seq DESC LIMIT ?
       )`
    ).bind(MAX_BLOCKED_LOGS),
    env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)`).bind(D1_BLOCKED_KV_SYNC_KEY, sig)
  );
  // Chunk large batches safely (D1 supports large batches, keep <=100 per batch)
  for (let i = 0; i < stmts.length; i += 80) {
    await env.DB.batch(stmts.slice(i, i + 80));
  }
}

export function getBlockedDateKey(nowDate = new Date(), offsetHours = 8) {
  const safeOffset = Number.isFinite(Number(offsetHours)) ? Number(offsetHours) : 8;
  const date = nowDate instanceof Date ? nowDate : new Date(nowDate);
  const shifted = new Date(date.getTime() + safeOffset * 3600 * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export const PROBATION_REASON_LABELS = {
  link: '含链接',
  forwarded: '转发消息',
  mention: '含 @用户名',
  contact: '含联系方式',
};

const LINK_TOKEN_RE = /(?:https?:\/\/|t\.me\/|telegram\.me\/|wa\.me\/)[^\s<>"'`\u4e00-\u9fa5，。！？；：】）)]+/gi;
const MENTION_RE = /(?:^|[^a-z0-9_.])@[a-z0-9_]{5,}/i;
const PHONE_NUMBER_RE = /(?:^|[^\d])(\d(?:[ \t-]{0,2}\d){6,})(?=$|[^\d])/g;
const ISO_DATE_RE = /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const WECHAT_CONTACT_RE =
  /(?:微信(?:号)?(?:[^\S\n]|号|是|为|[:：=+\-—，,、]){0,6}[a-z0-9_][a-z0-9_-]{3,}|(?<![a-z0-9])(?:vx|wx)(?:(?:[^\S\n]|号|是|为|[:：=+\-—，,、]){1,6}[a-z0-9_][a-z0-9_-]{3,}|_[a-z0-9_-]{3,}|[0-9][a-z0-9_-]{4,})|(?:加我|联系我)(?:[^\S\n]|号|是|为|微信|vx|wx|qq|tg|[:：=+\-—，,、]){0,8}[a-z0-9][a-z0-9_-]{4,})/i;

export function formatProbationReasons(reasons = []) {
  const labels = (Array.isArray(reasons) ? reasons : [])
    .map((r) => PROBATION_REASON_LABELS[r] || String(r || ''))
    .filter(Boolean);
  return labels.join(' · ') || '可疑内容';
}

export function normalizeDomain(raw = '') {
  let s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  s = s.replace(/^https?:\/\//, '');
  s = s.replace(/[/?#].*$/, '');
  s = s.replace(/:\d+$/, '');
  s = s.replace(/^\*\./, '').replace(/^\.+|\.+$/g, '');
  return s;
}

export function isDomainAllowed(hostname, allowDomains = []) {
  const host = normalizeDomain(hostname);
  if (!host) return false;
  for (const rawAllowed of Array.isArray(allowDomains) ? allowDomains : []) {
    const allowed = normalizeDomain(rawAllowed);
    if (!allowed) continue;
    if (host === allowed || host.endsWith(`.${allowed}`)) {
      return true;
    }
  }
  return false;
}

function parseLinkHostname(raw) {
  const trimmed = String(raw || '').trim().replace(/[),.;!?，。！？；：】）]+$/, '');
  if (!trimmed) return '';
  let withScheme = trimmed;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(withScheme)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(withScheme)) return '';
    withScheme = `https://${withScheme}`;
  }
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return String(u.hostname || '').toLowerCase().replace(/\.$/, '');
  } catch {
    return '';
  }
}

function stripAllowedUrls(text, allowDomains) {
  if (!text || !Array.isArray(allowDomains) || allowDomains.length === 0) return text;
  return String(text).replace(LINK_TOKEN_RE, (match) => {
    const host = parseLinkHostname(match);
    return host && isDomainAllowed(host, allowDomains) ? ' ' : match;
  });
}

function hasPhoneNumber(text) {
  if (!text) return false;
  PHONE_NUMBER_RE.lastIndex = 0;
  let m;
  while ((m = PHONE_NUMBER_RE.exec(text)) !== null) {
    const candidate = String(m[1] || '').trim();
    if (!candidate) continue;
    if (ISO_DATE_RE.test(candidate)) continue;
    return true;
  }
  return false;
}

/**
 * Strips invisible zero-width characters, folds full-width Unicode (NFKC),
 * and normalizes common homoglyphs into clean lowercase text for reliable matching.
 */
export function normalizeAntiSpamText(raw = '') {
  const input = String(raw || '');
  const zeroWidthMatches = input.match(ZERO_WIDTH_REGEX);
  const zeroWidthCount = zeroWidthMatches ? zeroWidthMatches.length : 0;

  const stripped = input.replace(ZERO_WIDTH_REGEX, '').normalize('NFKC').toLowerCase();
  let folded = '';
  for (const ch of stripped) {
    folded += HOMOGLYPH_MAP[ch] || ch;
  }

  return {
    normalized: folded,
    zeroWidthCount,
  };
}

export function parseBlockedKeywords(raw = '') {
  if (Array.isArray(raw)) {
    return raw.map((k) => normalizeAntiSpamText(k).normalized.trim()).filter(Boolean);
  }
  return String(raw || '')
    .split(/[\n,，;；]+/)
    .map((k) => normalizeAntiSpamText(k).normalized.trim())
    .filter(Boolean);
}

/**
 * Layer 1: Checks Combot Anti-Spam (CAS) global spammer database (`https://api.cas.chat/check`).
 * Cached in KV (24h for flagged spammers, 6h for clean accounts). Fails open on network errors.
 */
export async function checkCasBlacklist(env, userId, fetchFn = fetch) {
  const uid = String(userId || '');
  if (!/^\d+$/.test(uid)) return { isSpammer: false, cached: false };

  const cacheKey = `cas:${uid}`;
  if (env.TOPIC_MAP) {
    const cached = await env.TOPIC_MAP.get(cacheKey);
    if (cached === '1') return { isSpammer: true, cached: true };
    if (cached === '0') return { isSpammer: false, cached: true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetchFn(`https://api.cas.chat/check?user_id=${encodeURIComponent(uid)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return { isSpammer: false, cached: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    const isSpammer = Boolean(data?.ok === true);

    if (env.TOPIC_MAP) {
      await env.TOPIC_MAP.put(cacheKey, isSpammer ? '1' : '0', {
        expirationTtl: isSpammer ? 86400 : 21600,
      });
    }
    return { isSpammer, cached: false, offenses: data?.result?.offenses || 0 };
  } catch (err) {
    // Always fail open so legitimate users are never locked out if CAS is slow/unreachable
    return { isSpammer: false, cached: false, error: err?.message || 'timeout' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Layer 2 & 4: Evaluates incoming or edited message for spam signals & blocked keywords.
 */
export function assessIncomingRisk(msg = {}, pmBotConfig = {}) {
  const rawText = String(msg.text || msg.caption || '');
  const rawName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ');

  const textInfo = normalizeAntiSpamText(rawText);
  const nameInfo = normalizeAntiSpamText(rawName);
  const combinedNorm = `${textInfo.normalized}\n${nameInfo.normalized}`;

  const reasons = [];

  // 1. Forwarded message from a channel or third party (classic ad broadcast)
  const isForwarded = Boolean(
    msg.forward_origin || msg.forward_from || msg.forward_from_chat || msg.forward_sender_name
  );
  if (isForwarded) reasons.push('forwarded');

  // 1b. Unsolicited photo / video / animation / document poster (classic USDT/casino/VPN flyer ad)
  const isMedia = Boolean(
    (Array.isArray(msg.photo) && msg.photo.length > 0) ||
      msg.video ||
      msg.animation ||
      msg.document ||
      msg.sticker
  );
  if (isMedia && pmBotConfig.blockUnverifiedMedia !== false) {
    reasons.push('unverified_media');
  }

  // 2. Contains external URL or t.me link (in text or hidden text_link entity)
  const entities = [...(msg.entities || []), ...(msg.caption_entities || [])];
  const hasEntityLink = entities.some(
    (e) => e.type === 'url' || e.type === 'text_link' || (e.type === 'mention' && rawText.length > 40)
  );
  const hasRegexLink = /(?:https?:\/\/|t\.me\/|telegram\.me\/|wa\.me\/)/i.test(textInfo.normalized);
  if (hasEntityLink || hasRegexLink) reasons.push('contains_link');

  // 3. Zero-width invisible character obfuscation
  if (textInfo.zeroWidthCount >= 3 || nameInfo.zeroWidthCount >= 3) {
    reasons.push('zero_width_obfuscation');
  }

  // 4. Profile display name advertises a link/domain (Bio/Name spam)
  if (/(?:https?:\/\/|t\.me\/|\.(?:com|net|org|vip|xyz|cc|top|shop)\b)/i.test(nameInfo.normalized)) {
    reasons.push('suspicious_profile_name');
  }

  // 5. Admin custom blocked keywords (evaluated after de-obfuscation!)
  const keywords = parseBlockedKeywords(pmBotConfig.blockedKeywords || '');
  const matchedKeyword = keywords.find((kw) => kw && combinedNorm.includes(kw)) || '';
  if (matchedKeyword) {
    reasons.push(`blocked_keyword:${matchedKeyword}`);
  }

  return {
    isBlockedKeyword: Boolean(matchedKeyword),
    matchedKeyword,
    isHighRisk: reasons.length > 0,
    isForwarded,
    isMedia,
    hasLink: hasEntityLink || hasRegexLink,
    reasons,
  };
}

/**
 * Evaluates whether a verified visitor's message during the new-visitor probation window
 * should be held for admin review.
 * Suspicious signals (any triggers hold):
 *   - Non-whitelisted link (including t.me / telegram.me / wa.me / url & text_link entities)
 *   - Forwarded message
 *   - @username mention (mention entity or @[A-Za-z0-9_]{5,})
 *   - Contact info (7+ digit phone number allowing spaces/hyphens, or WeChat/VX/wx/加我/联系我 + handle)
 * Media alone (photo/video/file/sticker) is intentionally NOT suspicious after verification.
 */
export function assessProbationRisk(msg = {}, pmBotConfig = {}) {
  const baseRisk = assessIncomingRisk(msg, pmBotConfig);
  const rawText = String(msg.text || msg.caption || '');
  const textInfo = normalizeAntiSpamText(rawText);
  const entities = [...(msg.entities || []), ...(msg.caption_entities || [])];
  const allowDomains = Array.isArray(pmBotConfig?.probation?.allowDomains)
    ? pmBotConfig.probation.allowDomains
    : [];

  // 1. Links: extract from entities, raw text (catches IDN/homoglyph spoofing), and normalized text
  const linkCandidates = [];
  for (const ent of entities) {
    if (ent.type === 'text_link') {
      linkCandidates.push(String(ent.url || ''));
    } else if (ent.type === 'url') {
      if (typeof ent.offset === 'number' && typeof ent.length === 'number') {
        linkCandidates.push(rawText.slice(ent.offset, ent.offset + ent.length));
      } else {
        linkCandidates.push('');
      }
    }
  }
  const rawMatches = rawText.match(LINK_TOKEN_RE) || [];
  const normMatches = textInfo.normalized.match(LINK_TOKEN_RE) || [];
  linkCandidates.push(...rawMatches, ...normMatches);

  let hasUnallowedLink = false;
  if (linkCandidates.length > 0) {
    for (const candidate of linkCandidates) {
      const host = parseLinkHostname(candidate);
      if (!host || !isDomainAllowed(host, allowDomains)) {
        hasUnallowedLink = true;
        break;
      }
    }
  }

  // Strip whitelisted URLs before mention / contact checks so allowed links with digits or @paths don't false-trigger
  const rawWithoutAllowed = stripAllowedUrls(rawText, allowDomains);
  const normWithoutAllowed = stripAllowedUrls(textInfo.normalized, allowDomains);

  // 2. Forwarded message
  const isForwarded = baseRisk.isForwarded;

  // 3. @username mention
  const hasEntityMention = entities.some((e) => e.type === 'mention');
  const hasMention = hasEntityMention || MENTION_RE.test(rawWithoutAllowed) || MENTION_RE.test(normWithoutAllowed);

  // 4. Contact info (phone number or WeChat/VX/wx/加我/联系我 + account-like token)
  const hasContact = hasPhoneNumber(normWithoutAllowed) || WECHAT_CONTACT_RE.test(normWithoutAllowed);

  const reasons = [];
  if (hasUnallowedLink) reasons.push('link');
  if (isForwarded) reasons.push('forwarded');
  if (hasMention) reasons.push('mention');
  if (hasContact) reasons.push('contact');

  return {
    isSuspicious: reasons.length > 0,
    hasLink: hasUnallowedLink,
    isForwarded,
    hasMention,
    hasContact,
    reasons,
  };
}

export async function recordBlockedSpam(env, config = null, nowDateOrEntry = new Date(), maybeEntry = null) {
  let nowDate = new Date();
  let rawEntry = maybeEntry;
  if (nowDateOrEntry instanceof Date) {
    nowDate = nowDateOrEntry;
  } else if (typeof nowDateOrEntry === 'number' || typeof nowDateOrEntry === 'string') {
    const parsed = new Date(nowDateOrEntry);
    nowDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  } else if (nowDateOrEntry && typeof nowDateOrEntry === 'object') {
    rawEntry = nowDateOrEntry;
    if (nowDateOrEntry.at) {
      const parsed = new Date(nowDateOrEntry.at);
      if (!Number.isNaN(parsed.getTime())) nowDate = parsed;
    }
  }

  const nowMs = nowDate.getTime();
  const offsetHours = config?.community?.timezoneOffsetHours ?? 8;
  const dateKey = getBlockedDateKey(nowDate, offsetHours);
  const entry = normalizeBlockedEntry(rawEntry, nowMs);

  // When D1 is bound, write atomic counters + deduplicated blocked user + throttled recent-20 log
  // in a single D1 batch with ZERO KV writes so spam floods can never exhaust daily KV write quota.
  if (env?.DB) {
    try {
      await ensureSchema(env);
      const d1DailyKey = `${D1_SPAM_DAILY_PREFIX}${dateKey}`;
      const incSql = `INSERT INTO meta (key, value) VALUES (?, '1')
        ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT)
        RETURNING value`;
      const batch = [
        env.DB.prepare(incSql).bind(D1_SPAM_TOTAL_KEY),
        env.DB.prepare(incSql).bind(d1DailyKey),
      ];
      if (entry) {
        if (entry.uid) {
          batch.push(
            env.DB.prepare(
              `INSERT INTO blocked_users (uid, first_blocked_at, last_blocked_at, hit_count)
               VALUES (?, ?, ?, 1)
               ON CONFLICT(uid) DO UPDATE SET
                 last_blocked_at = CASE WHEN excluded.last_blocked_at > blocked_users.last_blocked_at THEN excluded.last_blocked_at ELSE blocked_users.last_blocked_at END,
                 hit_count = blocked_users.hit_count + 1`
            ).bind(entry.uid, entry.at, entry.at)
          );
        }
        // Throttle duplicate (uid, reason) log rows within 60s so edit-guard / retry loops cannot flush the recent-20 log,
        // while keeping total & daily counters accurate on every hit.
        const cooldownCutoff = entry.at - BLOCKED_LOG_COOLDOWN_MS;
        batch.push(
          env.DB.prepare(
            `INSERT INTO blocked_logs (id, uid, name, username, reason, detail, preview, created_at)
             SELECT ?, ?, ?, ?, ?, ?, ?, ?
             WHERE ? = '' OR NOT EXISTS (
               SELECT 1 FROM blocked_logs
               WHERE uid = ? AND reason = ? AND created_at > ?
             )`
          ).bind(
            entry.id,
            entry.uid,
            entry.name,
            entry.username,
            entry.reason,
            entry.detail,
            entry.preview,
            entry.at,
            entry.uid,
            entry.uid,
            entry.reason,
            cooldownCutoff
          ),
          env.DB.prepare(
            `DELETE FROM blocked_logs
             WHERE seq NOT IN (
               SELECT seq FROM blocked_logs ORDER BY created_at DESC, seq DESC LIMIT ?
             )`
          ).bind(MAX_BLOCKED_LOGS)
        );
      }
      const results = await env.DB.batch(batch);
      const d1Total = Number(results?.[0]?.results?.[0]?.value || 0);
      const kvLegacy = env.TOPIC_MAP ? Number((await env.TOPIC_MAP.get(SPAM_STATS_KEY)) || 0) : 0;
      return kvLegacy + d1Total;
    } catch {
      // Fall through to KV if D1 fails transiently
    }
  }

  if (!env?.TOPIC_MAP) return 0;
  const dailyKey = `stats:blocked:${dateKey}`;
  const [curTotalRaw, curDailyRaw] = await Promise.all([
    env.TOPIC_MAP.get(SPAM_STATS_KEY),
    env.TOPIC_MAP.get(dailyKey),
  ]);
  const nextTotal = Number(curTotalRaw || 0) + 1;
  const nextDaily = Number(curDailyRaw || 0) + 1;
  await Promise.all([
    env.TOPIC_MAP.put(SPAM_STATS_KEY, String(nextTotal)),
    env.TOPIC_MAP.put(dailyKey, String(nextDaily), { expirationTtl: BLOCKED_DAILY_TTL_SECONDS }),
  ]);

  // Best-effort KV log update: throttled per (uid, reason) 60s, LRU-capped at 500 UIDs, never fails the block itself.
  if (entry) {
    try {
      const curLog = await readKvBlockedLog(env);
      let dirty = false;
      const nextUids = [...curLog.uids];
      let nextUniqueCount = curLog.uniqueCount;
      let nextCapped = curLog.capped;

      if (entry.uid) {
        const existingIdx = nextUids.indexOf(entry.uid);
        if (existingIdx >= 0) {
          if (existingIdx > 0) {
            nextUids.splice(existingIdx, 1);
            nextUids.unshift(entry.uid);
          }
        } else {
          nextUids.unshift(entry.uid);
          if (nextUids.length > MAX_KV_BLOCKED_UIDS) {
            nextUids.length = MAX_KV_BLOCKED_UIDS;
            nextCapped = true;
            nextUniqueCount = Math.max(nextUniqueCount, MAX_KV_BLOCKED_UIDS);
          } else if (!nextCapped) {
            nextUniqueCount += 1;
          }
          dirty = true;
        }
      }

      const cooldownCutoff = entry.at - BLOCKED_LOG_COOLDOWN_MS;
      const recentlyLogged =
        Boolean(entry.uid) &&
        curLog.logs.some(
          (item) => item.uid === entry.uid && item.reason === entry.reason && item.at > cooldownCutoff
        );
      let nextLogs = curLog.logs;
      if (!recentlyLogged) {
        nextLogs = [entry, ...curLog.logs].slice(0, MAX_BLOCKED_LOGS);
        dirty = true;
      }

      if (dirty) {
        await env.TOPIC_MAP.put(
          BLOCKED_LOG_KEY,
          JSON.stringify({
            uniqueCount: nextUniqueCount,
            capped: nextCapped,
            uids: nextUids,
            logs: nextLogs,
          })
        );
      }
    } catch {
      // Best-effort KV log write (protects against KV 1-write/sec key throttling)
    }
  }

  return nextTotal;
}

export async function getBlockedSpamCount(env) {
  const kvCount = env?.TOPIC_MAP ? Number((await env.TOPIC_MAP.get(SPAM_STATS_KEY)) || 0) : 0;
  if (!env?.DB) return kvCount;
  try {
    await ensureSchema(env);
    const row = await env.DB.prepare(`SELECT value FROM meta WHERE key = ?`).bind(D1_SPAM_TOTAL_KEY).first();
    return kvCount + Number(row?.value || 0);
  } catch {
    return kvCount;
  }
}

export async function getBlockedSpamToday(env, config = null, nowDate = new Date()) {
  const offsetHours = config?.community?.timezoneOffsetHours ?? 8;
  const dateKey = getBlockedDateKey(nowDate, offsetHours);
  const dailyKey = `stats:blocked:${dateKey}`;
  const kvDaily = env?.TOPIC_MAP ? Number((await env.TOPIC_MAP.get(dailyKey)) || 0) : 0;
  if (!env?.DB) return kvDaily;
  try {
    await ensureSchema(env);
    const row = await env.DB.prepare(`SELECT value FROM meta WHERE key = ?`)
      .bind(`${D1_SPAM_DAILY_PREFIX}${dateKey}`)
      .first();
    return kvDaily + Number(row?.value || 0);
  } catch {
    return kvDaily;
  }
}

export async function getBlockedUniqueCount(env) {
  const kvLog = await readKvBlockedLog(env);
  if (!env?.DB) {
    return { uniqueUsers: kvLog.uniqueCount, capped: kvLog.capped };
  }
  try {
    await ensureSchema(env);
    await syncKvBlockedLogToD1(env, kvLog);
    const row = await env.DB.prepare(`SELECT COUNT(*) AS cnt FROM blocked_users`).first();
    const d1Unique = Number(row?.cnt || 0);
    const kvOverflow = Math.max(0, kvLog.uniqueCount - kvLog.uids.length);
    return {
      uniqueUsers: d1Unique + kvOverflow,
      capped: kvLog.capped,
    };
  } catch {
    return { uniqueUsers: kvLog.uniqueCount, capped: kvLog.capped };
  }
}

export async function getBlockedSpamOverview(env, config = null, nowDate = new Date(), options = {}) {
  const limit = Math.min(Math.max(Number(options?.limit) || MAX_BLOCKED_LOGS, 1), MAX_BLOCKED_LOGS);
  const [total, today, kvLog] = await Promise.all([
    getBlockedSpamCount(env),
    getBlockedSpamToday(env, config, nowDate),
    readKvBlockedLog(env),
  ]);

  if (!env?.DB) {
    return {
      total,
      today,
      uniqueUsers: kvLog.uniqueCount,
      uniqueUsersCapped: kvLog.capped,
      logs: kvLog.logs.slice(0, limit),
    };
  }

  try {
    await ensureSchema(env);
    await syncKvBlockedLogToD1(env, kvLog);
    const [countRow, logRows] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) AS cnt FROM blocked_users`).first(),
      env.DB.prepare(
        `SELECT id, uid, name, username, reason, detail, preview, created_at
         FROM blocked_logs
         ORDER BY created_at DESC, seq DESC
         LIMIT ?`
      )
        .bind(limit)
        .all(),
    ]);
    const d1Unique = Number(countRow?.cnt || 0);
    const kvOverflow = Math.max(0, kvLog.uniqueCount - kvLog.uids.length);
    const logs = (logRows?.results || []).map((row) => ({
      id: String(row.id || ''),
      uid: String(row.uid || ''),
      name: String(row.name || ''),
      username: String(row.username || ''),
      reason: String(row.reason || 'other'),
      detail: String(row.detail || ''),
      preview: String(row.preview || ''),
      at: Number(row.created_at || 0),
    }));
    return {
      total,
      today,
      uniqueUsers: d1Unique + kvOverflow,
      uniqueUsersCapped: kvLog.capped,
      logs,
    };
  } catch {
    return {
      total,
      today,
      uniqueUsers: kvLog.uniqueCount,
      uniqueUsersCapped: kvLog.capped,
      logs: kvLog.logs.slice(0, limit),
    };
  }
}

export async function purgeBlockedUserRecords(env, userId) {
  const uid = String(userId || '').trim();
  if (!/^\d+$/.test(uid)) return;

  // Wipe name/username/message preview entries in `blocked_logs`, while preserving lifetime `blocked_users` count.
  if (env?.DB) {
    try {
      await ensureSchema(env);
      await env.DB.prepare(`DELETE FROM blocked_logs WHERE uid = ?`).bind(uid).run();
    } catch {
      // Ignore transient D1 error during purge
    }
  }

  if (env?.TOPIC_MAP) {
    try {
      const curLog = await readKvBlockedLog(env);
      if (curLog.exists) {
        const nextLogs = curLog.logs.filter((l) => l.uid !== uid);
        if (nextLogs.length !== curLog.logs.length) {
          await env.TOPIC_MAP.put(
            BLOCKED_LOG_KEY,
            JSON.stringify({
              uniqueCount: curLog.uniqueCount,
              capped: curLog.capped,
              uids: curLog.uids,
              logs: nextLogs,
            })
          );
        }
      }
    } catch {
      // Best-effort KV cleanup
    }
  }
}
