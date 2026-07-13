--[[
    PlayerStats - Plugin Entry Point

    Displays the current in-game player count on Steam library game pages,
    using Valve's public GetNumberOfCurrentPlayers Web API (no API key required).
]]

local logger = require("logger")
local millennium = require("millennium")
local json = require("json")
local http = require("http")

local PLAYER_COUNT_URL = "https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid="
local TIMEOUT = 10
local CACHE_TTL_SECONDS = 55 -- just under the frontend's 60s refresh interval

-- app_id -> { count = number, fetched_at = epoch seconds }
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

-- Called by the frontend to get the current player count for an app_id
function GetPlayerCount(app_id)
    local success, result = pcall(function()
        local now = os.time()
        local entry = cache[app_id]

        if entry and (now - entry.fetched_at) < CACHE_TTL_SECONDS then
            return json.encode({ success = true, playerCount = entry.count })
        end

        local count, err = fetch_player_count(app_id)
        if not count then
            logger:info("GetPlayerCount failed for " .. tostring(app_id) .. ": " .. (err or "unknown"))

            -- Serve stale cache on a transient failure rather than nothing
            if entry then
                return json.encode({ success = true, playerCount = entry.count })
            end

            return json.encode({ success = false, error = err or "Unknown error" })
        end

        cache[app_id] = { count = count, fetched_at = now }
        return json.encode({ success = true, playerCount = count })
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
