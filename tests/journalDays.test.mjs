import { test } from 'node:test'
import assert from 'node:assert/strict'
import { journalDays, playTime } from '../apps/web/app/journalDays.ts'

// Exercise both daylight-saving transitions as well as local (non-UTC) midnight.
process.env.TZ = 'America/New_York'
const at = value => new Date(value).getTime() / 1000
function session(...ranges) {
  const intervals = ranges.map(([a, b]) => ({ start: at(a), end: at(b) }))
  const duration = intervals.reduce((sum, i) => sum + i.end - i.start, 0)
  return { start: intervals[0].start, end: intervals.at(-1).end, duration, intervals }
}

test('daily totals cover every second, separate characters and exclude reload gaps', () => {
  const first = session(['2026-12-25T10:00', '2026-12-25T11:00'])
  const night = session(
    ['2026-12-25T23:30', '2026-12-25T23:45'],
    ['2026-12-25T23:50', '2026-12-26T00:15'],
    ['2026-12-26T00:18', '2026-12-26T00:27'],
  )
  const last = session(['2026-12-26T22:00', '2026-12-26T22:30'])
  const days = journalDays([last, night, first])
  assert.deepEqual(days.map(d => d.start), [at('2026-12-26T00:00'), at('2026-12-25T00:00')])
  assert.deepEqual(days.map(d => d.seconds), [54 * 60, 85 * 60])
  assert.equal(days.reduce((n, d) => n + d.seconds, 0), first.duration + night.duration + last.duration)
  assert.deepEqual(days.map(d => d.entries.length), [2, 2])
  assert.equal(days[0].entries[1].continuation, true)
  assert.equal(days[0].entries[1].session, night)
  assert.equal(days[1].entries[0].continuation, false)
  assert.equal(days[1].entries[0].end, days[0].start)
  assert.deepEqual(journalDays([night]).map(d => d.seconds), [24 * 60, 25 * 60])
  assert.deepEqual(journalDays([]), [])
})

test('an end at midnight or a gap covering a whole date does not create an extra day', () => {
  const s = session(
    ['2026-12-30T23:59:58', '2026-12-31T00:00:00'],
    ['2027-01-01T00:00:01', '2027-01-01T00:00:04'],
  )
  const days = journalDays([s])
  assert.deepEqual(days.map(d => d.seconds), [3, 2])
  assert.equal(days[0].entries[0].start, s.intervals[1].start)
  assert.equal(days[0].entries[0].continuation, true)
  const instant = session(['2027-01-01T10:00:00', '2027-01-01T10:00:00'])
  assert.equal(journalDays([instant])[0].entries[0].seconds, 0)
})

test('day boundaries follow the browser calendar on short and long days', () => {
  const spring = session(['2026-03-07T23:00', '2026-03-09T01:00'])
  const fall = session(['2026-10-31T23:00', '2026-11-02T01:00'])
  assert.deepEqual(journalDays([spring]).map(d => d.seconds / 3600), [1, 23, 1])
  assert.deepEqual(journalDays([fall]).map(d => d.seconds / 3600), [1, 25, 1])
})

test('play time preserves short sessions and does not wrap at 24 hours', () => {
  assert.deepEqual([0, 9, 60, 3600, 16202, 90000].map(playTime),
    ['0 с', '9 с', '1 мин', '1 ч', '4 ч 30 мин 2 с', '25 ч'])
})
