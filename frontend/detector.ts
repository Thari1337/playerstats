import type { GamePageInfo } from './types';

// Hashed CSS module class Steam's client currently assigns to the game page
// hero container. Not part of any public API - will break on Steam UI updates.
const CONTAINER_SELECTOR = '.NZMJ6g2iVnFsOOp-lDmIP';

export function detectGamePage(doc: Document): GamePageInfo | null {
  if (!window.MainWindowBrowserManager?.m_lastLocation?.pathname) return null;

  const match = window.MainWindowBrowserManager.m_lastLocation.pathname.match(/\/app\/(\d+)/);
  if (!match) return null;

  const appId = parseInt(match[1], 10);
  const container = doc.querySelector(CONTAINER_SELECTOR) as HTMLElement | null;
  if (!container) return null;

  return { appId, container };
}
