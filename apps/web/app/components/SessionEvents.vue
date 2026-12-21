<script setup lang="ts">
import type { Session } from '../../shared/journal'
import { eventClock, icons, questStatus } from '../format'
import { filterEvents, journalEvents } from '../events'

const { session } = defineProps<{ session: Session }>()
const emit = defineEmits<{ route: [session: Session] }>()
const id = useId()
const expanded = ref(false)
const selected = ref<string[]>([])
const query = ref('')
const pageSize = 50
const limit = ref(pageSize)
const feed = computed(() => journalEvents(session.highlights))
const matches = computed(() => filterEvents(feed.value.rows, selected.value, query.value))
const filtering = computed(() => selected.value.length > 0 || !!query.value.trim())
watch([selected, query], () => { limit.value = pageSize })
function toggle(kind: string) {
  selected.value = selected.value.includes(kind)
    ? selected.value.filter(k => k !== kind)
    : [...selected.value, kind]
}
function reset() {
  selected.value = []
  query.value = ''
}
</script>

<template>
  <div class="events-heading">
    <h3>
      <button class="toggle" :aria-expanded="expanded" :aria-controls="id" @click="expanded = !expanded">
        <i aria-hidden="true" />События
        <small aria-live="polite">
          <template v-if="filtering">{{ matches.length }} из </template>{{ session.highlights.length }}
        </small>
      </button>
    </h3>
    <button v-if="session.points || session.highlights.some(e => e.kind !== 'loot' && e.map)" class="route-link" @click="emit('route', session)">
      <GameIcon icon="inv_misc_map_01" /> Открыть карту ›
    </button>
  </div>
  <div :id="id" :hidden="!expanded">
    <template v-if="expanded && session.highlights.length">
      <div class="filters" role="group" aria-label="Типы событий">
        <button :aria-pressed="!selected.length" @click="selected = []">Все</button>
        <button v-for="f in feed.filters" :key="f.kind" :aria-pressed="selected.includes(f.kind)" @click="toggle(f.kind)">
          <GameIcon :icon="icons[f.kind]!" />{{ f.name }} <b>{{ f.count }}</b>
        </button>
      </div>
      <div class="search">
        <label>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="8" cy="8" r="6" /><path d="m13 13 5 5" />
          </svg>
          <input v-model="query" type="search" aria-label="Поиск по событиям" placeholder="Название, ID задания или локация">
        </label>
        <button v-if="filtering" @click="reset">Сбросить</button>
        <small v-else>Ссылки со значком ↗ ведут на Wowhead</small>
      </div>
      <ol v-if="matches.length" class="timeline">
        <li v-for="row in matches.slice(0, limit)" :key="row.index" :data-kind="row.e.kind">
          <time>{{ eventClock(row.e.t) }}</time>
          <GameIcon :icon="icons[row.e.kind] || 'inv_misc_book_07'" />
          <strong>
            <WowheadLink :href="row.href">{{ row.title }}</WowheadLink>
            <small v-if="row.category === 'quest'">{{ questStatus(row.e) }}</small>
          </strong>
          <span v-if="row.e.zone && row.title !== row.e.zone">{{ row.e.zone }}</span>
        </li>
      </ol>
      <p v-else role="status">Таких событий в этой сессии нет.</p>
      <button v-if="matches.length > limit" class="more" @click="limit += pageSize">
        Показать ещё {{ Math.min(pageSize, matches.length - limit) }} · {{ limit }} из {{ matches.length }}
      </button>
    </template>
    <p v-else-if="expanded">За эту сессию пока нет заметных событий.</p>
  </div>
</template>

<style scoped>
.timeline strong small { display: block; font-size: 15px; font-weight: 400; color: #693713 }
.timeline time { font-variant-numeric: tabular-nums }
.toggle { gap: 12px; padding-block: 4px; color: #522809 }
.toggle:hover { color: #8c210c }
.toggle i { border: solid currentColor; border-width: 0 2px 2px 0; width: 10px; height: 10px; transform: rotate(-45deg); margin-right: 1px }
.toggle[aria-expanded=true] i { transform: rotate(45deg); margin-bottom: 5px }
.toggle small { color: #6a3d19; font: 700 16px 'PT Sans', sans-serif }
.filters { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 15px }
.filters button, .more {
  gap: 8px; background: #ffe3a747; color: #5a2c0f; border: 1px solid #99572299;
  font-size: 15px; font-weight: 700; border-radius: 4px; padding: 6px 12px;
}
.filters button:hover, .more:hover { background: #fff2ce70; border-color: #88471b }
.filters button[aria-pressed=true] {
  background: linear-gradient(#8b331d, #54160d); color: #ffeaaf; border-color: #542509;
  box-shadow: inset 0 0 0 1px #e6a14e8f, 0 1px 3px #64301155;
}
.filters .game-icon { width: 19px; height: 19px; border-radius: 3px; border: 1px solid #582d11; box-shadow: none }
.filters b { font-size: 14px; opacity: .8 }
button:focus-visible { outline-color: #64280d }
.search { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; margin-top: 14px; color: #704220; font-size: 15px }
.search label { flex: 1; display: flex; align-items: center; max-width: 320px; border: 1px solid #95571a99; background: #fff6d450; border-radius: 4px; padding-inline: 10px; gap: 8px }
.search label:focus-within { outline: 2px solid #854111; outline-offset: 1px }
.search input { font: inherit; outline: none; background: none; border: 0; color: #341805; color-scheme: light; width: 100%; min-width: 110px; padding: 7px 0 }
.search input::placeholder { color: #77512d }
.search small { margin-left: auto; font-size: 14px }
.search button { text-decoration: underline; text-underline-offset: 3px; color: #7e2709 }
.more { margin: 10px auto 0 }
@media (max-width: 640px) {
  .filters { gap: 6px }
  .filters button { font-size: 14px; padding: 7px 9px; gap: 6px }
  .search label { max-width: none }
  .search small { margin-left: 0 }
  .toggle { gap: 8px }
}
</style>
