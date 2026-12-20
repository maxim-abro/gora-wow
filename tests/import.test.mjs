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
