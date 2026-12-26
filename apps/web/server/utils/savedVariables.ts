import lua from 'luaparse'
import type { Expression } from 'luaparse'
import type { KillCounts, Moment, Snapshot, RoutePoint } from '../../shared/journal.ts'

export interface Segment {
  id: string
  session: string
  startedAt: number
  endedAt: number
  xpGained: number
  quests: number
  deaths: number
  initial: Snapshot
  final: Snapshot
  kills?: KillCounts
  killTimes?: number[]
  events: (Moment & {
    snapshot?: Snapshot
    active?: boolean
    delta?: number
    amount?: number
    killsAtLevel?: number
    link?: string
  })[]
  route: RoutePoint[]
  maps?: Record<number, string>
  errors: Record<string, number>
}
interface Character {
  name: string
  class: string
  segments: Segment[]
}

function check(value: unknown): asserts value {
  if (!value) throw new Error('Файл GoraChronicle повреждён или имеет неизвестную версию')
}

// Parse only literal tables. Never evaluate the SavedVariables file as Lua or JS.
function literal(node: Expression, depth = 0): unknown {
  check(depth < 32)
  switch (node.type) {
    case 'TableConstructorExpression': {
      const table: Record<string, unknown> = Object.create(null)
      let index = 0
      for (const field of node.fields) {
        const key = field.type === 'TableValue' ? ++index
          : field.type === 'TableKeyString' ? field.key.name : literal(field.key, depth + 1)
        check(typeof key === 'number' || typeof key === 'string')
        check(!Object.hasOwn(table, key))
        table[key] = literal(field.value, depth + 1)
      }
      return table
    }
    case 'UnaryExpression':
      check(node.operator === '-' && node.argument.type === 'NumericLiteral')
      return -node.argument.value
    case 'StringLiteral': return Buffer.from(node.value, 'latin1').toString('utf8')
    case 'BooleanLiteral': return node.value
    case 'NumericLiteral':
      check(Number.isFinite(node.value))
      return node.value
    case 'NilLiteral': return null
    default: throw new Error('Вместо данных найдено выражение Lua')
  }
}

function sequence<T>(table: T[]): T[] {
  check(table && typeof table === 'object')
  const entries = Object.entries(table)
  check(entries.every(([key], i) => key === String(i + 1)))
  return entries.map(([, value]) => value)
}

export function parseSave(bytes: Buffer): Record<string, Character> {
  const input = bytes.toString('utf8').replace(/^\uFEFF/, '')
  const { body } = lua.parse(Buffer.from(input).toString('latin1'), {
    comments: false, luaVersion: '5.1', encodingMode: 'pseudo-latin1',
  })
  const stmt = body[0]
  check(body.length === 1 && stmt?.type === 'AssignmentStatement')
  const v = stmt.variables[0]
  check(stmt.variables.length === 1 && v?.type === 'Identifier' && v.name === 'GoraChronicleDB')
  check(stmt.init.length === 1 && stmt.init[0])
  const db = literal(stmt.init[0]) as { schema: number, characters: Record<string, Character> }
  check(db?.schema === 1 && db.characters && typeof db.characters === 'object')
  for (const c of Object.values(db.characters)) {
    check(typeof c.name === 'string' && typeof c.class === 'string')
    c.segments = sequence(c.segments)
    for (const s of c.segments) {
      check(typeof s.id === 'string' && typeof s.session === 'string')
      check([s.startedAt, s.endedAt, s.xpGained, s.deaths, s.quests].every(Number.isSafeInteger))
      check(s.initial && s.final && s.endedAt >= s.startedAt)
      if (s.kills != null) {
        const { total, personal, unknown } = s.kills
        check([total, personal, unknown].every(n => Number.isSafeInteger(n) && n >= 0))
        check(personal + unknown <= total)
      }
      if (s.killTimes) {
        s.killTimes = sequence(s.killTimes)
        check(s.killTimes.every(Number.isSafeInteger) && s.killTimes.length === s.kills?.total)
      }
      s.events = sequence(s.events)
      s.route = sequence(s.route)
      check(s.route.every(p => [p.t, p.map, p.x, p.y].every(Number.isSafeInteger)))
      check(s.events.every(e => typeof e.kind === 'string' && Number.isSafeInteger(e.t)))
    }
  }
  return db.characters
}
