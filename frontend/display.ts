import type { PlayerCountResult } from './types';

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

.playerstats-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #8f98a0;
}
`;

function renderContent(data?: PlayerCountResult): string {
  if (data === undefined) {
    return `<span class="playerstats-label">Loading players…</span>`;
  }
  if (!data.success || data.playerCount == null) {
    return `<span class="playerstats-label">Player count unavailable</span>`;
  }

  const stats = [
    { value: data.playerCount, label: 'Playing Now' },
    { value: data.peak24h, label: '24h Peak' },
  ].filter((stat): stat is { value: number; label: string } => stat.value != null);

  const items = stats
    .map(
      (stat) => `
    <li>
      <p class="playerstats-count">${stat.value.toLocaleString()}</p>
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
