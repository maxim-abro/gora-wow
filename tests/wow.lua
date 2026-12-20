guid, player, class = "P001", "Лира", "DRUID"
time, level, xp, money = 1797696000, 30, 900, 200000
x, rank, form, weapon = 0.53, 49, 0, 33
SlashCmdList = {}
local timers, events, handler
function resetUI() timers, events = {}, {} end
function CreateFrame()
    return {
        SetScript = function(_, _, fn) handler = fn end,
        RegisterEvent = function(_, name)
            if name == unsupportedEvent then return false end
            events[name] = true
        end
    }
end
function fire(name, ...)
    assert(events[name], name)
    handler(nil, name, ...)
end
function latest()
    local t = GoraChronicleDB.characters[guid].segments
    return t[#t]
end
function count(kind)
    local n = 0
    for _, v in ipairs(latest().events) do if v.kind == kind then n = n + 1 end end
    return n
end
function journalError() return next(latest().errors) end

C_Timer = {}
function C_Timer.NewTicker(n, f) timers[#timers+1] = { at=time+n, step=n, cb=f } end
function C_Timer.After(n, f) timers[#timers+1] = { at=time+n, cb=f } end
function advance(n)
    for _ = 1, n do
        time = time + 1
        for _, task in ipairs(timers) do
            if task.at == time then
                if task.step then task.at = time + task.step end
                task.cb()
            end
        end
    end
end
function GetServerTime() return time end
function UnitGUID() return guid end
function UnitClass() return "Класс", class end
function UnitName() return player end
function UnitFactionGroup() return "Alliance" end
function UnitRace() return "Дворф" end
function UnitLevel() return level end
function UnitXP() return xp end
function UnitXPMax() return 1000 end
function GetXPExhaustion() return 50 end
function UnitStat() return 39, 43 end
function UnitArmor() return 540, 610 end
function UnitPowerType() if class == "DRUID" then return 0,"MANA" else return 1,"RAGE" end end
function UnitPowerMax(_, kind) return kind == 0 and 890 or 100 end
function UnitAttackPower() return 100, 25, -5 end
function GetCritChance() return 7.5 end
function GetDodgeChance() error("unavailable") end
function GetInventoryItemDurability() return 33, 54 end
C_Item = {
    GetItemInfo = function() return "Секира", nil, 2, 10, 5, "Оружие", "Топоры", 1, "INVTYPE_WEAPON", 132402 end,
    GetItemStats = function() return { ITEM_MOD_STRENGTH_SHORT = 4 } end,
}
function UnitHealthMax() return 1200 end
function GetMoney() return money end
function GetLocale() return "ruRU" end
function GetRealmName() return "Test" end
function GetCurrentRegionName() return "EU" end
function GetBuildInfo() return "1.60.1", "TEST" end
function GetRealZoneText() return "Лок Модан" end
function GetSubZoneText() return "Телсамар" end
function GetInstanceInfo() return "Мир", "none" end
function GetNumGroupMembers() return 0 end
function UnitAffectingCombat() return false end
function UnitIsDeadOrGhost() return dead end
function UnitIsAFK() return false end
function InCombatLockdown() return false end
function GetShapeshiftForm() return form end
function GetShapeshiftFormID() return form end
function IsInInstance() return false end
function GetInventoryItemID(_, slot) if slot == 16 then return weapon end end
function GetInventoryItemLink() return "|Hitem:"..weapon.."|h[Секира]|h" end
C_Map = {
    GetBestMapForUnit = function() return 1432 end,
    GetMapInfo = function() return { name = "Лок Модан" } end,
    GetPlayerMapPosition = function() return { GetXY = function() return x, 0.37 end } end,
}
C_QuestLog = {
    GetTitleForQuestID = function() return "В глубь гор" end,
    GetNumQuestLogEntries = function() return 0 end,
    GetAllCompletedQuestIDs = function() return { 21, 22 } end
}
C_SkillInfo = {
    GetNumSkillLines = function() return 1 end,
    GetSkillLineInfo = function() return { skillID=44, name="Топоры", rank=rank, maxRank=60 } end
}
C_Container = { GetContainerNumSlots = function() return 0 end }
function serialize(v)
    if type(v) == "string" then return string.format("%q", v) end
    if type(v) ~= "table" then return tostring(v) end
    local out = {}
    for key, value in pairs(v) do
        table.insert(out, "["..serialize(key).."] = "..serialize(value)..",")
    end
    return "{\n"..table.concat(out,"\n").."\n}"
end
