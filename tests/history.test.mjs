import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activityDays, activitySeries, calendarYear, deathLog, killsIn, located, midnight, moveDay, progression, sumDays } from '../apps/web/app/history.ts'
import { summarizeInterval } from '../apps/web/server/utils/history.ts'
import { heatZones, groupCells } from '../apps/web/shared/heat.ts'

function segment(overrides = {}) {
  return {
    startedAt: 100, endedAt: 200, initial: { level: 11, xp: 90, cap: 100 },
    final: { level: 12, xp: 30, cap: 150 }, xpGained: 40, kills: { total: 5 },
    events: [{ kind: 'level', t: 160, level: 12, killsAtLevel: 3, snapshot: { cap: 150, xp: 2 } }],
    ...overrides,
  }
}

test('split overflow XP and cumulative party kills across levels, excluding offline and reload time', () => {
  const first = summarizeInterval(segment()).interval
  const next = summarizeInterval(segment({
    startedAt: 300, endedAt: 500, initial: { level: 12, xp: 30, cap: 150 },
    final: { level: 14, xp: 50, cap: 300 }, xpGained: 370,
    events: [
      { kind: 'death', t: 315 },
      { kind: 'level', t: 360, level: 13, killsAtLevel: 2, snapshot: { cap: 200, xp: 1 } },
      { kind: 'level', t: 470, level: 14, killsAtLevel: 5, snapshot: { cap: 300, xp: 1 } },
    ],
  })).interval
  const results = progression([{ level: 14, armory: { xp: 50, cap: 300 }, intervals: [next, first] }])
  assert.deepEqual(results.rows.map(r => [r.level, r.xp, r.kills, r.deaths, r.seconds]), [
    [14, 50, 0, 0, 30], [13, 200, 3, 0, 110], [12, 150, 4, 1, 100], [11, 10, 3, 0, 60],
  ])
  assert(results.rows.at(-1).partial)
  assert.equal(results.fastest.level, 12)
  assert.equal(results.slowest.level, 13)
  assert.equal(results.eta, 150)
})

test('old multi-level saves, missing XP and discontinuities do not invent kill splits or records', () => {
  const old = segment()
  delete old.events[0].killsAtLevel
  const first = summarizeInterval(old).interval
  assert.deepEqual(first.levels.map(l => l.kills), [null, null])
  const partial = summarizeInterval(segment({
    initial: { level: 12, xp: 40, cap: 150 }, final: { level: 13, xp: 1 },
    startedAt: 200, endedAt: 300, xpGained: 111,
    events: [{ kind: 'level', t: 240, level: 13 }],
  })).interval
  const results = progression([{ intervals: [first, partial] }])
  assert(results.rows[1].partial)
  assert.equal(results.fastest, undefined)
  assert.equal(results.eta, null)
  assert.equal(summarizeInterval(segment({ xpGained: 45 })).interval.levels[0].xp, null)
  assert.equal(summarizeInterval(segment({ kills: { total: 0 } })).interval.levels[0].kills, 0)
})

test('survival carries through saves, excludes ghost and offline time, history includes unmapped deaths', () => {
  const one = segment({ events: [{ kind: 'death', t: 140, map: 1, x: 0, y: 1 }] })
  const a = summarizeInterval(one, 55)
  assert.equal(a.alive, null)
  const two = segment({ startedAt: 800, endedAt: 920, initial: { level: 12, dead: true }, events: [
    { kind: 'resurrect', t: 810 }, { kind: 'death', t: 860 }, { kind: 'resurrect', t: 900 },
  ] })
  const b = summarizeInterval(two, a.alive)
  assert.equal(b.alive, 20)
  const log = deathLog([{ highlights: one.events }, { highlights: two.events }])
  assert.deepEqual(log.map(d => [d.event.aliveSeconds, located(d.event)]), [[50, false], [95, true]])
  assert.equal(summarizeInterval(segment({ initial: { level: 11, dead: false } }), null).alive, 100)
})

test('activity shares local days with journal, counts events by clock, and splits timed kills at midnight', () => {
  const t = new Date(2026, 11, 25).getTime() / 1000
  const s = segment({
    startedAt: t - 60, endedAt: t + 20, kills: { total: 3 }, killTimes: [t - 5, t, t + 3],
    events: [
      { t: t - 6, kind: 'xp', amount: 25 }, { t: t - 3, kind: 'quest' },
      { t, kind: 'level', level: 12 }, { t: t + 4, kind: 'xp', amount: 15 }, { t: t + 10, kind: 'death' },
    ],
  })
  const { interval } = summarizeInterval(s)
  const daily = activityDays([{ intervals: [interval], highlights: s.events }])
  assert.deepEqual(daily.get(moveDay(t, -1)), { seconds: 60, xp: 25, levels: 0, quests: 1, deaths: 0 })
  assert.deepEqual(daily.get(t), { seconds: 20, xp: 15, levels: 1, quests: 0, deaths: 1 })
  const week = activitySeries(daily, t, 'week', [interval])
  assert.equal(week.length, 7)
  assert.equal(week[3].kills, 1)
  assert.equal(week[4].kills, 2)
  assert.equal(sumDays(week).xp, 40)
  assert.equal(sumDays(activitySeries(daily, t, 'year', [interval])).seconds, 80)
  delete interval.killTimes
  assert.deepEqual(killsIn([interval], t, t + 100), { kills: null, incomplete: true })
  assert.deepEqual(killsIn([interval], t - 70, t + 100), { kills: 3, incomplete: false })
  assert.deepEqual(killsIn([interval, { start: t, end: t + 12, kills: 4 }], t, t + 100), { kills: 4, incomplete: true })
})

test('calendar covers leap day, Monday-based weeks and all 54 columns when needed', () => {
  assert.equal(calendarYear(2024).length, 366)
  assert.equal(calendarYear(2024)[0].weekday, 1)
  assert.equal(calendarYear(2012).at(-1).week, 54)
  const feb = midnight(new Date(2024, 1, 6, 9).getTime() / 1000)
  assert.equal(activitySeries(new Map(), feb, 'month', []).length, 29)
  assert.equal(calendarYear(2025).length, 365)
})

test('heat uses seconds rather than sample count and never connects two saves or an instance', () => {
  const p = (t, x, map = 1426) => ({ t, x, y: 150, map })
  const zones = heatZones([
    { route: [p(0, 100), p(90, 400), p(95, 410), p(100, 420)], end: 105 },
    { route: [p(400, 100), p(410, 200, 1415), p(430, 200, 1439)], end: 445 },
    { route: [p(900, 1200)], entries: [910], end: 1500 },
  ])
  assert.deepEqual(zones.map(z => [z.map, z.seconds]), [[1426, 120], [1439, 15]])
  assert.equal(zones[0].cells[0].seconds, 95)
  assert.equal(zones[0].cells[1].seconds, 15)
  assert.equal(groupCells(zones[0].cells, 500)[0].seconds, 110)
  assert.deepEqual(heatZones([{ route: [], end: 800 }]), [])
})

test('heat preserves confirmed stationary time before a map reset and ignores invalid points', () => {
  const zone = heatZones([{ end: 300, route: [
    { t: 0, x: -1, y: 100, map: 1426 },
    { t: 5, x: 1300, y: 100, map: 1426, seenUntil: 60 },
    { t: 295, x: 3400, y: 300, map: 1426, start: true },
  ] }])[0]
  assert.equal(zone.seconds, 65)
})
