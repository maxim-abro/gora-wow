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

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.text()
}

export async function talentCatalog(target) {
  const file = join(target, 'talents-71542-ru.json')
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch { /* First build */ }
  const [csv, source] = await Promise.all([
    download('https://wago.tools/db2/TraitNodeEntry/csv?build=1.60.1.71542'),
    download('https://nether.wowhead.com/forever/data/talents-classic?locale=7'),
  ])
  const entries = new Map()
  for (const row of csv.trim().split(/\r?\n/).slice(1)) {
    const [entry, definition, max] = row.split(',').map(Number)
    if (entry && definition && max) entries.set(definition, { entry, max })
  }
  // The first setPageData call contains a literal JSON object. Never execute remote JS.
  const data = JSON.parse(source.slice(source.indexOf('{'), source.indexOf('});') + 1))
  const catalog = {}
  for (const [tree, talents] of Object.entries(data.talents)) {
    for (const t of Object.values(talents)) {
      const row = entries.get(t.definition)
      if (!row || !trees[tree] || !/^[a-z0-9_]+$/.test(t.icon)) continue
      catalog[row.entry] = {
        name: t.name, tree: trees[tree], max: row.max, icon: t.icon, order: t.row * 10 + t.col,
        descriptions: t.descriptions,
      }
    }
  }
  if (!Object.keys(catalog).length) throw new Error('Пустой список талантов')
  await writeFile(file + '.tmp', JSON.stringify(catalog))
  await rename(file + '.tmp', file)
  return catalog
}
