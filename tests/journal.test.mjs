import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterEvents, journalEvents } from '../apps/web/app/events.ts'
import { description, talentTrees } from '../apps/web/app/talents.ts'
import { eventLink, wowhead } from '../apps/web/app/wowhead.ts'

test('Wowhead links use the event entity, including removed gear, never the slot or skill ID', () => {
  const base = 'https://www.wowhead.com/forever/ru/'
  assert.equal(wowhead('spell', 99), base + 'spell=99')
  for (const kind of ['quest', 'accepted']) assert.equal(eventLink({ kind, id: 8 }), base + 'quest=8')
  const gear = { kind: 'equipment', before: { id: 16 }, slot: 1 }
  assert.equal(eventLink(gear), base + 'item=16')
  assert.equal(eventLink({ ...gear, after: { id: 100 } }), base + 'item=100')
  assert.equal(eventLink({ kind: 'loot', id: 13 }), base + 'item=13')
  assert.equal(eventLink({ kind: 'skill', id: 10 }), undefined)
  assert.equal(eventLink({ kind: 'equipment', slot: 4 }), undefined)
  for (const id of [null, 0, -2, 0.1, '12', 'https://example.com']) assert.equal(wowhead('quest', id), undefined)
})

test('filters combine categories, preserve order and match names, zones and localized links', () => {
  const events = [
    { kind: 'accepted', id: 8, name: 'Найти ключ', zone: 'Деревня' },
    { kind: 'skill', id: 4, name: 'Мечи', previous: 2, value: 3 },
    { kind: 'equipment', before: { id: 23, link: '|Hitem:23|h[Лёгкий меч]|h' } },
    { kind: 'loot', id: 30, name: 'Слиток', count: 4 },
    { kind: 'level', level: 11 },
    { kind: 'zone', zone: 'Лес', subzone: 'Ущелье' },
    { kind: 'quest', id: 8, name: 'Найти ключ', zone: 'Лес' },
  ]
  const { rows, filters } = journalEvents(events)
  assert.equal(filters.find(f => f.kind === 'quest').count, 2)
  assert.equal(filters.length, 6)
  assert.deepEqual(filterEvents(rows, ['quest', 'level'], '').map(r => r.index), [0, 4, 6])
  assert.deepEqual(filterEvents(rows, ['quest'], ' лес ').map(r => r.index), [6])
  assert.deepEqual(filterEvents(rows, [], 'легкий МЕЧ').map(r => r.title), ['Снято · Лёгкий меч'])
  assert.deepEqual(filterEvents(rows, ['skill'], 'Лес'), [])
  assert.deepEqual(filterEvents(rows, [], ''), rows)
  assert.equal(rows[3].title, 'Получено · Слиток × 4')
  assert.equal(rows[5].title, 'Ущелье')
})

test('talent ranks and prerequisites belong to one branch and unknown IDs remain visible', () => {
  const root = { id: 101, name: 'А', max: 3, points: 0, requires: [] }
  const child = { id: 102, name: 'Б', max: 1, points: 5, requires: [{ id: 101, rank: 3 }] }
  const branches = [
    { id: 1, nodes: [root, child, { ...root, id: 103 }] },
    { id: 2, nodes: [{ ...root, id: 201 }] },
  ]
  const first = talentTrees({ talents: { 101: 2, 103: 3, 201: 2 } }, branches)
  assert.equal(first.trees[0].nodes[1].locked, true)
  assert.equal(first.trees[0].nodes[1].requires[0].parent.id, 101)
  assert.equal(talentTrees({ talents: { 101: 3, 201: 2 } }, branches).trees[0].nodes[1].locked, true)
  const snapshot = { talents: { 101: 3, 103: 2, 999: 1 }, talentInfo: { 999: { name: 'Новый', spell: 432 } } }
  const { trees, unknown, total } = talentTrees(snapshot, branches)
  assert.equal(total, 6)
  assert.deepEqual(trees.map(t => t.points), [5, 0])
  assert.equal(trees[0].nodes[1].locked, false)
  assert.equal(trees[0].nodes[0].rank, 3)
  assert.equal(unknown[0].name, 'Новый')
  assert.equal(unknown[0].spell, 432)
  assert.equal(talentTrees(snapshot).unknown.length, 3)
})

test('Russian talent tooltips select the right word form and omit unrelated HTML tables', () => {
  const charges = '<!--singular:заряд:заряда:зарядов-->заряда:зарядов<!--singular-->'
  const ranks = { 1: '2 ' + charges + '<br /><b>Бонус</b><table>extra</table>', 2: '5 ' + charges }
  assert.equal(description(ranks, 1), '2 заряда\nБонус')
  assert.equal(description(ranks, 2), '5 зарядов')
  assert.equal(description(ranks, 3), undefined)
})

test('two quests of the same name are searchable by the ID that opens on Wowhead', () => {
  const events = [
    { kind: 'accepted', id: 92910, name: 'Урожай жнецов' },
    { kind: 'accepted', id: 92909, name: 'Урожай жнецов' },
    { kind: 'quest', id: 92910, name: 'Урожай жнецов' },
  ]
  const { rows } = journalEvents(events)
  assert.equal(filterEvents(rows, ['quest'], 'урожай').length, 3)
  const pair = filterEvents(rows, [], '92910')
  assert.deepEqual(pair.map(r => r.index), [0, 2])
  assert.ok(pair.every(r => r.href.endsWith('quest=92910') && r.title.includes('№92910')))
  assert.ok(filterEvents(rows, [], '92909')[0].href.endsWith('quest=92909'))
})
