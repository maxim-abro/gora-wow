<script setup lang="ts">
import type { Session } from '../../shared/journal'
import { activityDays, activitySeries, calendarYear, emptyDay, killsIn, moveDay, sumDays, type Period } from '../history'
import { day, duration, shortDay } from '../format'
import { playTime } from '../journalDays'

const { sessions } = defineProps<{ sessions: Session[] }>()
const days = computed(() => activityDays(sessions))
const latest = computed(() => Math.max(...days.value.keys()))
const selected = ref(latest.value)
watch(latest, (now, before) => {
  if (selected.value === before) selected.value = now
})
const hovered = ref<number>()
const highlighted = computed(() => hovered.value ?? selected.value)
const intervals = computed(() => sessions.flatMap(s => s.intervals))
const details = computed(() => ({
  ...(days.value.get(highlighted.value) ?? emptyDay()),
  ...killsIn(intervals.value, highlighted.value, moveDay(highlighted.value, 1)),
}))
const weekday = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек']
const yearOf = (t: number) => new Date(t * 1000).getFullYear()
const years = computed(() => [...new Set([...days.value.keys()].map(yearOf).concat(year.value))].sort((a, b) => b - a))
const year = computed(() => yearOf(selected.value))
const calendar = computed(() => calendarYear(year.value).map(d => ({
  ...d, label: day(d.t) + ' · ' + playTime(days.value.get(d.t)?.seconds ?? 0), shade: shade(d.t),
})))
const played = computed(() => calendar.value.filter(d => days.value.get(d.t)?.seconds))
const scroll = ref<HTMLElement>()
function changeYear(value: number) {
  const dates = [...days.value.keys()].filter(t => yearOf(t) === value)
  if (dates.length) selected.value = Math.max(...dates)
}
function moveFocus(event: KeyboardEvent, t: number) {
  const offset: Record<string, number> = { ArrowRight: 7, ArrowLeft: -7, ArrowUp: -1, ArrowDown: 1 }
  const by = offset[event.key]
  if (!by) return
  event.preventDefault()
  const date = moveDay(t, by)
  if (!years.value.includes(yearOf(date))) return
  selected.value = date
  nextTick(() => scroll.value?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus())
}
function reveal() {
  const area = scroll.value
  const tile = area?.querySelector<HTMLElement>('[aria-pressed=true]')
  if (area && tile) area.scrollLeft = tile.offsetLeft - area.clientWidth / 2
}
onMounted(reveal)
watch(selected, reveal, { flush: 'post' })
function shade(t: number) {
  const seconds = days.value.get(t)?.seconds ?? 0
  return !seconds ? 0 : seconds < 1800 ? 1 : seconds < 3600 ? 2 : seconds < 10800 ? 3 : 4
}
const labels = { seconds: 'В игре', xp: 'Опыт', quests: 'Задания', levels: 'Уровни', kills: 'Убийства', deaths: 'Смерти' }
type Metric = keyof typeof labels
const metric = ref<Metric>('seconds')
const periods = { week: 'Неделя', month: 'Месяц', year: 'Год' }
const period = ref<Period>('week')
const series = computed(() => activitySeries(days.value, selected.value, period.value, intervals.value))
const totals = computed(() => ({
  ...sumDays(series.value), ...killsIn(intervals.value, series.value[0]!.t, series.value.at(-1)!.end),
}))
const peak = computed(() => Math.max(1, ...series.value.map(s => s[metric.value] ?? 0)))
const range = computed(() => shortDay(series.value[0]!.t) + ' – ' + shortDay(moveDay(series.value.at(-1)!.end, -1)))
const monthName = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' })
function value(row: typeof totals.value, key: Metric, compact = false) {
  const n = row[key]
  if (n == null) return '—'
  if (key === 'seconds') return compact ? duration(n) : playTime(n)
  return (key === 'kills' && row.incomplete ? '≥ ' : '') + n.toLocaleString('ru-RU')
}
function barTitle(row: typeof series.value[number]) {
  const date = period.value === 'year' ? monthName.format(row.t * 1000) : day(row.t)
  return [date, labels[metric.value], value(row, metric.value)].join(' · ')
}
function choose(t: number, end: number) {
  if (period.value === 'year') {
    const last = [...days.value.keys()].filter(v => v >= t && v < end)
    selected.value = last.length ? Math.max(...last) : t
    period.value = 'month'
  } else selected.value = t
  hovered.value = undefined
}
</script>

