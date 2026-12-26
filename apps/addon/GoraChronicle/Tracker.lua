local _, J = ...
local read = J.read
local frame = CreateFrame("Frame")

local function formName(index)
    if index == 0 then return "Обычный облик" end
    if not GetShapeshiftFormInfo or not C_Spell then return end
    local _, _, _, spell = GetShapeshiftFormInfo(index)
    if read(spell) then return read(C_Spell.GetSpellName(spell)) end
end

function J.updateForm(initial)
    local index = read(GetShapeshiftForm())
    if not index then return end
    local id = index == 0 and 0 or read(GetShapeshiftFormID())
    if not id then return end
    if J.form == id then return end
    local ok, label = pcall(formName, index)
    J.formName = ok and label or nil
    if not initial then
        J.defer("stats", J.sampleStats)
        J.record("form", { previous = J.form, value = id, index = index, name = J.formName })
    end
    J.form = id
end

J.on("UPDATE_SHAPESHIFT_FORM UPDATE_SHAPESHIFT_FORMS", function() J.updateForm() end)

local function flag(key, value, initial)
    if issecretvalue and issecretvalue(value) then return end
    value = not not value
    if not initial and J[key] ~= nil and J[key] ~= value then
        if key == "dead" then
            if value then J.segment.deaths = J.segment.deaths + 1 end
            J.record(value and "death" or "resurrect", { subzone = J.subzone }, true)
        else
            J.record(key, { active = value })
        end
    end
    J[key] = value
end

function J.state(initial)
    flag("dead", UnitIsDeadOrGhost("player"), initial)
    flag("afk", UnitIsAFK("player"), initial)
    flag("inCombat", UnitAffectingCombat("player"), initial)
end

J.on("PLAYER_DEAD", function() flag("dead", true) end)
J.on("PLAYER_ALIVE PLAYER_UNGHOST", function()
    J.state()
    J.defer("state", J.state)
end)
J.on("PLAYER_FLAGS_CHANGED", function(unit)
    if read(unit) == "player" then flag("afk", UnitIsAFK("player")) end
end)
J.on("PLAYER_REGEN_DISABLED", function() flag("inCombat", true) end)
J.on("PLAYER_REGEN_ENABLED", function()
    flag("inCombat", false)
    J.defer("stats", J.sampleStats)
end)

-- PARTY_KILL covers the player and party. The client can hide either GUID.
-- Count the event even then, but only attribute a readable killing blow.
local recentKills = {}
J.on("PARTY_KILL", function(attackerGUID, targetGUID)
    local counts = J.segment.kills
    if not counts then return end
    local target = read(targetGUID)
    if target then
        local now = J.now()
        for guid, t in pairs(recentKills) do
            if now - t > 2 then recentKills[guid] = nil end
        end
        if recentKills[target] then return end
        recentKills[target] = now
    end
    counts.total = counts.total + 1
    J.segment.killTimes[counts.total] = J.now()
    local attacker = read(attackerGUID)
    if not attacker then
        counts.unknown = counts.unknown + 1
    elseif attacker == J.playerGUID or attacker == read(UnitGUID("pet")) then
        counts.personal = counts.personal + 1
    end
end)

