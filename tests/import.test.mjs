import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { cpSync, mkdtempSync, rmSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { readChronicle, readRoute } from '../apps/web/server/utils/store.ts'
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
  assert.equal(druid.xp, 180)
  assert.equal(druid.quests, 1)
  assert.equal(druid.gold, 1500)
  assert.equal(druid.deaths, 1)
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
