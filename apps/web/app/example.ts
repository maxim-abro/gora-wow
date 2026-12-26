import type { GearItem, Moment, RouteData, RoutePoint, Session } from '../shared/journal'

// Display-only data. Keep stops on the same path as their journal entries.
function trail(map: number, start: number, steps: [number, number, number][]): RoutePoint[] {
  return steps.map(([dt, x, y], i) => ({ t: start + dt, x: x * 10, y: y * 10, map, start: !i }))
}
const first = 1797703200
const second = 1797699600
const forest = trail(1440, first, [
  [0,118,344], [100,130,320], [210,149,325], [280,158,301], [375,180,302],
  [460,190,340], [560,209,366], [670,221,395], [712,223,419], [851,243,430],
  [980,257,458], [1120,287,463], [1270,307,488], [1310,316,531], [1540,344,565],
  [1680,379,574], [1750,399,548], [1910,418,550], [2060,428,524], [2190,453,486],
  [2240,478,497], [2410,501,532], [2510,536,536], [2740,555,558], [2890,568,593],
  [2960,600,621], [3080,629,621], [3320,651,661], [3490,688,666], [3680,712,635],
  [3800,737,612], [4010,721,641], [4090,693,674], [4220,683,713], [4260,686,761],
  [4320,699,799], [4400,694,833], [4480,699,868], [4550,692,906], [4620,689,961],
])
const barrens = trail(1413, first, [[4670,482,46],[4770,487,57],[4840,484,76],[4920,490,93]])
const coast = trail(1411, second, [
  [0,520,430],[145,541,448],[310,554,481],[445,547,524],[540,565,565],
  [750,565,603],[890,580,640],[951,602,666],[1000,608,700],[1190,593,746],
  [1330,585,770],[1530,566,741],[1730,549,734],[1850,539,710],[1920,526,695],
  [2050,513,698],[2160,493,683],[2330,475,679],[2480,468,675],[2580,459,668],
])
export const paths: Record<string, RouteData> = {
  'preview-1': { route: [...forest, ...barrens], maps: { 1440: 'Ясеневый лес', 1413: 'Степи' } },
  'preview-2': { route: coast, maps: { 1411: 'Дуротар' } },
}

