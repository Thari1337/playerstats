import { definePlugin, Millennium, callable, IconsModule } from '@steambrew/client';
import { useState } from 'react';
import { detectGamePage } from './detector';
import { createDisplay, getExistingDisplay, removeExistingDisplay, injectStyles, removeStyles } from './display';
import { getShowAllTimePeak, setShowAllTimePeak } from './settings';
import type { PlayerCountResult } from './types';

const GetPlayerCount = callable<[{ app_id: number }], string>('GetPlayerCount');

const REFRESH_INTERVAL_MS = 60_000;
const LOG_PREFIX = '[PlayerStats]';

let currentDoc: Document | null = null;
let currentAppId: number | null = null;
let observer: MutationObserver | null = null;
let refreshTimer: number | null = null;
let lastResult: PlayerCountResult | null = null;

function stopRefreshTimer(): void {
  if (refreshTimer !== null) {
    window.clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

async function fetchAndRender(doc: Document, appId: number): Promise<void> {
  try {
    const resultJson = await GetPlayerCount({ app_id: appId });
    if (!resultJson || currentAppId !== appId) return;

    const result: PlayerCountResult = JSON.parse(resultJson);
    lastResult = result;
    const existing = getExistingDisplay(doc);
    if (!existing) return;

    existing.replaceWith(createDisplay(doc, result));
  } catch (e) {
    console.error(LOG_PREFIX, 'Failed to fetch player count for', appId, e);
  }
}

function handleGamePage(doc: Document): void {
  const gamePage = detectGamePage(doc);

  if (!gamePage) {
    if (currentAppId !== null) {
      currentAppId = null;
      stopRefreshTimer();
    }
    return;
  }

  const { appId, container } = gamePage;

  // Already showing this game with content - nothing to do
  const existing = getExistingDisplay(doc);
  if (appId === currentAppId && existing && existing.children.length > 0) return;

  currentAppId = appId;
  lastResult = null;
  stopRefreshTimer();
  removeExistingDisplay(doc);

  container.style.position = 'relative';
  container.appendChild(createDisplay(doc)); // undefined data -> loading state

  fetchAndRender(doc, appId);
  refreshTimer = window.setInterval(() => fetchAndRender(doc, appId), REFRESH_INTERVAL_MS);
}

// Re-render the badge from the last result (e.g. after a settings change) without refetching
function rerenderBadge(): void {
  if (!currentDoc || !lastResult) return;
  getExistingDisplay(currentDoc)?.replaceWith(createDisplay(currentDoc, lastResult));
}

// Self-styled ON/OFF switch: Steam's ToggleField doesn't get its styles inside
// Millennium's settings page, so both halves render identically there.
const ACCENT = '#d8b4fe';

function segmentStyle(active: boolean): Record<string, string | number> {
  return {
    padding: '6px 16px',
    border: 'none',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: active ? 700 : 400,
    background: active ? ACCENT : 'transparent',
    color: active ? '#2a1446' : '#8f98a0',
    transition: 'background 0.15s, color 0.15s',
  };
}

function SettingsPanel() {
  const [showAllTimePeak, setShowAllTimePeakState] = useState(getShowAllTimePeak());

  const update = (value: boolean) => {
    if (value === showAllTimePeak) return;
    setShowAllTimePeak(value);
    setShowAllTimePeakState(value);
    rerenderBadge();
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', padding: '12px 0' }}>
      <div>
        <div style={{ fontSize: '16px', color: '#ffffff' }}>Show all-time peak</div>
        <div style={{ fontSize: '13px', color: '#8f98a0', marginTop: '4px' }}>
          Adds the game's all-time peak player count (from SteamCharts) to the badge.
        </div>
      </div>
      <div
        role="radiogroup"
        style={{ display: 'flex', flexShrink: 0, borderRadius: '6px', overflow: 'hidden', border: `1px solid ${ACCENT}` }}
      >
        <button type="button" role="radio" aria-checked={!showAllTimePeak} style={segmentStyle(!showAllTimePeak)} onClick={() => update(false)}>
          OFF
        </button>
        <button type="button" role="radio" aria-checked={showAllTimePeak} style={segmentStyle(showAllTimePeak)} onClick={() => update(true)}>
          ON
        </button>
      </div>
    </div>
  );
}

export default definePlugin(() => {
  console.log(LOG_PREFIX, 'Plugin loading...');

  Millennium.AddWindowCreateHook?.((context: any) => {
    // Only the main Steam desktop window - skip Big Picture Mode ("... BPM ...") and popups
    if (!context.m_strName?.startsWith('SP ') || context.m_strName.includes('BPM')) return;

    const doc = context.m_popup?.document;
    if (!doc?.body) return;

    if (currentDoc && currentDoc !== doc) {
      removeStyles(currentDoc);
      removeExistingDisplay(currentDoc);
    }
    stopRefreshTimer();
    observer?.disconnect();

    currentDoc = doc;
    currentAppId = null;
    injectStyles(doc);

    observer = new MutationObserver(() => handleGamePage(doc));
    observer.observe(doc.body, { childList: true, subtree: true });

    handleGamePage(doc);
  });

  // Millennium only registers the settings panel (and marks the plugin configurable)
  // when title, icon and content are all present. `title` isn't in the Plugin type yet.
  return {
    title: <div>Player Stats</div>,
    icon: <IconsModule.Settings />,
    content: <SettingsPanel />,
  } as any;
});
