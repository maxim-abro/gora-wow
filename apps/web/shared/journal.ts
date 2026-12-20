export type Moment = {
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
}

export type Chronicle = {
  installed: boolean
  files: number
  failed: number
  sessions: Session[]
}
