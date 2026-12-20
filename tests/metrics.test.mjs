import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMetrics, emptyMetrics, finishMetrics } from '../apps/web/server/utils/metrics.ts'

const segment = { startedAt: 10, endedAt: 110, initial: {}, quests: 0, events: [] }
const zero = { total: 0, personal: 0, unknown: 0 }

test('a fight spanning a reload counts once and excludes downtime', () => {
  const m = emptyMetrics(11)
  const open = addMetrics(m, {
    ...segment, quests: 1, kills: { total: 4, personal: 2, unknown: 1 },
    events: [
      { kind: 'afk', t: 15, active: true },
      { kind: 'afk', t: 25, active: false },
      { kind: 'quest', t: 26, rewardXP: 75 },
      { kind: 'money', t: 26, delta: 111 },
      { kind: 'inCombat', t: 30, active: true },
      { kind: 'inCombat', t: 40, active: true },
      { kind: 'loot', t: 70, count: 6 },
    ],
  }, false, true)
  assert.equal(open, true)
  const stillOpen = addMetrics(m, {
    ...segment, startedAt: 150, endedAt: 250, initial: { inCombat: true },
    kills: { total: 1, personal: 1, unknown: 0 },
    events: [
      { kind: 'inCombat', t: 160, active: false },
      { kind: 'loot', t: 165 },
      { kind: 'money', t: 180, delta: -20 },
      { kind: 'inCombat', t: 198, active: true },
      { kind: 'inCombat', t: 203, active: false },
      { kind: 'afk', t: 241, active: true },
    ],
  }, open, false)
  assert.equal(stillOpen, false)
  finishMetrics({ metrics: m, xp: 123, duration: 200, highlights: [] })
  assert.equal(m.fights, 2)
  assert.equal(m.combatSeconds, 95)
  assert.equal(m.afkSeconds, 19)
  assert.equal(m.xpPerHour, 2214)
  assert.equal(m.questXP, 75)
  assert.equal(m.received, 111)
  assert.equal(m.spent, 20)
  assert.equal(m.items, 7)
  assert.deepEqual(m.kills, { total: 5, personal: 3, unknown: 1, partial: false })
})

test('old, partial, missing and known zero counts stay distinct', () => {
  const m = emptyMetrics(15)
  addMetrics(m, { ...segment, quests: 1 }, false, true)
  finishMetrics({ metrics: m, xp: 0, duration: 0, highlights: [] })
  assert.equal(m.kills, null)
  assert.equal(m.xpPerHour, null)
  assert.equal(m.questXP, null)
  addMetrics(m, { ...segment, kills: zero }, false, false)
  assert.deepEqual(m.kills, { ...zero, partial: true })
  const tracked = emptyMetrics(15)
  addMetrics(tracked, { ...segment, kills: zero }, false, true)
  assert.deepEqual(tracked.kills, { ...zero, partial: false })
  addMetrics(tracked, segment, false, false)
  assert.equal(tracked.kills.partial, true)
  const failed = emptyMetrics(15)
  addMetrics(failed, { ...segment, kills: zero, errors: { PARTY_KILL: 1 } }, false, true)
  assert.equal(failed.kills.partial, true)
})
