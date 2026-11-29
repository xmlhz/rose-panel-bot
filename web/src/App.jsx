import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe,
  IdCard,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Server,
  Settings,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react';
import DayNightSlider from './components/DayNightSlider.jsx';
import { TicketEmblem } from './components/Emblems.jsx';
import LeaderboardTab from './components/LeaderboardTab.jsx';
import PetTurntableCard from './components/PetTurntableCard.jsx';
import ProbeTab from './components/ProbeTab.jsx';
import SettingsDrawer from './components/SettingsDrawer.jsx';
import SitesTab from './components/SitesTab.jsx';
import TicketTab from './components/TicketTab.jsx';
import VisitorsTab from './components/VisitorsTab.jsx';
import WhatsNewModal, { SEEN_VERSION_STORAGE_KEY } from './components/WhatsNewModal.jsx';
import { apiRequest, getDevRole, setDevRole } from './lib/api.js';
import {
  I18nProvider,
  readBrowserLanguages,
  readLocalLanguageOverride,
  writeLocalLanguageOverride,
} from './lib/i18n.jsx';
import {
  localizeBadge,
  localizeDefaultField,
  normalizeLanguage,
  resolveEffectiveLanguage,
} from './lib/language.js';
import {
  isPetCompanionEnabled,
  isTurntableWidgetEnabled,
  normalizePetGreeting,
  normalizePetSpecies,
  normalizePetTabs,
  normalizePetWidget,
} from './lib/pets.js';
import {
  closeMiniApp,
  getLaunchTarget,
  getTelegramColorScheme,
  getTelegramInitData,
  getTelegramLanguageCode,
  getTelegramUserId,
  haptic,
  initTelegramWebApp,
  onColorSchemeChange,
  openExternalUrl,
  syncTelegramChrome,
} from './lib/telegram.js';
import {
  applyDaylightThemeToDocument,
  normalizeDaylightPos,
  normalizeDockStyle,
  normalizeThemePreset,
} from './lib/themes.js';
import { useMusicPlayer } from './lib/useMusicPlayer.js';

const BOOT_CACHE_PREFIX = 'rose_panel_boot_v1:';
const THEME_MODE_STORAGE_KEY = 'rose_panel_theme_mode';
const DEFAULT_NAV_ORDER = ['profile', 'sites', 'probe', 'visitors', 'leaderboard'];

function sortNavItemsByOrder(items, rawOrder) {
  const order = Array.isArray(rawOrder) && rawOrder.length > 0 ? rawOrder : DEFAULT_NAV_ORDER;
  const rank = (id) => {
    const idx = order.indexOf(id);
    if (idx >= 0) return idx;
    const defIdx = DEFAULT_NAV_ORDER.indexOf(id);
    return order.length + (defIdx >= 0 ? defIdx : DEFAULT_NAV_ORDER.length);
  };
  return [...items].sort((a, b) => rank(a.id) - rank(b.id));
}

function readDaylightPref() {
  try {
    const saved = localStorage.getItem(THEME_MODE_STORAGE_KEY);
    if (!saved || saved === 'auto') return { auto: true, pos: null };
    if (saved === 'dark') return { auto: false, pos: 0 };
    if (saved === 'light') return { auto: false, pos: 1 };
    if (saved.startsWith('pos:')) {
      const n = Number(saved.slice(4));
      if (Number.isFinite(n)) return { auto: false, pos: normalizeDaylightPos(n) };
    }
    const num = Number(saved);
    if (Number.isFinite(num)) return { auto: false, pos: normalizeDaylightPos(num) };
  } catch {
    // Storage may be unavailable in some WebViews
  }
  return { auto: true, pos: null };
}
const BOOT_CACHE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

function readSplashMeta() {
  if (typeof window !== 'undefined' && window.__ROSE_SPLASH__) {
    return window.__ROSE_SPLASH__;
  }
  return {
    displayName: 'RosePanel',
    style: 'emblem',
    text: '正在打开个人面板…',
    emoji: '🌹',
    emblem: { type: 'builtin', variant: 'owner' },
  };
}

function getBootCacheKey() {
  const uid = getTelegramUserId();
  return `${BOOT_CACHE_PREFIX}${uid || `dev_${getDevRole()}`}`;
}

