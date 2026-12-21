// Join the Forever client entry IDs saved by the addon to localized talent data.
// No game saves, character names or user-selected IDs are used during the download.
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const trees = {
  41: 'Огонь', 61: 'Лёд', 81: 'Тайная магия',
  161: 'Оружие', 163: 'Защита', 164: 'Неистовство',
  181: 'Бой', 182: 'Ликвидация', 183: 'Скрытность',
  201: 'Послушание', 202: 'Свет', 203: 'Тьма',
  261: 'Стихии', 262: 'Исцеление', 263: 'Совершенствование',
  281: 'Сила зверя', 282: 'Исцеление', 283: 'Баланс',
  301: 'Разрушение', 302: 'Колдовство', 303: 'Демонология',
  361: 'Повелитель зверей', 362: 'Выживание', 363: 'Стрельба',
  381: 'Воздаяние', 382: 'Свет', 383: 'Защита',
}

// The client displays each class's three tabs in this order.
const classTrees = {
  WARRIOR: [161, 164, 163], PALADIN: [382, 383, 381], HUNTER: [361, 363, 362],
  ROGUE: [182, 181, 183], PRIEST: [201, 202, 203], SHAMAN: [261, 263, 262],
  MAGE: [81, 41, 61], WARLOCK: [302, 303, 301], DRUID: [283, 281, 282],
}

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.text()
}

export async function talentCatalog(target) {
  const file = join(target, 'talent-trees-71542-ru.json')
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch { /* First build */ }
  const [csv, source] = await Promise.all([
    download('https://wago.tools/db2/TraitNodeEntry/csv?build=1.60.1.71542'),
    download('https://nether.wowhead.com/forever/data/talents-classic?locale=7'),
  ])
  // The first setPageData call contains a literal JSON object. Never execute remote JS.
  const data = JSON.parse(source.slice(source.indexOf('{'), source.indexOf('});') + 1))
  const catalog = buildCatalog(csv, data.talents)
  await writeFile(file + '.tmp', JSON.stringify(catalog))
  await rename(file + '.tmp', file)
  return catalog
}

export function buildCatalog(csv, talents) {
  const entries = new Map()
  for (const row of csv.trim().split(/\r?\n/).slice(1)) {
    const [entry, definition, max] = row.split(',').map(Number)
    if (entry && definition && max) entries.set(definition, { entry, max })
  }
  // Wowhead edges use talent IDs. SavedVariables uses TraitNodeEntry IDs.
  function branch(id) {
    const source = talents[id]
    const nodes = []
    for (const t of Object.values(source)) {
      const row = entries.get(t.definition)
      if (!row || !/^[a-z0-9_]+$/.test(t.icon)) continue
      const requires = t.requires.map(req => ({
        id: entries.get(source[req.id]?.definition)?.entry, rank: req.qty,
      })).filter(req => req.id)
      nodes.push({
        id: row.entry, max: row.max, name: t.name, icon: t.icon, spell: t.ranks[0],
        row: t.row, col: t.col, points: t.requiredPoints, requires, descriptions: t.descriptions,
      })
    }
    if (!nodes.length) throw new Error('Пустая ветка талантов ' + id)
    return { id, name: trees[id], nodes: nodes.sort((a, b) => a.row - b.row || a.col - b.col) }
  }
  return Object.fromEntries(Object.entries(classTrees).map(([cls, ids]) => [cls, ids.map(branch)]))
}
