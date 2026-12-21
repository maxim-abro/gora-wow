import type { Moment } from '../shared/journal'
import { label } from './format.ts'
import { eventLink } from './wowhead.ts'

const categories: Record<string, string> = {
  quest: 'Задания', equipment: 'Экипировка', loot: 'Добыча', skill: 'Навыки', level: 'Уровни',
  zone: 'Локации', enter: 'Подземелья', bossEnd: 'Боссы', death: 'Смерти', note: 'Заметки', photo: 'Снимки',
}

export function journalEvents(events: Moment[]) {
  const counts = new Map<string, number>()
  const rows = events.map((e, index) => {
    const category = e.kind === 'accepted' ? 'quest' : e.kind
    counts.set(category, (counts.get(category) ?? 0) + 1)
    const title = label(e) ?? 'Неизвестная локация'
    const text = normalize([title, e.zone, e.subzone].join(' '))
    return { e, index, category, title, text, href: eventLink(e) }
  })
  const filters = Object.entries(categories).flatMap(([kind, name]) =>
    counts.has(kind) ? [{ kind, name, count: counts.get(kind)! }] : [])
  return { rows, filters }
}

function normalize(text: string) {
  return text.toLowerCase().replaceAll('ё', 'е').trim()
}

export function filterEvents(rows: ReturnType<typeof journalEvents>['rows'], selected: string[], query: string) {
  const search = normalize(query)
  return rows.filter(row => (!selected.length || selected.includes(row.category)) && row.text.includes(search))
}
