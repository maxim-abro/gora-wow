import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildItinerary } from '../apps/web/app/itinerary.ts'

const point = (t, map, x = 200) => ({ t, map, x, y: 1200 })
const stop = (t, map, name) => ({ ...point(t, map), kind: 'quest', name })

test('opens the first detailed zone and plays all visits in time order', () => {
  const { zones, steps } = buildItinerary([
    point(0, 1415), point(5, 1426), point(10, 1426), point(12, 1415),
    point(16, 1432), point(20, 1426), point(30, 1426),
  ], [
    stop(0, 947, 'world'), stop(1, 1426, 'entrance'), stop(15, 1432, 'crossing'),
    stop(21, 1426, 'return'),
  ])
  assert.deepEqual([...zones.keys()], [1426, 1432])
  assert.deepEqual(steps.map(s => s.t), [1, 5, 10, 15, 16, 20, 21, 30])
  assert.deepEqual(steps.map(s => s.active), [0, 0, 0, 0, 0, -1, 1, 1])
  assert.equal(zones.get(1432).first, 3)
  assert.deepEqual(zones.get(1426).points.map(p => p.start), [true, false, true, false])
  assert.deepEqual(zones.get(1426).events.map(e => e.step), [0, 6])
})

test('keeps simultaneous actions separate and active until the next stop', () => {
  const { zones, steps } = buildItinerary([point(1, 1411), point(2, 1411), point(3, 1411)], [
    stop(2, 1411, 'first'), stop(2, 1411, 'second'), { kind: 'skill', t: 3 },
  ])
  assert.deepEqual(steps.map(s => s.active), [-1, -1, 0, 1, 1])
  assert.deepEqual(zones.get(1411).events.map(e => [e.step, e.name]), [[2, 'first'], [3, 'second']])
  assert.deepEqual(steps.map(s => s.event), [false, false, true, true, false])
})

test('ignores bad coordinates, respects gaps, reloads and teleports', () => {
  const { zones } = buildItinerary([
    point(1, 1426), point(2, 1414), point(3, 1426), point(4, 1426, -1), point(5, 1426),
    point(6, 1426, 3000), { ...point(7, 1426, 3100), start: true }, point(8, 1426, 3200),
  ], [stop(3, 1415, 'continent')])
  assert.deepEqual([...zones.keys()], [1426])
  assert.deepEqual(zones.get(1426).points.map(p => p.start), [true, true, true, true, true, false])
})

test('keeps usable overview-only and events-only sessions, and permits empty ones', () => {
  assert.equal(buildItinerary([point(1, 1415), point(2, 1415)], []).steps.length, 2)
  assert.equal(buildItinerary([], [stop(1, 1432, 'shop')]).steps[0].map, 1432)
  assert.equal(buildItinerary([point(1, 1414), point(2, 1432)], []).steps[0].map, 1432)
  assert.equal(buildItinerary([], [{ t: 1, kind: 'skill' }]).steps.length, 0)
})