function at(path: RoutePoint[], i: number, event: Omit<Moment, 't'>): Moment {
  const pos = path[i]!
  return { ...pos, zone: path === forest ? 'Ясеневый лес' : path === coast ? 'Дуротар' : 'Степи', ...event }
}
function item(id: number, name: string, level: number, quality = 2): GearItem {
  return { id, name, level, quality }
}
function stats(...values: number[]) {
  return Object.fromEntries(values.map((effective, i) => [i + 1, { effective }]))
}
export const example: Session[] = [
  {
    id: 'preview-1', character: 'example-druid', name: 'Лира', className: 'DRUID',
    alive: 4920,
    intervals: [{
      start: first, end: first + 4920, xp: 12640, xpTicks: [[first + 1540, 1800], [first + 4100, 10840]], kills: 54,
      levels: [
        { level: 29, start: first, end: first + 1540, fromXP: 42500, toXP: 44300, xp: 1800, deaths: 0, kills: 15, completed: true, zone: 'Ясеневый лес' },
        { level: 30, start: first + 1540, end: first + 4920, fromXP: 0, toXP: 10840, xp: 10840, deaths: 0, kills: 39, completed: false },
      ],
    }],
    level: 30, start: first, end: first + 4920, duration: 4920, xp: 12640,
    quests: 2, deaths: 0, gold: 5300, points: forest.length + barrens.length, events: 165, warnings: 0,
    zone: 'Степи', forms: { 'Облик кошки': 3000, 'Облик медведя': 1320, 'Обычный облик': 600 },
    metrics: {
      startLevel: 29, xpPerHour: 9249, questXP: 4360, combatSeconds: 1674, afkSeconds: 135, fights: 32,
      kills: { total: 54, personal: 38, unknown: 4, partial: false }, received: 17420, spent: 12120,
      items: 79, skillGains: {},
    },
    armory: {
      talents: { 129598: 5, 129600: 3, 129601: 2, 129602: 2, 129603: 2, 129604: 1, 129605: 3, 129606: 2, 129612: 1 },
      level: 30, race: 'Таурен', faction: 'Horde', zone: 'Степи', formName: 'Обычный облик',
      xp: 10840, cap: 47400, money: 152570, health: 1140, power: 1610, resource: 'MANA',
      armor: 826, attack: 118, crit: 8.4, dodge: 6.15, stats: stats(48, 61, 76, 94, 70),
      gear: {
        1: item(15339, 'Шляпа землепроходца', 30), 2: item(12019, 'Лазуритовое ожерелье', 32),
        3: item(5254, 'Наплечники следопыта', 30, 3), 15: item(15519, 'Сверкающий плащ', 29),
        5: { ...item(6682, 'Одеяние вестника смерти', 31, 3), durability: 61, durabilityMax: 70, bonuses: { ITEM_MOD_INTELLECT_SHORT: 10 } },
        4: item(4344, 'Коричневая рубашка', 1, 1), 9: item(7355, 'Кожаные наручи', 30),
        10: item(7358, 'Перчатки вора', 29), 6: item(6468, 'Пояс из искажённой чешуи', 24, 3),
        7: item(7373, 'Мглистые штаны', 33), 8: item(14568, 'Сапоги дыбогрива', 30),
        11: item(11969, 'Гиацинтовый обруч', 29), 12: item(12008, 'Кольцо саванны', 31),
        16: { ...item(6689, 'Посох Духа Ветра', 32, 3), required: 27, subtype: 'Посохи', durability: 54, durabilityMax: 80,
          bonuses: { ITEM_MOD_STAMINA_SHORT: 5, ITEM_MOD_INTELLECT_SHORT: 12, ITEM_MOD_SPIRIT_SHORT: 6 } },
      },
    },
    highlights: [
      at(forest, 0, { kind: 'zone' }),
      at(forest, 7, { kind: 'quest', id: 6503, name: 'Вестницы Ясеневого леса' }),
      at(forest, 14, { kind: 'level', level: 30 }),
      at(forest, 21, { kind: 'equipment', after: { id: 6689, link: '[Посох Духа Ветра]' } }),
      at(forest, 30, { kind: 'quest', id: 6544, name: 'Налет Торека' }),
      at(forest, 35, { kind: 'note', text: 'В следующий раз идём в Непроглядную Пучину.' }),
      at(barrens, 0, { kind: 'zone' }),
    ],
  },
  {
    id: 'preview-2', character: 'example-warrior', name: 'Бран', className: 'WARRIOR',
    alive: 1170,
    intervals: [{
      start: second, end: second + 2580, xp: 4120, xpTicks: [[second + 2100, 4120]], kills: 18,
      levels: [{ level: 11, start: second, end: second + 2580, fromXP: 460, toXP: 4580, xp: 4120, deaths: 1, kills: 18, completed: false }],
    }],
    level: 11, start: second, end: second + 2580, duration: 2580, xp: 4120,
    quests: 1, deaths: 1, gold: -1150, points: coast.length, events: 110, warnings: 0,
    zone: 'Дуротар', forms: { 'Боевая стойка': 2100, 'Оборонительная стойка': 480 },
    metrics: {
      startLevel: 11, xpPerHour: 5749, questXP: 950, combatSeconds: 640, afkSeconds: 0, fights: 14,
      kills: { total: 18, personal: 18, unknown: 0, partial: false }, received: 1520, spent: 2670,
      items: 33, skillGains: { 'Топоры': 6 },
    },
    armory: {
      talents: { 130686: 2 },
      level: 11, race: 'Орк', faction: 'Horde', zone: 'Дуротар', formName: 'Оборонительная стойка',
      xp: 4580, cap: 8800, money: 6340, health: 348, armor: 512, power: 100, resource: 'RAGE',
      attack: 77, crit: 5.84, dodge: 4.1, parry: 5, stats: stats(34, 24, 36, 17, 21),
      gear: {
        15: item(6542, 'Ивовый плащ', 15), 5: item(15479, 'Броня атакующего', 11, 1),
        9: item(15474, 'Наручники атакующего', 8, 1), 10: item(15476, 'Перчатки атакующего', 10, 1),
        6: item(15472, 'Пояс атакующего', 9, 1), 7: item(15477, 'Штаны атакующего', 11),
        8: item(15473, 'Сапоги атакующего', 10, 1), 17: item(15478, 'Щит атакующего', 12),
        16: { ...item(4568, 'Топор рубаки', 14), durability: 28, durabilityMax: 40, subtype: 'Топоры' },
      },
    },
    highlights: [
      at(coast, 0, { kind: 'zone' }), at(coast, 7, { kind: 'skill', name: 'Топоры', previous: 49, value: 55 }),
      at(coast, 10, { kind: 'death', level: 11, aliveSeconds: 1330 }), at(coast, 18, { kind: 'quest', id: 835, name: 'Обеспечение безопасного сообщения' }),
    ],
  },
]
