local _, J = ...
J.handlers, J.pending = {}, {}
J.now = GetServerTime

-- Never put a restricted value in SavedVariables. Optional readers fail independently.
function J.read(v)
    if issecretvalue and issecretvalue(v) then return nil end
    return v
end

function J.try(name, fn, ...)
    local ok, err = pcall(fn, ...)
    if ok then return end
    local stats = J.segment and J.segment.errors
    if stats then stats[name] = (stats[name] or 0) + 1 end
    if not J.lastError then
        J.lastError = name
        print("|cffffb761GORA|r · Ошибка " .. name .. ". Подробности — /gwow debug")
    end
    if J.read(err) and type(err) == "string" then J.errorText = err end
end

function J.on(events, fn)
    for event in events:gmatch("%S+") do
        assert(not J.handlers[event], event)
        J.handlers[event] = fn
    end
end

function J.defer(name, fn)
    if J.pending[name] then return end
    J.pending[name] = fn
    C_Timer.After(1, function()
        if J.segment and J.pending[name] == fn then
            J.pending[name] = nil
            J.try(name, fn)
        end
    end)
end

function J.position()
    if not C_Map or IsInInstance() then return end
    local id = J.read(C_Map.GetBestMapForUnit("player"))
    if not id then return end
    local pos = J.read(C_Map.GetPlayerMapPosition(id, "player"))
    if not pos then return end
    local x, y = pos:GetXY()
    if not J.read(x) or not J.read(y) or (x == 0 and y == 0) then return end
    return id, math.floor(x * 10000 + 0.5), math.floor(y * 10000 + 0.5)
end

function J.record(kind, fields, pinpoint)
    local s = J.segment
    local event = fields or {}
    event.kind, event.t = kind, J.now()
    event.level = J.level
    event.zone = J.zone
    if pinpoint then
        local ok, id, x, y = pcall(J.position)
        if ok then event.map, event.x, event.y = id, x, y end
        event.form = J.form
    end
    s.events[#s.events + 1] = event
end

function J.flushXP()
    if J.bucket and J.bucket > 0 then
        J.record("xp", { amount = J.bucket })
    end
    J.bucket = 0
end

function J.progress()
    local level = J.read(UnitLevel("player"))
    local xp = J.read(UnitXP("player"))
    local cap = J.read(UnitXPMax("player"))
    if not level or level < 1 or not xp or not cap then return end
    if J.level and level < J.level then return end
    if J.level and J.xp then
        local delta = xp - J.xp
        if level > J.level then
            J.flushXP()
            delta = level == J.level + 1 and (J.cap - J.xp + xp) or 0
        elseif delta < 0 then
            -- The bar can reset before UnitLevel catches up.
            return
        end
        if delta > 0 then
            J.bucket = J.bucket + delta
            J.segment.xpGained = J.segment.xpGained + delta
        end
    end
    local old = J.level
    J.level, J.xp, J.cap = level, xp, cap
    if old and level > old then
        J.record("level", { previous = old, snapshot = J.snapshot() }, true)
    end
end

function J.money()
    local copper = J.read(GetMoney())
    if not copper then return end
    if J.copper and copper ~= J.copper then
        J.record("money", { delta = copper - J.copper, balance = copper })
    end
    J.copper = copper
end

function J.snapshot()
    local snap = {
        level = J.level, xp = J.xp, cap = J.cap, money = J.copper,
        zone = J.zone, subzone = J.subzone, form = J.form, formName = J.formName, instance = J.instance,
        stats = {}, gear = {}, talents = {}, played = J.played, playedLevel = J.playedLevel,
        playedAt = J.playedAt, rested = GetXPExhaustion and J.read(GetXPExhaustion()) or nil,
    }
    for k, v in pairs(J.gear or {}) do snap.gear[k] = v end
    for k, v in pairs(J.talents or {}) do snap.talents[k] = v end
    J.try("stats", function()
        for i = 1, 5 do
            local base, effective = UnitStat("player", i)
            snap.stats[i] = { base = J.read(base), effective = J.read(effective) }
        end
        snap.health = J.read(UnitHealthMax("player"))
        if UnitArmor then
            local _, armor = UnitArmor("player")
            snap.armor = J.read(armor)
        end
    end)
    return snap
end

-- One physical file save per segment. A UI reload continues the same logical session.
function J.begin(reload)
    local guid = J.read(UnitGUID("player"))
    if not guid then
        C_Timer.After(1, function()
            if not J.segment then J.try("start", J.begin, reload) end
        end)
        return
    end
    if not GoraChronicleDB then
        GoraChronicleDB = { schema = 1, serial = 0, characters = {} }
    end
    local db = GoraChronicleDB
    if db.schema ~= 1 then
        print("GORA · Неизвестная версия данных. Сбор отключён.")
        return
    end
    local c = db.characters[guid] or { segments = {} }
    db.characters[guid], J.character = c, c
    local _, class = UnitClass("player")
    c.name = J.read(UnitName("player")) or c.name or "Герой"
    c.class = J.read(class) or c.class or "UNKNOWN"
    c.race = J.read(UnitRace("player"))
    c.realm = GetRealmName()
    c.region = GetCurrentRegionName and GetCurrentRegionName() or nil
    c.faction = UnitFactionGroup("player")
    local version, build = GetBuildInfo()
    local prev = c.segments[#c.segments]
    db.serial = db.serial + 1
    local start = J.now()
    local id = start .. "-" .. db.serial
    local s = {
        id = id, session = reload and prev and prev.session or id,
        startedAt = start, reload = reload, build = build, version = version, locale = GetLocale(),
        events = {}, route = {}, errors = {}, xpGained = 0, quests = 0, deaths = 0,
    }
    J.segment, c.segments[#c.segments + 1] = s, s
    J.bucket = 0
    J.try("progress", J.progress)
    J.try("money", J.money)
    J.try("world", J.world, true)
    J.try("form", J.updateForm, true)
    J.try("state", J.state, true)
    J.try("equipment", J.equipment, true)
    J.try("talents", J.readTalents, true)
    s.initial = J.snapshot()
    s.initial.afk, s.initial.inCombat, s.initial.dead = J.afk, J.inCombat, J.dead
    J.defer("inventory", J.inventory)
    J.defer("skills", J.skills)
    J.defer("factions", J.factions)
    J.defer("quests", J.questLog)
    if not reload and RequestTimePlayed then J.try("played", RequestTimePlayed) end
end

J.on("TIME_PLAYED_MSG", function(total, current)
    J.played, J.playedLevel, J.playedAt = J.read(total), J.read(current), J.now()
    J.record("played", { total = J.played, current = J.playedLevel })
end)
J.on("PLAYER_MONEY", J.money)
J.on("PLAYER_XP_UPDATE", function(unit)
    if J.read(unit) == "player" then J.progress() end
end)
J.on("PLAYER_LEVEL_UP", function()
    J.defer("progress", J.progress)
end)
