import type { Interval, LevelSlice } from '../../shared/journal.ts'
import type { Segment } from './savedVariables.ts'

// Each save covers one continuous online interval. Carry only living time through
// logouts and reloads. A death can be in a different save from its resurrection.
export function summarizeInterval(s: Segment, previousLife?: number | null) {
  const dead = s.initial.dead ?? (previousLife === null)
  let alive = dead ? null : previousLife ?? 0
  let cursor = s.startedAt
  const kills = s.errors?.PARTY_KILL ? null : s.kills?.total ?? null
  const interval: Interval = {
    start: s.startedAt, end: s.endedAt, levels: [], xp: s.xpGained, xpTicks: [],
    kills, killTimes: s.killTimes,
  }
  let level = s.initial.level || s.final.level
  let cap = s.initial.cap
  let fromXP = s.initial.xp
  let fromKills: number | undefined = 0
  let start = s.startedAt
  let deaths = 0
  function close(end: number, toXP: number | undefined, toKills: number | undefined, completed: boolean, zone?: string) {
    const part: LevelSlice = {
      start, end, level, fromXP, toXP, completed, deaths, zone,
      xp: fromXP != null && toXP != null && toXP >= fromXP ? toXP - fromXP : null,
      kills: kills === 0 ? 0 : kills != null && fromKills != null && toKills != null
        && toKills >= fromKills && toKills <= kills ? toKills - fromKills : null,
    }
    interval.levels.push(part)
    start = end
    fromKills = toKills
    deaths = 0
  }
  for (const e of s.events) {
    const t = Math.max(cursor, Math.min(e.t, s.endedAt))
    if (alive !== null) alive += t - cursor
    cursor = t
    if (e.kind === 'death') {
      deaths++
      e.aliveSeconds = alive ?? undefined
      alive = null
    } else if (e.kind === 'resurrect') {
      alive = 0
    } else if (e.kind === 'xp' && e.amount && e.amount > 0) {
      interval.xpTicks.push([t, e.amount])
    } else if (e.kind === 'level' && e.level && e.level > level) {
      const sequential = e.level === level + 1
      close(t, sequential ? cap : undefined, e.killsAtLevel, sequential, e.zone)
      // Excess XP from the level-up reward belongs to the new bar.
      fromXP = sequential ? 0 : e.snapshot?.xp
      cap = e.snapshot?.cap
      level = e.level
    }
  }
  if (alive !== null) alive += s.endedAt - cursor
  close(s.endedAt, s.final.xp, kills ?? undefined, false)
  const parts = interval.levels
  if (parts.length === 1 && level === s.final.level) parts[0]!.xp = s.xpGained
  else if (level !== s.final.level || parts.some(p => p.xp == null)
    || parts.reduce((n, p) => n + (p.xp ?? 0), 0) !== s.xpGained) {
    for (const part of parts) part.xp = null
  }
  return { interval, alive }
}
