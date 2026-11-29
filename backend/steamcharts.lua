--[[
    SteamCharts Helper (Lua)

    SteamCharts (steamcharts.com) has no public API. Valve's own Web API
    only exposes the live count, so this parses the "24-hour peak" and
    "all-time peak" stats out of a game's SteamCharts page HTML, and the
    weekly trend out of the page's chart-data.json feed.

    Undocumented and may break if SteamCharts changes their markup.
    Not all app IDs are tracked - untracked games return a 404 page.
]]

local http = require("http")
local json = require("json")

local M = {}

M.BASE_URL = "https://steamcharts.com/app/"
M.TIMEOUT = 10

-- Exposed for testing; defaults to real http module
M._http = http

function M.build_url(app_id)
    return M.BASE_URL .. tostring(app_id)
end

-- Extract a labelled stat number from a SteamCharts app page.
-- Page structure (as of writing):
--   <div class="app-stat">
--       <span class="num">705879</span>
--       <br>24-hour peak
--   </div>
-- `label_pattern` is a Lua pattern for the text after <br> (e.g. "24%-hour peak").
function M.parse_stat(html, label_pattern)
    if not html then
        return nil
    end
    local value = html:match('class="num">%s*(%d+)%s*</span>%s*<br>%s*' .. label_pattern)
    return value and tonumber(value) or nil
end

function M.parse_24h_peak(html)
    local peak = M.parse_stat(html, "24%-hour peak")
    if not peak then
        return nil, "24-hour peak not found in page"
    end
    return peak, nil
end

local function get(url)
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
    return response.body, nil
end

-- Fetches the app page once and returns { peak24h, peakAllTime } (either may be nil).
function M.fetch_page_stats(app_id)
    if not app_id then
        return nil, "app_id is nil"
    end
    local html, err = get(M.build_url(app_id))
    if not html then
        return nil, err
    end
    local stats = {
        peak24h = M.parse_stat(html, "24%-hour peak"),
        peakAllTime = M.parse_stat(html, "all%-time peak"),
    }
    if not stats.peak24h and not stats.peakAllTime then
        return nil, "Peak stats not found in page"
    end
    return stats, nil
end

-- Average player count of samples with from_ms < t <= to_ms. Returns avg, sample count.
local function window_average(points, from_ms, to_ms)
    local sum, n = 0, 0
    for _, p in ipairs(points) do
        local t, v = tonumber(p[1]), tonumber(p[2])
        if t and v and t > from_ms and t <= to_ms then
            sum = sum + v
            n = n + 1
        end
    end
    if n == 0 then
        return nil, 0
    end
    return sum / n, n
end

local DAY_MS = 24 * 60 * 60 * 1000
local MIN_SAMPLES = 6 -- data is ~hourly; need a reasonably filled day on both sides

-- Weekly trend from SteamCharts' chart data ([[ms_timestamp, players], ...], hourly for
-- roughly the last 8-10 days, monthly before that). Compares the average of the most
-- recent 24h against the same 24h window one week earlier, so the daily cycle cancels out.
-- Returns the percentage change (e.g. 12.5 or -4.2).
function M.parse_weekly_trend(points)
    if type(points) ~= "table" or #points == 0 then
        return nil, "No chart data"
    end
    local latest = tonumber(points[#points][1])
    if not latest then
        return nil, "Malformed chart data"
    end
    local now_avg, now_n = window_average(points, latest - DAY_MS, latest)
    local prev_avg, prev_n = window_average(points, latest - 8 * DAY_MS, latest - 7 * DAY_MS)
    if not now_avg or not prev_avg or now_n < MIN_SAMPLES or prev_n < MIN_SAMPLES or prev_avg <= 0 then
        return nil, "Not enough history for a weekly comparison"
    end
    return (now_avg - prev_avg) / prev_avg * 100, nil
end

function M.fetch_weekly_trend(app_id)
    if not app_id then
        return nil, "app_id is nil"
    end
    local body, err = get(M.build_url(app_id) .. "/chart-data.json")
    if not body then
        return nil, err
    end
    local ok, points = pcall(json.decode, body)
    if not ok then
        return nil, "Invalid chart JSON"
    end
    return M.parse_weekly_trend(points)
end

function M.fetch_24h_peak(app_id)
    local stats, err = M.fetch_page_stats(app_id)
    if not stats or not stats.peak24h then
        return nil, err or "24-hour peak not found in page"
    end
    return stats.peak24h, nil
end

return M
