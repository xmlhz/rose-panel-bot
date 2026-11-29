import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RefreshCw,
  Send,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import {
  getPetSpeciesMeta,
  isPetCompanionEnabled,
  isTurntableWidgetEnabled,
  normalizePetSpecies,
} from '../lib/pets.js';
import { haptic } from '../lib/telegram.js';
import { usePlayerTime } from '../lib/useMusicPlayer.js';

// Rose-Porcelain Pixel Art Pet Garden + Mini Vinyl Turntable
// Matches DayNightSlider's crisp pixel palette, reacts in real time to daylightPos (0..1),
// dances to active playback, and trots cleanly into the scene when following the user across tabs.

const P = {
  ink: '#1b0f24',
  plum: '#2c1736',
  wine: '#642c54',
  accent: '#a32952',
  coral: '#e27699',
  blush: '#f3a4be',
  petal: '#fad0df',
  white: '#fff8fa',
  cream: '#fff0c4',
  honey: '#f6c87e',
  apricot: '#ee9b5f',
  ginger: '#c86a38',
  shiba: '#e29e4a',
  shibaDark: '#b36b24',
  ghostBody: '#eef1ff',
  ghostShade: '#cdd5f8',
  ghostGlow: '#b8c8ff',
  sageDark: '#52685b',
  sageMid: '#6e917b',
  sageLight: '#93b99f',
};

