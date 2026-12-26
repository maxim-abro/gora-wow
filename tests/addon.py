"""Load the production TOC with a small deterministic WoW event simulator."""
from pathlib import Path
from lupa.lua51 import LuaRuntime

root = Path(__file__).resolve().parents[1]
folder = root / 'apps/addon/GoraChronicle'
lua = LuaRuntime(unpack_returned_tuples=True)
lua.execute((root / 'tests/wow.lua').read_text())
scripts = [f for f in (folder / 'GoraChronicle.toc').read_text().splitlines() if f.endswith('.lua')]


def login(reload=False):
    lua.execute('resetUI()')
    ns = lua.table()
    for file in scripts:
        lua.compile((folder / file).read_text(), name=file)('GoraChronicle', ns)
    lua.globals().fire('PLAYER_ENTERING_WORLD', not reload, reload)
    lua.execute('advance(3); assert(not journalError())')


login()
lua.execute("""
fire("TIME_PLAYED_MSG", 53700, 256)
advance(270)
xp = 990
fire("PLAYER_XP_UPDATE", "player")
fire("QUEST_ACCEPTED", 401)
fire("CHAT_MSG_LOOT", "|Hitem:123:0|h[Руда]|h x3.", nil,nil,nil,nil,nil,nil,nil,nil,nil,nil, guid)
fire("QUEST_REMOVED", 401)
fire("QUEST_TURNED_IN", 401, 90, 1500)
money = money + 1500
fire("PLAYER_MONEY")
xp = 80
fire("PLAYER_XP_UPDATE", "player")
level = 31
fire("PLAYER_LEVEL_UP", level)
fire("PLAYER_XP_UPDATE", "player")
advance(10)
weapon = 44
fire("PLAYER_EQUIPMENT_CHANGED", 16)
fire("PLAYER_EQUIPMENT_CHANGED", 16)
form = 1
fire("UPDATE_SHAPESHIFT_FORM")
fire("UPDATE_SHAPESHIFT_FORM")
x = 0.62
advance(40)
SlashCmdList.GORACHRONICLE('note Дорога в Стальгорн')
fire("PLAYER_LOGOUT")
local s = latest()
assert(s.xpGained == 180 and s.quests == 1 and s.final.money == 201500)
assert(s.initial.gear[16].id == 33 and s.final.gear[16].id == 44)
assert(s.final.gear[16].durability == 33 and s.final.gear[16].quality == 2)
assert(s.final.attack == 120 and s.final.armor == 610 and s.final.dodge == nil)
assert(s.route[1].start and s.route[1].x == 5300 and not s.route[2].start)
assert(#s.route == 2 and s.final.level == 31)
assert(s.route[1].seenUntil > s.route[1].t + 270)
for _, e in ipairs(s.events) do
    if e.kind == "level" then assert(e.killsAtLevel == 0) end
end
assert(count("form") == 1 and count("equipment") == 1 and count("level") == 1)
assert(count("quest") == 1 and count("note") == 1)
assert(not journalError())
""")
login(True)
lua.execute("""
assert(latest().initial.level == 31)
assert(latest().session == GoraChronicleDB.characters[guid].segments[1].session)
dead = true
fire("PLAYER_DEAD")
fire("PLAYER_DEAD")
fire("PLAYER_ALIVE")
assert(count("resurrect") == 0)
dead = false
fire("PLAYER_UNGHOST")
assert(count("resurrect") == 1 and latest().deaths == 1)
advance(120)
x = 0.72
fire("PLAYER_LEAVING_WORLD")
fire("PLAYER_ENTERING_WORLD", false, false)
advance(4)
fire("PLAYER_LOGOUT")
assert(not journalError() and #GoraChronicleDB.characters[guid].segments == 2)
guid, player, class, level, xp, form = "P002", "Бран", "WARRIOR", 11, 0, 17
""")
login()
lua.execute("""
advance(640)
form = 18
fire("UPDATE_SHAPESHIFT_FORM")
rank = 55
fire("SKILL_LINES_CHANGED")
xp = 345
fire("PLAYER_XP_UPDATE", "player")
fire("ENCOUNTER_START", 123, "Хранитель", 1, 5)
fire("ENCOUNTER_END", 123, "Хранитель", 1, 5, 1)
advance(45)
fire("PLAYER_LOGOUT")
assert(count("form") == 1 and count("skill") == 1 and count("bossEnd") == 1)
assert(latest().xpGained == 345 and #latest().route == 1)
assert(not journalError())
""")
dest = root / '.local/fixture/WTF/Account/Demo/SavedVariables'
dest.mkdir(exist_ok=True, parents=True)
(dest / 'GoraChronicle.lua').write_text('GoraChronicleDB = ' + lua.eval('serialize(GoraChronicleDB)'))
print('Lua 5.1 · passed · 2 characters, 2 sessions, 3 segments')

