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
