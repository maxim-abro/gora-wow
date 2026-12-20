import type { Metrics, Session } from '../../shared/journal.ts'
import type { Segment } from './savedVariables.ts'

export function emptyMetrics(startLevel: number): Metrics {
  return {
    startLevel, xpPerHour: null, questXP: 0, combatSeconds: 0, afkSeconds: 0, fights: 0,
    kills: null, received: 0, spent: 0, items: 0, skillGains: Object.create(null),
  }
}

// Never charge /reload gaps to a state. A fight continuing across a reload counts once.
export function addMetrics(m: Metrics, s: Segment, wasInCombat: boolean, first: boolean) {
  let combat = !!s.initial.inCombat
  let afk = !!s.initial.afk
  let last = s.startedAt
  if (combat && !wasInCombat) m.fights++
  function advance(time: number) {
    const end = Math.max(last, Math.min(time, s.endedAt))
    if (combat) m.combatSeconds += end - last
    if (afk) m.afkSeconds += end - last
    last = end
  }
  let rewards = 0
  for (const e of s.events) {
    if (e.kind === 'inCombat' || e.kind === 'afk') {
      advance(e.t)
      if (e.kind === 'afk') afk = !!e.active
      else {
        if (e.active && !combat) m.fights++
        combat = !!e.active
      }
    } else if (e.kind === 'quest' && typeof e.rewardXP === 'number' && m.questXP != null) {
      m.questXP += e.rewardXP
      rewards++
    } else if (e.kind === 'money' && typeof e.delta === 'number') {
      if (e.delta > 0) m.received += e.delta
      else m.spent -= e.delta
    } else if (e.kind === 'loot') {
      m.items += e.count ?? 1
    }
  }
  advance(s.endedAt)
  if (s.quests !== rewards) m.questXP = null

  if (s.kills) {
    m.kills ??= { total: 0, personal: 0, unknown: 0, partial: !first }
    m.kills.total += s.kills.total
    m.kills.personal += s.kills.personal
    m.kills.unknown += s.kills.unknown
    if (s.errors?.PARTY_KILL) m.kills.partial = true
  } else if (m.kills) m.kills.partial = true
  return combat
}

export function finishMetrics(session: Session) {
  const m = session.metrics
  if (session.duration > 0) m.xpPerHour = Math.round(session.xp * 3600 / session.duration)
  if (m.questXP != null && m.questXP > session.xp) m.questXP = null
  // Highlights have already been filtered for duplicated profession rows.
  for (const e of session.highlights) {
    if (e.kind !== 'skill' || e.value == null || e.previous == null) continue
    const name = e.name || '#' + e.id
    m.skillGains[name] = (m.skillGains[name] || 0) + e.value - e.previous
  }
}
