import React, { useId } from 'react';

/**
 * Bespoke Zero-Power Vector Enamel Achievement Medallions (8 unique silhouettes & motifs).
 * Automatically adapts to all 5 theme palettes (rose / ocean / matcha / lavender / mono) and
 * light / dusk / dark daylight stages via CSS custom properties, with crisp engraved line-art
 * when locked (zero muddy grayscale filter) and luminous dimensional enamel when unlocked.
 */
function AchievementBadgeIcon({ id, unlocked = false, size = 42 }) {
  const uid = useId().replace(/:/g, '');
  const fillGradId = `bm-fill-${uid}`;
  const sheenGradId = `bm-sheen-${uid}`;
  const rimGradId = `bm-rim-${uid}`;

  const fg = unlocked ? 'var(--on-accent, #ffffff)' : 'var(--text-muted)';
  const fgSoft = unlocked ? 'var(--on-accent, #ffffff)' : 'var(--text-muted)';
  const fillBody = unlocked ? `url(#${fillGradId})` : 'var(--bg-elevated)';
  const rimStroke = unlocked ? `url(#${rimGradId})` : 'var(--border)';
  const innerRingStroke = unlocked ? 'rgba(255,255,255,0.42)' : 'var(--border)';

  const renderShape = () => {
    switch (id) {
      case 'first_checkin':
        // Scalloped Blossom Seal + 5-petal sculpted rose bloom
        return (
          <>
            <path
              d="M24 3.5 C27.2 3.5 29.4 5.5 31.8 6.4 C34.2 7.3 37.1 7.1 39.2 9.2 C41.3 11.3 41.1 14.2 42 16.6 C42.9 19 44.5 21.2 44.5 24 C44.5 26.8 42.9 29 42 31.4 C41.1 33.8 41.3 36.7 39.2 38.8 C37.1 40.9 34.2 40.7 31.8 41.6 C29.4 42.5 27.2 44.5 24 44.5 C20.8 44.5 18.6 42.5 16.2 41.6 C13.8 40.7 10.9 40.9 8.8 38.8 C6.7 36.7 6.9 33.8 6 31.4 C5.1 29 3.5 26.8 3.5 24 C3.5 21.2 5.1 19 6 16.6 C6.9 14.2 6.7 11.3 8.8 9.2 C10.9 7.1 13.8 7.3 16.2 6.4 C18.6 5.5 20.8 3.5 24 3.5 Z"
              fill={fillBody}
              stroke={rimStroke}
              strokeWidth="1.5"
            />
            {unlocked && (
              <circle cx="24" cy="24" r="17.2" fill={`url(#${sheenGradId})`} stroke={innerRingStroke} strokeWidth="0.9" />
            )}
            {!unlocked && (
              <circle cx="24" cy="24" r="16.5" fill="none" stroke={innerRingStroke} strokeWidth="0.9" strokeDasharray="2 2.2" />
            )}
            {/* 5-petal porcelain blossom */}
            <g
              fill={unlocked ? fg : 'none'}
              fillOpacity={unlocked ? 0.94 : 0}
              stroke={fg}
              strokeWidth={unlocked ? 0.8 : 1.5}
              strokeLinejoin="round"
            >
              <path d="M24 12.2 C26.6 14.6 27 18.4 24 21.6 C21 18.4 21.4 14.6 24 12.2 Z" />
              <path d="M35.2 20.3 C33.5 23.5 30 25 26.1 23.3 C28.2 19.6 31.9 18.8 35.2 20.3 Z" />
              <path d="M30.9 33.4 C27.4 32.8 24.9 30 25.3 25.7 C29.3 26.5 31.3 29.7 30.9 33.4 Z" />
              <path d="M17.1 33.4 C16.7 29.7 18.7 26.5 22.7 25.7 C23.1 30 20.6 32.8 17.1 33.4 Z" />
              <path d="M12.8 20.3 C16.1 18.8 19.8 19.6 21.9 23.3 C18 25 14.5 23.5 12.8 20.3 Z" />
            </g>
            <circle cx="24" cy="24" r="2.7" fill={unlocked ? 'var(--accent)' : 'none'} stroke={fg} strokeWidth="1.4" />
            {unlocked && (
              <path d="M35.2 11.4 L36 13.4 L38 14.2 L36 15 L35.2 17 L34.4 15 L32.4 14.2 L34.4 13.4 Z" fill={fg} opacity="0.9" />
            )}
          </>
        );

      case 'streak_3':
        // Faceted Diamond Shield Crest + Twin-layer Sculpted Flame + 3 Day Pips
        return (
          <>
            <path
              d="M24 3.6 L40.4 12.4 C41.6 13 42.4 14.3 42.4 15.7 V25.8 C42.4 34.4 35.2 40.9 25.2 44.1 C24.4 44.4 23.6 44.4 22.8 44.1 C12.8 40.9 5.6 34.4 5.6 25.8 V15.7 C5.6 14.3 6.4 13 7.6 12.4 L24 3.6 Z"
              fill={fillBody}
              stroke={rimStroke}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M24 7.3 L37.6 14.6 C38.3 15 38.8 15.8 38.8 16.6 V25.6 C38.8 32.4 33 37.6 24 40.6 C15 37.6 9.2 32.4 9.2 25.6 V16.6 C9.2 15.8 9.7 15 10.4 14.6 L24 7.3 Z"
              fill={unlocked ? `url(#${sheenGradId})` : 'none'}
              stroke={innerRingStroke}
              strokeWidth="0.9"
            />
            {/* Sculpted flame */}
            <path
              d="M24.6 12.5 C25 16.4 21.5 18.2 21.5 21.6 C21.5 22.8 22.2 23.8 23.2 24.3 C22.9 22.3 24.4 20.6 26.2 19.6 C26.7 21.8 29.8 23.6 29.8 27.2 C29.8 30.8 27.2 33.4 24 33.4 C20.4 33.4 17.8 30.7 17.8 26.8 C17.8 21.6 21.9 18 24.6 12.5 Z"
              fill={unlocked ? fg : 'none'}
              fillOpacity={unlocked ? 0.94 : 0}
              stroke={fg}
              strokeWidth={unlocked ? 0.7 : 1.6}
              strokeLinejoin="round"
            />
            {unlocked && (
              <path
                d="M24 24.8 C25.6 26.1 26.5 27.6 26.5 29.1 C26.5 30.6 25.4 31.8 24 31.8 C22.6 31.8 21.5 30.6 21.5 29.1 C21.5 27.6 22.5 26.2 24 24.8 Z"
                fill="var(--accent)"
                opacity="0.72"
              />
            )}
            {/* 3 consecutive-day jewel pips */}
            <circle cx="19.2" cy="36.2" r="1.25" fill={fgSoft} opacity={unlocked ? 0.9 : 0.65} />
            <circle cx="24" cy="37.4" r="1.45" fill={fgSoft} opacity={unlocked ? 0.98 : 0.65} />
            <circle cx="28.8" cy="36.2" r="1.25" fill={fgSoft} opacity={unlocked ? 0.9 : 0.65} />
          </>
        );

      case 'streak_7':
        // Celestial Compass Coin + 4-point Polaris Star + Orbital Halo
        return (
          <>
            <circle cx="24" cy="24" r="20.4" fill={fillBody} stroke={rimStroke} strokeWidth="1.5" />
            <circle
              cx="24"
              cy="24"
              r="16.8"
              fill={unlocked ? `url(#${sheenGradId})` : 'none'}
              stroke={innerRingStroke}
              strokeWidth="0.95"
              strokeDasharray={unlocked ? undefined : '2.2 2.2'}
            />
            {/* Orbital arc */}
            <path
              d="M12.6 31.2 C10.4 26.6 12.4 19.6 18.6 15.2 C24.8 10.8 32 10.6 35.4 14.4"
              fill="none"
              stroke={fg}
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity={unlocked ? 0.65 : 0.55}
            />
            {/* 4-point faceted Polaris star */}
            <path
              d="M24 11.4 L26.9 21.1 L36.6 24 L26.9 26.9 L24 36.6 L21.1 26.9 L11.4 24 L21.1 21.1 Z"
              fill={unlocked ? fg : 'none'}
              fillOpacity={unlocked ? 0.96 : 0}
              stroke={fg}
              strokeWidth={unlocked ? 0.6 : 1.55}
              strokeLinejoin="round"
            />
            <circle cx="24" cy="24" r="2.1" fill={unlocked ? 'var(--accent)' : fg} opacity={unlocked ? 0.8 : 0.7} />
            {/* Companion star sparks */}
            <path d="M33.6 13.2 L34.3 15 L36.1 15.7 L34.3 16.4 L33.6 18.2 L32.9 16.4 L31.1 15.7 L32.9 15 Z" fill={fg} opacity={unlocked ? 0.92 : 0.65} />
            <circle cx="15.2" cy="31.8" r="1.4" fill={fg} opacity={unlocked ? 0.85 : 0.6} />
          </>
        );

      case 'streak_30':
        // Astronomical Night Medallion + Sculpted Crescent Moon & Constellation
        return (
          <>
            <circle cx="24" cy="24" r="20.4" fill={fillBody} stroke={rimStroke} strokeWidth="1.5" />
            <circle
              cx="24"
              cy="24"
              r="16.8"
              fill={unlocked ? `url(#${sheenGradId})` : 'none'}
              stroke={innerRingStroke}
              strokeWidth="0.95"
            />
            {/* Subtle full-moon halo ring */}
            <circle
              cx="24.5"
              cy="24"
              r="11.2"
              fill="none"
              stroke={fg}
              strokeWidth="0.9"
              strokeDasharray="1.6 2.4"
              opacity={unlocked ? 0.52 : 0.45}
            />
            {/* Sculpted crescent moon */}
            <path
              d="M27.6 13.2 C21.4 13.7 16.8 18.8 17.2 25 C17.6 30.8 22.6 35.1 28.4 34.7 C30.4 34.6 32.3 33.9 33.8 32.8 C28.8 32.7 24.6 28.9 24.2 23.8 C23.8 19.3 25.3 15.7 27.6 13.2 Z"
              fill={unlocked ? fg : 'none'}
              fillOpacity={unlocked ? 0.96 : 0}
              stroke={fg}
              strokeWidth={unlocked ? 0.6 : 1.6}
              strokeLinejoin="round"
            />
            {/* Constellation star */}
            <path d="M31.6 17.4 L32.5 19.8 L34.9 20.7 L32.5 21.6 L31.6 24 L30.7 21.6 L28.3 20.7 L30.7 19.8 Z" fill={fg} opacity={unlocked ? 0.96 : 0.72} />
            <circle cx="28.6" cy="26.4" r="1.15" fill={fg} opacity={unlocked ? 0.85 : 0.6} />
            <circle cx="15.2" cy="18.2" r="1.1" fill={fg} opacity={unlocked ? 0.75 : 0.55} />
          </>
        );

      case 'points_500':
        // Beveled Octagon Collector Seal + Multifaceted Brilliant Gem
        return (
          <>
            <polygon
              points="16.2,4.4 31.8,4.4 43.6,16.2 43.6,31.8 31.8,43.6 16.2,43.6 4.4,31.8 4.4,16.2"
              fill={fillBody}
              stroke={rimStroke}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <polygon
              points="17.8,7.9 30.2,7.9 40.1,17.8 40.1,30.2 30.2,40.1 17.8,40.1 7.9,30.2 7.9,17.8"
              fill={unlocked ? `url(#${sheenGradId})` : 'none'}
              stroke={innerRingStroke}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            {/* Brilliant-cut crystal gem */}
            <polygon
              points="17.4,16.4 30.6,16.4 35.6,22.4 24,35.4 12.4,22.4"
              fill={unlocked ? fg : 'none'}
              fillOpacity={unlocked ? 0.94 : 0}
              stroke={fg}
              strokeWidth={unlocked ? 0.7 : 1.55}
              strokeLinejoin="round"
            />
            {/* Internal gem facet lines */}
            <path
              d="M12.4 22.4 H35.6 M17.4 16.4 L19.6 22.4 L24 35.4 L28.4 22.4 L30.6 16.4"
              fill="none"
              stroke={unlocked ? 'var(--accent)' : fg}
              strokeWidth="1.15"
              strokeLinejoin="round"
              opacity={unlocked ? 0.65 : 0.75}
            />
            {unlocked && (
              <polygon points="19.6,22.4 24,16.4 28.4,22.4" fill="#fff" opacity="0.45" />
            )}
          </>
        );

      case 'points_2000':
        // Royal Heraldic Medallion + 3-Spire Pearl Crown + Laurel Base
        return (
          <>
            <path
              d="M24 3.4 L39.8 9.8 C41.3 10.4 42.3 11.9 42.3 13.5 V25.2 C42.3 34.4 34.8 41.4 24 44.6 C13.2 41.4 5.7 34.4 5.7 25.2 V13.5 C5.7 11.9 6.7 10.4 8.2 9.8 L24 3.4 Z"
              fill={fillBody}
              stroke={rimStroke}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M24 7.2 L36.9 12.4 C37.9 12.8 38.6 13.8 38.6 14.9 V25 C38.6 32.3 32.5 38 24 40.8 C15.5 38 9.4 32.3 9.4 25 V14.9 C9.4 13.8 10.1 12.8 11.1 12.4 L24 7.2 Z"
              fill={unlocked ? `url(#${sheenGradId})` : 'none'}
              stroke={innerRingStroke}
              strokeWidth="0.9"
            />
            {/* Royal 3-spire crown */}
            <path
              d="M14.2 30.8 L16.2 19.6 L21.4 24.4 L24 16.8 L26.6 24.4 L31.8 19.6 L33.8 30.8 Z"
              fill={unlocked ? fg : 'none'}
              fillOpacity={unlocked ? 0.95 : 0}
              stroke={fg}
              strokeWidth={unlocked ? 0.7 : 1.55}
              strokeLinejoin="round"
            />
            <rect
              x="14.6"
              y="32.2"
              width="18.8"
              height="2.8"
              rx="1.4"
              fill={unlocked ? fg : 'none'}
              stroke={fg}
              strokeWidth={unlocked ? 0.5 : 1.3}
            />
            <circle cx="24" cy="14.4" r="1.8" fill={fg} />
            <circle cx="15.6" cy="17.6" r="1.45" fill={fg} />
            <circle cx="32.4" cy="17.6" r="1.45" fill={fg} />
            {unlocked && <polygon points="24,24.4 26,27.2 24,29.6 22,27.2" fill="var(--accent)" opacity="0.78" />}
          </>
        );

      case 'early_bird':
        // Arched Sunrise Seal + Dawn Sun + Radiating Beams + Calm Waves
        return (
          <>
            <path
              d="M24 4.2 C34.8 4.2 42.6 12 42.6 22.8 V35.2 C42.6 39.6 39 43.2 34.6 43.2 H13.4 C9 43.2 5.4 39.6 5.4 35.2 V22.8 C5.4 12 13.2 4.2 24 4.2 Z"
              fill={fillBody}
              stroke={rimStroke}
              strokeWidth="1.5"
            />
            <path
              d="M24 7.8 C32.8 7.8 39 14 39 22.8 V34.8 C39 37.4 36.9 39.5 34.3 39.5 H13.7 C11.1 39.5 9 37.4 9 34.8 V22.8 C9 14 15.2 7.8 24 7.8 Z"
              fill={unlocked ? `url(#${sheenGradId})` : 'none'}
              stroke={innerRingStroke}
              strokeWidth="0.9"
            />
            {/* Rising sun dome */}
            <path
              d="M16.4 29 A7.6 7.6 0 0 1 31.6 29 Z"
              fill={unlocked ? fg : 'none'}
              fillOpacity={unlocked ? 0.95 : 0}
              stroke={fg}
              strokeWidth={unlocked ? 0.6 : 1.55}
              strokeLinejoin="round"
            />
            {/* 5 symmetrical dawn rays */}
            <g stroke={fg} strokeWidth="1.6" strokeLinecap="round">
              <line x1="24" y1="13" x2="24" y2="17.2" />
              <line x1="16.4" y1="16.2" x2="18.8" y2="19.2" />
              <line x1="31.6" y1="16.2" x2="29.2" y2="19.2" />
              <line x1="12.2" y1="22.8" x2="15.2" y2="24.2" />
              <line x1="35.8" y1="22.8" x2="32.8" y2="24.2" />
            </g>
            {/* Calm horizon & reflection lines */}
            <line x1="12.6" y1="29.4" x2="35.4" y2="29.4" stroke={fg} strokeWidth="1.5" strokeLinecap="round" />
            <line x1="16.2" y1="33.2" x2="31.8" y2="33.2" stroke={fg} strokeWidth="1.35" strokeLinecap="round" opacity={unlocked ? 0.85 : 0.65} />
            <line x1="20" y1="36.4" x2="28" y2="36.4" stroke={fg} strokeWidth="1.2" strokeLinecap="round" opacity={unlocked ? 0.65 : 0.5} />
          </>
        );

      case 'loyal_10':
      default:
        // Signature Perforated Collector Ticket-Stub Seal + Traveler Star
        return (
          <>
            <circle cx="24" cy="24" r="20.4" fill={fillBody} stroke={rimStroke} strokeWidth="1.5" />
            <circle
              cx="24"
              cy="24"
              r="16.8"
              fill={unlocked ? `url(#${sheenGradId})` : 'none'}
              stroke={innerRingStroke}
              strokeWidth="0.95"
            />
            {/* Perforated ticket stub silhouette */}
            <path
              d="M12.5 16.8 H35.5 C36.3 16.8 37 17.5 37 18.3 V21.2 A2.8 2.8 0 0 0 37 26.8 V29.7 C37 30.5 36.3 31.2 35.5 31.2 H12.5 C11.7 31.2 11 30.5 11 29.7 V26.8 A2.8 2.8 0 0 0 11 21.2 V18.3 C11 17.5 11.7 16.8 12.5 16.8 Z"
              fill={unlocked ? fg : 'none'}
              fillOpacity={unlocked ? 0.95 : 0}
              stroke={fg}
              strokeWidth={unlocked ? 0.7 : 1.55}
              strokeLinejoin="round"
            />
            {/* Perforation dashed divider */}
            <line
              x1="28.6"
              y1="18.8"
              x2="28.6"
              y2="29.2"
              stroke={unlocked ? 'var(--accent)' : fg}
              strokeWidth="1.2"
              strokeDasharray="1.8 1.8"
              opacity={unlocked ? 0.7 : 0.65}
            />
            {/* Traveler star on left ticket stub */}
            <path
              d="M20.2 19.6 L21.4 22.3 L24.3 22.6 L22.1 24.5 L22.8 27.4 L20.2 25.9 L17.6 27.4 L18.3 24.5 L16.1 22.6 L19 22.3 Z"
              fill={unlocked ? 'var(--accent)' : fg}
              opacity={unlocked ? 0.82 : 0.78}
            />
          </>
        );
    }
  };

  return (
    <svg
      className={`badge-svg ${unlocked ? 'is-unlocked' : 'is-locked'}`}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fillGradId} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--accent-grad-from)" />
          <stop offset="52%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--accent-strong)" />
        </linearGradient>
        <linearGradient id={sheenGradId} x1="10" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="48%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={rimGradId} x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
          <stop offset="55%" stopColor="var(--accent-line)" />
          <stop offset="100%" stopColor="var(--accent-strong)" />
        </linearGradient>
      </defs>
      {renderShape()}
    </svg>
  );
}

export default React.memo(AchievementBadgeIcon);
