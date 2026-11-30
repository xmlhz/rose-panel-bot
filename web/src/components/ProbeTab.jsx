import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ExternalLink,
  RefreshCw,
  Server,
  Settings,
  Shuffle,
} from 'lucide-react';
import { apiRequest, formatBytes, formatSpeed, formatUptime } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { openExternalUrl } from '../lib/telegram.js';

const ALL_GROUP = '__all__';
const LATENCY_GOOD_MAX_MS = 100;
const LATENCY_WARN_MAX_MS = 200;
const DAY_MS = 86400 * 1000;

function meterTone(pct) {
  if (pct >= 90) return 'danger';
  if (pct >= 75) return 'warn';
  return '';
}

function latencyTone(avg, loss = 0) {
  if (avg === null || avg === undefined || (loss >= 100 && avg === 0)) return 'bad';
  if (avg < LATENCY_GOOD_MAX_MS) return 'good';
  if (avg <= LATENCY_WARN_MAX_MS) return 'warn';
  return 'bad';
}

function lossTone(loss = 0) {
  if (loss > 10) return 'bad';
  if (loss === 0) return 'zero';
  return '';
}

function classifyLatencySlot(slot, idx, totalSlots) {
  if (!Array.isArray(slot)) {
    return idx === totalSlots - 1 ? 'partial' : 'empty';
  }
  const [avg, rawLoss] = slot;
  const loss = Number(rawLoss || 0);
  if (loss >= 100 || avg === null || avg === undefined) {
    return 'outage';
  }
  if (loss > 0) {
    if (loss >= 20 || avg > LATENCY_WARN_MAX_MS) return 'bad has-loss';
    return 'warn has-loss';
  }
  if (avg < LATENCY_GOOD_MAX_MS) return 'good';
  if (avg <= LATENCY_WARN_MAX_MS) return 'warn';
  return 'bad';
}

function classifyLossSlot(slot, idx, totalSlots) {
  if (!Array.isArray(slot)) {
    return idx === totalSlots - 1 ? 'partial' : 'empty';
  }
  const loss = Number(slot[1] || 0);
  if (loss >= 100) return 'outage';
  if (loss >= 20) return 'bad';
  if (loss > 0) return 'warn';
  return 'good';
}

