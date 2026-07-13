import { definePlugin, Millennium, callable, IconsModule } from '@steambrew/client';
import { detectGamePage } from './detector';
import { createDisplay, getExistingDisplay, removeExistingDisplay, injectStyles, removeStyles } from './display';
import type { PlayerCountResult } from './types';

const GetPlayerCount = callable<[{ app_id: number }], string>('GetPlayerCount');

const REFRESH_INTERVAL_MS = 60_000;
const LOG_PREFIX = '[PlayerStats]';

let currentDoc: Document | null = null;
let currentAppId: number | null = null;
let observer: MutationObserver | null = null;
let refreshTimer: number | null = null;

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
  stopRefreshTimer();
  removeExistingDisplay(doc);

  container.style.position = 'relative';
  container.appendChild(createDisplay(doc)); // undefined data -> loading state

  fetchAndRender(doc, appId);
  refreshTimer = window.setInterval(() => fetchAndRender(doc, appId), REFRESH_INTERVAL_MS);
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

  return {
    icon: <IconsModule.Settings />,
    content: (
      <div style={{ fontSize: '12px', color: '#8f98a0', padding: '8px 0' }}>
        Player Stats shows the current in-game player count on library game pages. No configuration needed.
      </div>
    ),
  };
});
