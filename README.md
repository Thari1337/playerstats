# PlayerStats

A [Millennium](https://steambrew.app/) plugin for Steam that shows the current in-game player count on library game pages.

## What it does

When you open a game's page in your Steam library, a small badge appears in the bottom-left corner of the header showing how many people are playing right now, plus the 24-hour peak and a weekly trend (▲/▼ % vs the same day last week). The all-time peak can optionally be shown too, via the plugin's settings page in Millennium. The current count refreshes every 60 seconds while the page stays open; peaks refresh every 15 minutes and the trend hourly.

## Why

Steam doesn't surface live player counts anywhere in the client itself (only on the store page, buried in the sidebar, and only for the store, not the library). This closes that gap directly in the library UI.

## How it works

- **Frontend** (TypeScript/React, runs inside Steam's own UI): watches for navigation to a game page via `MainWindowBrowserManager`'s pathname, locates the header/hero image container in the DOM, and injects the badge. A `MutationObserver` re-triggers detection since Steam's library is a single-page app (no real page loads).
- **Backend** (Lua, Millennium's plugin backend runtime): exposes a `GetPlayerCount(app_id)` RPC that:
  - calls Valve's public `ISteamUserStats/GetNumberOfCurrentPlayers` Web API for the live count (no API key required), cached ~55 seconds
  - scrapes the "24-hour peak" and "all-time peak" stats off the game's [SteamCharts](https://steamcharts.com/) page, since Valve's API doesn't expose historical peaks, cached ~15 minutes
  - computes the weekly trend from SteamCharts' `chart-data.json` (hourly samples): average of the last 24h vs the same 24h one week earlier, cached ~1 hour. Changes under ±2% show as flat.
  - games SteamCharts doesn't track simply omit these stats

```
frontend/
  index.tsx     entry point — window hook, observer, refresh loop
  detector.ts   finds the current app id + header container in the DOM
  display.ts    renders/removes the badge and its styles
  settings.ts   persisted user settings (show all-time peak)
  types.ts      shared types
backend/
  main.lua        GetPlayerCount RPC + in-memory cache
  steamcharts.lua SteamCharts parsing: 24h/all-time peak stats + weekly trend
plugin.json     Millennium plugin manifest (backendType: lua)
package.json    build via @steambrew/ttc (millennium-ttc)
```

## Known fragility

- The header container is located via a hashed CSS class Steam's client currently generates (`.NZMJ6g2iVnFsOOp-lDmIP`) — It can break on a Steam client update. 
- Peaks and the trend come from SteamCharts' HTML and chart JSON, not a documented API. If they change either, those stats silently disappear (the live count keeps working either way).
- Millennium only shows a plugin's settings page when `definePlugin` returns `title`, `icon` and `content`; `title` is missing from the `@steambrew/client` type, hence the cast in `index.tsx`.

## Requirements

- [Millennium](https://steambrew.app/) installed on Steam
- Windows or Linux

## Building

```
npm install
npm run build      # outputs .millennium/Dist/index.js
```

Then enable the plugin in Millennium's plugin settings and restart Steam.

