import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { cpSync, mkdtempSync, rmSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { readChronicle } from '../apps/web/server/utils/store.ts'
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
