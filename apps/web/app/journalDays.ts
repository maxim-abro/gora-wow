import type { Session } from '../shared/journal'

type DayEntry = {
  session: Session
  start: number
  end: number
  seconds: number
  continuation: boolean
}

type JournalDay = { start: number, end: number, seconds: number, entries: DayEntry[] }

// Use local midnight in the same time zone as the dates and clocks in the UI.
// Keep the original session for metrics, events and the route, even across days.
export function journalDays(sessions: Session[]): JournalDay[] {
  const days = new Map<number, JournalDay>()
  for (const session of sessions) {
    let entry: DayEntry | undefined
    for (const interval of session.intervals ?? [session]) {
      if (interval.end === interval.start && (session.duration || entry)) continue
      let cursor = interval.start
      do {
        const date = new Date(cursor * 1000)
        const start = date.setHours(0, 0, 0, 0) / 1000
        const end = date.setHours(24, 0, 0, 0) / 1000
        const day: JournalDay = days.get(start) ?? { start, end, seconds: 0, entries: [] }
        if (!entry || entry.start < start) {
          entry = { session, start: cursor, end: cursor, seconds: 0, continuation: !!entry }
          day.entries.push(entry)
          days.set(start, day)
        }
        entry.end = Math.min(end, interval.end)
        const seconds = entry.end - cursor
        entry.seconds += seconds
        day.seconds += seconds
        cursor = entry.end
      } while (cursor < interval.end)
    }
  }
  return [...days.values()].sort((a, b) => b.start - a.start)
}

export function playTime(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const rest = seconds % 60
  return [hours && hours + ' ч', minutes && minutes + ' мин', rest && rest + ' с'].filter(Boolean).join(' ') || '0 с'
}
