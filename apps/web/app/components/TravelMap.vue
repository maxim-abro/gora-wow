<script setup lang="ts">
import type { Position, RouteData, Session } from '../../shared/journal'
import { buildItinerary, mapImage, type Stop } from '../itinerary'
import { clock, day, eventClock, icons, label } from '../format'
import { eventLink } from '../wowhead'

const { sessions, examples, replay } = defineProps<{
  sessions: Session[], examples?: Record<string, RouteData>, replay?: { id: string, time: number }
}>()
const routeId = defineModel<string>('routeId', { required: true })
const session = computed(() => sessions.find(s => s.id === routeId.value) || sessions[0]!)
const data = shallowRef<RouteData>()
const failed = ref(false)
const retry = ref(0)
const unavailable = ref(false)
const cursor = ref(0)
const playing = ref(false)
const preview = ref(true)
const agenda = ref<HTMLOListElement>()
const zoom = ref(false)
const viewport = ref<HTMLDivElement>()

// A loot-heavy session should not pause the route for every item in the bags.
const stops = computed(() => session.value.highlights.filter(e => e.kind !== 'loot'))
const itinerary = computed(() => buildItinerary(data.value?.route ?? [], data.value ? stops.value : []))
const steps = computed(() => itinerary.value.steps)
const zones = computed(() => Array.from(itinerary.value.zones.keys()))
const position = computed(() => steps.value[cursor.value])
const zone = computed(() => position.value?.map ?? 0)
const area = computed(() => itinerary.value.zones.get(zone.value))
const events = computed(() => area.value?.events ?? [])
const active = computed(() => position.value?.active ?? -1)
const mapName = (id: number) => data.value?.maps[id] || itinerary.value.zones.get(id)?.events.find(e => e.zone)?.zone
  || (zones.value.length === 1 && session.value.zone) || 'Карта ' + id
const background = computed(() => mapImage(zone.value))
watch(zone, () => { unavailable.value = false })

const line = computed(() => {
  const path = []
  for (const p of area.value?.points ?? []) {
    if (!preview.value && p.step > cursor.value) break
    path.push((p.start ? 'M' : 'L') + p.x + ',' + p.y)
  }
  return path.join(' ')
})
const clusters = computed(() => {
  const cells = new Map<string, number[]>()
  events.value.forEach((e, i) => {
    const key = (e.kind === 'death' ? 'death-' : '') + Math.round(e.x / 390) + '-' + Math.round(e.y / 560)
    const group = cells.get(key) || []
    group.push(i)
    cells.set(key, group)
  })
  return [...cells.values()]
})
const pins = computed(() => clusters.value.map(group => {
  const selected = group.includes(active.value)
  const index = selected ? active.value : group[0]!
  return { event: events.value[index]!, index, active: selected, count: group.length }
}))
function place(p: Position) {
  return { left: p.x / 100 + '%', top: p.y / 100 + '%' }
}
function stopLabel(e: Stop) {
  return e.kind === 'zone' && e.subzone ? e.subzone : label(e)
}

function center() {
  const box = viewport.value
  const p = position.value
  if (box && p && zoom.value) {
    box.scrollTo(box.scrollWidth * p.x / 10000 - box.clientWidth / 2, box.scrollHeight * p.y / 10000 - box.clientHeight / 2)
  }
}
watch([zoom, cursor, zone], center, { flush: 'post' })

function followAction() {
  const list = agenda.value
  if (!list) return
  const row = list.children[active.value] as HTMLElement | undefined
  // Only scroll the parchment. The page and the map stay in place.
  const top = row ? row.offsetTop - (list.clientHeight - row.clientHeight) / 2 : 0
  const smooth = playing.value && speed.value <= 2 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  list.scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' })
}
watch([zone, active, agenda], followAction, { flush: 'post' })

function seek(step: number, showPath = false) {
  playing.value = false
  preview.value = showPath
  cursor.value = step
}
function select(index: number) {
  const stop = events.value[index]
  if (!stop) return
  seek(stop.step)
  nextTick(() => {
    center()
    followAction()
  })
}
function chooseZone(id: number) {
  const destination = itinerary.value.zones.get(id)
  if (destination) seek(destination.first, true)
}
function toggle() {
  if (!playing.value) {
    if (cursor.value === steps.value.length - 1) cursor.value = 0
    preview.value = false
  }
  playing.value = !playing.value
}

const speeds = [0.25, 0.5, 1, 2, 4, 8]
const speed = ref(1)
const speedKey = 'gora.chronicle.map.speed'
onMounted(() => {
  try {
    const saved = Number(localStorage.getItem(speedKey))
    if (speeds.includes(saved)) speed.value = saved
  } catch { /* Storage may be disabled. */ }
})
watch(speed, value => {
  try { localStorage.setItem(speedKey, String(value)) } catch { /* Keep the in-memory setting. */ }
})

