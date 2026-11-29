import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getTelegramWebApp, haptic } from './telegram.js';

const STALL_TIMEOUT_MS = 10000;
const PROBE_CACHE_KEY = 'rose_music_probe_v1';
const PROBE_CACHE_TTL_MS = 30 * 60 * 1000;

function readProbeCache() {
  try {
    const raw = sessionStorage.getItem(PROBE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const out = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (entry && typeof entry === 'object' && now - Number(entry.at || 0) < PROBE_CACHE_TTL_MS) {
        out[id] = entry;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeProbeCacheEntry(trackId, entry) {
  try {
    const current = readProbeCache();
    current[trackId] = { ...entry, at: Date.now() };
    sessionStorage.setItem(PROBE_CACHE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/**
 * Leaf hook that subscribes ONLY the tiny progress bar / clock readout to 1Hz audio progress.
 * Keeps <App />, <DayNightSlider />, <TicketTab /> and <VisitorsTab /> at 0 re-renders while playing!
 */
export function usePlayerTime(player) {
  const [sec, setSec] = useState(() => (player?.getCurrentTime ? player.getCurrentTime() : 0));

  useEffect(() => {
    if (!player?.subscribeTime) {
      setSec(0);
      return undefined;
    }
    setSec(player.getCurrentTime());
    return player.subscribeTime((next) => setSec(next));
  }, [player]);

  return sec;
}

/**
 * Persistent in-Mini-App HTML5 <audio> player shared across tabs.
 * - Zero root re-renders during playback: `currentTime` lives in a 1Hz pub/sub ref instead of React state.
 * - Lightweight session-cached HEAD capability probe detects >20MB Telegram files (413) or unsupported
 *   codecs before the user taps Play, cleanly routing them to Bot DM (`私聊听`) and skipping them in auto-next.
 * - Starts playback synchronously inside click handlers so iOS WKWebView allows audio.play().
 */
export function useMusicPlayer(tracks = [], { enabled = true, lang = 'zh', onToast, onFallbackDm } = {}) {
  const audioRef = useRef(null);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const langRef = useRef(lang);
  langRef.current = lang;
  const msgL = (zh, en) => (langRef.current === 'en' ? en : zh);

  const currentIdRef = useRef('');
  const attemptSeqRef = useRef(0);
  const errorReportedSeqRef = useRef(0);
  const hasPlayedThisAttemptRef = useRef(false);
  const stallTimerRef = useRef(null);

  // Isolated 1Hz time pub/sub (never triggers App re-render!)
  const currentTimeRef = useRef(0);
  const lastEmittedIntSecRef = useRef(-1);
  const timeListenersRef = useRef(new Set());

  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const onFallbackDmRef = useRef(onFallbackDm);
  onFallbackDmRef.current = onFallbackDm;

  const [currentTrackId, setCurrentTrackId] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | playing | paused | error
  const [duration, setDuration] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorTrack, setErrorTrack] = useState(null);
  // Map of trackId -> { ok: boolean, url?: string, reason?: 'too_large' | 'unsupported' }
  const [probeMap, setProbeMap] = useState(() => readProbeCache());

  const emitTime = useCallback((rawSec, { force = false } = {}) => {
    const clean = Number.isFinite(rawSec) && rawSec >= 0 ? rawSec : 0;
    currentTimeRef.current = clean;
    const intSec = Math.floor(clean);
    if (!force && intSec === lastEmittedIntSecRef.current) return;
    lastEmittedIntSecRef.current = intSec;
    timeListenersRef.current.forEach((fn) => {
      try {
        fn(clean);
      } catch {
        // Ignore subscriber errors
      }
    });
  }, []);

  const getCurrentTime = useCallback(() => currentTimeRef.current, []);

  const subscribeTime = useCallback((fn) => {
    timeListenersRef.current.add(fn);
    return () => {
      timeListenersRef.current.delete(fn);
    };
  }, []);

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const ensureAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    if (typeof Audio === 'undefined') return null;
    const audio = new Audio();
    audio.preload = 'none';
    audio.playsInline = true;
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audioRef.current = audio;
    return audio;
  }, []);

  const markTrackDmOnly = useCallback((track, reason = 'unsupported') => {
    const trackId = typeof track === 'string' ? track : track?.id;
    const streamUrl = typeof track === 'object' ? String(track?.streamUrl || '') : '';
    if (!trackId) return;
    const entry = { ok: false, reason, ...(streamUrl ? { url: streamUrl } : {}) };
    writeProbeCacheEntry(trackId, entry);
    setProbeMap((prev) => {
      if (prev[trackId]?.ok === false && prev[trackId]?.reason === reason && prev[trackId]?.url === entry.url) {
        return prev;
      }
      return { ...prev, [trackId]: entry };
    });
  }, []);

  const dmOnlyMap = useMemo(() => {
    const out = {};
    for (const t of tracks) {
      if (!t?.id) continue;
      if (!t.streamUrl) {
        out[t.id] = 'unavailable';
      } else {
        const entry = probeMap[t.id];
        const urlMatches = !entry?.url || entry.url === t.streamUrl;
        if (entry?.ok === false && urlMatches) {
          out[t.id] = entry.reason || 'unsupported';
        }
      }
    }
    return out;
  }, [tracks, probeMap]);

  const playableTracks = useMemo(
    () => tracks.filter((t) => t?.id && t.streamUrl && !dmOnlyMap[t.id]),
    [tracks, dmOnlyMap]
  );

  const playableTracksRef = useRef(playableTracks);
  playableTracksRef.current = playableTracks;
  const probeMapRef = useRef(probeMap);
  probeMapRef.current = probeMap;

  // Lightweight session-cached HEAD capability probe (runs only when turntable is enabled)
  useEffect(() => {
    if (!enabled || !tracks.length || typeof fetch === 'undefined') return undefined;
    const unprobed = tracks.filter((t) => {
      if (!t?.id || !t.streamUrl) return false;
      const existing = probeMapRef.current[t.id];
      return !existing || (existing.url && existing.url !== t.streamUrl);
    });
    if (unprobed.length === 0) return undefined;

    const ac = new AbortController();
    let cancelled = false;
    const tester = typeof Audio !== 'undefined' ? new Audio() : null;

    (async () => {
      // Run gently (sequentially) so we never burst network or CPU on launch
      for (const track of unprobed) {
        if (cancelled) break;
        try {
          const res = await fetch(track.streamUrl, { method: 'HEAD', signal: ac.signal });
          if (cancelled) break;
          let entry = null;
          if (res.status === 413) {
            entry = { ok: false, reason: 'too_large', url: track.streamUrl };
          } else if (res.status === 415) {
            entry = { ok: false, reason: 'unsupported', url: track.streamUrl };
          } else if (res.ok) {
            const ct = String(res.headers.get('Content-Type') || '').trim().toLowerCase();
            // Check native HTML5 <audio> codec support on this exact WebView/OS
            const baseMime = ct.split(';')[0].trim();
            const supported =
              !tester ||
              !baseMime.startsWith('audio/') ||
              tester.canPlayType(ct) !== '' ||
              tester.canPlayType(baseMime) !== '';
            entry = supported
              ? { ok: true, mime: baseMime, url: track.streamUrl }
              : { ok: false, reason: 'unsupported', url: track.streamUrl };
          }
          // Transient errors (403 expired token, 429, 5xx) are NOT cached as permanent DM-only
          if (entry) {
            writeProbeCacheEntry(track.id, entry);
            setProbeMap((prev) => ({ ...prev, [track.id]: entry }));
          }
        } catch (err) {
          if (err?.name === 'AbortError' || cancelled) break;
          // Network hiccup: don't permanently blacklist; leave user able to retry
        }
      }
    })();

    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [enabled, tracks]);

  const reportAttemptError = useCallback(
    (attemptSeq, message, { markDmReason = '' } = {}) => {
      if (attemptSeq !== attemptSeqRef.current) return;
      if (errorReportedSeqRef.current === attemptSeq) return;
      errorReportedSeqRef.current = attemptSeq;
      clearStallTimer();
      const failedTrack =
        tracksRef.current.find((t) => t.id === currentIdRef.current) || null;
      if (markDmReason && failedTrack) {
        markTrackDmOnly(failedTrack, markDmReason);
      }
      setStatus('error');
      setErrorTrack(failedTrack);
      setErrorMessage(message);
      onToastRef.current?.(message);
    },
    [clearStallTimer, markTrackDmOnly]
  );

  // Synchronously starts or resumes playback inside a user gesture
  const startTrackSync = useCallback(
    (track) => {
      if (!enabledRef.current || !track?.id) return;
      const attemptSeq = ++attemptSeqRef.current;
      hasPlayedThisAttemptRef.current = false;

      if (!track.streamUrl) {
        const msg = msgL(
          '当前曲目暂不支持站内试听，点「私聊听」收听原音质',
          'In-app preview unavailable — tap "Send to DM" for original audio'
        );
        setCurrentTrackId(track.id);
        currentIdRef.current = track.id;
        reportAttemptError(attemptSeq, msg, { markDmReason: 'unavailable' });
        return;
      }

      const audio = ensureAudio();
      if (!audio) return;

      clearStallTimer();
      setErrorMessage('');
      setErrorTrack(null);

      const prevTrackId = audio.getAttribute('data-track-id') || '';
      const prevStreamUrl = audio.getAttribute('data-stream-url') || '';
      const canResumeExisting =
        currentIdRef.current === track.id &&
        prevTrackId === track.id &&
        prevStreamUrl === track.streamUrl &&
        !audio.error &&
        audio.readyState > 0;

      currentIdRef.current = track.id;
      setCurrentTrackId(track.id);

      if (!canResumeExisting) {
        emitTime(0, { force: true });
        setDuration(Number(track.duration) || 0);
        audio.setAttribute('data-track-id', track.id);
        audio.setAttribute('data-stream-url', track.streamUrl);
        audio.src = track.streamUrl;
        try {
          audio.load();
        } catch {
          // Ignore load errors in synthetic environments
        }
      }

      setStatus('loading');
      stallTimerRef.current = setTimeout(() => {
        if (attemptSeq !== attemptSeqRef.current) return;
        const el = audioRef.current;
        if (!hasPlayedThisAttemptRef.current && (!el || el.readyState < 3)) {
          try {
            el?.pause?.();
          } catch {
            // Ignore pause errors
          }
          reportAttemptError(
            attemptSeq,
            msgL(
              '音频缓冲超时（可能超过 20MB），点「私聊听」收听原音质',
              'Buffering timed out (file may exceed 20MB) — tap "Send to DM" for original audio'
            )
          );
        }
      }, STALL_TIMEOUT_MS);

      try {
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch((err) => {
            if (attemptSeq !== attemptSeqRef.current) return;
            if (err?.name === 'AbortError') return;
            const isUnsupported = err?.name === 'NotSupportedError';
            reportAttemptError(
              attemptSeq,
              isUnsupported
                ? msgL(
                    '该曲目超 20MB 或为无损格式，已切换为「私聊听」收听原音质',
                    'Track exceeds 20MB or uses lossless format — switched to "Send to DM"'
                  )
                : msgL(
                    '站内试听加载失败，点「私聊听」可收听原音质',
                    'In-app preview failed — tap "Send to DM" for original audio'
                  ),
              { markDmReason: isUnsupported ? 'unsupported' : '' }
            );
          });
        }
      } catch {
        reportAttemptError(
          attemptSeq,
          msgL('站内试听失败，点「私聊听」可收听原音质', 'In-app preview failed — tap "Send to DM" for original audio')
        );
      }
    },
    [clearStallTimer, emitTime, ensureAudio, reportAttemptError]
  );

  const pause = useCallback(() => {
    clearStallTimer();
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    setStatus((cur) => (cur === 'playing' || cur === 'loading' ? 'paused' : cur));
  }, [clearStallTimer]);

  const toggleTrack = useCallback(
    (track) => {
      const list = playableTracksRef.current;
      const target =
        track || list.find((t) => t.id === currentIdRef.current) || list[0];
      if (!target) return;
      haptic('light');
      if (currentIdRef.current === target.id && (status === 'playing' || status === 'loading')) {
        pause();
        return;
      }
      startTrackSync(target);
    },
    [pause, startTrackSync, status]
  );

  const selectTrack = useCallback(
    (track) => {
      if (!track?.id) return;
      haptic('light');
      if (currentIdRef.current === track.id) {
        if (status === 'playing' || status === 'loading') pause();
        else startTrackSync(track);
        return;
      }
      startTrackSync(track);
    },
    [pause, startTrackSync, status]
  );

  const stepTrack = useCallback(
    (delta) => {
      const list = playableTracksRef.current;
      if (!Array.isArray(list) || list.length === 0) return;
      haptic('light');
      const idx = list.findIndex((t) => t.id === currentIdRef.current);
      const nextIdx = idx < 0 ? 0 : (idx + delta + list.length) % list.length;
      startTrackSync(list[nextIdx]);
    },
    [startTrackSync]
  );

  const seekToRatio = useCallback(
    (ratio) => {
      const audio = audioRef.current;
      if (!audio) return;
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      if (!total || total <= 0) return;
      const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
      const nextSec = clamped * total;
      try {
        audio.currentTime = nextSec;
        emitTime(nextSec, { force: true });
      } catch {
        // Ignore seek before metadata ready
      }
    },
    [duration, emitTime]
  );

  // Stop & release audio when turntable is disabled or playlist empties; auto-select first playable track
  useEffect(() => {
    if (!enabled || !playableTracks.length) {
      attemptSeqRef.current += 1;
      clearStallTimer();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.removeAttribute('data-track-id');
        audioRef.current.removeAttribute('data-stream-url');
        try {
          audioRef.current.load();
        } catch {
          // Ignore abort-load errors
        }
      }
      currentIdRef.current = '';
      setCurrentTrackId('');
      setStatus('idle');
      emitTime(0, { force: true });
      setDuration(0);
      setErrorMessage('');
      setErrorTrack(null);
      return;
    }

    if (!currentIdRef.current || !playableTracks.some((t) => t.id === currentIdRef.current)) {
      const wasPlaying = audioRef.current && !audioRef.current.paused;
      if (wasPlaying) {
        audioRef.current.pause();
      }
      const first = playableTracks[0];
      currentIdRef.current = first.id;
      setCurrentTrackId(first.id);
      setStatus((cur) => (cur === 'error' ? 'error' : 'idle'));
      emitTime(0, { force: true });
      setDuration(Number(first.duration) || 0);
    }
  }, [enabled, playableTracks, clearStallTimer, emitTime]);

  // Attach native <audio> events & Telegram visibility lifecycle only when enabled
  useEffect(() => {
    if (!enabled) return undefined;
    const audio = ensureAudio();
    if (!audio) return undefined;

    const onPlaying = () => {
      hasPlayedThisAttemptRef.current = true;
      clearStallTimer();
      setErrorMessage('');
      setErrorTrack(null);
      setStatus('playing');
    };
    const onPause = () => {
      clearStallTimer();
      setStatus((cur) => (cur === 'error' || cur === 'idle' ? cur : 'paused'));
    };
    const onWaiting = () => {
      setStatus((cur) => (cur === 'playing' ? 'loading' : cur));
    };
    const onTimeUpdate = () => {
      emitTime(audio.currentTime);
    };
    const onLoadedMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onEnded = () => {
      clearStallTimer();
      const list = playableTracksRef.current;
      if (list.length > 1) {
        const idx = list.findIndex((t) => t.id === currentIdRef.current);
        const nextIdx = idx >= 0 ? (idx + 1) % list.length : 0;
        const nextTrack = list[nextIdx];
        if (nextTrack?.streamUrl) {
          startTrackSync(nextTrack);
          return;
        }
      }
      setStatus('paused');
      emitTime(0, { force: true });
    };
    const onError = () => {
      if (!audio.getAttribute('src')) return;
      // Only permanently mark DM-only for MEDIA_ERR_SRC_NOT_SUPPORTED (4); keep network/transient errors retryable
      const isSrcNotSupported = Number(audio.error?.code) === 4;
      reportAttemptError(
        attemptSeqRef.current,
        isSrcNotSupported
          ? msgL(
              '该曲目超 20MB 或格式受限，已自动转为「私聊听」收听原音质',
              'Track exceeds 20MB or format is unsupported — switched to "Send to DM"'
            )
          : msgL(
              '音频网络加载异常，可重试或点「私聊听」收听原音质',
              'Audio network error — retry or tap "Send to DM" for original audio'
            ),
        { markDmReason: isSrcNotSupported ? 'unsupported' : '' }
      );
    };

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('durationchange', onLoadedMeta);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    const onBackground = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden' &&
        audioRef.current &&
        !audioRef.current.paused
      ) {
        audioRef.current.pause();
      }
    };
    const onTgDeactivated = () => {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };
    const tg = getTelegramWebApp();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onBackground);
    tg?.onEvent?.('deactivated', onTgDeactivated);

    return () => {
      clearStallTimer();
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('durationchange', onLoadedMeta);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onBackground);
      tg?.offEvent?.('deactivated', onTgDeactivated);
    };
  }, [enabled, clearStallTimer, emitTime, ensureAudio, reportAttemptError, startTrackSync]);

  // Clean up audio on unmount
  useEffect(
    () => () => {
      clearStallTimer();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        try {
          audioRef.current.load();
        } catch {
          // Ignore
        }
      }
    },
    [clearStallTimer]
  );

  const currentTrack = useMemo(
    () => playableTracks.find((t) => t.id === currentTrackId) || playableTracks[0] || null,
    [playableTracks, currentTrackId]
  );

  const nextTrack = useCallback(() => stepTrack(1), [stepTrack]);
  const prevTrack = useCallback(() => stepTrack(-1), [stepTrack]);
  const triggerFallbackDm = useCallback(
    (track) => onFallbackDmRef.current?.(track || currentTrack),
    [currentTrack]
  );

  return useMemo(
    () => ({
      enabled,
      tracks,
      playableTracks,
      dmOnlyMap,
      currentTrack,
      currentTrackId: currentTrack?.id || '',
      status,
      isPlaying: status === 'playing',
      isLoading: status === 'loading',
      duration: duration || Number(currentTrack?.duration) || 0,
      errorMessage,
      errorTrack,
      getCurrentTime,
      subscribeTime,
      toggleTrack,
      selectTrack,
      pause,
      nextTrack,
      prevTrack,
      seekToRatio,
      triggerFallbackDm,
    }),
    [
      enabled,
      tracks,
      playableTracks,
      dmOnlyMap,
      currentTrack,
      status,
      duration,
      errorMessage,
      errorTrack,
      getCurrentTime,
      subscribeTime,
      toggleTrack,
      selectTrack,
      pause,
      nextTrack,
      prevTrack,
      seekToRatio,
      triggerFallbackDm,
    ]
  );
}