# Full exit can invalidate the player before PLAYER_LOGOUT. Simulate both early
# and late invalidation and verify that /reload still prefers fresh values.
def exit_case(actions):
    lua.execute("""
        GoraChronicleDB = nil
        guid, class, level, form, weapon = 'EXIT', 'WARRIOR', 11, 17, 7
        hp, strength, armor = 500, 33, 320
        function UnitHealthMax() return hp end
        function UnitStat() return strength, strength end
        function UnitArmor() return armor, armor end
        function GetParryChance() return 0 end
        function unload() hp, strength, armor = 0, 0, 0 end
    """)
    login()
    lua.execute(actions + '\nassert(not journalError())')


exit_case("""
fire("PLAYER_REGEN_DISABLED")
level = 12
xp = 7
hp = 550
strength, armor = nil, nil
fire("PLAYER_XP_UPDATE", "player")
advance(2)
strength, armor, weapon = 38, 390, 8
fire("PLAYER_EQUIPMENT_CHANGED", 16)
fire("PLAYER_REGEN_ENABLED")
advance(2)
local sampled = time - 1
unload()
fire("PLAYER_LEAVING_WORLD")
fire("PLAYER_LOGOUT")
local s = latest().final
assert(s.level == 12 and s.xp == 7 and s.gear[16].id == 8)
assert(s.statsAt == sampled and s.health == 550 and s.armor == 390 and s.parry == 0)
assert(s.stats[1].effective == 38 and latest().initial.stats[1].effective == 33)
""")
exit_case("""
hp = 560
fire("PLAYER_LEAVING_WORLD")
unload()
fire("PLAYER_LOGOUT")
assert(latest().final.health == 560)
""")
exit_case("""
hp = 570
advance(15)
unload()
fire("PLAYER_LOGOUT")
assert(latest().final.health == 570)
""")
exit_case("""
hp = 580
fire("PLAYER_LOGOUT")
assert(latest().final.health == 580)
""")
exit_case("""
form = 18
fire("UPDATE_SHAPESHIFT_FORM")
unload()
fire("PLAYER_LOGOUT")
assert(latest().final.health == nil and not next(latest().final.stats))
""")
print('Lua 5.1 · passed · stat cache, combat, level, stance, logout and reload')

# Aliases must both advance their baseline even when only one event is emitted.
lua.execute("""
GoraChronicleDB = nil
guid = "SKILLS"
lines = {
    { skillID=10, name="Горное дело", rank=51, maxRank=75 },
    { skillID=11, name="Горное дело", rank=51, maxRank=75 },
    { skillID=12, name="Кулинария", rank=50, maxRank=75 },
    { skillID=13, name="Арбалеты", rank=4, maxRank=55 },
    { skillID=14, name="Топоры", rank=51, maxRank=55 },
}
C_SkillInfo.GetNumSkillLines = function() return #lines end
C_SkillInfo.GetSkillLineInfo = function(i) return lines[i] end
function rescan()
    fire("SKILL_LINES_CHANGED")
    advance(2)
end
""")
login()
lua.execute("""
assert(count("skill") == 0)
lines[1].rank, lines[2].rank, lines[5].rank = 52, 52, 52
lines[3].maxRank, lines[4].maxRank = 150, 60
lines[6] = { skillID=15, name="Рыбная ловля", rank=1, maxRank=75 }
rescan()
local skills = GoraChronicleDB.characters[guid].skill
assert(count("skill") == 2)
assert(skills[10].value == 52 and skills[11].value == 52)
assert(skills[12].max == 150 and skills[13].max == 60 and skills[15].value == 1)
lines[1], lines[2] = lines[2], lines[1]
lines[1].rank, lines[2].rank, lines[4].rank = 53, 53, 3
rescan()
assert(count("skill") == 3 and skills[13].value == 3)
lines[4].rank = 4
rescan()
rescan()
assert(count("skill") == 4)
local mining = 0
for _, e in ipairs(latest().events) do
    if e.kind == "skill" then
        assert(e.value > e.previous)
        if e.name == "Горное дело" then
            assert(e.previous == 51 + mining)
            mining = mining + 1
        end
    end
end
assert(mining == 2 and not journalError())
fire("PLAYER_LOGOUT")
""")
print('Lua 5.1 · passed · skill aliases, new skills, caps and rank changes')

