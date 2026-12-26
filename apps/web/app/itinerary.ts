import type { Moment, Position, RoutePoint } from '../shared/journal'

export type Stop = Moment & Position & { step: number }
type Zone = {
  first: number
  points: (RoutePoint & { step: number })[]
  events: Stop[]
}
type Step = Position & { t: number, active: number, event: boolean }

// The first position reported while loading can be on a world or continent map.
const overviews = new Set([947, 1414, 1415])

function valid(p: Partial<Position> & { t: number }): p is Position & { t: number } {
  const { t, map, x, y } = p
  return Number.isFinite(t) && typeof map === 'number' && Number.isSafeInteger(map) && map > 0
    && typeof x === 'number' && x >= 0 && x <= 10000
    && typeof y === 'number' && y >= 0 && y <= 10000
}

export function buildItinerary(route: RoutePoint[], highlights: Moment[]) {
  // At equal times put the position first and preserve the order of the actions.
  const entries = [
    ...route.map(point => ({ ...point, action: undefined })),
    ...highlights.filter((e): e is Moment & Position => valid(e)).map(action => ({ ...action, action })),
  ].sort((a, b) => a.t - b.t)
  const detailed = entries.some(p => valid(p) && !overviews.has(p.map))
  const zones = new Map<number, Zone>()
  const steps: Step[] = []
  let previous: Position | undefined
  let active = -1
  for (const p of entries) {
    if (!valid(p) || (detailed && overviews.has(p.map))) {
      previous = undefined
      continue
    }
    const { map, t, x, y } = p
    const step = steps.length
    if (steps.at(-1)?.map !== map) {
      previous = undefined
      active = -1
    }
    let zone = zones.get(map)
    if (!zone) {
      zone = { first: step, points: [], events: [] }
      zones.set(map, zone)
    }
    if (p.action) {
      active = zone.events.length
      zone.events.push({ ...p.action, step })
    } else {
      const start = p.start || !previous || Math.abs(x - previous.x) + Math.abs(y - previous.y) > 1600
      zone.points.push({ map, x, y, t, start, step })
      previous = p
    }
    steps.push({ map, t, x, y, active, event: !!p.action })
  }
  return { zones, steps }
}

export function mapImage(id: number) {
  if (id >= 1411 && id <= 1458 && id !== 1414 && id !== 1415) return '/wow/zone-' + id + '.jpg'
  if ([947, 1414, 1415, 2482, 2521, 2548, 2652].includes(id)) return '/wow/zone-' + id + '.webp'
  return ''
}
