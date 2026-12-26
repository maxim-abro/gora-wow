import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { cpSync, mkdtempSync, rmSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { readChronicle, readHeat, readRoute } from '../apps/web/server/utils/store.ts'
import { parseSave } from '../apps/web/server/utils/savedVariables.ts'

test('file import is idempotent and reload joins the correct character session', t => {
  const dir = mkdtempSync(join(tmpdir(), 'gora-wow-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const read = () => readChronicle(dir, dir)
  assert.deepEqual(read().sessions, [])
  cpSync('.local/fixture', dir, { recursive: true })
  const file = join(dir, 'WTF/Account/Demo/SavedVariables/GoraChronicle.lua')
  const data = read()
  assert.equal(data.failed, 0)
  assert.equal(data.sessions.length, 2)
  const [warrior, druid] = data.sessions
  assert.equal(warrior.level, 11)
  assert.equal(druid.name, 'Лира')
  assert.equal(druid.intervals.length, 2)
  assert.equal(druid.intervals[0].start, druid.start)
  assert.equal(druid.intervals[1].end, druid.end)
  assert.equal(druid.intervals.reduce((sum, i) => sum + i.end - i.start, 0), druid.duration)
  assert.equal(druid.xp, 180)
  assert.equal(druid.quests, 1)
  assert.deepEqual(druid.highlights.filter(e => ['accepted', 'quest', 'removed'].includes(e.kind))
    .map(e => [e.kind, e.id]), [['accepted', 401], ['quest', 401]])
  const loot = druid.highlights.find(e => e.kind === 'loot')
  assert.equal(loot.name, 'Руда')
  assert.equal(loot.id, 123)
  assert.equal(loot.count, 3)
  assert.equal(loot.link, undefined)
  assert.equal(druid.metrics.items, 3)
  assert.equal(druid.gold, 1500)
  assert.equal(druid.deaths, 1)
  assert.equal(druid.metrics.questXP, 90)
  assert.equal(druid.metrics.received, 1500)
  assert.equal(druid.metrics.xpPerHour, Math.round(180 * 3600 / druid.duration))
  assert.deepEqual(druid.metrics.kills, { total: 0, personal: 0, unknown: 0, partial: false })
  assert.equal(warrior.metrics.skillGains['Топоры'], 6)
  assert.equal(Object.values(druid.forms).reduce((a,b) => a+b, 0), druid.duration)
  assert.equal(Object.keys(warrior.forms).length, 2)
  assert.equal(druid.highlights.find(e => e.kind === 'note').text, 'Дорога в Стальгорн')
  assert.equal(druid.armory.race, 'Дворф')
  assert.equal(druid.armory.power, 890)
  assert.equal(warrior.armory.resource, 'RAGE')
  assert.equal(druid.armory.stats[3].effective, 43)
  assert.equal(druid.armory.gear[16].bonuses.ITEM_MOD_STRENGTH_SHORT, 4)
  assert.equal(druid.armory.gear[16].id, 44)
  assert.equal(druid.highlights.find(e => e.kind === 'level').snapshot, undefined)
  assert.deepEqual(druid.intervals[0].levels.map(l => l.xp), [100, 80])
  assert.equal(druid.highlights.find(e => e.kind === 'death').aliveSeconds, druid.intervals[0].end - druid.start + 3)
  assert.deepEqual(readHeat('absent', dir), [])
  assert.equal(readHeat(warrior.character, dir)[0].seconds, warrior.duration)
  const path = readRoute(druid.id, dir)
  assert.equal(path.maps[1432], 'Лок Модан')
  assert.equal(path.route.length, druid.points)
  assert.deepEqual(path.route.map(p => [p.x, !!p.start]), [[5300,true],[6200,false],[6200,true],[7200,true]])
  assert.equal(readRoute(warrior.id, dir).route.length, 1)
  assert.equal(readRoute('no/such', dir), undefined)
  utimesSync(file, 100000, 100000)
  assert.deepEqual(read(), data)
  writeFileSync(file, 'GoraChronicleDB = {')
  assert.deepEqual(read(), { ...data, failed: 1 })
})
test('only literal assignments accepted, including WoW array shorthand', () => {
  assert.deepEqual(parseSave('GoraChronicleDB={schema=1,characters={p={name="X",class="DRUID",segments={}}}}').p.segments, [])
  for (const input of ['os.exit()', 'GoraChronicleDB={schema=1,characters={},x=func()}', 'GoraChronicleDB={schema=9,characters={}}']) {
    assert.throws(() => parseSave(input))
  }
})

test('armory follows the latest save, while each session keeps its own route', t => {
  const dir = mkdtempSync(join(tmpdir(), 'gora-wow-history-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync('.local/fixture', dir, { recursive: true })
  const file = join(dir, 'WTF/Account/Demo/SavedVariables/GoraChronicle.lua')
  const segment = (id, started, slot) => `{
    id="${id}", session="${id}", startedAt=${started}, endedAt=${started+90},
    xpGained=0, quests=0, deaths=0, initial={level=11}, final={level=11,gear={${slot}}},
    events={}, route={${id === 'old' ? '{t=10,map=1432,x=1234,y=5025}' : ''}},
  }`
  writeFileSync(file, `GoraChronicleDB={schema=1,characters={P1={
    name="A", class="WARRIOR", segments={${segment('old',10,'[16]={id=42}')},${segment('new',200,'')}}
  }}}`)
  const [last, old] = readChronicle(dir, dir).sessions
  assert.deepEqual(last.armory.gear, {})
  assert.equal(old.armory, undefined)
  assert.deepEqual(readRoute(last.id, dir).route, [])
  assert.deepEqual(readRoute(old.id, dir).route, [{ t: 10, map: 1432, x: 1234, y: 5025, start: true }])
})

test('legacy zeroed logout keeps final gear and separates earlier stats by level and stance', t => {
  const dir = mkdtempSync(join(tmpdir(), 'gora-wow-exit-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync('.local/fixture', dir, { recursive: true })
  const file = join(dir, 'WTF/Account/Demo/SavedVariables/GoraChronicle.lua')
  const segment = (id, level, form, stats) => `{
    id="${id}",session="${id}",startedAt=100,endedAt=220,xpGained=0,quests=0,deaths=0,
    initial={level=9,form=17,health=300,stats={{effective=30}},armor=400,parry=0,gear={[15]={id=2}}},
    final={level=${level},form=${form},xp=123,gear={[15]={id=3}},${stats}},
    events={{kind="level",t=130,snapshot={level=10,form=17,health=380,resource="RAGE",power=100,stats={{}}}}},
    route={},
  }`
  const empty = 'health=0,stats={{base=0,effective=0}},armor=0,attack=0,crit=0'
  const person = (id, ...args) => `${id}={name="${id}",class="WARRIOR",segments={${segment(id,...args)}}}`
  writeFileSync(file, `GoraChronicleDB={schema=1,characters={
    ${person('A', 10,17,empty)},${person('B', 9,17,empty)},${person('C', 9,18,empty)},
    ${person('D', 10,17,'health=399,armor=0,parry=0,stats={{effective=35}},statsAt=200')},
  }}`)
  const result = Object.fromEntries(readChronicle(dir, dir).sessions.map(s => [s.name, s.armory]))
  assert.equal(result.A.health, 380)
  assert.equal(result.A.statsAt, 130)
  assert.equal(result.A.power, 100)
  assert.equal(result.A.armor, undefined)
  assert.equal(result.A.previousStats.level, 9)
  assert.equal(result.A.previousStats.stats[1].effective, 30)
  assert.equal(result.A.previousStats.gear, undefined)
  assert.equal(result.B.gear[15].id, 3)
  assert.equal(result.B.xp, 123)
  assert.equal(result.B.health, 300)
  assert.equal(result.B.parry, 0)
  assert.equal(result.C.health, undefined)
  assert.equal(result.C.previousStats.form, 17)
  assert.equal(result.D.health, 399)
  assert.equal(result.D.armor, 0)
  assert.equal(result.D.statsAt, 200)
  assert.equal(result.D.previousStats, undefined)
})

test('existing sessions count only unique rank gains, including across reloads', t => {
  const dir = mkdtempSync(join(tmpdir(), 'gora-wow-skills-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync('.local/fixture', dir, { recursive: true })
  const file = join(dir, 'WTF/Account/Demo/SavedVariables/GoraChronicle.lua')
  const segment = (id, session, start, events) => `{
    id="${id}",session="${session}",startedAt=${start},endedAt=${start + 10},
    xpGained=0,quests=0,deaths=0,initial={level=12},final={level=12},events={${events}},route={}
  }`
  const gain = '{kind="skill",t=20,name="Горное дело",id=10,previous=51,value=52}'
  const first = segment('a', 's', 10, `
    {kind="skill",t=11,name="Кулинария",previous=50,value=50,max=150},
    {kind="skill",t=12,name="Арбалеты",previous=4,value=4,max=60},
    {kind="skill",t=13,name="Топоры",previous=4,value=3},
    {kind="skill",t=14,name="Кинжалы",value=1,discovered=true},
    ${gain},
    {kind="note",t=20,text="Заметка"},
    {kind="skill",t=20,name="Горное дело",id=11,previous=51,value=52},
    {kind="skill",t=20,name="Мечи",id=12,previous=51,value=52}
  `)
  const reload = segment('b', 's', 20, `
    ${gain},
    {kind="skill",t=20,name="Горное дело",id=10,previous=52,value=53},
    {kind="skill",t=21,id=17,previous=0,value=1},
    {kind="skill",t=21,id=18,previous=0,value=1}
  `)
  const other = segment('c', 's', 10, gain)
  writeFileSync(file, `GoraChronicleDB={schema=1,characters={
    A={name="A",class="WARRIOR",segments={${first},${reload}}},
    B={name="B",class="DRUID",segments={${other}}}
  }}`)
  const read = () => readChronicle(dir, dir).sessions
  const [a, b] = read()
  assert.equal(a.events, 6)
  assert.equal(a.metrics.kills, null)
  assert.equal(a.metrics.skillGains['Горное дело'], 2)
  assert.equal(a.metrics.skillGains['Кулинария'], undefined)
  assert.deepEqual(a.highlights.map(e => e.id ?? e.text), [10, 'Заметка', 12, 10, 17, 18])
  assert.equal(b.events, 1)
  assert.equal(b.highlights[0].value, 52)
  assert.deepEqual(read(), [a, b])
})

test('quests with identical titles keep distinct IDs and pair only within a character across sessions', t => {
  const dir = mkdtempSync(join(tmpdir(), 'gora-wow-quests-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync('.local/fixture', dir, { recursive: true })
  const file = join(dir, 'WTF/Account/Demo/SavedVariables/GoraChronicle.lua')
  const segment = (id, started, events) => `{
    id="${id}",session="${id}",startedAt=${started},endedAt=${started+90},
    xpGained=0,quests=0,deaths=0,initial={level=15},final={level=15},
    events={${events}},route={}
  }`
  const first = segment('first', 10, '{kind="accepted",id=92910,name="Урожай жнецов",t=20}')
  const second = segment('second', 140, `
    {kind="accepted",id=92909,name="Урожай жнецов",t=180},
    {kind="quest",id=92910,name="Урожай жнецов",t=183,rewardXP=800},
    {kind="removed",id=92910,t=183}
  `)
  const other = segment('other', 40, '{kind="quest",id=92910,name="Урожай жнецов",t=80}')
  writeFileSync(file, `GoraChronicleDB={schema=1,characters={
    A={name="A",class="WARRIOR",activeQuests={[92909]="Урожай жнецов"},segments={${first},${second}}},
    B={name="B",class="DRUID",segments={${other}}}
  }}`)
  const [last, unrelated, start] = readChronicle(dir, dir).sessions
  assert.equal(start.highlights[0].turnedInAt, 183)
  assert.equal(unrelated.highlights[0].acceptedAt, undefined)
  assert.equal(last.highlights[0].id, 92909)
  assert.equal(last.highlights[0].turnedInAt, undefined)
  assert.equal(last.highlights[0].inQuestLog, true)
  assert.equal(last.highlights[1].id, 92910)
  assert.equal(last.highlights[1].acceptedAt, 20)
})
