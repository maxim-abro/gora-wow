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

export type Attributes = {
  statsAt?: number
  health?: number
  armor?: number
  resource?: string
  power?: number
  attack?: number
  crit?: number
  dodge?: number
  parry?: number
  stats?: Record<number, { base?: number, effective?: number }>
}

export type StatSample = Attributes & { level: number, form?: number, formName?: string }

export type TalentInfo = { name?: string, max?: number, spell?: number }

export type Snapshot = StatSample & {
  talents?: Record<number, number>
  talentInfo?: Record<number, TalentInfo>
  talentsKnown?: boolean
  inCombat?: boolean
  dead?: boolean
  afk?: boolean
  money?: number
  zone?: string
  subzone?: string
  xp?: number
  cap?: number
  gear?: Record<number, GearItem>
}

export type Position = { map: number, x: number, y: number }
export type RoutePoint = Position & { t: number, start?: boolean, seenUntil?: number }
export type RouteData = { route: RoutePoint[], maps: Record<number, string> }

export type Moment = Partial<Position> & {
  kind: string
  t: number
  level?: number
  zone?: string
  subzone?: string
  name?: string
  text?: string
  id?: number
  before?: GearItem
  after?: GearItem
  count?: number
  aliveSeconds?: number
  rewardXP?: number
  acceptedAt?: number
  turnedInAt?: number
  inQuestLog?: boolean
  slot?: number
  result?: number
  value?: number
  previous?: number
}

export type KillCounts = { total: number, personal: number, unknown: number }

export type Metrics = {
  startLevel: number
  xpPerHour: number | null
  questXP: number | null
  combatSeconds: number
  fights: number
  afkSeconds: number
  kills: (KillCounts & { partial: boolean }) | null
  received: number
  spent: number
  items: number
  skillGains: Record<string, number>
}

export type LevelSlice = {
  level: number
  start: number
  end: number
  fromXP?: number
  toXP?: number
  xp: number | null
  kills: number | null
  deaths: number
  completed: boolean
  zone?: string
}

export type Interval = {
  start: number
  end: number
  levels: LevelSlice[]
  xp: number
  xpTicks: [number, number][]
  kills: number | null
  killTimes?: number[]
}

export type Session = {
  metrics: Metrics
  id: string
  character: string
  name: string
  className: string
  level: number
  start: number
  end: number
  duration: number
  intervals: Interval[]
  alive: number | null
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
  armory?: Snapshot & { race?: string, realm?: string, faction?: string, previousStats?: StatSample }
}

export type Chronicle = {
  installed: boolean
  files: number
  failed: number
  sessions: Session[]
}
