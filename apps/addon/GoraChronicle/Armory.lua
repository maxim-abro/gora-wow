local _, J = ...
local read = J.read

-- A cache miss or combat restriction on one field must not lose the entire snapshot.
local function query(fn, ...)
    if not fn then return end
    local ok, a, b, c = pcall(fn, ...)
    if ok then return read(a), read(b), read(c) end
end

local function describe(item)
    local name, _, quality, level, required, kind, subtype, _, _, texture =
        C_Item.GetItemInfo(item.link or item.id)
    item.name, item.quality, item.level = read(name), read(quality) or item.quality, read(level)
    item.required, item.kind, item.subtype = read(required), read(kind), read(subtype)
    item.texture = read(texture) or item.texture
end

local function snapshotItem(slot, original)
    local v = { id = original.id, link = original.link }
    v.texture = query(GetInventoryItemTexture, "player", slot)
    v.quality = query(GetInventoryItemQuality, "player", slot)
    v.durability, v.durabilityMax = query(GetInventoryItemDurability, slot)
    if C_Item and C_Item.GetItemInfo then pcall(describe, v) end
    if C_Item and v.link then
        local stats = query(C_Item.GetItemStats, v.link)
        if type(stats) == "table" then
            v.bonuses = {}
            for key, amount in pairs(stats) do
                if read(key) and type(key) == "string" and read(amount) and type(amount) == "number" then
                    v.bonuses[key] = amount
                end
            end
        end
    end
    return v
end

-- On full exit (unlike /reload), player APIs may already return zeros.
-- Keep one out-of-combat sample in memory, separate from equipment and XP.
local latest, latestLevel, latestForm

local function measure()
    local health = query(UnitHealthMax, "player")
    if not health or health <= 0 then return end
    local snap = { health = health, stats = {}, statsAt = J.now() }
    for i = 1, 5 do
        local base, effective = query(UnitStat, "player", i)
        if (effective or base or 0) > 0 then
            snap.stats[i] = { base = base, effective = effective }
        end
    end
    local base, effective = query(UnitArmor, "player")
    snap.armor = effective or base
    local power, token = query(UnitPowerType, "player")
    if power then
        snap.resource, snap.power = token, query(UnitPowerMax, "player", power)
    end
    local ap, positive, negative = query(UnitAttackPower, "player")
    if ap and positive and negative then snap.attack = ap + positive + negative end
    snap.crit, snap.dodge, snap.parry = query(GetCritChance), query(GetDodgeChance), query(GetParryChance)
    if not J.inCombat and not InCombatLockdown() and snap.armor and next(snap.stats) then
        latest, latestLevel, latestForm = snap, J.level, J.form
    end
    return snap
end

function J.sampleStats()
    if J.segment and not J.loading and not J.inCombat and not InCombatLockdown() then
        measure()
    end
end

function J.armory(snap, finishing)
    for slot, original in pairs(J.gear or {}) do
        local ok, v = pcall(snapshotItem, slot, original)
        snap.gear[slot] = ok and v or { id = original.id, link = original.link }
    end
    local current = measure()
    if finishing and latestLevel == snap.level and latestForm == snap.form and latest
        and (not current or not current.armor or not next(current.stats)) then
        current = latest
    end
    if current then
        for key, value in pairs(current) do snap[key] = value end
    end
end