function formatSlotTimeLabel(ms, tzOffsetHours = 8) {
  const safeOffset = Number.isFinite(Number(tzOffsetHours)) ? Number(tzOffsetHours) : 8;
  const d = new Date(ms + safeOffset * 3600 * 1000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatExpiryDate(ms, tzOffsetHours = 8) {
  const safeOffset = Number.isFinite(Number(tzOffsetHours)) ? Number(tzOffsetHours) : 8;
  const d = new Date(ms + safeOffset * 3600 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatMoneyAmount(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return '0';
  return n.toFixed(2).replace(/\.?0+$/, '') || '0';
}

function formatCompactBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0B';
  const units = ['B', 'K', 'M', 'G', 'T', 'P'];
  let idx = 0;
  let val = n;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  const numStr = idx === 0 || val >= 100 ? String(Math.round(val)) : val.toFixed(1).replace(/\.0$/, '');
  return `${numStr}${units[idx]}`;
}

function computeBillingInfo(billing, tzOffsetHours = 8, nowMs = Date.now()) {
  if (!billing || typeof billing !== 'object') return null;

  const isFree = Boolean(billing.isFree);
  const isLongTerm = Boolean(billing.isLongTerm);
  const autoRenewal = Boolean(billing.autoRenewal);
  const price = Number.isFinite(Number(billing.price)) && Number(billing.price) > 0 ? Number(billing.price) : null;
  const billingCycle =
    Number.isFinite(Number(billing.billingCycle)) && Number(billing.billingCycle) > 0
      ? Math.round(Number(billing.billingCycle))
      : null;
  const currency = String(billing.currency || '$').slice(0, 4) || '$';

  let effectiveExpMs = null;
  let remainingDays = null;
  let expired = false;

  if (!isLongTerm && billing.expiredAt) {
    const parsed = Date.parse(billing.expiredAt);
    if (Number.isFinite(parsed) && parsed > 0) {
      let targetMs = parsed;
      // Komari often leaves `expired_at` unadvanced when `auto_renewal` is enabled: roll forward by whole cycles
      if (autoRenewal && billingCycle && targetMs <= nowMs) {
        const cycleMs = billingCycle * DAY_MS;
        const periods = Math.floor((nowMs - targetMs) / cycleMs) + 1;
        targetMs += periods * cycleMs;
      }
      effectiveExpMs = targetMs;
      if (targetMs <= nowMs) {
        expired = true;
        remainingDays = 0;
      } else {
        remainingDays = Math.max(1, Math.ceil((targetMs - nowMs) / DAY_MS));
      }
    }
  }

  let remainingValue = null;
  if (!isFree && !isLongTerm && price !== null && billingCycle && remainingDays && remainingDays > 0) {
    remainingValue = Number((price * (remainingDays / billingCycle)).toFixed(2));
  }

  if (!isFree && !isLongTerm && price === null && effectiveExpMs === null) return null;

  return {
    isFree,
    isLongTerm,
    autoRenewal,
    price,
    billingCycle,
    currency,
    effectiveExpMs,
    expiryDateText: effectiveExpMs ? formatExpiryDate(effectiveExpMs, tzOffsetHours) : '',
    remainingDays,
    remainingValue,
    expired,
  };
}

function formatLatencyMs(val) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
  return `${Math.round(Number(val))} ms`;
}

function formatAvgLatency(line) {
  if (!line || line.avg === null || line.avg === undefined || (line.loss >= 100 && line.avg === 0)) {
    return '—';
  }
  return `${Math.round(Number(line.avg))} ms`;
}

function pickBestLatencyLine(latency) {
  if (!Array.isArray(latency) || latency.length === 0) return null;
  let best = null;
  for (const line of latency) {
    if (!line || line.avg === null || line.avg === undefined) continue;
    if (line.loss >= 100 && line.avg === 0) continue;
    if (!best || line.avg < best.avg) {
      best = line;
    }
  }
  return best;
}

export default function ProbeTab({
  probeConfig,
  timezoneOffsetHours = 8,
  isAdmin,
  canShuffleWallpaper = false,
  onShuffleWallpaper = null,
  onOpenSettings,
  onToast,
}) {
  const { lang, L } = useI18n();
  const [probe, setProbe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(ALL_GROUP);
  const [expandedId, setExpandedId] = useState(null);
  const [activeSlotKey, setActiveSlotKey] = useState('');

  useEffect(() => {
    if (!activeSlotKey) return undefined;
    const onOutside = () => setActiveSlotKey('');
    document.addEventListener('click', onOutside);
    return () => document.removeEventListener('click', onOutside);
  }, [activeSlotKey]);

  const loadProbe = async (force = false) => {
    try {
      if (force) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      const res = await apiRequest(`/api/probe${force ? '?force=1' : ''}`);
      setProbe(res);
    } catch (err) {
      const msg = err?.message || L('探针接口请求失败，请稍后重试', 'Failed to fetch probe status, please retry');
      setLoadError(msg);
      onToast(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadProbe(false);
  }, [probeConfig?.configured, probeConfig?.demoMode, probeConfig?.publicUrl, probeConfig?.provider]);

  const nodes = probe?.nodes || [];
  const summary = probe?.summary || {
    total: 0,
    online: 0,
    avgCpu: 0,
    ramUsage: 0,
    totalNetUp: 0,
    totalNetDown: 0,
  };

  const groups = useMemo(() => {
    const set = new Set();
    nodes.forEach((n) => {
      if (n.group) set.add(n.group);
    });
    return [ALL_GROUP, ...Array.from(set)];
  }, [nodes]);

  useEffect(() => {
    if (selectedGroup !== ALL_GROUP && !groups.includes(selectedGroup)) {
      setSelectedGroup(ALL_GROUP);
    }
  }, [groups, selectedGroup]);

  const filteredNodes = useMemo(() => {
    if (selectedGroup === ALL_GROUP) return nodes;
    return nodes.filter((n) => n.group === selectedGroup);
  }, [nodes, selectedGroup]);

  const filledSegments =
    summary.total > 0 ? Math.round((summary.online / summary.total) * 10) : 0;

  if (loading) {
    return (
      <div className="card empty-state">
        <RefreshCw size={22} className="spin" color="var(--accent)" />
        <div style={{ marginTop: 10 }}>{L('正在拉取探针节点状态…', 'Fetching server nodes…')}</div>
      </div>
    );
  }

  if (loadError && !probe) {
    return (
      <div className="card empty-state">
        <div style={{ fontSize: 28, marginBottom: 8 }}>⚠️</div>
        <div style={{ fontWeight: 700, color: 'var(--text)', fontSize: 15 }}>
          {L('探针状态拉取失败', 'Failed to Load Probe Status')}
        </div>
        <div style={{ marginTop: 6, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
          {loadError}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 14 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={refreshing}
            onClick={() => loadProbe(true)}
          >
            <RefreshCw size={13} className={refreshing ? 'spin' : ''} /> {L('点击重试', 'Retry')}
          </button>
          {isAdmin && (
            <button type="button" className="btn btn-soft btn-sm" onClick={() => onOpenSettings('probe')}>
              {L('检查探针配置', 'Check Probe Settings')}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!probe?.configured) {
    return (
      <div className="card empty-state">
        <div style={{ fontSize: 30, marginBottom: 8 }}>📡</div>
        <div style={{ fontWeight: 700, color: 'var(--text)', fontSize: 15 }}>
          {L('尚未配置节点探针', 'Server Probe Not Configured')}
        </div>
        <div style={{ marginTop: 6, lineHeight: 1.5 }}>
          {L(
            '支持 Komari、哪吒探针 (v1/v0)、NodeGet (NodeSeek 探针)，以及极简 / CF 等通用 JSON 探针。',
            'Supports Komari, Nezha (v1/v0), NodeGet (NodeSeek), and generic JSON probes.'
          )}
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 14 }}>
            <button className="btn btn-primary btn-sm" onClick={() => onOpenSettings('probe')}>
              <Settings size={14} /> {L('立即配置探针', 'Configure Probe')}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Hero Summary Card (RoseveilBot 10-segment pill bar style) */}
      <div className="card probe-hero-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ flexShrink: 0 }}>
            <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em' }}>
              {summary.online}
            </span>
            <span style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 3 }}>
              / {summary.total} {L('台', 'nodes')}
            </span>
          </div>

          <div className="segment-bar" aria-label={L('在线节点比例', 'Online nodes ratio')}>
            {Array.from({ length: 10 }, (_, idx) => (
              <span key={idx} className={`segment-pill ${idx < filledSegments ? 'filled' : ''}`} />
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {canShuffleWallpaper && onShuffleWallpaper && (
              <button
                type="button"
                className="icon-btn"
                title={L('随机换一张壁纸', 'Shuffle wallpaper')}
                aria-label={L('随机换一张壁纸', 'Shuffle wallpaper')}
                onClick={() => onShuffleWallpaper()}
              >
                <Shuffle size={14} />
              </button>
            )}
            <button
              className="icon-btn accent"
              title={L('刷新探针', 'Refresh probe')}
              disabled={refreshing}
              onClick={() => loadProbe(true)}
            >
              <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            marginTop: 14,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="pill">{L('平均 CPU', 'Avg CPU')} {summary.avgCpu}%</span>
            <span className="pill">{L('内存', 'RAM')} {summary.ramUsage}%</span>
            <span className="pill rose">
              <ArrowUp size={11} /> {formatSpeed(summary.totalNetUp)}
              <span style={{ opacity: 0.45 }}>·</span>
              <ArrowDown size={11} /> {formatSpeed(summary.totalNetDown)}
            </span>
          </div>

          {probe.publicUrl && (
            <button
              className="btn btn-soft btn-sm"
              onClick={() => openExternalUrl(probe.publicUrl)}
            >
              {L('完整探针', 'Full Dashboard')} <ExternalLink size={12} />
            </button>
          )}
        </div>

        {probe.demo && (
          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              color: 'var(--amber)',
              background: 'var(--amber-soft)',
              padding: '7px 11px',
              borderRadius: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>{L('当前为演示节点数据', 'Showing demo node data')}</span>
            {isAdmin && (
              <button
                className="btn btn-sm"
                style={{ background: 'transparent', color: 'var(--amber)', padding: '2px 6px' }}
                onClick={() => onOpenSettings('probe')}
              >
                {L('去配置真实地址 →', 'Set Live URL →')}
              </button>
            )}
          </div>
        )}

        {probe.error && (
          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              color: 'var(--red)',
              background: 'var(--red-soft)',
              padding: '8px 12px',
              borderRadius: 12,
            }}
          >
            ⚠️ {probe.error}
          </div>
        )}
      </div>

      {/* Group Chips */}
      {groups.length > 2 && (
        <div className="chip-row">
          {groups.map((g) => (
            <button
              key={g}
              className={`chip ${selectedGroup === g ? 'active' : ''}`}
              onClick={() => setSelectedGroup(g)}
            >
              {g === ALL_GROUP ? L('全部', 'All') : g}
            </button>
          ))}
        </div>
      )}

      {/* Server Nodes */}
      {filteredNodes.length === 0 ? (
        <div className="card empty-state">
          <Server size={24} style={{ opacity: 0.5 }} />
          <div style={{ marginTop: 8 }}>{L('暂无可展示的节点数据', 'No nodes available')}</div>
        </div>
      ) : (
        <div className="probe-node-grid">
        {filteredNodes.map((node) => {
          const isOpen = expandedId === node.uuid;
          const latencyLines = Array.isArray(node.latency) ? node.latency : [];
          const bestLatency = pickBestLatencyLine(latencyLines);
          const billingInfo = computeBillingInfo(node.billing, timezoneOffsetHours);
          return (
            <div
              className="card"
              key={node.uuid}
              style={{ cursor: 'pointer', padding: 14 }}
              onClick={() => setExpandedId(isOpen ? null : node.uuid)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div className="row-icon-box" style={{ fontSize: 19 }}>
                    {node.region || '🖥️'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="row-title" style={{ fontSize: 15 }}>
                      <span
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {node.name}
                      </span>
                    </div>
                    <div className="row-desc" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <span style={{ color: node.online ? 'var(--green)' : 'var(--red)', fontWeight: 600, flexShrink: 0 }}>
                        ● {node.online ? L('在线', 'Online') : L('离线', 'Offline')}
                      </span>
                      {node.online && <span style={{ flexShrink: 0 }}>· {formatUptime(node.uptime, lang)}</span>}
                      {node.os && (
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          · {node.os}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  {bestLatency && (
                    <span
                      className={`latency-summary-pill ${latencyTone(bestLatency.avg, bestLatency.loss)}`}
                      title={L(
                        `最低平均延迟：${bestLatency.name} ${bestLatency.avg} ms`,
                        `Lowest avg latency: ${bestLatency.name} ${bestLatency.avg} ms`
                      )}
                    >
                      📶 {bestLatency.avg} ms
                    </span>
                  )}
                  <ChevronDown
                    size={16}
                    color="var(--text-muted)"
                    style={{
                      flexShrink: 0,
                      transform: isOpen ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.16s ease',
                    }}
                  />
                </div>
              </div>

              {billingInfo && (
                <div className="probe-billing-strip">
                  {billingInfo.isFree && (
                    <span className="probe-billing-pill free">{L('免费', 'Free')}</span>
                  )}
                  {billingInfo.isLongTerm ? (
                    <span className="probe-billing-pill">{L('长期', 'Long-term')}</span>
                  ) : billingInfo.expired ? (
                    <span className="probe-billing-pill danger">{L('已到期', 'Expired')}</span>
                  ) : billingInfo.remainingDays !== null ? (
                    <span
                      className={`probe-billing-pill ${billingInfo.remainingDays <= 7 ? 'warn' : ''}`}
                    >
                      {L(`剩 ${billingInfo.remainingDays} 天`, `${billingInfo.remainingDays}d left`)}
                    </span>
                  ) : null}
                  {billingInfo.remainingValue !== null && (
                    <span className="probe-billing-pill value">
                      {L(
                        `残值 ${billingInfo.currency}${formatMoneyAmount(billingInfo.remainingValue)}`,
                        `Val ${billingInfo.currency}${formatMoneyAmount(billingInfo.remainingValue)}`
                      )}
                    </span>
                  )}
                  {!billingInfo.isFree && billingInfo.remainingValue === null && billingInfo.price !== null && (
                    <span className="probe-billing-pill">
                      {billingInfo.currency}
                      {formatMoneyAmount(billingInfo.price)}
                      {billingInfo.billingCycle ? `/${billingInfo.billingCycle}d` : ''}
                    </span>
                  )}
                  {billingInfo.autoRenewal && !billingInfo.isLongTerm && (
                    <span
                      className="probe-billing-pill renew"
                      title={L('已开启自动续费', 'Auto-renewal enabled')}
                    >
                      🔁 {L('自动续费', 'Auto')}
                    </span>
                  )}
                </div>
              )}

              <div className="metric-grid">
                <div
                  className="metric-box"
                  title={L(
                    `${node.cpuName || (node.cpuCores ? `${node.cpuCores} 核` : 'CPU')} · 负载 ${Number(node.load1 || 0).toFixed(2)}`,
                    `${node.cpuName || (node.cpuCores ? `${node.cpuCores} Cores` : 'CPU')} · Load ${Number(node.load1 || 0).toFixed(2)}`
                  )}
                >
                  <div className="metric-top">
                    <span>CPU</span>
                    <span className="metric-val">{node.cpuUsage}%</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${meterTone(node.cpuUsage)}`}
                      style={{ width: `${node.cpuUsage}%` }}
                    />
                  </div>
                  <div className="metric-sub">
                    {node.cpuCores > 0 ? `${node.cpuCores}C · ` : ''}
                    L {Number(node.load1 || 0).toFixed(2)}
                  </div>
                </div>

                <div
                  className="metric-box"
                  title={
                    node.ramTotal > 0
                      ? `${formatBytes(node.ramUsed)} / ${formatBytes(node.ramTotal)}`
                      : undefined
                  }
                >
                  <div className="metric-top">
                    <span>{L('内存', 'RAM')}</span>
                    <span className="metric-val">{node.ramUsage}%</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${meterTone(node.ramUsage)}`}
                      style={{ width: `${node.ramUsage}%` }}
                    />
                  </div>
                  <div className="metric-sub">
                    {node.ramTotal > 0
                      ? `${formatCompactBytes(node.ramUsed)} / ${formatCompactBytes(node.ramTotal)}`
                      : '—'}
                  </div>
                </div>

                <div
                  className="metric-box"
                  title={
                    node.diskTotal > 0
                      ? `${formatBytes(node.diskUsed)} / ${formatBytes(node.diskTotal)}`
                      : undefined
                  }
                >
                  <div className="metric-top">
                    <span>{L('硬盘', 'Disk')}</span>
                    <span className="metric-val">{node.diskUsage}%</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${meterTone(node.diskUsage)}`}
                      style={{ width: `${node.diskUsage}%` }}
                    />
                  </div>
                  <div className="metric-sub">
                    {node.diskTotal > 0
                      ? `${formatCompactBytes(node.diskUsed)} / ${formatCompactBytes(node.diskTotal)}`
                      : '—'}
                  </div>
                </div>
              </div>

              {latencyLines.length > 0 && (
                <div className="latency-list">
                  {latencyLines.map((line, idx) => {
                    const noValidSample = line.loss >= 100 && (line.avg === 0 || line.avg === null);
                    const minLabel = noValidSample ? '—' : formatLatencyMs(line.min);
                    const maxLabel = noValidSample ? '—' : formatLatencyMs(line.max);
                    const latestLabel = noValidSample ? '—' : formatLatencyMs(line.latest);
                    const detailText = L(
                      `最低 ${minLabel} / 最高 ${maxLabel} / 最近 ${latestLabel}`,
                      `Min ${minLabel} / Max ${maxLabel} / Last ${latestLabel}`
                    );
                    const slots = Array.isArray(line.slots) && line.slots.length > 0 ? line.slots : null;
                    const slotStart = Number(line.slotStart || 0);
                    const slotMs = Number(line.slotMs || 300000);
                    const lineKeyPrefix = `${node.uuid}:${idx}:`;
                    const selectedSlotIdx =
                      slots && activeSlotKey.startsWith(lineKeyPrefix)
                        ? Number(activeSlotKey.slice(lineKeyPrefix.length))
                        : -1;
                    const selectedSlot =
                      slots && selectedSlotIdx >= 0 && selectedSlotIdx < slots.length
                        ? slots[selectedSlotIdx]
                        : null;
                    const hasAnyLossSlot =
                      slots && slots.some((s) => Array.isArray(s) && Number(s[1] || 0) > 0);
                    return (
                      <div className="latency-row" key={`${line.name}-${idx}`} title={detailText}>
                        <div className="latency-row-main">
                          <span className="latency-line-name">📶 {line.name}</span>
                          <div className="latency-line-metrics">
                            <span className={`latency-ms ${latencyTone(line.avg, line.loss)}`}>
                              {formatAvgLatency(line)}
                            </span>
                            <span className={`latency-loss ${lossTone(line.loss)}`}>
                              {L(`丢包 ${line.loss}%`, `Loss ${line.loss}%`)}
                            </span>
                          </div>
                        </div>
                        {slots && (
                          <div
                            className="latency-heatmap-strip"
                            role="group"
                            aria-label={L(`${line.name} 最近 1 小时延迟趋势`, `${line.name} 1h latency trend`)}
                          >
                            {slots.map((slot, sIdx) => {
                              const cls = classifyLatencySlot(slot, sIdx, slots.length);
                              const key = `${lineKeyPrefix}${sIdx}`;
                              const isSelected = activeSlotKey === key;
                              return (
                                <button
                                  type="button"
                                  key={sIdx}
                                  className={`latency-slot ${cls} ${isSelected ? 'selected' : ''}`}
                                  aria-pressed={isSelected}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveSlotKey((prev) => (prev === key ? '' : key));
                                  }}
                                />
                              );
                            })}
                          </div>
                        )}
                        {slots && selectedSlotIdx >= 0 && (
                          <div className="latency-slot-caption" onClick={(e) => e.stopPropagation()}>
                            {slotStart > 0 && (
                              <span>
                                {formatSlotTimeLabel(slotStart + selectedSlotIdx * slotMs, timezoneOffsetHours)}–
                                {formatSlotTimeLabel(slotStart + (selectedSlotIdx + 1) * slotMs, timezoneOffsetHours)}
                              </span>
                            )}
                            {!Array.isArray(selectedSlot) ? (
                              <span>
                                ·{' '}
                                {selectedSlotIdx === slots.length - 1
                                  ? L('当前时段采样中', 'Sampling in progress')
                                  : L('该时段无采样', 'No sample')}
                              </span>
                            ) : Number(selectedSlot[1] || 0) >= 100 || selectedSlot[0] === null ? (
                              <span className="bad">
                                · {L('全部超时 · 丢包 100%', 'Outage · 100% loss')}
                              </span>
                            ) : (
                              <>
                                <span>· {selectedSlot[0]} ms</span>
                                {Number(selectedSlot[1] || 0) > 0 && (
                                  <span className="bad">
                                    · {L(`丢包 ${selectedSlot[1]}%`, `Loss ${selectedSlot[1]}%`)}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        )}
                        {isOpen && slots && (line.loss > 0 || hasAnyLossSlot) && (
                          <div className="latency-loss-strip-wrap">
                            <span className="latency-loss-strip-label">{L('丢包', 'Loss')}</span>
                            <div className="latency-heatmap-strip compact">
                              {slots.map((slot, sIdx) => (
                                <span
                                  key={sIdx}
                                  className={`latency-slot ${classifyLossSlot(slot, sIdx, slots.length)}`}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                        {isOpen && (
                          <div className="latency-row-detail">
                            {L(
                              `最低 ${minLabel} · 最高 ${maxLabel} · 最近 ${latestLabel}`,
                              `Min ${minLabel} · Max ${maxLabel} · Last ${latestLabel}`
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 10,
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                }}
              >
                <span>
                  ↑ {formatSpeed(node.netUp)} · ↓ {formatSpeed(node.netDown)}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>
                  {L('总计', 'Total')} ↑{formatBytes(node.totalUp)} / ↓{formatBytes(node.totalDown)}
                </span>
              </div>

              {isOpen && (
                <div
                  style={{
                    marginTop: 12,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 8,
                  }}
                >
                  <div>{L('处理器：', 'CPU: ')}{node.cpuName || `${node.cpuCores || '?'} Cores`}</div>
                  <div>{L('架构：', 'Arch: ')}{node.arch || L('未知', 'Unknown')} {node.virtualization ? `(${node.virtualization})` : ''}</div>
                  <div>{L('内存：', 'RAM: ')}{formatBytes(node.ramUsed)} / {formatBytes(node.ramTotal)}</div>
                  <div>{L('硬盘：', 'Disk: ')}{formatBytes(node.diskUsed)} / {formatBytes(node.diskTotal)}</div>
                  <div>Load1: {node.load1}</div>
                  <div>
                    {L('标签：', 'Tags: ')}{node.tags?.length ? node.tags.join(' · ') : L('无', 'None')}
                  </div>
                  {billingInfo && (billingInfo.price !== null || billingInfo.isFree) && (
                    <div>
                      {L('续费：', 'Plan: ')}
                      {billingInfo.isFree
                        ? L('免费', 'Free')
                        : `${billingInfo.currency}${formatMoneyAmount(billingInfo.price)}${
                            billingInfo.billingCycle ? ` / ${billingInfo.billingCycle}${L('天', 'd')}` : ''
                          }`}
                    </div>
                  )}
                  {billingInfo && (billingInfo.isLongTerm || billingInfo.expiryDateText) && (
                    <div>
                      {L('到期：', 'Expires: ')}
                      {billingInfo.isLongTerm ? L('长期', 'Long-term') : billingInfo.expiryDateText}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        </div>
      )}
    </>
  );
}
