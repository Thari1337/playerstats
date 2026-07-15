// Response shape returned by the backend's GetPlayerCount RPC
export interface PlayerCountResult {
  success: boolean;
  playerCount?: number;
  peak24h?: number;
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
