import type { Interval, LevelSlice, Moment, Position, Session } from '../shared/journal'
import { journalDays } from './journalDays.ts'

type Level = LevelSlice & { seconds: number, knownKills: number, partial: boolean, pace: number | null }
function add(a: number | null, b: number | null) {
  return a === null || b === null ? null : a + b
}

// Call for a single character. Only contiguous, fully recorded bars qualify for records.
export function progression(sessions: Session[]) {
  const levels = new Map<number, Level>()
  const parts = sessions.flatMap(s => s.intervals.flatMap(i => i.levels)).sort((a, b) => a.start - b.start)
  for (const p of parts) {
    if (!p.level) continue
    const row = levels.get(p.level)
    if (!row) {
      levels.set(p.level, { ...p, knownKills: p.kills ?? 0, seconds: p.end - p.start, partial: p.fromXP !== 0 || p.xp == null, pace: null })
      continue
    }
    row.partial ||= row.toXP == null || row.toXP !== p.fromXP || p.xp == null
    row.seconds += p.end - p.start
    row.xp = add(row.xp, p.xp)
    row.knownKills += p.kills ?? 0
    row.kills = add(row.kills, p.kills)
    row.deaths += p.deaths
    row.toXP = p.toXP
    row.completed = p.completed
    row.end = p.end
    row.zone = p.zone
  }
  const rows = [...levels.values()].reverse()
  for (const row of rows) {
    if (row.xp != null && row.seconds) row.pace = Math.round(row.xp * 3600 / row.seconds)
  }
  const records = rows.filter(r => r.completed && !r.partial && r.seconds).sort((a, b) => a.seconds - b.seconds)
  const hero = sessions.find(s => s.armory)
  const current = rows.find(row => row.level === hero?.level)
  const { xp, cap } = hero?.armory ?? {}
  const eta = current?.pace && xp != null && cap && cap > xp ? Math.round((cap - xp) * 3600 / current.pace) : null
  return { rows, current, eta, fastest: records[0], slowest: records.length > 1 ? records.at(-1) : undefined }
}

export function located(e: Moment): e is Moment & Position {
  return e.map != null && e.map > 0 && e.x != null && e.x >= 0 && e.x <= 10000
    && e.y != null && e.y >= 0 && e.y <= 10000
}

export function deathLog(sessions: Session[]) {
  return sessions.flatMap(session => session.highlights.filter(e => e.kind === 'death')
    .map(event => ({ session, event }))).sort((a, b) => b.event.t - a.event.t)
}

export function midnight(t: number) {
  return new Date(t * 1000).setHours(0, 0, 0, 0) / 1000
}
export function moveDay(t: number, by: number) {
  const date = new Date(t * 1000)
  return date.setDate(date.getDate() + by) / 1000
}
export const emptyDay = () => ({ seconds: 0, xp: 0 as number | null, quests: 0, levels: 0, deaths: 0 })
export type Totals = ReturnType<typeof emptyDay>
export function sumDays(days: Totals[]) {
  const total = emptyDay()
  for (const d of days) {
    total.seconds += d.seconds
    total.xp = add(total.xp, d.xp)
    total.quests += d.quests
    total.levels += d.levels
    total.deaths += d.deaths
  }
  return total
}

// A legacy save spanning midnight can have an exact weekly total and unknown daily counts.
export function killsIn(intervals: Interval[], start: number, end: number) {
  let total = 0
  let incomplete = false
  for (const i of intervals) {
    if (i.end < start || i.start >= end || i.kills === 0) continue
    if (i.kills == null) incomplete = true
    else if (i.start >= start && i.end < end) total += i.kills
    else if (i.killTimes?.length === i.kills) {
      for (const t of i.killTimes) if (t >= start && t < end) total++
    } else incomplete = true
  }
  return { kills: incomplete && !total ? null : total, incomplete }
}

export function activityDays(sessions: Session[]) {
  const days = new Map<number, Totals>()
  function day(t: number) {
    const key = midnight(t)
    if (!days.has(key)) days.set(key, emptyDay())
    return days.get(key)!
  }
  for (const d of journalDays(sessions)) day(d.start).seconds = d.seconds
  for (const s of sessions) {
    for (const e of s.highlights) {
      if (e.kind === 'quest') day(e.t).quests++
      if (e.kind === 'level') day(e.t).levels++
      if (e.kind === 'death') day(e.t).deaths++
    }
    for (const i of s.intervals) {
      const first = midnight(i.start)
      const last = midnight(i.end)
      if (first === last) day(first).xp = add(day(first).xp, i.xp)
      else if (i.xpTicks.reduce((sum, [,amount]) => sum + amount, 0) === i.xp) {
        for (const [t, amount] of i.xpTicks) day(t).xp = add(day(t).xp, amount)
      } else {
        for (let t = first; t <= last; t = moveDay(t, 1)) day(t).xp = null
      }
    }
  }
  return days
}

export function calendarYear(year: number) {
  const first = new Date(year, 0, 1)
  const offset = (first.getDay() + 6) % 7
  const days = []
  for (let d = first; d.getFullYear() === year; d = new Date(year, 0, days.length + 1)) {
    const index: number = days.length + offset
    days.push({ t: d.getTime() / 1000, week: Math.floor(index / 7) + 1, weekday: index % 7 + 1, month: d.getMonth(), date: d.getDate() })
  }
  return days
}

export type Period = 'week' | 'month' | 'year'
export function activitySeries(days: Map<number, Totals>, anchor: number, period: Period, intervals: Interval[]) {
  const d = new Date(anchor * 1000)
  const year = d.getFullYear()
  const month = d.getMonth()
  const monday = moveDay(anchor, -((d.getDay() + 6) % 7))
  const length = period === 'week' ? 7 : period === 'month' ? new Date(year, month + 1, 0).getDate() : 12
  const start = (i: number) => period === 'week' ? moveDay(monday, i)
    : (period === 'month' ? new Date(year, month, 1 + i) : new Date(year, i, 1)).getTime() / 1000
  return Array.from({ length }, (_, i) => {
    const t = start(i)
    const end = start(i + 1)
    const entries = []
    for (let at = t; at < end; at = moveDay(at, 1)) {
      const row = days.get(at)
      if (row) entries.push(row)
    }
    return { t, end, ...sumDays(entries), ...killsIn(intervals, t, end) }
  })
}
