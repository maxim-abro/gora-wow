import type { RoutePoint } from './journal'

export type Cell = { x: number, y: number, seconds: number }
export type HeatZone = { map: number, name?: string, seconds: number, cells: Cell[] }
export type Track = { route: RoutePoint[], end: number, maps?: Record<number, string>, entries?: number[] }

// Weighted centroids retain the actual location of isolated stops, even near a grid edge.
export function groupCells(samples: Cell[], size: number) {
  const cells = new Map<string, Cell>()
  for (const { x, y, seconds } of samples) {
    const key = Math.floor(x / size) + '/' + Math.floor(y / size)
    const cell = cells.get(key) ?? { x: 0, y: 0, seconds: 0 }
    cell.x += x * seconds
    cell.y += y * seconds
    cell.seconds += seconds
    cells.set(key, cell)
  }
  return [...cells.values()].map(({ x, y, seconds }) => ({
    x: Math.round(x / seconds), y: Math.round(y / seconds), seconds,
  })).sort((a, b) => b.seconds - a.seconds)
}

export function heatZones(tracks: Iterable<Track>) {
  const zones = new Map<number, HeatZone>()
  for (const { route, end, maps, entries = [] } of tracks) {
    let entry = 0
    for (const [i, p] of route.entries()) {
      if (p.map <= 0 || [947, 1414, 1415].includes(p.map) || p.x < 0 || p.y < 0 || p.x > 10000 || p.y > 10000) continue
      const next = route[i + 1]
      while (entry < entries.length && entries[entry]! <= p.t) entry++
      // Sampling is every 5 s. Identical samples are coalesced by the addon.
      // Across loading screens or teleports, count only the confirmed stop and one tick.
      const cut = next && (next.start || next.map !== p.map)
      const stop = Math.min(end, next?.t ?? end, entries[entry] ?? end,
        cut ? (p.seenUntil ?? p.t) + 5 : end)
      const seconds = stop - p.t
      if (!(seconds > 0)) continue
      const zone: HeatZone = zones.get(p.map) ?? { map: p.map, seconds: 0, cells: [] }
      zone.name ||= maps?.[p.map]
      zone.seconds += seconds
      zone.cells.push({ x: p.x, y: p.y, seconds })
      zones.set(p.map, zone)
    }
  }
  for (const zone of zones.values()) zone.cells = groupCells(zone.cells, 100)
  return [...zones.values()].sort((a, b) => b.seconds - a.seconds)
}
