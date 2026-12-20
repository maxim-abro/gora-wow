local _, J = ...
local read = J.read

-- Link text and the viewer level can change without a new item in the slot.
local function identity(link)
    if not link then return end
    local raw = link:match("|H(item:[^|]+)|h")
    if not raw then return link end
    local fields = {}
    for value in (raw .. ":"):gmatch("([^:]*):") do fields[#fields+1] = value end
    if #fields >= 10 then fields[10] = "" end
    return table.concat(fields, ":")
end

local function item(slot, initial)
    local id = read(GetInventoryItemID("player", slot))
    local link = id and read(GetInventoryItemLink("player", slot))
    local old = J.gear[slot]
    if id and not link and old and old.id == id then return end
    if not id and not old then return end
    if old and id == old.id and (not old.link or identity(old.link) == identity(link)) then
        if link then old.link = link end
        return
    end
    local nextItem = id and { id = id, link = link } or nil
    J.gear[slot] = nextItem
    if not initial then
        J.defer("stats", J.sampleStats)
        J.record("equipment", { slot = slot, before = old, after = nextItem }, true)
    end
end

function J.equipment(initial)
    J.gear = J.gear or {}
    for slot = 1, 19 do item(slot, initial) end
end

J.on("PLAYER_EQUIPMENT_CHANGED", function(slot)
    if read(slot) and slot >= 1 and slot <= 19 then item(slot) end
end)

-- Compare totals by item ID, so moving a stack between bags has no effect.
-- A bag change alone cannot establish that an item was looted.
function J.inventory()
    if not C_Container then return end
    local bags = {}
    for bag = 0, (NUM_BAG_SLOTS or 4) do
        for slot = 1, C_Container.GetContainerNumSlots(bag) do
            local info = C_Container.GetContainerItemInfo(bag, slot)
            if info then
                local id, count = read(info.itemID), read(info.stackCount)
                if not id or not count or read(info.isLocked) then
                    J.defer("inventory", J.inventory)
                    return
                end
                local row = bags[id] or { count = 0, link = read(info.hyperlink) }
                row.count = row.count + count
                bags[id] = row
            end
        end
    end
    local last = J.character.bags
    if last then
        for id, row in pairs(bags) do
            local delta = row.count - (last[id] and last[id].count or 0)
            if delta ~= 0 then J.record("bag", { id = id, delta = delta, link = row.link }) end
        end
        for id, row in pairs(last) do
            if not bags[id] then J.record("bag", { id = id, delta = -row.count, link = row.link }) end
        end
    end
    J.character.bags = bags
end

J.on("BAG_UPDATE_DELAYED", function() J.defer("inventory", J.inventory) end)
J.on("CHAT_MSG_LOOT", function(message, ...)
    local sender = select(11, ...)
    if read(sender) ~= UnitGUID("player") or not read(message) then return end
    local link = message:match("(|Hitem:.-|h.-|h)")
    if link then
        J.record("loot", { id = tonumber(link:match("item:(%d+)")), link = link,
            count = tonumber(message:match("[xх](%d+)%.?$")) or 1 }, true)
    end
end)

-- Keep a baseline for every skill ID, including cap changes and rank resets.
-- Forever can report the same profession twice in one scan under different IDs.
local function trackSkill(id, name, value, max, gains)
    if not id or not value then return end
    local skills = J.character.skill
    local old = skills[id]
    skills[id] = { name = name, value = value, max = max }
    if not old or value <= old.value then return end
    local key = table.concat({ name or id, old.value, value }, "\031")
    if gains[key] then return end
    gains[key] = true
    J.record("skill", { id = id, name = name, previous = old.value, value = value, max = max })
end

function J.skills()
    if not C_SkillInfo then return end
    J.character.skill = J.character.skill or {}
    local gains = {}
    for i = 1, C_SkillInfo.GetNumSkillLines() do
        local v = C_SkillInfo.GetSkillLineInfo(i)
        if v and not v.isHeader then
            local name = read(v.name)
            if name == "" then name = nil end
            trackSkill(read(v.skillID) or name, name, read(v.rank), read(v.maxRank), gains)
        end
    end
end

local function trackReputation(id, name, value, max)
    if not id or not value then return end
    local values = J.character.reputation or {}
    J.character.reputation = values
    local old = values[id]
    if old and (old.value ~= value or old.max ~= max) then
        J.record("reputation", { id = id, name = name, previous = old.value, value = value, max = max })
    elseif not old and J.character.reputationReady then
        J.record("reputation", { id = id, name = name, value = value, max = max, discovered = true })
    end
    values[id] = { name = name, value = value, max = max }
end

function J.factions()
    if not C_Reputation then return end
    for i = 1, C_Reputation.GetNumFactions() do
        local v = C_Reputation.GetFactionDataByIndex(i)
        if v and (not v.isHeader or v.isHeaderWithRep) then
            trackReputation(read(v.factionID), read(v.name), read(v.currentStanding), read(v.reaction))
        end
    end
    if J.character.reputation then J.character.reputationReady = true end
end

J.on("SKILL_LINES_CHANGED", function() J.defer("skills", J.skills) end)
J.on("UPDATE_FACTION", function() J.defer("factions", J.factions) end)

-- Keep names for new entries even when the offline catalog predates the client.
local function talentInfo(config, entryID)
    local entry = C_Traits.GetEntryInfo(config, entryID)
    if not entry or not read(entry.definitionID) then return end
    local definition = C_Traits.GetDefinitionInfo(entry.definitionID)
    if not definition then return end
    local spell = read(definition.spellID)
    local name = read(definition.overrideName)
    if (not name or name == "") and spell and C_Spell then name = read(C_Spell.GetSpellName(spell)) end
    return { name = name, spell = spell, max = read(entry.maxRanks) }
end

function J.readTalents(initial)
    if not C_ClassTalents or not C_Traits then return end
    local id = C_ClassTalents.GetActiveConfigID()
    local config = id and C_Traits.GetConfigInfo(id)
    if not config or not config.treeIDs or #config.treeIDs == 0 then return end
    local ranks, info, complete = {}, {}, true
    for _, tree in ipairs(config.treeIDs) do
        local nodes = C_Traits.GetTreeNodes(tree)
        if not nodes or #nodes == 0 then return end
        for _, nodeID in ipairs(nodes) do
            local node = C_Traits.GetNodeInfo(id, nodeID)
            local rank = node and (read(node.ranksPurchased) or read(node.currentRank))
            if not rank then complete = false end
            if rank and rank > 0 then
                local entry = node.activeEntry and read(node.activeEntry.entryID)
                local key = entry or nodeID
                ranks[key] = rank
                if entry then
                    local ok, detail = pcall(talentInfo, id, entry)
                    if ok then info[key] = detail end
                end
            end
        end
    end
    -- A partial scan at login can still reveal active talents. Never erase a good snapshot with it.
    local old = J.talents
    if not complete then
        if not next(ranks) then return end
        for key in pairs(old or {}) do if not ranks[key] then return end end
    end
    J.talents, J.talentInfo = ranks, info
    if not initial then
        local changed = not old
        for k, v in pairs(old or {}) do if ranks[k] ~= v then changed = true end end
        for k, v in pairs(ranks) do if not old or old[k] ~= v then changed = true end end
        if changed then J.record("talents", { ranks = ranks, config = id }) end
    end
end

J.on("PLAYER_TALENT_UPDATE ACTIVE_TALENT_GROUP_CHANGED TRAIT_CONFIG_UPDATED", function()
    J.defer("talents", J.readTalents)
end)

function J.questLog()
    local api = C_QuestLog
    if not api then return end
    local active = {}
    for i = 1, api.GetNumQuestLogEntries() do
        local q = api.GetInfo(i)
        if q and not q.isHeader and read(q.questID) then
            active[q.questID] = read(q.title) or true
        end
    end
    J.character.activeQuests = active
    if not J.checkedCompleted and api.GetAllCompletedQuestIDs then
        local list = api.GetAllCompletedQuestIDs()
        if list and #list > 0 then
            J.character.completed = J.character.completed or {}
            for _, id in ipairs(list) do J.character.completed[id] = true end
            J.checkedCompleted = true
        end
    end
end

local function title(id)
    local name = (J.character.activeQuests or {})[id]
    if type(name) == "string" then return name end
    if C_QuestLog and C_QuestLog.GetTitleForQuestID then
        return read(C_QuestLog.GetTitleForQuestID(id))
    end
end

J.on("QUEST_LOG_UPDATE", function() J.defer("quests", J.questLog) end)
J.on("QUEST_ACCEPTED", function(id)
    if not read(id) then return end
    J.record("accepted", { id = id, name = title(id) }, true)
    J.defer("quests", J.questLog)
end)
J.on("QUEST_REMOVED", function(id)
    if not read(id) then return end
    -- Removal can also accompany a turn-in. Never count it as an abandonment.
    J.record("removed", { id = id, name = title(id) })
    J.defer("quests", J.questLog)
end)
J.on("QUEST_TURNED_IN", function(id, xp, money)
    if not read(id) then return end
    J.character.completed = J.character.completed or {}
    J.character.completed[id] = true
    J.segment.quests = J.segment.quests + 1
    J.record("quest", { id = id, name = title(id), rewardXP = read(xp), rewardMoney = read(money) }, true)
    J.defer("quests", J.questLog)
end)