function loadCachedBootstrap() {
  try {
    const raw = localStorage.getItem(getBootCacheKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.data?.ok || Date.now() - Number(parsed.savedAt || 0) > BOOT_CACHE_MAX_AGE_MS) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function saveCachedBootstrap(data) {
  try {
    if (!data?.ok) return;
    localStorage.setItem(getBootCacheKey(), JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function SplashScreen({ splash, lang = 'zh' }) {
  const style = splash?.style || 'emblem';
  const rawText = splash?.text || '正在打开个人面板…';
  const text = localizeDefaultField('splashText', rawText, lang);
  const displayName = splash?.displayName || 'RosePanel';

  if (style === 'skeleton') {
    return (
      <div className="app-shell">
        <div className="top-bar" style={{ marginBottom: 14 }}>
          <div className="skeleton-pill" style={{ width: 120, height: 22 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="skeleton-circle" style={{ width: 34, height: 34 }} />
          </div>
        </div>
        <div className="splash-skeleton-grid">
          <div className="card skeleton-card" style={{ height: 196, padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="skeleton-circle" style={{ width: 46, height: 46 }} />
              <div style={{ flex: 1 }}>
                <div className="skeleton-line" style={{ width: '52%', height: 16 }} />
                <div className="skeleton-line" style={{ width: '34%', height: 11, marginTop: 8 }} />
              </div>
            </div>
            <div className="skeleton-pill" style={{ width: 92, height: 22, marginTop: 16 }} />
            <div className="skeleton-line" style={{ width: '88%', height: 12, marginTop: 14 }} />
            <div className="skeleton-line" style={{ width: '64%', height: 12, marginTop: 8 }} />
          </div>
          <div className="card skeleton-card" style={{ padding: 16 }}>
            <div className="skeleton-line" style={{ width: '32%', height: 13, marginBottom: 14 }} />
            <div className="skeleton-line" style={{ width: '78%', height: 14, marginBottom: 12 }} />
            <div className="skeleton-line" style={{ width: '68%', height: 14 }} />
          </div>
        </div>
        <div className="splash-caption" style={{ textAlign: 'center', marginTop: 8 }}>
          {text}
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell splash-shell">
      <div className="splash-stage">
        <div className="splash-halo">
          <div className="splash-core">
            {style === 'emoji' ? (
              <span className="splash-emoji" aria-hidden="true">
                {splash?.emoji || '🌹'}
              </span>
            ) : (
              <TicketEmblem emblem={splash?.emblem} size={62} />
            )}
          </div>
        </div>

        <div className="splash-brand">{displayName}</div>
        <div className="splash-caption">{text}</div>

        <div className="splash-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [daylightPref, setDaylightPref] = useState(readDaylightPref);
  const [systemTheme, setSystemTheme] = useState(() => getTelegramColorScheme());
  const daylightPos = daylightPref.auto
    ? (systemTheme === 'dark' ? 0 : 1)
    : normalizeDaylightPos(daylightPref.pos, 0.5);
  const chromeThrottleRef = useRef(0);
  const scrubThrottleRef = useRef(0);
  const scrubRafRef = useRef(0);
  const pendingScrubPosRef = useRef(null);
  const lastAppliedScrubRef = useRef(daylightPos);
  const liveDaylightRef = useRef(daylightPos);
  const animatingDaylightRef = useRef(false);
  const [bootstrap, setBootstrap] = useState(() => loadCachedBootstrap());
  const [bootstrapFresh, setBootstrapFresh] = useState(false);
  const [loading, setLoading] = useState(() => !loadCachedBootstrap());
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState(() => {
    const target = getLaunchTarget();
    return ['profile', 'sites', 'probe', 'visitors', 'leaderboard'].includes(target.tab) ? target.tab : '';
  });
  const [deepVisitorId, setDeepVisitorId] = useState('');
  const [visitorFilterPreset, setVisitorFilterPreset] = useState('');
  const [settingsSection, setSettingsSection] = useState(null);
  const [appearancePreview, setAppearancePreview] = useState(null);
  const launchHandledRef = useRef(false);
  const [checkinLoading, setCheckinLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [previewRole, setPreviewRole] = useState(() => getDevRole());
  const [localLangOverride, setLocalLangOverride] = useState(() => readLocalLanguageOverride());
  const [whatsNewState, setWhatsNewState] = useState({
    open: false,
    mode: 'auto',
    previousVersion: '',
  });
  const splashMeta = readSplashMeta();
  // Before the live `/api/bootstrap` response arrives, trust server-injected `splashMeta` over stale
  // localStorage boot cache so returning visitors never flash an old theme after an owner updates it.
  const activeUiSource = bootstrapFresh
    ? bootstrap?.config?.ui
    : {
        themePreset: splashMeta?.themePreset ?? bootstrap?.config?.ui?.themePreset,
        dockStyle: splashMeta?.dockStyle ?? bootstrap?.config?.ui?.dockStyle,
        language: splashMeta?.language ?? bootstrap?.config?.ui?.language,
      };
  const activeConfigLanguage = normalizeLanguage(
    appearancePreview?.language ?? activeUiSource?.language
  );
  const effectiveLang = useMemo(
    () =>
      resolveEffectiveLanguage({
        configLanguage: activeConfigLanguage,
        localOverride: localLangOverride,
        previewLanguage: appearancePreview?.language || '',
        tgLanguageCode: getTelegramLanguageCode(),
        browserLanguages: readBrowserLanguages(),
      }),
    [activeConfigLanguage, localLangOverride, appearancePreview?.language]
  );
  const isEn = effectiveLang === 'en';
  const L = useCallback((zh, en) => (effectiveLang === 'en' ? en : zh), [effectiveLang]);
  const activeThemePreset = normalizeThemePreset(
    appearancePreview?.themePreset ?? activeUiSource?.themePreset
  );
  const activeDockStyle = normalizeDockStyle(
    appearancePreview?.dockStyle ?? activeUiSource?.dockStyle
  );
  const activePetSpecies = normalizePetSpecies(
    appearancePreview?.petSpecies ?? bootstrap?.config?.ui?.petSpecies
  );
  const activePetWidget = normalizePetWidget(
    appearancePreview?.petWidget ?? bootstrap?.config?.ui?.petWidget
  );
  const activePetTabs = useMemo(
    () => normalizePetTabs(appearancePreview?.petTabs ?? bootstrap?.config?.ui?.petTabs),
    [appearancePreview?.petTabs, bootstrap?.config?.ui?.petTabs]
  );
  const activePetGreeting = normalizePetGreeting(
    appearancePreview?.petGreeting ?? bootstrap?.config?.ui?.petGreeting
  );
  const [petMigration, setPetMigration] = useState({ fromTab: '', seq: 0 });
  const [sendingTrackId, setSendingTrackId] = useState('');
  const sendingTrackRef = useRef('');

  const toastTimerRef = useRef(null);
  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToast('');
    }, 2600);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    []
  );

  const musicTracks = useMemo(() => {
    const mc = bootstrap?.config?.music;
    return mc && mc.enabled !== false && Array.isArray(mc.tracks) ? mc.tracks : [];
  }, [bootstrap?.config?.music]);

  const setLocalLanguage = useCallback((nextLang) => {
    const clean = nextLang === 'zh' || nextLang === 'en' ? nextLang : '';
    writeLocalLanguageOverride(clean);
    setLocalLangOverride(clean);
  }, []);

  const resetLocalLanguage = useCallback(() => {
    writeLocalLanguageOverride('');
    setLocalLangOverride('');
  }, []);

  const toggleLanguage = useCallback(() => {
    haptic('light');
    const next = effectiveLang === 'en' ? 'zh' : 'en';
    writeLocalLanguageOverride(next);
    setLocalLangOverride(next);
    setAppearancePreview((prev) => (prev && 'language' in prev ? { ...prev, language: undefined } : prev));
    showToast(next === 'en' ? 'Switched to English' : '已切换为简体中文');
  }, [effectiveLang, showToast]);

  const sendTrackToDm = useCallback(
    async (track) => {
      if (!track?.id || sendingTrackRef.current) return;
      sendingTrackRef.current = track.id;
      haptic('medium');
      const rawBot = String(bootstrap?.config?.bot?.username || '').replace(/^@/, '').trim();
      const cleanHandle = String(bootstrap?.config?.profile?.handle || '').replace(/^@/, '').trim();
      const uname =
        rawBot || (cleanHandle && cleanHandle !== 'your_bot' && /bot$/i.test(cleanHandle) ? cleanHandle : '');
      const songDeepLink = uname ? `https://t.me/${uname}?start=song_${encodeURIComponent(track.id)}` : '';

      if (!getTelegramInitData()) {
        try {
          if (songDeepLink) {
            openExternalUrl(songDeepLink);
          } else if (track.sourceUrl) {
            openExternalUrl(track.sourceUrl);
          } else {
            showToast(L('请在 Telegram 内打开面板发送音频到私聊', 'Open this panel in Telegram to send audio to DM'));
          }
        } finally {
          sendingTrackRef.current = '';
        }
        return;
      }

      try {
        setSendingTrackId(track.id);
        const res = await apiRequest('/api/music/play', {
          method: 'POST',
          body: { id: track.id },
        });
        if (res?.delivered) {
          haptic('success');
          showToast(
            L(
              `🎵 已将「${track.title}」发到机器人私聊，支持锁屏后台听`,
              `🎵 Sent "${track.title}" to Bot DM for background playback`
            )
          );
          return;
        }
        if (res?.needsDeepLink) {
          const targetLink = res.deepLink || songDeepLink;
          if (targetLink) {
            openExternalUrl(targetLink);
            closeMiniApp();
            return;
          }
          if (res.sourceUrl || track.sourceUrl) {
            openExternalUrl(res.sourceUrl || track.sourceUrl);
            return;
          }
          showToast(L('请先在机器人私聊点「开始」后再试', 'Tap Start in Bot DM first, then try again'));
        }
      } catch (err) {
        if (track.sourceUrl) {
          showToast(
            L(
              `${err.message || '直发失败'}，可点右侧图标前往频道原帖`,
              `${err.message || 'Send failed'} — tap the link icon to open the source post`
            )
          );
        } else {
          showToast(err.message || L('发送音频失败，请稍后重试', 'Failed to send audio, please try again'));
        }
      } finally {
        sendingTrackRef.current = '';
        setSendingTrackId('');
      }
    },
    [bootstrap?.config?.bot?.username, bootstrap?.config?.profile?.handle, showToast, L]
  );

  const turntableEnabled = isTurntableWidgetEnabled(activePetWidget);
  const petCompanionEnabled = isPetCompanionEnabled(activePetWidget, activePetSpecies);

  const player = useMusicPlayer(musicTracks, {
    enabled: turntableEnabled && musicTracks.length > 0,
    lang: effectiveLang,
    onToast: showToast,
    onFallbackDm: sendTrackToDm,
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-palette', activeThemePreset);
    document.documentElement.setAttribute('data-dock', activeDockStyle);
    const posToApply = animatingDaylightRef.current ? liveDaylightRef.current : daylightPos;
    liveDaylightRef.current = posToApply;
    lastAppliedScrubRef.current = posToApply;
    applyDaylightThemeToDocument(posToApply, activeThemePreset);
    syncTelegramChrome(posToApply, activeThemePreset);
  }, [daylightPos, activeThemePreset, activeDockStyle]);

  useEffect(() => onColorSchemeChange(setSystemTheme), []);

  useEffect(
    () => () => {
      if (scrubRafRef.current) cancelAnimationFrame(scrubRafRef.current);
    },
    []
  );

  // Coalesced ~28fps real-time daylight scrubbing onto CSS vars (prevents 120Hz full-screen WebKit repaints & thermal spikes)
  const scrubDaylight = useCallback(
    (livePos) => {
      liveDaylightRef.current = livePos;
      pendingScrubPosRef.current = livePos;
      const isSettling = animatingDaylightRef.current && Math.abs(livePos - daylightPos) < 0.002;
      if (isSettling) {
        if (scrubRafRef.current) {
          cancelAnimationFrame(scrubRafRef.current);
          scrubRafRef.current = 0;
        }
        animatingDaylightRef.current = false;
        lastAppliedScrubRef.current = livePos;
        applyDaylightThemeToDocument(livePos, activeThemePreset);
        syncTelegramChrome(livePos, activeThemePreset);
        return;
      }
      if (scrubRafRef.current) return;
      const flushScrub = () => {
        scrubRafRef.current = 0;
        const pos = pendingScrubPosRef.current;
        if (pos === null || pos === undefined) return;
        const isEdge = pos <= 0.004 || pos >= 0.996;
        if (!isEdge && Math.abs(pos - lastAppliedScrubRef.current) < 0.008) {
          return;
        }
        const now = performance.now();
        if (
          !isEdge &&
          now - scrubThrottleRef.current < 36 &&
          Math.abs(pos - lastAppliedScrubRef.current) < 0.04
        ) {
          // Reschedule once so pausing the finger still settles to the exact pending value
          scrubRafRef.current = requestAnimationFrame(flushScrub);
          return;
        }
        scrubThrottleRef.current = now;
        lastAppliedScrubRef.current = pos;
        applyDaylightThemeToDocument(pos, activeThemePreset);
        if (now - chromeThrottleRef.current >= 120) {
          chromeThrottleRef.current = now;
          syncTelegramChrome(pos, activeThemePreset);
        }
      };
      scrubRafRef.current = requestAnimationFrame(flushScrub);
    },
    [activeThemePreset, daylightPos],
  );

  // Persist settled stepless daylight position (0..1); when the slider spring is actively sweeping,
  // avoid jumping colors ahead of the bubble so the full-page daylight sweeps in physical lockstep.
  const commitDaylight = useCallback(
    (nextPos, meta = {}) => {
      const clean = normalizeDaylightPos(nextPos, 0.5);
      if (scrubRafRef.current) {
        cancelAnimationFrame(scrubRafRef.current);
        scrubRafRef.current = 0;
      }
      try {
        localStorage.setItem(THEME_MODE_STORAGE_KEY, `pos:${clean}`);
      } catch {
        // Ignore storage failures
      }
      const isSpringSweeping = Boolean(meta?.animating);
      animatingDaylightRef.current = isSpringSweeping;
      setDaylightPref({ auto: false, pos: clean });
      if (!isSpringSweeping) {
        liveDaylightRef.current = clean;
        lastAppliedScrubRef.current = clean;
        applyDaylightThemeToDocument(clean, activeThemePreset);
        syncTelegramChrome(clean, activeThemePreset);
      }
    },
    [activeThemePreset],
  );

  // Double-tap on slider restores automatic Telegram system dark/light following
  const resetDaylightAuto = useCallback(() => {
    try {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, 'auto');
    } catch {
      // Ignore storage failures
    }
    animatingDaylightRef.current = false;
    setDaylightPref({ auto: true, pos: null });
    showToast(L('已恢复跟随 Telegram 深浅模式', 'Synced with Telegram light/dark mode'));
  }, [showToast, L]);

  const loadBootstrap = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError('');
      const res = await apiRequest('/api/bootstrap');
      setBootstrap(res);
      setBootstrapFresh(true);
      saveCachedBootstrap(res);

      // Handle Telegram start_param / query deep links (e.g. visitor_123456 or settings=modes) once on launch
      const target = getLaunchTarget();
      if (!launchHandledRef.current) {
        launchHandledRef.current = true;
        if (target.settings && res.isAdmin) {
          setSettingsSection(target.settings);
        }
        if (target.tab === 'visitors' && res.isAdmin) {
          setActiveTab('visitors');
          if (target.visitorId) setDeepVisitorId(target.visitorId);
        } else if (['profile', 'sites', 'probe', 'leaderboard'].includes(target.tab)) {
          setActiveTab(target.tab);
        }
      }

      if (
        res.isAdmin &&
        res.appVersion &&
        !res.isPreview &&
        !(typeof navigator !== 'undefined' && navigator.webdriver) &&
        !target.settings &&
        !target.visitorId
      ) {
        try {
          const seenVer = localStorage.getItem(SEEN_VERSION_STORAGE_KEY) || '';
          if (!seenVer) {
            // Fresh install: record current version silently instead of popping an "Updated!" modal on first open
            localStorage.setItem(SEEN_VERSION_STORAGE_KEY, String(res.appVersion));
          } else if (seenVer !== String(res.appVersion)) {
            setWhatsNewState({ open: true, mode: 'auto', previousVersion: seenVer });
          }
        } catch {
          // Ignore storage errors
        }
      }
    } catch (err) {
      setError(err.message || '__LOAD_FAILED__');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initTelegramWebApp(
      normalizeThemePreset(readSplashMeta()?.themePreset ?? loadCachedBootstrap()?.config?.ui?.themePreset)
    );
    const hasWarmCache = Boolean(loadCachedBootstrap());
    loadBootstrap({ silent: hasWarmCache });
  }, [loadBootstrap]);

  const handleCheckin = async () => {
    try {
      setCheckinLoading(true);
      const res = await apiRequest('/api/checkin', { method: 'POST' });
      setBootstrap((prev) => (prev ? { ...prev, checkin: res.ticket } : prev));
      if (res.alreadyCheckedIn) {
        showToast(L('今日已经签过啦 🌸', 'Already checked in today 🌸'));
      } else {
        haptic('success');
        const currencyLabel = localizeDefaultField(
          'currencyName',
          bootstrap?.config?.community?.currencyName || '积分',
          effectiveLang
        );
        const unlockedNames = (res.newlyUnlocked || [])
          .map((b) => localizeBadge(b, effectiveLang).name)
          .join(isEn ? ', ' : '、');
        const badgeMsg = unlockedNames
          ? isEn
            ? ` · Unlocked "${unlockedNames}"`
            : ` · 解锁徽章「${unlockedNames}」`
          : '';
        showToast(
          isEn
            ? `🎉 Checked in +${res.gained} ${currencyLabel}${badgeMsg}`
            : `🎉 签到成功 +${res.gained} ${currencyLabel}${badgeMsg}`
        );
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setCheckinLoading(false);
    }
  };

  const handleSwitchPreviewRole = () => {
    const next = previewRole === 'admin' ? 'guest' : 'admin';
    setDevRole(next);
    setPreviewRole(next);
    setActiveTab('');
    loadBootstrap();
  };

  const i18nProps = {
    lang: effectiveLang,
    configLanguage: activeConfigLanguage,
    localOverride: localLangOverride,
    toggleLanguage,
    setLocalLanguage,
    resetLocalLanguage,
  };

  if (loading && !bootstrap) {
    return (
      <I18nProvider {...i18nProps}>
        <SplashScreen splash={splashMeta} lang={effectiveLang} />
      </I18nProvider>
    );
  }

  if (error && !bootstrap) {
    return (
      <I18nProvider {...i18nProps}>
        <div className="app-shell">
          <div className="card empty-state">
            <div style={{ fontSize: 28, marginBottom: 8 }}>🥀</div>
            <div style={{ fontWeight: 700, color: 'var(--text)' }}>
              {L('无法连接到面板服务', 'Unable to reach panel service')}
            </div>
            <div style={{ marginTop: 6 }}>
              {error === '__LOAD_FAILED__' ? L('加载失败', 'Failed to load') : error}
            </div>
            <button className="btn btn-primary btn-sm" style={{ marginTop: 14 }} onClick={() => loadBootstrap()}>
              {L('重试', 'Retry')}
            </button>
          </div>
        </div>
      </I18nProvider>
    );
  }

  const isAdmin = Boolean(bootstrap?.isAdmin);
  const enableCheckin = Boolean(bootstrap?.config?.community?.enableCheckin);
  const showSitesTab = isAdmin || (bootstrap?.config?.sites || []).length > 0;
  const showProbeTab = isAdmin || Boolean(bootstrap?.config?.probe?.configured);

  const navItems = [
    {
      id: 'profile',
      label: enableCheckin ? L('票根', 'Pass') : L('名片', 'Card'),
      icon: enableCheckin ? Ticket : IdCard,
    },
  ];

  if (showSitesTab) {
    navItems.push({ id: 'sites', label: L('小站', 'Sites'), icon: Globe });
  }

  if (showProbeTab) {
    navItems.push({ id: 'probe', label: L('探针', 'Probe'), icon: Server });
  }

  const pendingReviewCount = Number(
    bootstrap?.pendingReviewCount ?? bootstrap?.visitorSummary?.pendingReview ?? 0
  );
  const awaitingReplyCount = Number(
    bootstrap?.awaitingReplyCount ?? bootstrap?.visitorSummary?.awaitingReply ?? 0
  );
  const visitorAttentionCount = Number(
    bootstrap?.visitorSummary?.needsAttention ?? Math.max(pendingReviewCount, awaitingReplyCount)
  );

  if (isAdmin) {
    navItems.push({
      id: 'visitors',
      label: L('访客', 'Visitors'),
      icon: Users,
      badge: visitorAttentionCount,
      badgeAlert: pendingReviewCount > 0,
    });
  } else if (enableCheckin) {
    navItems.push({ id: 'leaderboard', label: L('榜单', 'Rank'), icon: Trophy });
  }

  const orderedNavItems = sortNavItemsByOrder(navItems, bootstrap?.config?.ui?.navOrder);
  const defaultTab = orderedNavItems[0]?.id || 'profile';
  const effectiveTab =
    activeTab && orderedNavItems.some((item) => item.id === activeTab) ? activeTab : defaultTab;
  const switchTab = (nextTab) => {
    if (nextTab !== effectiveTab) {
      setPetMigration((prev) => ({ fromTab: effectiveTab, seq: prev.seq + 1 }));
      window.scrollTo?.(0, 0);
    }
    setActiveTab(nextTab);
  };

  const showRoamStrip =
    effectiveTab !== 'profile' &&
    petCompanionEnabled &&
    activePetTabs.includes(effectiveTab);

  const showTopMusicPill =
    turntableEnabled &&
    Boolean(player.currentTrack) &&
    (player.isPlaying || player.isLoading) &&
    effectiveTab !== 'profile' &&
    !(showRoamStrip && turntableEnabled);

  const petConfig = {
    species: activePetSpecies,
    widget: activePetWidget,
    tabs: activePetTabs,
    greeting: activePetGreeting,
  };

  const hasMultipleTabs = orderedNavItems.length > 1;
  const renderDockItems = (iconSize = 20) =>
    orderedNavItems.map((item) => {
      const Icon = item.icon;
      const active = effectiveTab === item.id;
      return (
        <button
          key={item.id}
          type="button"
          className={`dock-item ${active ? 'active' : ''}`}
          onClick={() => {
            haptic('light');
            switchTab(item.id);
          }}
        >
          <Icon size={iconSize} strokeWidth={active ? 2.2 : 1.9} />
          <span>{item.label}</span>
          {item.badge > 0 && (
            <span className={`dock-badge ${item.badgeAlert ? 'alert' : ''}`}>
              {item.badge > 99 ? '99+' : item.badge}
            </span>
          )}
        </button>
      );
    });

  return (
    <I18nProvider {...i18nProps}>
    <div
      className={`app-shell ${effectiveTab === 'visitors' ? 'tab-visitors-wide' : ''} ${
        effectiveTab === 'visitors' && showRoamStrip ? 'has-visitors-pet' : ''
      }`}
    >
      {toast && <div className="toast">{toast}</div>}

      {bootstrap?.isPreview && (
        <div className="preview-banner">
          <span>
            {L(
              `🧪 本地预览模式（当前视角：${isAdmin ? '站长' : '访客'}）`,
              `🧪 Local Preview (Role: ${isAdmin ? 'Owner' : 'Visitor'})`
            )}
          </span>
          <button
            className="btn btn-sm"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text)', padding: '4px 10px' }}
            onClick={handleSwitchPreviewRole}
          >
            {L('切换视角', 'Switch Role')}
          </button>
        </div>
      )}

      {/* Top Bar (on >= 700px wide screens, main tab dock merges into the top bar center to free ~80px at bottom) */}
      <header
        className={`top-bar ${hasMultipleTabs ? 'has-top-nav' : ''} ${
          showTopMusicPill ? 'has-music-pill' : ''
        }`}
      >
        <div className="top-brand">
          <span className="top-brand-dot" />
          <span className="top-title">{bootstrap?.config?.profile?.displayName || 'RosePanel'}</span>
        </div>

        {hasMultipleTabs && (
          <nav className="top-nav-dock" aria-label={L('主导航', 'Main navigation')}>
            <div className="bottom-dock">{renderDockItems(16)}</div>
          </nav>
        )}

        <div className="top-actions">
          {showTopMusicPill && (
            <button
              type="button"
              className="top-music-pill"
              title={L(
                `正在播放：${player.currentTrack.title}（点击暂停/继续）`,
                `Now playing: ${player.currentTrack.title} (tap to pause/resume)`
              )}
              onClick={() => player.toggleTrack(player.currentTrack)}
            >
              <Music2 size={12} className="top-music-note" />
              <span className="top-music-title">{player.currentTrack.title}</span>
              {player.isLoading ? (
                <RefreshCw size={12} className="spin" />
              ) : player.isPlaying ? (
                <Pause size={12} />
              ) : (
                <Play size={12} />
              )}
            </button>
          )}
          <DayNightSlider
            value={daylightPos}
            isAuto={daylightPref.auto}
            onScrub={scrubDaylight}
            onChange={commitDaylight}
            onResetAuto={resetDaylightAuto}
          />
          <button
            type="button"
            className="icon-btn lang-toggle-btn"
            title={isEn ? '切换为简体中文' : 'Switch to English'}
            aria-label={isEn ? '切换为简体中文' : 'Switch to English'}
            onClick={toggleLanguage}
          >
            {isEn ? '中' : 'EN'}
          </button>
          {isAdmin && (
            <button
              className="icon-btn accent"
              title={L('面板可视化设置', 'Panel Settings')}
              aria-label={L('面板可视化设置', 'Panel Settings')}
              onClick={() => {
                haptic('light');
                setSettingsSection('profile');
              }}
            >
              <Settings size={16} />
            </button>
          )}
        </div>
      </header>

      {/* Main View */}
      <main>
        {effectiveTab === 'profile' && (
          <TicketTab
            data={bootstrap}
            onNavigate={(tab, opts = {}) => {
              haptic('light');
              if (tab === 'visitors' && opts?.filter) {
                setVisitorFilterPreset(opts.filter);
              }
              switchTab(tab);
            }}
            onStatusUpdated={(updatedRes) =>
              setBootstrap((prev) => {
                if (!prev) return prev;
                const next = { ...prev, config: updatedRes.config, adminConfig: updatedRes.adminConfig };
                saveCachedBootstrap(next);
                return next;
              })
            }
            onCheckin={handleCheckin}
            checkinLoading={checkinLoading}
            daylightPos={daylightPos}
            petConfig={petConfig}
            petMigration={petMigration}
            player={player}
            onSendTrackDm={sendTrackToDm}
            sendingTrackId={sendingTrackId}
            onToast={showToast}
          />
        )}

        {effectiveTab === 'sites' && (
          <SitesTab
            sites={bootstrap?.config?.sites || []}
            isAdmin={isAdmin}
            onOpenSettings={(sec) => setSettingsSection(sec)}
            onSitesUpdated={(updatedRes) =>
              setBootstrap((prev) => {
                if (!prev) return prev;
                const next = { ...prev, config: updatedRes.config, adminConfig: updatedRes.adminConfig };
                saveCachedBootstrap(next);
                return next;
              })
            }
            onToast={showToast}
          />
        )}

        {effectiveTab === 'probe' && (
          <ProbeTab
            probeConfig={bootstrap?.config?.probe}
            isAdmin={isAdmin}
            onOpenSettings={(sec) => setSettingsSection(sec)}
            onToast={showToast}
          />
        )}

        {effectiveTab === 'visitors' && isAdmin && (
          <VisitorsTab
            d1Bound={Boolean(bootstrap?.adminConfig?.d1Bound)}
            initialVisitorId={deepVisitorId}
            initialFilter={visitorFilterPreset}
            initialVisitStats={bootstrap?.visitStats || null}
            initialBlockedSpamCount={bootstrap?.blockedSpamCount || 0}
            initialBlockedToday={bootstrap?.blockedToday || 0}
            onOpenSettings={(sec) => setSettingsSection(sec)}
            onClearInitial={() => setDeepVisitorId('')}
            onClearInitialFilter={() => setVisitorFilterPreset('')}
            onStatsSync={(patch) => {
              setBootstrap((prev) =>
                prev
                  ? {
                      ...prev,
                      ...(patch.visitorSummary ? { visitorSummary: patch.visitorSummary } : {}),
                      ...(typeof patch.pendingReviewCount === 'number'
                        ? { pendingReviewCount: patch.pendingReviewCount }
                        : {}),
                      ...(typeof patch.awaitingReplyCount === 'number'
                        ? { awaitingReplyCount: patch.awaitingReplyCount }
                        : {}),
                      ...(typeof patch.blockedSpamCount === 'number'
                        ? { blockedSpamCount: patch.blockedSpamCount }
                        : {}),
                      ...(typeof patch.blockedToday === 'number'
                        ? { blockedToday: patch.blockedToday }
                        : {}),
                    }
                  : prev
              );
            }}
            onToast={showToast}
          />
        )}

        {effectiveTab === 'leaderboard' && enableCheckin && (
          <LeaderboardTab
            currencyName={bootstrap?.config?.community?.currencyName || '积分'}
            onToast={showToast}
          />
        )}

        {showRoamStrip && (
          <PetTurntableCard
            variant="strip"
            tabId={effectiveTab}
            arrivedFromTab={petMigration.fromTab}
            arrivalSeq={petMigration.seq}
            daylightPos={daylightPos}
            petSpecies={activePetSpecies}
            petWidget={activePetWidget}
            petGreeting={activePetGreeting}
            player={player}
            onSendTrackDm={sendTrackToDm}
            sendingTrackId={sendingTrackId}
          />
        )}
      </main>

      {/* Floating Glass Pill Bottom Dock — shown on < 700px phones; auto-hides on wide screens or when only 1 tab is visible */}
      {hasMultipleTabs && (
        <nav className="bottom-dock-wrap" aria-label={L('主导航', 'Main navigation')}>
          <div className="bottom-dock">{renderDockItems(20)}</div>
        </nav>
      )}

      {/* Admin Visual Settings Drawer */}
      {isAdmin && settingsSection && bootstrap?.adminConfig && (
        <SettingsDrawer
          initialSection={settingsSection}
          adminConfig={bootstrap.adminConfig}
          botInfo={bootstrap.config?.bot}
          shareUrl={bootstrap.config?.shareUrl}
          appVersion={bootstrap.appVersion}
          onPreviewAppearance={(next) =>
            setAppearancePreview((prev) => ({ ...(prev || {}), ...(next || {}) }))
          }
          onOpenWhatsNew={() =>
            setWhatsNewState({ open: true, mode: 'manual', previousVersion: '' })
          }
          onClose={() => {
            setAppearancePreview(null);
            setSettingsSection(null);
          }}
          onSaved={(savedRes) => {
            if (savedRes?.config?.ui?.language !== undefined) {
              const prevLang = normalizeLanguage(bootstrap?.config?.ui?.language);
              const nextLang = normalizeLanguage(savedRes.config.ui.language);
              if (prevLang !== nextLang) {
                resetLocalLanguage();
              }
            }
            setAppearancePreview(null);
            setBootstrapFresh(true);
            setBootstrap((prev) =>
              prev
                ? {
                    ...prev,
                    config: savedRes.config,
                    adminConfig: savedRes.adminConfig,
                  }
                : prev
            );
            loadBootstrap();
          }}
          onToast={showToast}
        />
      )}

      {isAdmin && whatsNewState.open && (
        <WhatsNewModal
          appVersion={bootstrap?.appVersion}
          previousVersion={whatsNewState.previousVersion}
          mode={whatsNewState.mode}
          onClose={() => {
            try {
              if (bootstrap?.appVersion) {
                localStorage.setItem(SEEN_VERSION_STORAGE_KEY, String(bootstrap.appVersion));
              }
            } catch {
              // Ignore storage errors
            }
            setWhatsNewState((prev) => ({ ...prev, open: false }));
          }}
        />
      )}
    </div>
    </I18nProvider>
  );
}
