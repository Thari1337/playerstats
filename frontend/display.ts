import type { PlayerCountResult } from './types';
import { getShowAllTimePeak } from './settings';

const CONTAINER_ID = 'playerstats-badge';
const STYLE_ID = 'playerstats-styles';

const STYLES = `
#${CONTAINER_ID} {
  position: absolute;
  left: 16px;
  bottom: 16px;
  z-index: 100;
}

.playerstats-box {
  background: rgba(14, 20, 27, 0.85);
  padding: 8px 14px;
  border-radius: 3px;
}

.playerstats-box ul {
  list-style: none;
  display: flex;
  align-items: baseline;
  gap: 20px;
  margin: 0;
  padding: 0;
}

.playerstats-box li {
  text-align: center;
}

.playerstats-box p {
  margin: 0;
}

.playerstats-count {
  font-size: 16px;
  font-weight: bold;
  color: #ffffff;
}

.playerstats-trend-up { color: #5ba32b; }
.playerstats-trend-down { color: #c94a4a; }
.playerstats-trend-flat { color: #8f98a0; }

.playerstats-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #8f98a0;
}
`;

// Changes smaller than this (in %) count as flat
const TREND_FLAT_THRESHOLD = 2;

function renderTrend(pct?: number): { value: string; label: string; className: string } | null {
  if (pct == null || !isFinite(pct)) return null;
  const rounded = Math.round(pct);
  if (Math.abs(pct) < TREND_FLAT_THRESHOLD) {
    return { value: `▶ ${rounded > 0 ? '+' : ''}${rounded}%`, label: 'vs Last Week', className: 'playerstats-trend-flat' };
  }
  return pct > 0
    ? { value: `▲ +${rounded}%`, label: 'vs Last Week', className: 'playerstats-trend-up' }
    : { value: `▼ ${rounded}%`, label: 'vs Last Week', className: 'playerstats-trend-down' };
}

function renderContent(data?: PlayerCountResult): string {
  if (data === undefined) {
    return `<span class="playerstats-label">Loading players…</span>`;
  }
  if (!data.success || data.playerCount == null) {
    return `<span class="playerstats-label">Player count unavailable</span>`;
  }

  const stats: { value: string; label: string; className?: string }[] = [];
  const add = (value: number | undefined, label: string) => {
    if (value != null) stats.push({ value: value.toLocaleString(), label });
  };

  add(data.playerCount, 'Playing Now');
  add(data.peak24h, '24h Peak');
  if (getShowAllTimePeak()) add(data.peakAllTime, 'All-Time Peak');

  const trend = renderTrend(data.weeklyTrendPct);
  if (trend) stats.push(trend);

  const items = stats
    .map(
      (stat) => `
    <li>
      <p class="playerstats-count${stat.className ? ' ' + stat.className : ''}">${stat.value}</p>
      <p class="playerstats-label">${stat.label}</p>
    </li>`
    )
    .join('');

  return `<ul>${items}</ul>`;
}

/**
 * Creates the player count badge.
 * `data === undefined` means the fetch is still in flight (loading state).
 */
export function createDisplay(doc: Document, data?: PlayerCountResult): HTMLElement {
  const container = doc.createElement('div');
  container.id = CONTAINER_ID;
  container.innerHTML = `<div class="playerstats-box">${renderContent(data)}</div>`;
  return container;
}

export function getExistingDisplay(doc: Document): HTMLElement | null {
  return doc.getElementById(CONTAINER_ID);
}

export function removeExistingDisplay(doc: Document): void {
  doc.getElementById(CONTAINER_ID)?.remove();
}

export function injectStyles(doc: Document): void {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLES;
  doc.head.appendChild(style);
}

export function removeStyles(doc: Document): void {
  doc.getElementById(STYLE_ID)?.remove();
}