local function point()
    local map, x, y = J.position()
    if not map then J.lastPoint = nil return end
    local maps = J.segment.maps
    if not maps[map] and C_Map.GetMapInfo then
        local ok, info = pcall(C_Map.GetMapInfo, map)
        if ok and info then maps[map] = read(info.name) end
    end
    local prev = J.lastPoint
    -- Retain the last confirmed sample even during long stops before a loading screen.
    if prev and prev.map == map and prev.x == x and prev.y == y then
        prev.seenUntil = J.now()
        return
    end
    local p = { t = J.now(), map = map, x = x, y = y }
    if not prev or prev.map ~= map or math.abs(prev.x - x) + math.abs(prev.y - y) > 1600 then
        p.start = true
    end
    local path = J.segment.route
    path[#path + 1], J.lastPoint = p, p
end

function J.world(initial)
    local zone, sub = read(GetRealZoneText()), read(GetSubZoneText())
    local name, kind, _, _, _, _, _, id = GetInstanceInfo()
    local instance = (kind == "party" or kind == "raid") and read(id) or nil
    if zone and zone ~= "" and (J.zone ~= zone or J.subzone ~= sub) then
        J.flushXP()
        J.zone, J.subzone = zone, sub
        if not initial then J.record("zone", { subzone = sub }, true) end
    end
    if instance ~= J.instance then
        if J.instance then J.record("leave", { id = J.instance }) end
        J.instance = instance
        if instance and not initial then J.record("enter", { id = instance, name = read(name) }) end
    end
end

local function zoneChanged()
    J.defer("zone", J.world)
    C_Timer.After(3, function()
        if J.segment then J.try("zone", J.world) end
    end)
end
J.on("ZONE_CHANGED ZONE_CHANGED_NEW_AREA ZONE_CHANGED_INDOORS", zoneChanged)
J.on("PLAYER_LEAVING_WORLD", function()
    J.try("stats", J.sampleStats)
    J.loading, J.lastPoint = true, nil
end)
J.on("ENCOUNTER_START ENCOUNTER_END", function(id, name, difficulty, size, success)
    if not read(id) then return end
    J.record(read(success) == nil and "bossStart" or "bossEnd", {
        id = id, name = read(name), size = read(size), difficulty = read(difficulty), result = read(success),
    }, true)
end)

local function group()
    local size = read(GetNumGroupMembers())
    if size and J.size ~= size then
        if J.size or size > 0 then J.record("group", { size = size }) end
        J.size = size
    end
end
J.on("GROUP_ROSTER_UPDATE", function() J.defer("group", group) end)

local function checkpoint()
    J.try("progress", J.progress)
    J.try("money", J.money)
    J.try("form", J.updateForm)
    J.try("state", J.state)
    J.try("equipment", J.equipment)
    J.try("world", J.world)
end

local function finish()
    local s = J.segment
    if not s then return end
    for name, fn in pairs(J.pending) do J.try(name, fn) end
    if not J.loading then
        checkpoint()
        J.try("route", point)
    end
    J.flushXP()
    s.endedAt = J.now()
    s.final = J.snapshot(true)
    J.segment = nil
end

local function dispatch(_, event, ...)
    if event == "PLAYER_ENTERING_WORLD" then
        local _, reload = ...
        J.loading = false
        if not J.segment then J.try("start", J.begin, reload) end
        if J.segment then J.try("route", point) end
        zoneChanged()
        J.defer("stats", J.sampleStats)
        J.defer("talents", J.readTalents)
        J.defer("group", group)
    elseif event == "PLAYER_LOGOUT" then
        J.try("finish", finish)
    elseif J.segment then
        J.try(event, J.handlers[event], ...)
    end
end

J.on("SCREENSHOT_SUCCEEDED", function()
    if J.shot and J.now() - J.shot <= 10 then
        J.record("photo", nil, true)
        J.shot = nil
    end
end)

frame:SetScript("OnEvent", dispatch)
frame:RegisterEvent("PLAYER_ENTERING_WORLD")
frame:RegisterEvent("PLAYER_LOGOUT")
for event in pairs(J.handlers) do
    local ok, result = pcall(frame.RegisterEvent, frame, event)
    local registered = ok and result ~= false
    if event == "PARTY_KILL" then J.tracksKills = registered end
    if not registered then
        print("GORA · Событие недоступно: " .. event)
    end
end

C_Timer.NewTicker(5, function()
    if J.segment and not J.loading then J.try("route", point) end
end)
C_Timer.NewTicker(15, function()
    if J.segment then J.try("stats", J.sampleStats) end
end)
C_Timer.NewTicker(60, function()
    if J.segment then J.flushXP() end
end)
C_Timer.NewTicker(300, function()
    if J.segment and not J.loading and not InCombatLockdown() then
        checkpoint()
        J.try("talents", J.readTalents)
    end
end)

SLASH_GORACHRONICLE1 = "/gwow"
SlashCmdList.GORACHRONICLE = function(msg)
    local s = J.segment
    if msg == "debug" then
        print("GORA · " .. (J.lastError or "Ошибок нет") .. " " .. (J.errorText or ""))
        return
    end
    if not s then print("GORA · Сбор не запущен. /gwow debug") return end
    local note = msg:match("^note%s+(.+)$")
    if note then
        J.record("note", { text = note }, true)
        print("GORA · Заметка добавлена.")
    elseif msg == "photo" then
        J.shot = J.now()
        Screenshot()
    else
        local n, xp, quests, deaths = 0, 0, 0, 0
        local seconds, kills, partial = 0, nil, false
        local segments = J.character.segments
        for i = #segments, 1, -1 do
            local part = segments[i]
            if part.session ~= s.session then break end
            n, xp = n + #part.events, xp + part.xpGained
            quests, deaths = quests + part.quests, deaths + part.deaths
            seconds = seconds + (part.endedAt or J.now()) - part.startedAt
            if part.kills then kills = (kills or 0) + part.kills.total end
            if not part.kills or (part.errors and part.errors.PARTY_KILL) then partial = true end
        end
        print(("|cffdda95aGORA|r · %s · ур. %s · +%d опыта · заданий %d · смертей %d · событий %d")
            :format(J.character.name or "Герой", J.level or "?", xp, quests, deaths, n))
        local rate = seconds > 0 and math.floor(xp * 3600 / seconds + 0.5) or "—"
        local total = kills and ((partial and "от " or "") .. kills) or "нет данных"
        print("Опыта в час · " .. rate .. "   Убийства с учётом группы · " .. total)
        print("/gwow note Текст · /gwow photo · /reload для сохранения")
    end
end