# Talents can arrive after login. A temporary API outage must not clear the last build.
lua.execute("""
GoraChronicleDB = nil
guid, class, hp, strength, armor = 'KILLS', 'WARRIOR', 550, 38, 390
function UnitGUID(unit) if unit == 'pet' then return 'MY-PET' end return guid end
secret = {}
function issecretvalue(v) return v == secret end
talentRank = 2
C_ClassTalents = { GetActiveConfigID = function() return 1 end }
C_Traits = {
    GetConfigInfo = function() return {treeIDs = {1}} end,
    GetTreeNodes = function() return {12, 13} end,
    GetNodeInfo = function(_, id)
        if not talentRank then return end
        return {ranksPurchased = id == 12 and talentRank or 0, activeEntry = {entryID = id + 100}}
    end,
    GetEntryInfo = function() return {definitionID=34, maxRanks=3} end,
    GetDefinitionInfo = function() return {spellID=55} end,
}
C_Spell = {GetSpellName = function() return 'Ловкость' end}
""")
login()
lua.execute("""
local s = latest()
assert(s.initial.talentsKnown and s.initial.talents[112] == 2 and not s.initial.talents[113])
assert(s.initial.talentInfo[112].name == 'Ловкость' and s.initial.talentInfo[112].max == 3)
fire('PARTY_KILL', guid, 'victim-1')
fire('PARTY_KILL', guid, 'victim-1')
fire('PARTY_KILL', 'MY-PET', 'victim-2')
fire('PARTY_KILL', 'ALLY', 'victim-3')
fire('PARTY_KILL', secret, secret)
assert(s.kills.total == 4 and s.kills.personal == 2 and s.kills.unknown == 1)
assert(#s.killTimes == 4 and s.killTimes[4] == time)
talentRank = 3
fire('PLAYER_TALENT_UPDATE')
fire('TRAIT_CONFIG_UPDATED')
advance(2)
talentRank = nil
fire('PLAYER_TALENT_UPDATE')
advance(2)
fire('PLAYER_LOGOUT')
assert(s.initial.talents[112] == 2 and s.final.talents[112] == 3 and count("talents") == 1)
assert(not serialize(s):find('victim') and not journalError())
""")
login(True)
lua.execute("""
assert(not latest().initial.talentsKnown)
talentRank = 0
fire('TRAIT_CONFIG_UPDATED')
advance(2)
fire('PARTY_KILL', secret, secret)
fire('PARTY_KILL', secret, secret)
assert(latest().kills.total == 2 and latest().kills.unknown == 2)
local output, original = {}, print
print = function(text) table.insert(output, text) end
SlashCmdList.GORACHRONICLE('')
print = original
assert(output[2]:find('Убийства с учётом группы · 6'))
fire('PLAYER_LOGOUT')
assert(latest().final.talentsKnown and not next(latest().final.talents) and not journalError())
""")
lua.execute("unsupportedEvent = 'PARTY_KILL'")
login()
lua.execute("assert(latest().kills == nil and not journalError())")
print('Lua 5.1 · passed · talent snapshots, kills, pet, party, hidden GUIDs and /gwow')
