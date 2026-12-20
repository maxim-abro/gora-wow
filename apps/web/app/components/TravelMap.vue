<script setup lang="ts">
import type { Moment, Position, RouteData, RoutePoint, Session } from '../../shared/journal'
import { clock, day, icons, label } from '../format'

const { sessions, examples } = defineProps<{ sessions: Session[], examples?: Record<string, RouteData> }>()
const routeId = defineModel<string>('routeId', { required: true })
const session = computed(() => sessions.find(s => s.id === routeId.value) || sessions[0]!)
const data = shallowRef<RouteData>()
const failed = ref(false)
const retry = ref(0)
const zone = ref(0)
const unavailable = ref(false)
const cursor = ref(0)
const playing = ref(false)
const agenda = ref<HTMLOListElement>()
const zoom = ref(false)
const viewport = ref<HTMLDivElement>()
function center() {
  const box = viewport.value
  const p = position.value
  if (box && p && zoom.value) {
    box.scrollTo(box.scrollWidth * p.x / 10000 - box.clientWidth / 2, box.scrollHeight * p.y / 10000 - box.clientHeight / 2)
  }
}
watch([zoom, cursor], center, { flush: 'post' })
let dataId = ''
let timer: ReturnType<typeof setInterval>
function pause() {
  clearInterval(timer)
  playing.value = false
}
onUnmounted(pause)
function valid(p: Partial<Position>): p is Position {
  return !!p.map && Number.isSafeInteger(p.map) && p.x != null && p.x >= 0 && p.x <= 10000
    && p.y != null && p.y >= 0 && p.y <= 10000
}
const marks = computed(() => session.value.highlights.filter((e): e is Moment & Position => valid(e)))
const zones = computed(() => Array.from(new Set([
  ...(data.value?.route.filter(valid) || []), ...marks.value,
].map(p => p.map))))
const events = computed(() => marks.value.filter(e => e.map === zone.value))
const mapName = (id: number) => data.value?.maps[id] || marks.value.find(e => e.map === id && e.zone)?.zone
  || (zones.value.length === 1 && session.value.zone) || 'Карта ' + id
const background = computed(() => {
  const id = zone.value
  if (id >= 1411 && id <= 1458 && id !== 1414 && id !== 1415) return '/wow/zone-' + id + '.jpg'
  if ([947, 1414, 1415, 2482, 2521, 2548, 2652].includes(id)) return '/wow/zone-' + id + '.webp'
  return ''
})
// Filter only after tracking the previous point, so returning to a zone never creates a shortcut.
const points = computed(() => {
  let prev: RoutePoint | undefined
  const path: RoutePoint[] = []
  for (const p of data.value?.route || []) {
    if (!valid(p) || p.map !== zone.value) {
      prev = undefined
      continue
    }
    const start = p.start || !prev || Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y) > 1600
    path.push({ ...p, start })
    prev = p
  }
  return path
})
const steps = computed(() => [
  ...points.value.map(p => ({ ...p, mark: -1 })),
  ...events.value.map((e, mark) => ({ ...e, mark })),
].sort((a, b) => a.t - b.t))
const position = computed(() => steps.value[cursor.value])
const line = computed(() => points.value.filter(p => p.t <= (position.value?.t ?? 0))
  .map(p => (p.start ? 'M' : 'L') + p.x + ',' + p.y).join(' '))
const pins = computed(() => {
  // Cluster nearby stops. Every event is also individually selectable in the list.
  const cells = new Map<string, number[]>()
  events.value.forEach((e, i) => {
    const key = Math.round(e.x / 390) + '-' + Math.round(e.y / 560)
    const group = cells.get(key) || []
    group.push(i)
    cells.set(key, group)
  })
  return [...cells.values()].map(group => {
    const active = group.includes(position.value?.mark ?? -1)
    const index = active ? position.value!.mark : group[0]!
    return { event: events.value[index]!, index, active, count: group.length }
  })
})
function place(p: Position) {
  return { left: p.x / 100 + '%', top: p.y / 100 + '%' }
}
function select(index: number) {
  pause()
  cursor.value = steps.value.findIndex(p => p.mark === index)
  nextTick(() => {
    center()
    const list = agenda.value
    const row = list?.children[index] as HTMLElement | undefined
    if (list && row) list.scrollTop = row.offsetTop - (list.clientHeight - row.clientHeight) / 2
  })
}
function toggle() {
  if (playing.value) return pause()
  if (cursor.value >= steps.value.length - 1) cursor.value = 0
  playing.value = true
  timer = setInterval(() => {
    cursor.value = Math.min(steps.value.length - 1, cursor.value + Math.ceil(steps.value.length / 300))
    if (cursor.value === steps.value.length - 1) pause()
  }, Math.max(50, Math.min(600, 14000 / steps.value.length)))
}
function reset() {
  pause()
  zoom.value = unavailable.value = false
  cursor.value = Math.max(0, steps.value.length - 1)
  if (agenda.value) agenda.value.scrollTop = 0
}
watch(zone, reset)
watch([() => session.value.id, () => session.value.end, () => session.value.points, retry], async (_, __, cleanup) => {
  const s = session.value
  const controller = new AbortController()
  cleanup(() => controller.abort())
  pause()
  if (s.id !== dataId) zone.value = 0
  dataId = s.id
  data.value = undefined
  failed.value = false
  try {
    const path = examples ? examples[s.id] : await $fetch<RouteData>('/api/route', {
      query: { id: s.id }, signal: controller.signal,
    })
    if (controller.signal.aborted) return
    data.value = path
    if (!zones.value.includes(zone.value)) zone.value = zones.value[0] || 0
    reset()
  } catch {
    if (!controller.signal.aborted) failed.value = true
  }
}, { immediate: true })
</script>