<template>
  <section class="framed ledger calendar">
    <div class="history-title">
      <GameIcon icon="inv_misc_pocketwatch_01" />
      <h2>Календарь активности</h2>
      <select :value="year" aria-label="Год календаря" @change="changeYear(Number(($event.target as HTMLSelectElement).value))">
        <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
      </select>
    </div>
    <div class="calendar-pad">
      <div ref="scroll" class="calendar-scroll">
        <div class="year-grid" :style="{ '--weeks': calendar.at(-1)!.week }">
          <span v-for="(w, index) in weekday" :key="w" :style="{ gridColumn: 1, gridRow: index + 2 }">{{ w }}</span>
          <span v-for="m of calendar.filter(d => d.date === 1)" :key="m.month" class="month-name"
            :style="{ gridColumn: (m.week + 1) + ' / span 3', gridRow: 1 }">{{ months[m.month] }}</span>
          <button v-for="d in calendar" :key="d.t" :data-shade="d.shade" :aria-pressed="selected === d.t"
            :style="{ gridColumn: d.week + 1, gridRow: d.weekday + 1 }"
            :aria-label="d.label" :title="d.label" :tabindex="selected === d.t ? 0 : -1" @keydown="moveFocus($event, d.t)"
            @click="selected = d.t" @mouseenter="hovered = d.t" @mouseleave="hovered = undefined"
            @focus="hovered = d.t" @blur="hovered = undefined" />
        </div>
      </div>
      <div class="calendar-legend">
        <span>Игровых дней · {{ played.length }}</span>
        <span>0 <i v-for="(v, i) of ['Нет игры', 'До 30 минут', '30–60 минут', '1–3 часа', 'От 3 часов']" :key="v" :title="v" :data-shade="i" /> 3+ ч</span>
      </div>
    </div>
    <div class="paper day-stats" aria-live="polite">
      <strong>{{ day(highlighted) }}</strong>
      <div v-for="(label, key) of labels" :key="key"><small>{{ label }}</small><b>{{ value(details, key) }}</b></div>
    </div>
  </section>
  <section class="framed ledger chart">
    <div class="history-title">
      <h2>Активность</h2>
      <div class="periods">
        <button v-for="(label, id) of periods" :key="id" :aria-pressed="period === id" @click="period = id">{{ label }}</button>
      </div>
      <select v-model="metric" aria-label="Показатель графика">
        <option v-for="(label, id) of labels" :key="id" :value="id">{{ label }}</option>
      </select>
    </div>
    <div class="chart-pad">
      <div class="chart-title"><span>{{ range }}</span><strong>{{ labels[metric] }} · {{ value(totals, metric) }}</strong></div>
      <div class="bar-series" :class="period">
        <button v-for="(bar, i) of series" :key="bar.t" :title="barTitle(bar)" :aria-label="barTitle(bar)"
          :aria-pressed="selected >= bar.t && selected < bar.end" @click="choose(bar.t, bar.end)">
          <i :style="{ height: (bar[metric] ?? 0) * 100 / peak + '%' }" :class="{ unknown: bar[metric] == null }">
            <b v-if="bar[metric] || bar[metric] == null">{{ value(bar, metric, true) }}</b>
          </i>
          <span>{{ period === 'week' ? weekday[i] : period === 'year' ? months[i] : i + 1 }}</span>
        </button>
      </div>
    </div>
    <div class="caption">
      <span>Выбери день в календаре, чтобы открыть его неделю или месяц.</span>
      <span v-if="details.incomplete || metric === 'kills' && series.some(d => d.incomplete)">≥ означает минимум, прочерк — нет точных данных об убийствах</span>
    </div>
  </section>
</template>
