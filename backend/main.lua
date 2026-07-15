--[[
    PlayerStats - Plugin Entry Point

    Displays the current in-game player count on Steam library game pages,
    using Valve's public GetNumberOfCurrentPlayers Web API (no API key required).
]]

local logger = require("logger")
local millennium = require("millennium")
local json = require("json")
local http = require("http")
local steamcharts = require("steamcharts")

local PLAYER_COUNT_URL = "https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid="
local TIMEOUT = 10
local COUNT_CACHE_TTL_SECONDS = 55 -- just under the frontend's 60s refresh interval
local PEAK_CACHE_TTL_SECONDS = 900 -- 24h peak barely moves minute-to-minute; refresh less often

-- app_id -> { count, count_fetched_at, peak, peak_fetched_at }
local cache = {}

local function fetch_player_count(app_id)
    local response, err = http.get(PLAYER_COUNT_URL .. tostring(app_id), { timeout = TIMEOUT })

    if not response then
        return nil, "Request failed: " .. (err or "unknown")
    end

    if response.status ~= 200 then
        return nil, "HTTP " .. tostring(response.status)
    end

    local ok, data = pcall(json.decode, response.body)
    if not ok or not data or not data.response then
        return nil, "Invalid JSON response"
    end

    if data.response.result ~= 1 or data.response.player_count == nil then
        return nil, "App not found or no data"
    end

    return data.response.player_count, nil
end

-- Called by the frontend to get the current + 24h peak player count for an app_id
function GetPlayerCount(app_id)
    local success, result = pcall(function()
        local now = os.time()
        local entry = cache[app_id] or {}

        if not entry.count or (now - (entry.count_fetched_at or 0)) >= COUNT_CACHE_TTL_SECONDS then
            local count, err = fetch_player_count(app_id)
            if count then
                entry.count = count
                entry.count_fetched_at = now
            elseif entry.count then
                logger:info("Current player count refresh failed for " .. tostring(app_id) .. ", serving stale: " .. (err or "unknown"))
            else
                logger:info("GetPlayerCount failed for " .. tostring(app_id) .. ": " .. (err or "unknown"))
                return json.encode({ success = false, error = err or "Unknown error" })
            end
        end

        if not entry.peak or (now - (entry.peak_fetched_at or 0)) >= PEAK_CACHE_TTL_SECONDS then
            local peak, err = steamcharts.fetch_24h_peak(app_id)
            if peak then
                entry.peak = peak
                entry.peak_fetched_at = now
            elseif err then
                logger:info("24h peak fetch failed for " .. tostring(app_id) .. ": " .. err)
            end
        end

        cache[app_id] = entry

        return json.encode({
            success = true,
            playerCount = entry.count,
            peak24h = entry.peak,
        })
    end)

    if not success then
        logger:error("GetPlayerCount error: " .. tostring(result))
        return json.encode({ success = false, error = tostring(result) })
    end

    return result
end

-- Plugin lifecycle
local function on_load()
    logger:info("PlayerStats plugin loaded, Millennium " .. millennium.version())
    millennium.ready()
end

local function on_unload()
    logger:info("PlayerStats plugin unloaded")
end

return {
    on_load = on_load,
    on_unload = on_unload,
    GetPlayerCount = GetPlayerCount,
}
