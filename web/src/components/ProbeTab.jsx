import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ExternalLink,
  RefreshCw,
  Server,
  Settings,
} from 'lucide-react';
import { apiRequest, formatBytes, formatSpeed, formatUptime } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { openExternalUrl } from '../lib/telegram.js';

const ALL_GROUP = '__all__';

function meterTone(pct) {
  if (pct >= 90) return 'danger';
  if (pct >= 75) return 'warn';
  return '';
}

function latencyTone(avg, loss = 0) {
  if (avg === null || avg === undefined || (loss >= 100 && avg === 0)) return 'bad';
  if (avg < 100) return 'good';
  if (avg <= 200) return 'warn';
  return 'bad';
}

function lossTone(loss = 0) {
  if (loss > 10) return 'bad';
  if (loss === 0) return 'zero';
  return '';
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

export default function ProbeTab({ probeConfig, isAdmin, onOpenSettings, onToast }) {
  const { lang, L } = useI18n();
  const [probe, setProbe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(ALL_GROUP);
  const [expandedId, setExpandedId] = useState(null);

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
      <div className="card">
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

          <button
            className="icon-btn accent"
            title={L('刷新探针', 'Refresh probe')}
            disabled={refreshing}
            onClick={() => loadProbe(true)}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
          </button>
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

              <div className="metric-grid">
                <div className="metric-box">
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
                </div>

                <div className="metric-box">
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
                </div>

                <div className="metric-box">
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
