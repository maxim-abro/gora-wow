<script setup lang="ts">
import type { Moment, RouteData, Session } from '../../shared/journal'
import { groupCells, heatZones, type Cell, type HeatZone } from '../../shared/heat'
import { deathLog, located } from '../history'
import { mapImage } from '../itinerary'
import { day, eventClock } from '../format'
import { playTime } from '../journalDays'

const { sessions, examples, heat, focus } = defineProps<{
  sessions: Session[], examples?: Record<string, RouteData>, heat: boolean, focus?: Moment
}>()
defineEmits<{ route: [s: Session, time: number] }>()
const heatData = shallowRef<HeatZone[]>()
const failed = ref(false)
const retry = ref(0)
const deaths = computed(() => deathLog(sessions).flatMap(({ event, session }) =>
  located(event) ? [{ ...event, session }] : []))
const missing = computed(() => sessions.reduce((sum, s) => sum + s.deaths, 0) - deaths.value.length)
watch([() => sessions[0]?.end, () => sessions.length, retry], async (_, __, cleanup) => {
  if (!heat) return
  const controller = new AbortController()
  cleanup(() => controller.abort())
  failed.value = false
  try {
    const data = examples ? heatZones(sessions.map(s => ({ ...examples[s.id]!, end: s.end })))
      : await $fetch<HeatZone[]>('/api/heat', { query: { character: sessions[0]!.character }, signal: controller.signal })
    if (!controller.signal.aborted) heatData.value = data
  } catch {
    if (!controller.signal.aborted) failed.value = true
  }
}, { immediate: true })

const zones = computed(() => {
  if (heat) return (heatData.value ?? []).map(z => ({ map: z.map, name: z.name, count: playTime(z.seconds) }))
  const counts = new Map<number, { map: number, name?: string, count: number }>()
  for (const e of deaths.value) {
    const row = counts.get(e.map) ?? { map: e.map, name: e.zone, count: 0 }
    row.count++
    counts.set(e.map, row)
  }
  return [...counts.values()]
})
const choice = ref(focus?.map)
const zone = computed(() => zones.value.find(z => z.map === choice.value) ?? zones.value[0])
const id = computed(() => zone.value?.map)
const cells = computed(() => heatData.value?.find(z => z.map === id.value)?.cells ?? [])
const spots = computed(() => groupCells(cells.value, 500).slice(0, 10))
const skulls = computed(() => deaths.value.filter(e => e.map === id.value))
const selected = ref(Math.max(0, skulls.value.findIndex(e => e.t === focus?.t)))
const point = computed(() => heat ? spots.value[selected.value] : skulls.value[selected.value])
const image = computed(() => mapImage(id.value ?? 0))
const unavailable = ref(false)
const zoom = ref(false)
const viewport = ref<HTMLDivElement>()
const list = ref<HTMLOListElement>()
watch(id, () => {
  unavailable.value = zoom.value = false
  selected.value = 0
})
function center() {
  const box = viewport.value
  const p = point.value
  if (box && p && zoom.value) {
    box.scrollTo(box.scrollWidth * p.x / 10000 - box.clientWidth / 2, box.scrollHeight * p.y / 10000 - box.clientHeight / 2)
  }
  const row = list.value?.children[selected.value] as HTMLElement | undefined
  if (row && list.value) list.value.scrollTop = row.offsetTop - (list.value.clientHeight - row.clientHeight) / 2
}
watch([zoom, selected, list, id], center, { flush: 'post', immediate: true })
const coords = (p: Pick<Cell, 'x' | 'y'>) => (p.x / 100).toFixed(1) + ' · ' + (p.y / 100).toFixed(1)
const place = (p: Pick<Cell, 'x' | 'y'>) => ({ left: p.x / 100 + '%', top: p.y / 100 + '%' })
</script>

