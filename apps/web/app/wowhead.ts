import type { Moment } from '../shared/journal'

export function wowhead(type: 'quest' | 'item' | 'spell', id?: number) {
  if (id && id > 0 && Number.isSafeInteger(id)) return 'https://www.wowhead.com/forever/ru/' + type + '=' + id
}

export function eventLink(event: Moment) {
  switch (event.kind) {
    case 'accepted':
    case 'quest': return wowhead('quest', event.id)
    case 'equipment': return wowhead('item', (event.after ?? event.before)?.id)
    case 'loot': return wowhead('item', event.id)
  }
}
