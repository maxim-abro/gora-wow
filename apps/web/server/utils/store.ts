import { heatZones } from '../../shared/heat.ts'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { summarizeInterval } from './history.ts'
import { addMetrics, emptyMetrics, finishMetrics } from './metrics.ts'
import { parseSave, type Segment } from './savedVariables.ts'
import type { Attributes, Chronicle, Moment, RouteData, Session, StatSample } from '../../shared/journal.ts'

function collect(db: DatabaseSync, file: string) {
  const stamp = statSync(file)
  const marker = [stamp.size, stamp.mtimeMs, stamp.ino].join('-')
  if (db.prepare('SELECT 1 FROM imports WHERE path=? AND marker=?').get(file, marker)) return
  const characters = parseSave(readFileSync(file))
  const save = db.prepare('INSERT OR IGNORE INTO segments VALUES (?, ?, ?, ?, ?)')
  db.exec('BEGIN IMMEDIATE')
  try {
    for (const [guid, { name, class: cls, segments, ...profile }] of Object.entries(characters)) {
      db.prepare('INSERT OR REPLACE INTO profiles VALUES (?, ?, ?, ?)').run(guid, name, cls, JSON.stringify(profile))
      for (const s of segments) {
        save.run(guid, s.id, s.session, s.startedAt, JSON.stringify(s))
      }
    }
    db.prepare('INSERT OR REPLACE INTO imports VALUES (?, ?)').run(file, marker)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

const highlights = new Set(['level', 'note', 'photo', 'accepted', 'quest', 'loot', 'enter', 'bossEnd', 'death', 'equipment', 'skill', 'zone'])

function addFormTimes(s: Segment, session: Session, names: Map<string, string>) {
  if (!['DRUID', 'WARRIOR'].includes(session.className)) return
  let id = s.initial.form, name = s.initial.formName, from = s.startedAt
  function close(end: number) {
    if (id == null || end <= from) return
    const key = session.id + '/' + id
    const fallback = id === 0 ? 'Обычный облик' : (session.className === 'DRUID' ? 'Облик ' : 'Стойка ') + id
    if (name) names.set(key, name)
    const label = names.get(key) || fallback
    // Spell names may only resolve after the first reload.
    if (label !== fallback && session.forms[fallback]) {
      session.forms[label] = (session.forms[label] || 0) + session.forms[fallback]
      delete session.forms[fallback]
    }
    session.forms[label] = (session.forms[label] || 0) + end - from
  }
  for (const e of s.events) {
    if (e.kind !== 'form') continue
    close(e.t)
    id = e.value
    name = e.name
    from = e.t
  }
  close(s.endedAt)
}

// Keep the final inventory, XP and money even if the player unit was gone at logout.
// Copy only stat fields, never an old snapshot's gear or character level.
function attributes(s?: StatSample): Attributes {
  return {
    statsAt: s?.statsAt, stats: s?.stats, health: s?.health, power: s?.power, resource: s?.resource,
    armor: s?.armor, attack: s?.attack, crit: s?.crit, dodge: s?.dodge, parry: s?.parry,
  }
}

function hasPrimary(s: StatSample) {
  return Object.values(s.stats ?? {}).some(stat => (stat?.effective ?? stat?.base ?? 0) > 0)
}

function resolveStats(segment: Segment, previous?: Session['armory']) {
  const end = segment.final
  const samples: StatSample[] = []
  function add(s: StatSample, time?: number) {
    // Zero maximum health means a missing unit. Zero armor or parry can be legitimate.
    if (s.health === 0 || (!s.health && !hasPrimary(s))) return
    samples.push({
      ...attributes(s), level: s.level, form: s.form, formName: s.formName,
      statsAt: s.statsAt ?? time,
    })
  }
  add(end, segment.endedAt)
  for (const event of segment.events.toReversed()) {
    if (event.kind === 'level' && event.snapshot) add(event.snapshot, event.t)
  }
  add(segment.initial, segment.startedAt)
  if (previous) add(previous)
  if (previous?.previousStats) add(previous.previousStats)
  const matching = samples.filter(s => s.level === end.level && s.form === end.form)
  const current = matching.find(hasPrimary) ?? matching[0]
  const previousStats = current && hasPrimary(current) ? undefined : samples.find(hasPrimary)
  return { ...attributes(current), previousStats }
}

// Legacy saves contain cap-only changes and multiple IDs for one profession.
// Apply this on read so previously imported sessions need no destructive rewrite.
function uniqueSkillGain(e: Moment, sessionId: string, seen: Set<string>) {
  const { previous, value } = e
  if (typeof previous !== 'number' || typeof value !== 'number' || value <= previous) return false
  const key = JSON.stringify([sessionId, e.t, e.name || e.id, previous, value])
  if (seen.has(key)) return false
  seen.add(key)
  return true
}

function sessions(db: DatabaseSync) {
  const skillGains = new Set<string>()
  const combatOpen = new Set<string>()
  // A quest can span several sessions. Localized titles are not unique.
  const pending = new Map<string, Map<number, Moment>>()
  const formNames = new Map<string, string>()
  const result = new Map<string, Session>()
  const latest = new Map<string, Session>()
  const rows = db.prepare(`SELECT s.guid, p.name, p.class, s.content,
      p.content ->> 'race' AS race, p.content ->> 'realm' AS realm, p.content ->> 'faction' AS faction
    FROM segments s JOIN profiles p ON p.guid=s.guid
    ORDER BY s.started, s.rowid`)
  for (const row of rows.iterate()) {
    const s: Segment = JSON.parse(String(row.content))
    const id = String(row.guid) + '/' + s.session
    const session: Session = result.get(id) ?? {
      id, character: String(row.guid), name: String(row.name), className: String(row.class),
      start: s.startedAt, end: 0, duration: 0, level: 0, xp: 0, quests: 0, deaths: 0, gold: 0,
      intervals: [], alive: null, metrics: emptyMetrics(s.initial.level),
      points: 0, warnings: 0, events: 0, forms: Object.create(null), highlights: [],
    }
    addFormTimes(s, session, formNames)
    const open = addMetrics(session.metrics, s, combatOpen.has(id), session.end === 0)
    if (open) combatOpen.add(id)
    else combatOpen.delete(id)
    session.end = s.endedAt
    const previous = latest.get(session.character)
    const summary = summarizeInterval(s, previous?.alive)
    session.intervals.push(summary.interval)
    session.alive = summary.alive
    session.duration += s.endedAt - s.startedAt
    session.level = s.final.level || s.initial.level
    session.zone = s.final.zone || s.initial.zone
    session.xp += s.xpGained
    session.quests += s.quests
    session.deaths += s.deaths
    session.gold += (s.final.money ?? 0) - (s.initial.money ?? 0)
    session.points += s.route.length
    session.warnings += Object.values(s.errors || {}).reduce((a, b) => a + b, 0)
    const quests = pending.get(session.character) ?? new Map<number, Moment>()
    pending.set(session.character, quests)
    for (const e of s.events) {
      if (e.kind === 'skill' && !uniqueSkillGain(e, id, skillGains)) continue
      session.events++
      if (e.kind === 'removed' && e.id) quests.delete(e.id)
      if (!highlights.has(e.kind)) continue
      // Level-up events contain their own inventory snapshot. Keep the timeline compact.
      const { snapshot, link, ...moment } = e
      if (e.kind === 'loot') moment.name = link?.match(/\[([^\]]+)\]/)?.[1] || e.name
      if (e.kind === 'accepted' && e.id) quests.set(e.id, moment)
      if (e.kind === 'quest' && e.id) {
        const accepted = quests.get(e.id)
        if (accepted && accepted.t <= e.t) {
          accepted.turnedInAt = e.t
          moment.acceptedAt = accepted.t
        }
        quests.delete(e.id)
      }
      session.highlights.push(moment)
    }
    if (!previous || session.end >= previous.end) {
      const stats = resolveStats(s, previous?.armory)
      if (previous) delete previous.armory
      session.armory = {
        ...s.final, ...stats,
        race: row.race ? String(row.race) : undefined,
        faction: row.faction ? String(row.faction) : undefined,
        realm: row.realm ? String(row.realm) : undefined,
      }
      latest.set(session.character, session)
    }
    result.set(id, session)
  }
  // Only the latest quest log can confirm an outstanding quest is still active.
  for (const row of db.prepare("SELECT guid, content ->> 'activeQuests' AS active FROM profiles").iterate()) {
    const quests = pending.get(String(row.guid))
    if (!quests?.size || !row.active) continue
    const active = JSON.parse(String(row.active))
    for (const [id, accepted] of quests) {
      if (active[id]) accepted.inQuestLog = true
    }
  }
  for (const session of result.values()) finishMetrics(session)
  return Array.from(result.values()).reverse().sort((a, b) => b.end - a.end)
}

export function readChronicle(
  root = resolve(process.env.GORA_WOW_DIR || '/Applications/World of Warcraft/_forever_'),
  dir = resolve(process.env.GORA_WOW_DATA || '.data'),
  syncOnly = false,
): Chronicle {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(dir, 'chronicle.sqlite'))
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS profiles (guid TEXT PRIMARY KEY, name TEXT, class TEXT, content TEXT);
      CREATE TABLE IF NOT EXISTS segments (
        guid TEXT, id TEXT, session TEXT, started INTEGER, content TEXT, PRIMARY KEY (guid,id)
      );
      CREATE TABLE IF NOT EXISTS imports (path TEXT PRIMARY KEY, marker TEXT);
    `)
    const accounts = join(root, 'WTF', 'Account')
    const installed = existsSync(join(root, 'Interface', 'AddOns', 'GoraChronicle', 'GoraChronicle.toc'))
    let files = 0, failed = 0
    if (existsSync(accounts)) {
      for (const account of readdirSync(accounts, { withFileTypes: true })) {
        if (!account.isDirectory()) continue
        const path = join(accounts, account.name, 'SavedVariables', 'GoraChronicle.lua')
        if (!existsSync(path)) continue
        files++
        // While WoW is replacing the file, keep displaying the last readable version.
        try { collect(db, path) } catch { failed++ }
      }
    }
    return { installed, files, failed, sessions: syncOnly ? [] : sessions(db) }
  } finally {
    db.close()
  }
}

// Read the selected path only when opening the map. A reload starts a new line.
export function readRoute(id: string, dir = resolve(process.env.GORA_WOW_DATA || '.data')): RouteData | undefined {
  const file = join(dir, 'chronicle.sqlite')
  if (!existsSync(file)) return
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const rows = db.prepare(`SELECT content FROM segments WHERE guid=? AND session=? ORDER BY started, rowid`)
    const data: RouteData = { route: [], maps: Object.create(null) }
    let found = false
    for (const row of rows.iterate(id.slice(0, id.indexOf('/')), id.slice(id.indexOf('/') + 1))) {
      const segment: Segment = JSON.parse(String(row.content))
      found = true
      Object.assign(data.maps, segment.maps)
      if (segment.route[0]) segment.route[0].start = true
      data.route.push(...segment.route)
    }
    if (found) return data
  } finally {
    db.close()
  }
}

// Aggregate on demand so the main journal never has to download every route.
export function readHeat(character: string, dir = resolve(process.env.GORA_WOW_DATA || '.data')) {
  const file = join(dir, 'chronicle.sqlite')
  if (!existsSync(file)) return []
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const rows = db.prepare('SELECT content FROM segments WHERE guid=? ORDER BY started, rowid')
    function* tracks() {
      for (const row of rows.iterate(character)) {
        const s: Segment = JSON.parse(String(row.content))
        yield {
          route: s.route, maps: s.maps, end: s.endedAt,
          entries: s.events.filter(e => e.kind === 'enter').map(e => e.t),
        }
      }
    }
    return heatZones(tracks())
  } finally {
    db.close()
  }
}