function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(h) {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function mixHex(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(t, 0, 1)))).join(',')})`;
}

function mix3(night, dusk, day, p) {
  const qp = Math.round(clamp(p, 0, 1) * 48) / 48;
  return qp <= 0.5 ? mixHex(night, dusk, qp * 2) : mixHex(dusk, day, (qp - 0.5) * 2);
}

// Run-length merges an ASCII pixel sprite into 1 <path> per color
function renderPixelSprite(rows, palette, ox = 0, oy = 0, flipX = false, scale = 1) {
  const paths = new Map();
  const h = rows.length;
  for (let r = 0; r < h; r += 1) {
    const line = rows[r];
    const w = line.length;
    let c = 0;
    while (c < w) {
      const idx = flipX ? w - 1 - c : c;
      const ch = line[idx];
      if (ch === '.' || ch === ' ' || !palette[ch]) {
        c += 1;
        continue;
      }
      let run = 1;
      while (c + run < w) {
        const nextIdx = flipX ? w - 1 - (c + run) : c + run;
        if (line[nextIdx] !== ch) break;
        run += 1;
      }
      const x = ox + c * scale;
      const y = oy + r * scale;
      const sw = run * scale;
      const seg = `M${x} ${y}h${sw}v${scale}h-${sw}Z`;
      paths.set(ch, (paths.get(ch) || '') + seg);
      c += run;
    }
  }
  return Array.from(paths.entries()).map(([ch, d]) => (
    <path key={ch} d={d} fill={palette[ch]} />
  ));
}

// 14x12 pixel sprites per species (idle / walk0 / walk1 / sleep / dance)
const SPRITES = {
  bunny: {
    palette: { W: P.white, S: P.petal, P: P.blush, E: P.ink, C: P.coral },
    idle: [
      '....WW..WW....',
      '....WP..WP....',
      '....WP..WP....',
      '...WWWWWWWW...',
      '..WWWEWWWEWW..',
      '..WWCWWWWCWW..',
      '...WWWWWWWW...',
      '..SWWWWWWWWS..',
      '.SWWWWWWWWWWS.',
      '.SSWWWWWWWWSS.',
      '...SS....SS...',
    ],
    walk0: [
      '....WW..WW....',
      '....WP..WP....',
      '...WWWWWWWW...',
      '..WWWEWWWEWW..',
      '..WWCWWWWCWW..',
      '...WWWWWWWW...',
      '.SWWWWWWWWWWS.',
      'SSWWWWWWWWWW..',
      '..SSWWWWWWSS..',
      '.SS.......SS..',
      '..............',
    ],
    walk1: [
      '.....WW..WW...',
      '.....WP..WP...',
      '....WWWWWWWW..',
      '...WWWEWWWEWW.',
      '...WWCWWWWCWW.',
      '..SWWWWWWWWW..',
      '.SWWWWWWWWWWS.',
      '..SSWWWWWWSS..',
      '....SS..SS....',
      '..............',
      '..............',
    ],
    sleep: [
      '..............',
      '..............',
      '..............',
      '....WWWWW.....',
      '..WWPWWWPWW...',
      '.WWWWWWWWWWW..',
      '.WWEWWWEWWCWS.',
      'SWWWWWWWWWWWS.',
      'SSWWWWWWWWWWSS',
      '.SSSSSSSSSSSS.',
      '..............',
    ],
    dance: [
      '...WW....WW...',
      '...WP....WP...',
      '...WWWWWWWW...',
      '..WWWEWWWEWW..',
      '..WWCWWWWCWW..',
      '.SWWWWWWWWWWS.',
      '..WWWWWWWWWW..',
      '..SSWWWWWWSS..',
      '...SS....SS...',
      '..............',
      '..............',
    ],
  },
  cat: {
    palette: { O: P.apricot, D: P.ginger, W: P.white, P: P.blush, E: P.ink, C: P.coral },
    idle: [
      '..OD......DO..',
      '..OPO....OPO..',
      '..OOOOOOOOOO..',
      '..OODODDOOOO..',
      '..OOEOOOEOOO..',
      '..OOCOWWOCOO..',
      '...OOOOOOOO...',
      '..OOWWWWWWO.D.',
      '..OOWWWWWWO.O.',
      '..DDWWWWWWDD..',
      '...WW....WW...',
    ],
    walk0: [
      '..OD......DO..',
      '..OPO....OPO..',
      '..OOOOOOOOOO..',
      '..OOEOOOEOOO..',
      '..OOCOWWOCOO..',
      '.D.OOOOOOOO...',
      '.O.OOWWWWWOO..',
      '..DOOWWWWWOO..',
      '...DDWWWWDD...',
      '..WW......WW..',
      '..............',
    ],
    walk1: [
      '...OD....DO...',
      '...OPO..OPO...',
      '...OOOOOOOOO..',
      '...OOEOOOEOO..',
      '...OOCOWWOCO..',
      '.D..OOOOOOOO..',
      '..O.OOWWWWWO..',
      '..DOOWWWWWOO..',
      '....WW..WW....',
      '..............',
      '..............',
    ],
    sleep: [
      '..............',
      '..............',
      '..............',
      '...OD....DO...',
      '..OOODDDDOOO..',
      '.OOOOOOOOOOOO.',
      '.OOEOOOEOOCOO.',
      'DOOWWWWWWWOOOD',
      'DDOOOOOOOOOODD',
      '.DDDDDDDDDDDD.',
      '..............',
    ],
    dance: [
      '..OD......DO..',
      '..OPO....OPO..',
      '..OOOOOOOOOO..',
      '..OOEOOOEOOO..',
      '..OOCOWWOCOO..',
      '.WO.OOOOOO.OW.',
      '..OOWWWWWWO.D.',
      '...DDWWWWDD...',
      '...WW....WW...',
      '..............',
      '..............',
    ],
  },
  shiba: {
    palette: { Y: P.shiba, D: P.shibaDark, W: P.white, E: P.ink, C: P.coral },
    idle: [
      '..YD......DY..',
      '..YYD....DYY..',
      '..YYYYYYYYYY..',
      '..YYWYYYYWYY..',
      '..YYEYYYYEYY..',
      '..YYWWEEWWYY..',
      '...WWWWWWWW...',
      '.DYYYYYYYYYY..',
      'DY.YWWWWWWYY..',
      '..DDWWWWWWDD..',
      '...WW....WW...',
    ],
    walk0: [
      '..YD......DY..',
      '..YYD....DYY..',
      '..YYYYYYYYYY..',
      '..YYWYYYYWYY..',
      '..YYEYYYYEYY..',
      '..YYWWEEWWYY..',
      'DY.YYYYYYYY...',
      '.D.YWWWWWWYY..',
      '...DDWWWWDD...',
      '..WW......WW..',
      '..............',
    ],
    walk1: [
      '...YD....DY...',
      '...YYD..DYY...',
      '...YYYYYYYYY..',
      '...YYWYYYYWY..',
      '...YYEYYYYEY..',
      '..DYYWWEEWWY..',
      '.DY.YWWWWWYY..',
      '...DDWWWWDD...',
      '....WW..WW....',
      '..............',
      '..............',
    ],
    sleep: [
      '..............',
      '..............',
      '..............',
      '...YD....DY...',
      '..YYYYYYYYYY..',
      '.YYWYYYYYYWYY.',
      '.YYEYYYEYYWWY.',
      'DYYWWWWWWWWYYD',
      'DDYYYYYYYYYYDD',
      '.DDDDDDDDDDDD.',
      '..............',
    ],
    dance: [
      '..YD......DY..',
      '..YYD....DYY..',
      '..YYYYYYYYYY..',
      '..YYWYYYYWYY..',
      '..YYEYYYYEYY..',
      '..YYWWEEWWYY..',
      'DY.YYYYYYYY.W.',
      '.D.YWWWWWWY...',
      '...WW....WW...',
      '..............',
      '..............',
    ],
  },
  ghost: {
    palette: { G: P.ghostBody, S: P.ghostShade, B: P.ghostGlow, E: P.ink, C: P.coral, H: P.honey },
    idle: [
      '.....HHHH.....',
      '....GGGGGG....',
      '...GGGGGGGG...',
      '..GGGGGGGGGG..',
      '..GGGEGGGEGG..',
      '..GGCGGGGCGG..',
      '..GGGGGGGGGG..',
      '..SGGGGGGGGS..',
      '..SSGGGGGGSS..',
      '..SG.SG.SG.S..',
      '..............',
    ],
    walk0: [
      '.....HHHH.....',
      '....GGGGGG....',
      '...GGGGGGGG...',
      '..GGGGGGGGGG..',
      '..GGGEGGGEGG..',
      '..GGCGGGGCGG..',
      '..GGGGGGGGGG..',
      '...SGGGGGGGGS.',
      '...SSGGGGGGSS.',
      '...SG..SG..S..',
      '..............',
    ],
    walk1: [
      '..............',
      '.....HHHH.....',
      '....GGGGGG....',
      '...GGGGGGGG...',
      '..GGGGGGGGGG..',
      '..GGGEGGGEGG..',
      '..GGCGGGGCGG..',
      '..SGGGGGGGGS..',
      '..SSGGGGGGSS..',
      '..S..SG..SG...',
      '..............',
    ],
    sleep: [
      '..............',
      '..............',
      '.....HHHH.....',
      '...GGGGGGGG...',
      '..GGGGGGGGGG..',
      '..GGEEGGEEGG..',
      '..GGCGGGGCGG..',
      '..SGGGGGGGGS..',
      '..SSSSSSSSSS..',
      '..............',
      '..............',
    ],
    dance: [
      '....H.HH.H....',
      '....GGGGGG....',
      '...GGGGGGGG...',
      '..GGGEGGGEGG..',
      '..GGCGGGGCGG..',
      '.BGGGGGGGGGGB.',
      '..SGGGGGGGGS..',
      '..SG.SG.SG.S..',
      '..............',
      '..............',
      '..............',
    ],
  },
};

const HEART_SPRITE = [
  '.CC.CC.',
  'CCCCCCC',
  '.CCCCC.',
  '..CCC..',
  '...C...',
];

const NOTE_SPRITE = [
  '..CCC',
  '..C.C',
  '..C..',
  'CCC..',
  'CCC..',
];

const TAB_ARRIVAL_LINES = {
  zh: {
    profile: ['溜达回名片小窝啦 🏡', '欢迎回家，坐下来歇会儿～'],
    sites: ['我跟过来逛小站啦 ✨', '来看看站长收藏了什么好站'],
    probe: ['来机房巡逻节点啦 🖥️', '滴——全线节点巡检中'],
    visitors: ['陪你一起看访客消息 💌', '有新留言我帮你盯着～'],
  },
  en: {
    profile: ['Back in my cozy corner 🏡', 'Welcome home, take a breather~'],
    sites: ['Tagging along to browse sites ✨', 'Let’s see what’s bookmarked here'],
    probe: ['Patrolling the server room 🖥️', 'Beep—checking all nodes!'],
    visitors: ['Keeping you company in inbox 💌', 'Watching out for new messages~'],
  },
};

const POKE_LINES = {
  zh: {
    night: ['呼噜… 再睡五分钟 🌙', '夜深啦，早点休息呀 ✨', '困困的，摸摸头继续睡 💤'],
    dusk: ['今天的晚霞真好看 🌅', '黄昏风吹着好舒服～', '陪你一起看落日 🌷'],
    day: ['嘿嘿，被你抓到啦 💕', '今天也要元气满满呀 ☀️', '在草坪上晒太阳好惬意 🌸'],
    playing: ['这首歌好好听 ♪', '跟着节奏摇起来 ♫', '循环播放中，超喜欢这首 🎧'],
  },
  en: {
    night: ['Zzz… five more minutes 🌙', 'Getting late — get some rest ✨', 'Sleepy… pat my head 💤'],
    dusk: ['What a lovely sunset 🌅', 'The evening breeze feels nice~', 'Watching the sunset with you 🌷'],
    day: ['Hehe, you caught me 💕', 'Have a bright day ahead ☀️', 'Sunbathing on the lawn 🌸'],
    playing: ['Love this track ♪', 'Vibing to the beat ♫', 'On repeat — such a great song 🎧'],
  },
};

function formatClock(sec = 0) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function pickLine(list, seed) {
  if (!Array.isArray(list) || list.length === 0) return '';
  return list[Math.abs(seed) % list.length];
}

// Leaf components subscribing to 1Hz player time so neither <App /> nor the pixel pet SVG re-renders while music plays
function TurntableClockMeta({ performer, duration, player }) {
  const { L } = useI18n();
  const currentTime = usePlayerTime(player);
  return (
    <div className="turntable-artist">
      {performer || L('最近在听', 'Recently Played')}
      {duration > 0 ? ` · ${formatClock(currentTime)} / ${formatClock(duration)}` : ''}
    </div>
  );
}

function TurntableProgressBar({ duration, player }) {
  const { L } = useI18n();
  const currentTime = usePlayerTime(player);
  const progress = duration > 0 ? clamp((Number(currentTime || 0) / duration) * 100, 0, 100) : 0;
  return (
    <div
      className="turntable-progress"
      role="slider"
      aria-label={L('播放进度', 'Playback progress')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width > 0) {
          player.seekToRatio((e.clientX - rect.left) / rect.width);
        }
      }}
    >
      <div className="turntable-progress-fill" style={{ width: `${progress}%` }} />
    </div>
  );
}

function RoamTrackSub({ performer, duration, isLoading, isPlaying, player }) {
  const { L } = useI18n();
  const currentTime = usePlayerTime(player);
  return (
    <div className="pet-roam-sub">
      {isLoading
        ? L('正在缓冲音频…', 'Buffering audio…')
        : isPlaying
          ? `${formatClock(currentTime)} / ${formatClock(duration)}`
          : performer || L('站内点击试听', 'Tap to preview')}
    </div>
  );
}

function PetTurntableCard({
  variant = 'full', // 'full' (TicketTab bottom-left) | 'strip' (Sites/Probe/Visitors roaming garden)
  tabId = 'profile',
  arrivedFromTab = '',
  arrivalSeq = 0,
  daylightPos = 1,
  petSpecies = 'off',
  petWidget = 'auto',
  petGreeting = '',
  player = null,
  onSendTrackDm = null,
  sendingTrackId = '',
}) {
  const { lang, isEn, L } = useI18n();
  const species = normalizePetSpecies(petSpecies);
  const showPet = isPetCompanionEnabled(petWidget, species);
  const playableCount = player?.playableTracks?.length || 0;
  const showPlayer = isTurntableWidgetEnabled(petWidget) && playableCount > 0;
  const isPlaying = Boolean(player?.isPlaying);
  const isLoading = Boolean(player?.isLoading);
  const isNight = daylightPos < 0.34;
  const isDusk = daylightPos >= 0.34 && daylightPos < 0.66;
  const shouldHide =
    petWidget === 'off' ||
    (!showPet && !showPlayer) ||
    (variant === 'strip' && !showPet);

  const uid = useId().replace(/:/g, '');
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const [stageBox, setStageBox] = useState(null);
  const [visible, setVisible] = useState(true);
  const [tick, setTick] = useState(0);
  const [petX, setPetX] = useState(44); // percentage across scene (12..84)
  const [facingLeft, setFacingLeft] = useState(false);
  const [activity, setActivity] = useState('idle'); // idle | walk | sleep | dance | poke
  const [bubbleText, setBubbleText] = useState('');
  const [pokeSeq, setPokeSeq] = useState(0);

  const targetXRef = useRef(44);
  const petXRef = useRef(44);
  const activityRef = useRef('idle');
  const isPlayingRef = useRef(isPlaying);
  const isNightRef = useRef(isNight);
  isPlayingRef.current = isPlaying;
  isNightRef.current = isNight;
  const stateUntilRef = useRef(0);
  const pokeTimerRef = useRef(null);
  const bubbleTimerRef = useRef(null);
  const lastArrivalSeqRef = useRef(0);
  const prevTabRef = useRef('');

  const setActivitySafe = (next) => {
    activityRef.current = next;
    setActivity(next);
  };

  const showBubble = (text, ms = 2800) => {
    setBubbleText(text);
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = setTimeout(() => setBubbleText(''), ms);
  };

  // Measure pet garden box so SVG viewBox always matches real aspect ratio (crisp pixels, zero cropping on wide strips)
  useEffect(() => {
    if (shouldHide || !showPet) return undefined;
    const el = stageRef.current;
    if (!el) return undefined;
    const syncSize = (w, h) => {
      const rw = Math.round(w / 4) * 4;
      const rh = Math.round(h / 4) * 4;
      if (rw > 20 && rh > 20) {
        setStageBox((prev) => (prev && prev.w === rw && prev.h === rh ? prev : { w: rw, h: rh }));
      }
    };
    const rect = el.getBoundingClientRect();
    syncSize(rect.width, rect.height);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) syncSize(box.width, box.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [shouldHide, showPet, variant, showPlayer]);

  // Visibility observer so off-screen pet pauses its animation loop
  useEffect(() => {
    if (shouldHide) return undefined;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        setVisible(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [shouldHide]);

  // Cross-tab walk-in entrance! Only runs on a genuine new tab transition when visible.
  useEffect(() => {
    if (shouldHide || !showPet) {
      lastArrivalSeqRef.current = arrivalSeq;
      prevTabRef.current = tabId;
      return;
    }
    const isFreshArrival =
      Boolean(arrivedFromTab) &&
      arrivedFromTab !== tabId &&
      arrivalSeq > 0 &&
      (arrivalSeq !== lastArrivalSeqRef.current || prevTabRef.current !== tabId);
    if (!isFreshArrival) return;
    lastArrivalSeqRef.current = arrivalSeq;
    prevTabRef.current = tabId;

    petXRef.current = -10;
    setPetX(-10);
    setFacingLeft(false);
    targetXRef.current = variant === 'strip' ? 32 : 46;
    setActivitySafe('walk');
    stateUntilRef.current = Date.now() + 2600;

    const langLines = TAB_ARRIVAL_LINES[lang] || TAB_ARRIVAL_LINES.zh;
    const lines = langLines[tabId] || langLines.profile;
    const tabLabel = isEn
      ? tabId === 'sites'
        ? 'Sites'
        : tabId === 'probe'
          ? 'Probe'
          : tabId === 'visitors'
            ? 'Visitors'
            : 'Card'
      : tabId === 'sites'
        ? '小站'
        : tabId === 'probe'
          ? '探针'
          : tabId === 'visitors'
            ? '访客页'
            : '名片小窝';
    const line = isPlayingRef.current
      ? isEn
        ? `♪ Followed the music over to ${tabLabel}`
        : `♪ 跟着音乐溜达到${tabLabel}啦`
      : pickLine(lines, arrivalSeq);
    showBubble(line, 3200);
  }, [arrivedFromTab, arrivalSeq, tabId, showPet, shouldHide, variant, lang, isEn]);

  // Clean timers on unmount
  useEffect(
    () => () => {
      if (pokeTimerRef.current) clearTimeout(pokeTimerRef.current);
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    },
    []
  );

  // Low-power ~3.8fps walking / ~1.3fps resting pixel AI state machine (StrictMode-pure)
  useEffect(() => {
    if (shouldHide || !showPet || !visible) return undefined;
    const reduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    let idleCycle = 0;
    const iv = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      idleCycle += 1;

      const curr = activityRef.current;
      if (curr === 'poke') {
        setTick((t) => (t + 1) % 720);
        return;
      }

      const now = Date.now();
      const dist = targetXRef.current - petXRef.current;
      if (Math.abs(dist) > 1.6) {
        const step = Math.sign(dist) * Math.min(Math.abs(dist), variant === 'strip' ? 3.2 : 3.6);
        petXRef.current += step;
        setPetX(petXRef.current);
        setFacingLeft(step < 0);
        setTick((t) => (t + 1) % 720);
        if (curr !== 'walk') setActivitySafe('walk');
        return;
      }

      if (isPlayingRef.current) {
        if (curr !== 'dance') setActivitySafe('dance');
        if (idleCycle % 2 === 0) setTick((t) => (t + 1) % 720);
        return;
      }

      if (isNightRef.current) {
        if (curr !== 'sleep') setActivitySafe('sleep');
        // Slow ~1.3fps gentle breathing/Zzz when sleeping to save battery
        if (idleCycle % 3 === 0) setTick((t) => (t + 1) % 720);
        return;
      }

      if (now >= stateUntilRef.current) {
        if (curr === 'walk') {
          stateUntilRef.current = now + 2600 + Math.random() * 2800;
          setActivitySafe('idle');
          return;
        }
        const minX = 14;
        const maxX = 82;
        let nextX = minX + Math.random() * (maxX - minX);
        if (Math.abs(nextX - petXRef.current) < 16) {
          nextX = petXRef.current > 48 ? minX + 6 : maxX - 6;
        }
        targetXRef.current = nextX;
        stateUntilRef.current = now + 4500;
        setActivitySafe('walk');
        setTick((t) => (t + 1) % 720);
        return;
      }

      if (curr === 'sleep' || curr === 'dance') {
        setActivitySafe('idle');
      }
      // Slow ~1.3fps gentle cloud/ambient drift while standing idle
      if (idleCycle % 3 === 0) setTick((t) => (t + 1) % 720);
    }, 260);

    return () => clearInterval(iv);
  }, [shouldHide, showPet, visible, variant]);

  const handlePokePet = () => {
    if (!showPet) return;
    haptic('light');
    const nextSeq = pokeSeq + 1;
    setPokeSeq(nextSeq);
    setActivitySafe('poke');
    if (pokeTimerRef.current) clearTimeout(pokeTimerRef.current);
    pokeTimerRef.current = setTimeout(() => {
      setActivitySafe(isPlayingRef.current ? 'dance' : isNightRef.current ? 'sleep' : 'idle');
      stateUntilRef.current = Date.now() + 2600;
    }, 1400);

    const pokePool = POKE_LINES[lang] || POKE_LINES.zh;
    if (petGreeting) {
      showBubble(petGreeting, 3000);
    } else if (isPlaying) {
      showBubble(pickLine(pokePool.playing, nextSeq), 2800);
    } else if (isNight) {
      showBubble(pickLine(pokePool.night, nextSeq), 2800);
    } else if (isDusk) {
      showBubble(pickLine(pokePool.dusk, nextSeq), 2800);
    } else {
      showBubble(pickLine(pokePool.day, nextSeq), 2800);
    }
  };

  // Sky & lawn colors smoothly follow daylightPos (0..1)
  const skyTop = mix3('#1a1026', '#693456', '#f7dce7', daylightPos);
  const skyBot = mix3('#2f1b3d', '#df859e', '#fff4f8', daylightPos);
  const lawnTop = mix3('#253632', '#52685b', '#93b99f', daylightPos);
  const lawnBot = mix3('#1c2827', '#3f544a', '#7aa489', daylightPos);
  const starOpacity = clamp((0.55 - daylightPos) / 0.35, 0, 1);
  const cloudOpacity = clamp((daylightPos - 0.35) / 0.35, 0, 0.85);
  const lampGlow = clamp((0.68 - daylightPos) / 0.4, 0, 1);

  const spritePack = SPRITES[species] || SPRITES.bunny;
  const activePoseKey =
    activity === 'sleep'
      ? 'sleep'
      : activity === 'poke' || activity === 'dance'
        ? tick % 2 === 0
          ? 'dance'
          : 'idle'
        : activity === 'walk'
          ? tick % 2 === 0
            ? 'walk0'
            : 'walk1'
          : 'idle';

  const sceneH = variant === 'strip' ? 76 : 96;
  const fallbackW = variant === 'strip' ? 420 : showPlayer ? 176 : 320;
  const sceneW =
    stageBox && stageBox.w > 20 && stageBox.h > 20
      ? clamp(Math.round((stageBox.w / stageBox.h) * sceneH), 140, 760)
      : fallbackW;
  const groundY = sceneH - 18;
  const spriteScale = 2;
  const spritePxW = 14 * spriteScale;
  const spritePxH = 11 * spriteScale;
  const petSvgX = Math.round((petX / 100) * (sceneW - spritePxW));
  const bounceY =
    activity === 'poke'
      ? -6
      : activity === 'dance'
        ? tick % 2 === 0
          ? -3
          : 0
        : species === 'ghost'
          ? Math.round(Math.sin(tick * 0.65) * 2) - 2
          : 0;
  const petSvgY = groundY - spritePxH + 3 + bounceY;

  const petPaths = useMemo(
    () => renderPixelSprite(spritePack[activePoseKey], spritePack.palette, 0, 0, facingLeft, spriteScale),
    [spritePack, activePoseKey, facingLeft]
  );

  const currentTrack = player?.currentTrack;
  const trackDuration = Number(player?.duration || currentTrack?.duration || 0);
  const isSendingDm = Boolean(currentTrack?.id && sendingTrackId === currentTrack.id);
  const speciesMeta = getPetSpeciesMeta(species);
  const speciesName = isEn ? speciesMeta.nameEn || speciesMeta.name : speciesMeta.name;

  if (shouldHide) return null;

  const flowerCount = Math.max(3, Math.floor(sceneW / 84));

  const renderGardenScene = () => (
    <button
      ref={stageRef}
      type="button"
      className={`pet-garden-stage ${variant === 'strip' ? 'is-strip' : ''} ${bubbleText ? 'has-bubble' : ''}`}
      onClick={handlePokePet}
      aria-label={L(`互动小宠物：${speciesName}，点击戳一戳`, `Interactive pet: ${speciesName}, tap to poke`)}
      title={L(`点击戳一戳 ${speciesName}`, `Tap to poke ${speciesName}`)}
    >
      {bubbleText && <span className="pet-speech-bubble">{bubbleText}</span>}

      <svg
        className="pet-garden-svg"
        viewBox={`0 0 ${sceneW} ${sceneH}`}
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`pet-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={skyTop} />
            <stop offset="100%" stopColor={skyBot} />
          </linearGradient>
          <linearGradient id={`pet-lawn-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lawnTop} />
            <stop offset="100%" stopColor={lawnBot} />
          </linearGradient>
        </defs>

        {/* Sky */}
        <rect x="0" y="0" width={sceneW} height={groundY + 2} fill={`url(#pet-sky-${uid})`} />

        {/* Twinkling night stars + crescent moon */}
        {starOpacity > 0.02 && (
          <g opacity={starOpacity}>
            <rect x={Math.round(sceneW * 0.14)} y="10" width="2" height="2" fill={P.cream} opacity={tick % 4 === 0 ? 0.5 : 1} />
            <rect x={Math.round(sceneW * 0.36)} y="16" width="2" height="2" fill={P.petal} opacity={tick % 5 === 1 ? 0.4 : 0.95} />
            <rect x={Math.round(sceneW * 0.62)} y="9" width="2" height="2" fill={P.cream} opacity={tick % 3 === 0 ? 0.5 : 1} />
            <rect x={Math.round(sceneW * 0.84)} y="18" width="2" height="2" fill={P.honey} />
            {sceneW > 420 && (
              <>
                <rect x={Math.round(sceneW * 0.25)} y="12" width="2" height="2" fill={P.honey} opacity={tick % 6 === 0 ? 0.45 : 0.9} />
                <rect x={Math.round(sceneW * 0.49)} y="14" width="2" height="2" fill={P.petal} opacity={tick % 4 === 2 ? 0.45 : 0.95} />
                <rect x={Math.round(sceneW * 0.74)} y="11" width="2" height="2" fill={P.cream} opacity={tick % 5 === 3 ? 0.45 : 1} />
              </>
            )}
            {/* Pixel crescent moon */}
            <path
              d={`M${sceneW - 24} 8h6v2h-4v6h4v2h-6v-2h-2v-6h2Z`}
              fill={P.cream}
            />
          </g>
        )}

        {/* Daytime fluffy clouds */}
        {cloudOpacity > 0.02 && (
          <g opacity={cloudOpacity}>
            <path
              d={`M${14 + (tick % 16) * 0.4} 14h14v2h4v4H10v-4h4Z`}
              fill={P.white}
            />
            {sceneW > 360 && (
              <path
                d={`M${Math.round(sceneW * 0.46) + (tick % 20) * 0.3} 12h16v2h4v4h-24v-4h4Z`}
                fill={P.white}
                opacity="0.9"
              />
            )}
            <path
              d={`M${sceneW - 44 - (tick % 18) * 0.35} 18h12v2h4v3h-20v-3h4Z`}
              fill={P.white}
              opacity="0.85"
            />
          </g>
        )}

        {/* Cozy draped fairy lights across garden */}
        {lampGlow > 0.05 && (() => {
          const lampCount = Math.max(4, Math.floor(sceneW / 38));
          return (
            <g opacity={lampGlow * 0.92}>
              {Array.from({ length: lampCount }, (_, i) => {
                const lx = Math.round(((i + 0.5) / lampCount) * sceneW);
                const ly = 5 + Math.round(Math.sin((i / Math.max(1, lampCount - 1)) * Math.PI) * 5);
                const lit = isPlaying ? (tick + i) % 2 === 0 : true;
                return (
                  <g key={i}>
                    <rect x={lx - 1} y={ly - 1} width="5" height="5" fill={P.honey} opacity={lit ? 0.28 : 0.1} />
                    <rect x={lx} y={ly} width="3" height="3" fill={lit ? P.cream : P.honey} />
                  </g>
                );
              })}
            </g>
          );
        })()}

        {/* Rolling pixel lawn & little rosebuds */}
        <rect x="0" y={groundY} width={sceneW} height={sceneH - groundY} fill={`url(#pet-lawn-${uid})`} />
        <rect x="0" y={groundY} width={sceneW} height="2" fill={P.sageLight} opacity={0.35 + daylightPos * 0.35} />
        {Array.from({ length: flowerCount }, (_, i) => {
          const fx = Math.round(((i + 0.35) / flowerCount) * (sceneW - 20) + 10);
          const fy = groundY + 4 + ((i * 3) % 6);
          const fc = i % 3 === 0 ? P.coral : i % 3 === 1 ? P.petal : P.blush;
          return <rect key={i} x={fx} y={fy} width={i % 2 === 0 ? 4 : 3} height={i % 2 === 0 ? 4 : 3} fill={fc} opacity="0.85" />;
        })}

        {/* Soft ground shadow under pet */}
        <rect
          x={petSvgX + 5}
          y={groundY + 1}
          width={spritePxW - 10}
          height="3"
          rx="1.5"
          fill={P.ink}
          opacity={species === 'ghost' ? 0.14 : 0.22}
        />

        {/* Pixel Pet Sprite */}
        <g transform={`translate(${petSvgX}, ${petSvgY})`}>{petPaths}</g>

        {/* Sleeping Zzz */}
        {activity === 'sleep' && (
          <g
            transform={`translate(${petSvgX + spritePxW - 2}, ${petSvgY - 4 - (tick % 3)})`}
            fill={P.cream}
            fontSize="7"
            fontWeight="700"
            fontFamily="monospace"
            opacity={0.75 + (tick % 2) * 0.2}
          >
            <text x="0" y="6">z</text>
            <text x="6" y="1" fontSize="9">Z</text>
          </g>
        )}

        {/* Poke hearts */}
        {activity === 'poke' && (
          <g transform={`translate(${petSvgX + 6}, ${petSvgY - 12 - (tick % 3)})`}>
            {renderPixelSprite(HEART_SPRITE, { C: P.coral }, 0, 0, false, 1.4)}
          </g>
        )}

        {/* Musical notes when vibing */}
        {activity === 'dance' && (
          <g transform={`translate(${petSvgX + (facingLeft ? -4 : spritePxW - 4)}, ${petSvgY - 10 - (tick % 4)})`}>
            {renderPixelSprite(NOTE_SPRITE, { C: tick % 2 === 0 ? P.coral : P.honey }, 0, 0, false, 1.5)}
          </g>
        )}
      </svg>

      <span className="pet-garden-badge">
        {speciesMeta.emoji} {speciesName}
        {activity === 'sleep' ? L(' · 晚安', ' · Sleepy') : isPlaying ? L(' · 听歌中', ' · Vibing') : ''}
      </span>
    </button>
  );

  // Strip variant for roaming tabs (Sites / Probe / Visitors)
  if (variant === 'strip') {
    return (
      <div ref={containerRef} className="card pet-roam-strip" aria-label={L('跨页小宠物与播放状态', 'Roaming pet & playback status')}>
        {showPet && renderGardenScene()}
        {showPlayer && currentTrack && (
          <div className="pet-roam-player">
            <div className={`pet-vinyl-disc sm ${isPlaying ? 'spinning' : ''}`} aria-hidden="true">
              <span className="pet-vinyl-core" />
            </div>
            <div className="pet-roam-track">
              <div className="pet-roam-title">{currentTrack.title}</div>
              <RoamTrackSub
                performer={currentTrack.performer}
                duration={trackDuration}
                isLoading={isLoading}
                isPlaying={isPlaying}
                player={player}
              />
            </div>
            <div className="pet-roam-controls">
              <button
                type="button"
                className="icon-btn accent"
                aria-label={isPlaying ? L('暂停', 'Pause') : L('播放', 'Play')}
                onClick={() => player.toggleTrack(currentTrack)}
              >
                {isLoading ? (
                  <RefreshCw size={14} className="spin" />
                ) : isPlaying ? (
                  <Pause size={14} />
                ) : (
                  <Play size={14} style={{ marginLeft: 1 }} />
                )}
              </button>
              {playableCount > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={L('下一首', 'Next track')}
                  onClick={player.nextTrack}
                >
                  <SkipForward size={14} />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full variant (TicketTab bottom-left companion card: Mini Turntable + optional Pet Garden)
  return (
    <div
      ref={containerRef}
      className="card pet-turntable-card"
      aria-label={
        showPlayer
          ? showPet
            ? L('迷你黑胶留声机与小宠物窝', 'Mini vinyl turntable & pixel pet')
            : L('迷你黑胶留声机', 'Mini vinyl turntable')
          : L('像素小宠物花园', 'Pixel pet garden')
      }
    >
      <div className={`pet-turntable-body ${showPlayer && showPet ? 'is-combo' : 'is-single'}`}>
        {showPlayer && currentTrack && (
          <div className="turntable-pane">
            <div className="turntable-top">
              <button
                type="button"
                className={`pet-vinyl-disc ${isPlaying ? 'spinning' : ''}`}
                onClick={() => player.toggleTrack(currentTrack)}
                aria-label={isPlaying ? L('暂停播放', 'Pause') : L('点击试听', 'Preview track')}
                title={isPlaying ? L('点击暂停', 'Click to pause') : L('点击站内试听', 'Click to preview')}
              >
                <span className="pet-vinyl-groove" />
                <span className="pet-vinyl-core" />
              </button>

              <div className="turntable-meta">
                <div className="turntable-title">{currentTrack.title}</div>
                <TurntableClockMeta
                  performer={currentTrack.performer}
                  duration={trackDuration}
                  player={player}
                />
              </div>
            </div>

            {/* Clickable thin seek bar (1Hz isolated subscription) */}
            <TurntableProgressBar duration={trackDuration} player={player} />

            <div className="turntable-controls">
              <div className="turntable-transport">
                {playableCount > 1 && (
                  <button
                    type="button"
                    className="turntable-btn"
                    aria-label={L('上一首', 'Previous track')}
                    onClick={player.prevTrack}
                  >
                    <SkipBack size={13} />
                  </button>
                )}
                <button
                  type="button"
                  className="turntable-btn primary"
                  aria-label={isPlaying ? L('暂停', 'Pause') : L('站内试听', 'Preview')}
                  onClick={() => player.toggleTrack(currentTrack)}
                >
                  {isLoading ? (
                    <RefreshCw size={13} className="spin" />
                  ) : isPlaying ? (
                    <Pause size={13} />
                  ) : (
                    <Play size={13} style={{ marginLeft: 1 }} />
                  )}
                  <span>{isLoading ? L('缓冲', 'Loading') : isPlaying ? L('暂停', 'Pause') : L('试听', 'Play')}</span>
                </button>
                {playableCount > 1 && (
                  <button
                    type="button"
                    className="turntable-btn"
                    aria-label={L('下一首', 'Next track')}
                    onClick={player.nextTrack}
                  >
                    <SkipForward size={13} />
                  </button>
                )}
              </div>

              {onSendTrackDm && (
                <button
                  type="button"
                  className="turntable-dm-btn"
                  title={L(
                    '发到机器人私聊（支持锁屏与原音质后台播放）',
                    'Send to Bot DM (lossless & background playback)'
                  )}
                  disabled={isSendingDm}
                  onClick={() => onSendTrackDm(currentTrack)}
                >
                  {isSendingDm ? <RefreshCw size={12} className="spin" /> : <Send size={12} />}
                  <span>{L('私聊听', 'DM')}</span>
                </button>
              )}
            </div>

            {player.status === 'error' && player.errorMessage && (
              <div className="turntable-err-hint">
                <span>{player.errorMessage}</span>
                {onSendTrackDm && (player.errorTrack || currentTrack) && (
                  <button
                    type="button"
                    className="turntable-err-action"
                    disabled={Boolean(sendingTrackId)}
                    onClick={() => onSendTrackDm(player.errorTrack || currentTrack)}
                  >
                    {L('发私聊听', 'Send to DM')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {showPet && renderGardenScene()}
      </div>
    </div>
  );
}

export default React.memo(PetTurntableCard);