// Never skip a stop, even on long routes. Allow extra reading time for actions.
watch([playing, cursor, speed], (_, __, cleanup) => {
  if (!playing.value) return
  const current = position.value
  if (!current || cursor.value >= steps.value.length - 1) {
    playing.value = false
    return
  }
  const entering = steps.value[cursor.value - 1]?.map !== current.map
  const delay = current.event ? 850 : entering ? 500 : 100
  const timer = setTimeout(() => { cursor.value++ }, delay / speed.value)
  cleanup(() => clearTimeout(timer))
})

watch([() => session.value.id, () => session.value.end, () => session.value.points, retry], async (_, __, cleanup) => {
  const s = session.value
  const controller = new AbortController()
  cleanup(() => controller.abort())
  seek(0, true)
  zoom.value = false
  data.value = undefined
  failed.value = false
  try {
    const path = examples ? examples[s.id] : await $fetch<RouteData>('/api/route', {
      query: { id: s.id }, signal: controller.signal,
    })
    if (controller.signal.aborted) return
    data.value = path
    if (replay?.id === s.id) {
      for (const z of itinerary.value.zones.values()) {
        const death = z.events.find(e => e.kind === 'death' && e.t === replay.time)
        if (death) {
          seek(death.step)
          break
        }
      }
    }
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
        <select :value="zone" aria-label="Локация" @change="chooseZone(Number(($event.target as HTMLSelectElement).value))">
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
            <div class="terrain" :class="{ zoom, playing }">
              <img v-if="background && !unavailable" :key="background" :src="background" :alt="mapName(zone)" @error="unavailable = true">
              <svg viewBox="0 0 10000 10000" preserveAspectRatio="none" aria-hidden="true">
                <path :d="line" class="outline" /><path :d="line" />
              </svg>
              <button v-for="pin in pins" :key="pin.index" class="pin" :class="{ skull: pin.event.kind === 'death' }" :style="place(pin.event)" :aria-pressed="pin.active"
                :aria-label="stopLabel(pin.event)" :title="stopLabel(pin.event)" @click="select(pin.index)">
                <GameIcon :icon="icons[pin.event.kind] || 'inv_misc_map_01'" /><b v-if="pin.count > 1">{{ pin.count }}</b>
              </button>
              <i v-if="position && !position.event" class="pointer" :style="place(position)" />
            </div>
          </div>
          <button class="magnify" :aria-label="zoom ? 'Уменьшить карту' : 'Увеличить карту'" @click="zoom = !zoom">{{ zoom ? '−' : '+' }}</button>
        </div>
        <div v-if="position" class="playback">
          <button class="ruby" :disabled="steps.length < 2" :aria-label="playing ? 'Пауза' : 'Воспроизвести маршрут'" @click="toggle">
            {{ playing ? 'Ⅱ' : '▶' }}
          </button>
          <time>{{ clock(position.t) }}</time>
          <input :value="cursor" type="range" min="0" :max="steps.length-1" aria-label="Положение на маршруте"
            :aria-valuetext="mapName(zone) + ' · ' + clock(position.t)" @input="seek(($event.target as HTMLInputElement).valueAsNumber)">
          <span class="coordinates">{{ (position.x / 100).toFixed(1) }} · {{ (position.y / 100).toFixed(1) }}</span>
          <label class="speed">
            <span>Скорость</span>
            <select v-model.number="speed" aria-label="Скорость воспроизведения">
              <option v-for="rate in speeds" :key="rate" :value="rate">{{ rate.toLocaleString('ru-RU') }}×</option>
            </select>
          </label>
        </div>
      </div>
      <aside class="paper stops">
        <h3>В пути <small v-if="events.length && active >= 0">{{ active + 1 }} / {{ events.length }}</small></h3>
        <ol v-if="events.length" :key="zone" ref="agenda">
          <li v-for="(e, i) in events" :key="i">
            <button :aria-pressed="active === i" @click="select(i)">
              <GameIcon :icon="icons[e.kind] || 'inv_misc_map_01'" />
              <span><time>{{ eventClock(e.t) }}</time>{{ stopLabel(e) }}</span>
            </button>
            <WowheadLink v-if="eventLink(e)" :href="eventLink(e)" :name="stopLabel(e)" @click="playing = false">
              <span class="sr-only">Открыть</span>
            </WowheadLink>
          </li>
        </ol>
        <p v-else>В этой локации нет событий с координатами.</p>
      </aside>
    </div>
    <div v-if="data && zone" class="caption">
      <span>{{ background && !unavailable ? (background.endsWith('jpg') ? 'Карта Classic · местность в Forever может отличаться' : 'Карта Forever') : 'Изображение недоступно · координатная сетка' }}</span>
      <span>Точек пути · {{ area?.points.length }} <template v-if="zones.length > 1"> · Локаций за сессию · {{ zones.length }}</template></span>
    </div>
  </section>
</template>
