<script setup lang="ts">
import type { Session } from '../../shared/journal'
import { classes, classIcon, clock, duration, day, eventClock, shortDay } from '../format'
import { journalDays, playTime } from '../journalDays'

const { sessions } = defineProps<{ sessions: Session[] }>()
const emit = defineEmits<{ route: [session: Session] }>()
const days = computed(() => journalDays(sessions))
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'long' })
const cards = new Map<string, HTMLDetailsElement>()
function remember(id: string, el: unknown) {
  if (el instanceof HTMLDetailsElement) cards.set(id, el)
  else cards.delete(id)
}
function showSession(id: string) {
  const card = cards.get(id)
  const group = card?.parentElement?.closest('details')
  if (!card || !group) return
  group.open = true
  card.open = true
  card.querySelector('summary')?.focus({ preventScroll: true })
  card.scrollIntoView({ block: 'start' })
}
function timeRange(start: number, end: number, midnight: number) {
  const from = clock(start)
  const to = end === midnight ? '24:00' : clock(end)
  return from === to ? eventClock(start) : from + ' – ' + to
}
const totals = computed(() => {
  const count = (key: 'duration' | 'xp' | 'quests' | 'deaths') =>
    sessions.reduce((sum, s) => sum + s[key], 0)
  return [
    { title: 'В игре', value: duration(count('duration')), icon: 'inv_misc_pocketwatch_01' },
    { title: 'Получено опыта', value: count('xp').toLocaleString('ru-RU'), icon: 'achievement_guildperk_fasttrack' },
    { title: 'Задания', value: count('quests'), icon: 'inv_scroll_03' },
    { title: 'Смерти', value: count('deaths'), icon: 'inv_misc_bone_skull_01' },
  ]
})
</script>

<template>
  <section class="totals framed">
    <div v-for="stat in totals" :key="stat.title" class="stat">
      <GameIcon :icon="stat.icon" />
      <div><span>{{ stat.title }}</span><strong>{{ stat.value }}</strong></div>
    </div>
  </section>

  <h2 class="chapter">Игровые дни</h2>
  <details v-for="(group, index) in days" :key="group.start" class="journal-day" :open="index === 0">
    <summary class="day-heading">
      <span class="date">{{ day(group.start) }} <small>{{ weekday.format(group.start * 1000) }}</small></span>
      <span class="played">
        <GameIcon icon="inv_misc_pocketwatch_01" />
        <span>В игре</span>
        <strong>{{ playTime(group.seconds) }}</strong>
      </span>
      <i aria-hidden="true" />
    </summary>
    <template v-for="{ session: s, start, end, seconds, continuation } in group.entries" :key="s.id">
      <button v-if="continuation" class="continuation" @click="showSession(s.id)">
        <GameIcon :icon="classIcon(s)" />
        <span class="hero">
          <strong :data-class="s.className">{{ s.name }}</strong>
          <span>К сессии от {{ shortDay(s.start) }} ›</span>
        </span>
        <span class="time">
          {{ timeRange(start, end, group.end) }}
          <span>{{ playTime(seconds) }}</span>
        </span>
      </button>
      <details v-else :ref="el => remember(s.id, el)" class="framed session" :open="index === 0 && s === sessions[0]">
        <summary>
          <GameIcon :icon="classIcon(s)" />
          <div class="hero">
            <strong :data-class="s.className">{{ s.name }}</strong>
            <span>{{ classes[s.className] || s.className }} · {{ s.level }} ур.</span>
          </div>
          <div class="time">
            <time :datetime="new Date(start * 1000).toISOString()">{{ timeRange(start, end, group.end) }}</time>
            <span>{{ playTime(seconds) }}</span>
          </div>
          <i aria-hidden="true"></i>
        </summary>
        <div class="paper ledger">
          <div v-if="seconds !== s.duration" class="whole-session">
            Вся сессия · {{ shortDay(s.start) }} {{ clock(s.start) }} — {{ shortDay(s.end) }} {{ clock(s.end) }} · {{ playTime(s.duration) }}
          </div>
          <SessionMetrics v-if="s.metrics" :session="s" />
          <p v-if="s.warnings" class="alert">Ошибки записи ({{ s.warnings }}). Данные могут быть неполными.</p>
          <SessionEvents :session="s" @route="emit('route', s)" />
        </div>
      </details>
    </template>
  </details>
</template>

<style scoped>
.journal-day { border-top: 1px solid #93704288 }
.journal-day:last-child { border-bottom: 1px solid #93704288 }
.journal-day[open] { padding-bottom: 20px }
.day-heading { gap: 18px; padding: 17px 14px; color: var(--gold); text-shadow: 0 2px 3px #000 }
.day-heading:hover { background-color: #b878291c }
.day-heading .date { font: 700 25px/1.2 var(--title) }
.date small { font: 16px 'PT Sans', sans-serif; color: #d3b88f; margin-left: 9px }
.played { display: flex; align-items: center; gap: 10px; margin-left: auto; font-size: 15px; color: #d8c3a3 }
.played .game-icon { width: 23px; height: 23px; margin-right: 3px }
.played strong { font-size: 19px; color: #ffdd90; font-variant-numeric: tabular-nums }
.journal-day .session, .continuation { margin-top: 10px; scroll-margin-top: 10px }
.day-heading + .session, .day-heading + .continuation { margin-top: 0 }
.continuation {
  width: 100%; gap: 18px; text-align: left; padding: 14px 30px;
  background: #10090069; border: 1px solid #856239; border-radius: 4px;
}
.continuation:hover { background-color: #99572240 }
.continuation .hero span { color: #ebc582; text-underline-offset: 3px; text-decoration: underline }
.time { font-variant-numeric: tabular-nums; flex: none }
.whole-session { padding-bottom: 11px; margin-bottom: 12px; color: #643511; border-bottom: 1px solid #93632b66; font-weight: 700 }
@media (max-width: 720px) {
  .day-heading { padding: 14px 6px; gap: 12px }
  .day-heading .date { font-size: 21px }
  .date small { display: block; font-size: 14px; margin: 2px 0 0 }
  .played { display: block; text-align: right; font-size: 13px; white-space: nowrap }
  .played strong { display: block; font-size: 16px }
  .played .game-icon { display: none }
  .continuation { padding: 12px 16px; gap: 11px }
  .continuation .game-icon { width: 34px; height: 34px }
  .continuation .hero strong { font-size: 21px }
}
@media (max-width: 380px) {
  .day-heading { gap: 8px; padding-inline: 3px }
  .day-heading .date { font-size: 18px }
  .played strong { font-size: 15px }
}
</style>
