// User preferences, persisted in the Steam UI's localStorage.
const SHOW_ALL_TIME_PEAK_KEY = 'playerstats.showAllTimePeak';

export function getShowAllTimePeak(): boolean {
  try {
    return window.localStorage.getItem(SHOW_ALL_TIME_PEAK_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setShowAllTimePeak(value: boolean): void {
  try {
    window.localStorage.setItem(SHOW_ALL_TIME_PEAK_KEY, String(value));
  } catch {
    // storage unavailable - setting just won't persist
  }
}
