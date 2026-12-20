import type { Session } from '../shared/journal'

// Display-only example for the first visit. Never imported into the local database.
export const example: Session[] = [
  {
    id: 'preview-1', character: 'example-druid', name: 'Лира', className: 'DRUID',
    level: 30, start: 1797703200, end: 1797708120, duration: 4920, xp: 12640,
    quests: 2, deaths: 0, gold: 5300, points: 309, events: 165, warnings: 0,
    zone: 'Ясеневый лес',
    forms: { 'Облик кошки': 3000, 'Облик медведя': 1320, 'Обычный облик': 600 },
    highlights: [
      { kind: 'zone', zone: 'Ясеневый лес', t: 1797703230 },
      { kind: 'quest', name: 'Слеза Элуны', zone: 'Астранаар', t: 1797703870 },
      { kind: 'level', level: 30, zone: 'Астранаар', t: 1797703872 },
      { kind: 'equipment', after: { id: 6689, link: '[Посох ветрогона]' }, zone: 'Астранаар', t: 1797704011 },
      { kind: 'quest', name: 'Исцеление Орендила', zone: 'Ясеневый лес', t: 1797707280 },
      { kind: 'note', text: 'В следующий раз идём в Непроглядную Пучину.', zone: 'Ясеневый лес', t: 1797708090 },
    ],
  },
  {
    id: 'preview-2', character: 'example-warrior', name: 'Бран', className: 'WARRIOR',
    level: 11, start: 1797699600, end: 1797702180, duration: 2580, xp: 4120,
    quests: 1, deaths: 1, gold: -1150, points: 249, events: 110, warnings: 0,
    zone: 'Лок Модан',
    forms: { 'Боевая стойка': 2100, 'Оборонительная стойка': 480 },
    highlights: [
      { kind: 'zone', zone: 'Лок Модан', t: 1797699630 },
      { kind: 'skill', name: 'Топоры', previous: 49, value: 55, zone: 'Лок Модан', t: 1797700551 },
      { kind: 'death', zone: 'Лок Модан', t: 1797700930 },
      { kind: 'quest', name: 'Защита королевских земель', zone: 'Лок Модан', t: 1797702080 },
    ],
  },
]
