--[[
    SteamCharts Helper (Lua)

    SteamCharts (steamcharts.com) has no public API. Valve's own Web API
    does not expose 24-hour peak player counts, only the live count, so
    this parses the small "24-hour peak" stat out of a game's SteamCharts
    page HTML instead.

    Undocumented and may break if SteamCharts changes their markup.
    Not all app IDs are tracked - untracked games return a 404 page.
]]

local http = require("http")

local M = {}

M.BASE_URL = "https://steamcharts.com/app/"
M.TIMEOUT = 10

-- Exposed for testing; defaults to real http module
M._http = http

function M.build_url(app_id)
    return M.BASE_URL .. tostring(app_id)
end

-- Extract the "24-hour peak" number from a SteamCharts app page.
-- Page structure (as of writing):
--   <div class="app-stat">
--       <span class="num">705879</span>
--       <br>24-hour peak
--   </div>
function M.parse_24h_peak(html)
    if not html then
        return nil, "No data"
    end

    local peak = html:match('class="num">(%d+)</span>%s*<br>24%-hour peak')
    if not peak then
        return nil, "24-hour peak not found in page"
    end

    return tonumber(peak), nil
end

function M.fetch_24h_peak(app_id)
    if not app_id then
        return nil, "app_id is nil"
    end

    local url = M.build_url(app_id)
    local response, err = M._http.get(url, { timeout = M.TIMEOUT })

    if not response then
        return nil, "Request failed: " .. (err or "unknown")
    end

    if response.status == 404 then
        return nil, "Game not tracked by SteamCharts"
    end

    if response.status ~= 200 then
        return nil, "HTTP " .. tostring(response.status)
    end

    return M.parse_24h_peak(response.body)
end

return M