<template>
  <section class="atlas framed" aria-label="Карта путешествий">
    <div class="atlas-head">
      <GameIcon icon="inv_misc_map_01" />
      <h2 v-if="zones.length < 2">{{ zone && data ? mapName(zone) : 'Карта путешествий' }}</h2>
      <label v-else class="zone-picker">
        <select v-model="zone" aria-label="Локация">
          <option v-for="id in zones" :key="id" :value="id">{{ mapName(id) }}</option>
        </select>
      </label>
      <label class="session-picker">
        <span>Сессия</span>
        <select :value="session.id" @change="routeId = ($event.target as HTMLSelectElement).value" aria-label="Сессия">
          <option v-for="s in sessions" :key="s.id" :value="s.id">{{ day(s.start) }} · {{ clock(s.start) }} – {{ clock(s.end) }}</option>
        </select>
      </label>
    </div>
    <div v-if="failed" class="map-message">Не удалось открыть маршрут. <button class="text-button" @click="retry++">Повторить</button></div>
    <p v-else-if="!data" class="map-message">Открываем карту…</p>
    <div v-else-if="!zones.length" class="map-message">
      <h3>В этой сессии нет координат</h3>
      <p>Выйди из подземелья, пройдись по открытой местности и введи <code>/reload</code>.</p>
    </div>
    <div v-else class="atlas-body">
      <div class="route">
        <div class="viewport">
          <div ref="viewport" class="scroll-map">
            <div class="terrain" :class="{ zoom }">
              <img v-if="background && !unavailable" :key="background" :src="background" :alt="mapName(zone)" @error="unavailable = true">
              <svg viewBox="0 0 10000 10000" preserveAspectRatio="none" aria-hidden="true">
                <path :d="line" class="outline" /><path :d="line" />
              </svg>
              <button v-for="pin in pins" :key="pin.index" class="pin" :style="place(pin.event)" :aria-pressed="pin.active"
                :aria-label="label(pin.event)" :title="label(pin.event)" @click="select(pin.index)">
                <GameIcon :icon="icons[pin.event.kind] || 'inv_misc_map_01'" /><b v-if="pin.count > 1">{{ pin.count }}</b>
              </button>
              <i v-if="position" class="pointer" :style="place(position)" />
            </div>
          </div>
          <button class="magnify" :aria-label="zoom ? 'Уменьшить карту' : 'Увеличить карту'" @click="zoom = !zoom">{{ zoom ? '−' : '+' }}</button>
        </div>
        <div v-if="position" class="playback">
          <button class="ruby" :disabled="steps.length < 2" :aria-label="playing ? 'Пауза' : 'Воспроизвести маршрут'" @click="toggle">
            {{ playing ? 'Ⅱ' : '▶' }}
          </button>
          <time>{{ clock(position.t) }}</time>
          <input v-model.number="cursor" type="range" min="0" :max="steps.length-1" aria-label="Положение на маршруте" @input="pause">
          <span>{{ (position.x / 100).toFixed(1) }} · {{ (position.y / 100).toFixed(1) }}</span>
        </div>
      </div>
      <aside class="paper stops">
        <h3>В пути</h3>
        <ol v-if="events.length" ref="agenda">
          <li v-for="(e, i) in events" :key="i">
            <button :aria-pressed="position?.mark === i" @click="select(i)">
              <GameIcon :icon="icons[e.kind] || 'inv_misc_map_01'" />
              <span><time>{{ clock(e.t) }}</time>{{ label(e) }}</span>
            </button>
          </li>
        </ol>
        <p v-else>В этой локации нет событий с координатами.</p>
      </aside>
    </div>
    <div v-if="data && zone" class="caption">
      <span>{{ background && !unavailable ? (background.endsWith('jpg') ? 'Карта Classic · местность в Forever может отличаться' : 'Карта Forever') : 'Изображение недоступно · координатная сетка' }}</span>
      <span>Точек пути · {{ points.length }} <template v-if="zones.length > 1"> · Локаций за сессию · {{ zones.length }}</template></span>
    </div>
  </section>
</template>
