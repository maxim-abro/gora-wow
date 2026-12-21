import type { Snapshot } from '../shared/journal'

export type Talent = {
  id: number
  name: string
  icon: string
  max: number
  spell: number
  col: number
  row: number
  points: number
  requires: { id: number, rank: number }[]
  descriptions: Record<number, string>
}
type Branch = { id: number, name: string, nodes: Talent[] }
export type ClassTalents = Record<string, Branch[]>

export function talentTrees(snapshot: Snapshot, branches: Branch[] = []) {
  const ranks = snapshot.talents ?? {}
  const mapped = new Set<number>()
  const trees = branches.map(branch => {
    const points = branch.nodes.reduce((sum, node) => sum + (ranks[node.id] ?? 0), 0)
    const nodes = branch.nodes.map(t => {
      mapped.add(t.id)
      const saved = snapshot.talentInfo?.[t.id]
      const rank = ranks[t.id] ?? 0
      const requires = t.requires.flatMap(req => {
        const parent = branch.nodes.find(n => n.id === req.id)
        return parent ? [{ parent, rank: req.rank, met: (ranks[req.id] ?? 0) >= req.rank }] : []
      })
      return {
        ...t, rank, max: saved?.max || t.max, name: saved?.name || t.name, spell: saved?.spell || t.spell,
        requires, locked: t.points > points || requires.some(req => !req.met),
      }
    })
    return { ...branch, points, nodes }
  })
  // Keep new or unrecognized entries accessible even before the next catalog update.
  const unknown = Object.entries(ranks).flatMap(([key, rank]) => {
    const id = Number(key)
    const saved = snapshot.talentInfo?.[id]
    return rank > 0 && !mapped.has(id)
      ? [{ id, rank, max: saved?.max, name: saved?.name || 'Талант #' + id, spell: saved?.spell }] : []
  })
  return { trees, unknown, total: Object.values(ranks).reduce((sum, rank) => sum + rank, 0) }
}

const plurals = new Intl.PluralRules('ru')

export function description(descriptions: Talent['descriptions'], rank: number) {
  // Localized Wowhead markup can contain multiple word forms in the visible text.
  return descriptions[rank]?.split(/<table/i, 1)[0]
    ?.replace(/(\d+)\s*<!--singular:([^:]*):([^:]*):([^>]*?)-->.*?<!--singular-->/g,
      (_, n, one, few, many) => {
        const rule = plurals.select(Number(n))
        return n + ' ' + (rule === 'one' ? one : rule === 'few' ? few : many)
      })
    .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').trim()
}
