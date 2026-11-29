import React, { useEffect, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { localizeDefaultField } from '../lib/language.js';
import { Avatar } from './Emblems.jsx';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function LeaderboardTab({ currencyName = '积分', onToast }) {
  const { lang, L } = useI18n();
  const displayCurrency = localizeDefaultField('currencyName', currencyName, lang);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await apiRequest('/api/checkin/leaderboard');
        setItems(res.items || []);
      } catch (err) {
        onToast(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="card empty-state">
        <RefreshCw size={20} className="spin" color="var(--accent)" />
        <div style={{ marginTop: 8 }}>{L('正在加载排行榜…', 'Loading leaderboard…')}</div>
      </div>
    );
  }

  return (
    <div className="card leaderboard-card">
      <div className="card-header">
        <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Trophy size={15} color="var(--accent)" />{' '}
          {L(`群成员${displayCurrency}榜`, `Member ${displayCurrency} Leaderboard`)}
        </span>
        <span className="stub-label">TOP {items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          {L('暂时还没有成员打卡，去首页签个到占领榜首吧 🌸', 'No check-ins yet — be the first to claim #1 🌸')}
        </div>
      ) : (
        items.map((item, idx) => (
          <div className="list-row" key={item.userId}>
            <div
              style={{
                width: 26,
                textAlign: 'center',
                fontWeight: 800,
                fontSize: idx < 3 ? 18 : 13,
                color: 'var(--text-muted)',
              }}
            >
              {MEDALS[idx] || idx + 1}
            </div>
            <Avatar userId={item.userId} name={item.displayName} size="sm" />
            <div className="row-main">
              <div className="row-title" style={{ fontSize: 14 }}>
                {item.displayName}
                <span className="pill rose" style={{ padding: '2px 7px', fontSize: 10 }}>
                  Lv.{item.level}
                </span>
              </div>
              <div className="row-desc">
                {L(
                  `连签 ${item.streak} 天 · 徽章 ${item.badgeCount || 0} 枚`,
                  `${item.streak}d streak · ${item.badgeCount || 0} badges`
                )}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 800, color: 'var(--accent)', fontSize: 15 }}>
                {item.points}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{displayCurrency}</div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