<template>
  <section class="atlas framed" :aria-label="heat ? 'Тепловая карта' : 'Места смертей'">
    <div v-if="failed" class="map-message">Не удалось загрузить карту. <button class="text-button" @click="retry++">Повторить</button></div>
    <p v-else-if="heat && !heatData" class="map-message">Собираем маршруты…</p>
    <p v-else-if="!zone" class="map-message">{{ heat ? 'Нет маршрутов с координатами локаций.' : 'Нет смертей с координатами.' }}</p>
    <template v-else>
      <div class="atlas-head area-heading">
        <GameIcon :icon="heat ? 'inv_misc_map_01' : 'inv_misc_bone_skull_01'" />
        <label class="zone-picker">
          <select :value="id" aria-label="Локация" @change="choice = Number(($event.target as HTMLSelectElement).value)">
            <option v-for="z in zones" :key="z.map" :value="z.map">{{ z.name || 'Карта ' + z.map }}</option>
          </select>
        </label>
        <span class="area-total">{{ heat ? 'В локации' : 'Смерти' }} · <b>{{ zone.count }}</b></span>
        <span class="session-picker">Все сессии · {{ sessions.length }}</span>
      </div>
      <div class="atlas-body">
        <div class="route">
          <div class="viewport">
            <div ref="viewport" class="scroll-map">
              <div class="terrain" :class="{ zoom }">
                <img v-if="image && !unavailable" :key="image" :src="image" :alt="zone.name" @error="unavailable = true">
                <template v-if="heat">
                  <HeatOverlay :cells="cells" />
                  <i v-if="point" class="heat-focus" :style="place(point)" />
                </template>
                <button v-for="(e, i) of heat ? [] : skulls" :key="i" class="pin skull" :style="place(e)"
                  :title="day(e.t) + ' · ' + eventClock(e.t)" :aria-pressed="selected === i" @click="selected = i">
                  <GameIcon icon="inv_misc_bone_skull_01" />
                </button>
              </div>
            </div>
            <button class="magnify" :aria-label="zoom ? 'Уменьшить карту' : 'Увеличить карту'" @click="zoom = !zoom">{{ zoom ? '−' : '+' }}</button>
          </div>
          <div v-if="heat" class="heat-scale">Меньше времени <i /> Больше времени</div>
          <div v-else-if="skulls[selected]" class="skull-time">
            {{ day(skulls[selected]!.t) }} · {{ eventClock(skulls[selected]!.t) }}
            <button class="text-button" @click="$emit('route', skulls[selected]!.session, skulls[selected]!.t)">Момент гибели на маршруте</button>
          </div>
        </div>
        <aside class="paper stops">
          <h3>{{ heat ? 'Больше всего времени' : 'Места смертей' }}</h3>
          <ol v-if="heat" ref="list">
            <li v-for="(spot, i) of spots" :key="i">
              <button :aria-pressed="selected === i" @click="selected = i">
                <b class="rank">{{ i + 1 }}</b>
                <span><time>{{ coords(spot) }}</time>{{ playTime(spot.seconds) }}</span>
              </button>
            </li>
          </ol>
          <ol v-else ref="list">
            <li v-for="(e, i) of skulls" :key="i">
              <button :aria-pressed="selected === i" @click="selected = i">
                <GameIcon icon="inv_misc_bone_skull_01" />
                <span><time>{{ day(e.t) }} · {{ eventClock(e.t) }}</time>{{ coords(e) }} · Ур. {{ e.level ?? '—' }}</span>
              </button>
            </li>
          </ol>
        </aside>
      </div>
      <div class="caption">
        <span>{{ image && !unavailable ? (image.endsWith('jpg') ? 'Карта Classic · местность в Forever может отличаться' : 'Карта Forever') : 'Изображение недоступно · координатная сетка' }}</span>
        <span v-if="heat">Время по точкам маршрута · цвет относительно максимума в локации</span>
        <span v-else-if="missing">Без координат · {{ missing }}</span>
      </div>
    </template>
  </section>
  <template v-if="heat && heatData && heatData.length > 1">
    <h2 class="chapter">Время по локациям</h2>
    <div class="framed region-list">
      <button v-for="z in heatData" :key="z.map" :aria-pressed="z.map === id"
        @click="choice = z.map; viewport?.closest('section')?.scrollIntoView()">
        <span>{{ z.name || 'Карта ' + z.map }}</span>
        <span class="time-meter"><i :style="{ width: z.seconds * 100 / heatData[0]!.seconds + '%' }" /></span>
        <strong>{{ playTime(z.seconds) }}</strong>
      </button>
    </div>
  </template>
</template>
