# PlayerStats

A [Millennium](https://steambrew.app/) plugin for Steam that shows the current in-game player count on library game pages.

## What it does

When you open a game's page in your Steam library, a small badge appears in the bottom-left corner of the header showing "N playing now" — pulled live from Valve's public Steam Web API. The count refreshes automatically every 60 seconds while the page stays open.

## Why

Steam doesn't surface live player counts anywhere in the client itself (only on the store page, buried in the sidebar, and only for the store, not the library). This closes that gap directly in the library UI.

## How it works

- **Frontend** (TypeScript/React, runs inside Steam's own UI): watches for navigation to a game page via `MainWindowBrowserManager`'s pathname, locates the header/hero image container in the DOM, and injects the badge. A `MutationObserver` re-triggers detection since Steam's library is a single-page app (no real page loads).
- **Backend** (Lua, Millennium's plugin backend runtime): exposes a `GetPlayerCount(app_id)` RPC that calls Valve's public `ISteamUserStats/GetNumberOfCurrentPlayers` endpoint (no API key required) and caches each result for ~55 seconds to avoid hammering the API.

```
frontend/
  index.tsx     entry point — window hook, observer, refresh loop
  detector.ts   finds the current app id + header container in the DOM
  display.ts    renders/removes the badge and its styles
  types.ts      shared types
backend/
  main.lua      GetPlayerCount RPC + in-memory cache
plugin.json     Millennium plugin manifest (backendType: lua)
package.json    build via @steambrew/ttc (millennium-ttc)
```

## Scope / status

Deliberately minimal for v1:
- Desktop library only (no Big Picture Mode support)
- No settings page — fixed bottom-left position, not configurable
- No persistence — cache is in-memory only, cleared on Steam restart

## Known fragility

The header container is located via a hashed CSS class Steam's client currently generates (`.NZMJ6g2iVnFsOOp-lDmIP`) — not a public API. It can break silently on a Steam client update. The same approach is used by other Millennium plugins (e.g. the HLTB plugin this was modeled after), so it's a known, accepted trade-off in this ecosystem rather than something unique to this plugin.

## Requirements

- [Millennium](https://steambrew.app/) installed on Steam
- Windows or Linux

## Building

```
npm install
npm run build      # outputs .millennium/Dist/index.js
```

Then enable the plugin in Millennium's plugin settings and restart Steam.

## Reference

Structurally modeled after [jcdoll/hltb-millennium-plugin](https://github.com/jcdoll/hltb-millennium-plugin) (How Long To Beat plugin for Millennium), which provided the Millennium plugin conventions used here (Lua backend, `@steambrew/client` frontend, DOM injection pattern for library game pages).
