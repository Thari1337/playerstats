// Response shape returned by the backend's GetPlayerCount RPC
export interface PlayerCountResult {
  success: boolean;
  playerCount?: number;
  peak24h?: number;
  peakAllTime?: number;
  // % change of the last 24h average vs the same 24h one week earlier
  weeklyTrendPct?: number;
  error?: string;
}

// Detected library game page
export interface GamePageInfo {
  appId: number;
  container: HTMLElement;
}

declare global {
  interface Window {
    MainWindowBrowserManager?: {
      m_lastLocation: {
        pathname: string;
      };
    };
  }
}
