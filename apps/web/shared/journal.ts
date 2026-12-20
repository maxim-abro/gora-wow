export type GearItem = {
  id: number
  link?: string
  name?: string
  quality?: number
  level?: number
  required?: number
  kind?: string
  subtype?: string
  texture?: number
  durability?: number
  durabilityMax?: number
  bonuses?: Record<string, number>
}

export type Snapshot = {
  level: number
  money?: number
  form?: number
  formName?: string
  zone?: string
  subzone?: string
  xp?: number
  cap?: number
  health?: number
  armor?: number
  resource?: string
  power?: number
  attack?: number
  crit?: number
  dodge?: number
  parry?: number
  gear?: Record<number, GearItem>
  stats?: Record<number, { base?: number, effective?: number }>
}

export type Position = { map: number, x: number, y: number }
export type RoutePoint = Position & { t: number, start?: boolean }
export type RouteData = { route: RoutePoint[], maps: Record<number, string> }

export type Moment = Partial<Position> & {
  kind: string
  t: number
  level?: number
  zone?: string
  name?: string
  text?: string
  id?: number
  after?: { id: number, link?: string }
  slot?: number
  result?: number
  value?: number
  previous?: number
}

export type Session = {
  id: string
  character: string
  name: string
  className: string
  level: number
  start: number
  end: number
  duration: number
  xp: number
  quests: number
  deaths: number
  gold: number
  points: number
  events: number
  warnings: number
  zone?: string
  forms: Record<string, number>
  highlights: Moment[]
  armory?: Snapshot & { race?: string, realm?: string, faction?: string }
}

export type Chronicle = {
  installed: boolean
  files: number
  failed: number
  sessions: Session[]
}
