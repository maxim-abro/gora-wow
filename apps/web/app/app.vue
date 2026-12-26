<script setup lang="ts">
import type { Chronicle, Moment, Session } from '../shared/journal'
import { example, paths } from './example'
import { classIcon, classes, clock, day } from './format'

const { data, refresh, status, error } = await useFetch<Chronicle>('/api/chronicle', { server: false })
const pages = [
  { id: 'journal', name: 'Хроника', icon: 'inv_misc_book_07' },
  { id: 'map', name: 'Карта', icon: 'inv_misc_map_01' },
  { id: 'progress', name: 'Прокачка', icon: 'achievement_guildperk_fasttrack' },
  { id: 'deaths', name: 'Смерти', icon: 'inv_misc_bone_skull_01' },
  { id: 'activity', name: 'Активность', icon: 'inv_misc_pocketwatch_01' },
  { id: 'armory', name: 'Оружейная', icon: 'inv_helmet_15' },
]
const layers = [
  { id: 'map', name: 'Маршрут' }, { id: 'heat', name: 'Тепловая карта' }, { id: 'skulls', name: 'Места смертей' },
]
const focusDeath = ref<{ character: string, event: Moment }>()
const replay = ref<{ id: string, time: number }>()
const section = ref('')
const view = computed(() => layers.some(l => l.id === section.value) ? 'map' : section.value || 'journal')
const multiple = computed(() => ['journal', 'activity', 'deaths'].includes(view.value))
const selected = ref('')
const routeId = ref('')
function navigate() {
  const hash = location.hash.slice(1)
  if (hash !== 'skulls') focusDeath.value = undefined
  if (hash !== 'map') replay.value = undefined
  section.value = [...pages, ...layers].find(p => p.id === hash)?.id || ''
  window.scrollTo(0, 0)
}
function showDeath(s: Session, event: Moment) {
  selected.value = s.character
  routeId.value = s.id
  focusDeath.value = { character: s.character, event }
  location.hash = 'skulls'
}
function showRoute(s: Session, time?: number) {
  replay.value = time == null ? undefined : { id: s.id, time }
  selected.value = s.character
  routeId.value = s.id
  location.hash = 'map'
}
const commands = ref<HTMLDialogElement>()
const real = computed(() => data.value?.sessions ?? [])
const demo = computed(() => !!section.value && !!data.value && !real.value.length)
const sessions = computed(() => demo.value ? example : real.value)
const heroes = computed(() => sessions.value.filter(s => s.armory))
const active = computed(() => heroes.value.find(s => s.character === selected.value)
  ?? (multiple.value ? undefined : heroes.value[0]))
const filtered = computed(() => active.value
  ? sessions.value.filter(s => s.character === active.value?.character)
  : sessions.value)
const latest = computed(() => filtered.value[0]?.end)
watch(demo, () => {
  selected.value = ''
  routeId.value = ''
})
const refreshed = ref(false)
let refreshTimeout: ReturnType<typeof setTimeout>
let timer: ReturnType<typeof setInterval>
onMounted(() => {
  navigate()
  window.addEventListener('hashchange', navigate)
  timer = setInterval(() => {
    if (!document.hidden && status.value !== 'pending') refresh()
  }, 15000)
})
onUnmounted(() => {
  window.removeEventListener('hashchange', navigate)
  clearInterval(timer)
  clearTimeout(refreshTimeout)
})
async function update() {
  await refresh()
  refreshed.value = !error.value && !data.value?.failed
  clearTimeout(refreshTimeout)
  refreshTimeout = setTimeout(() => { refreshed.value = false }, 1600)
}
</script>

<template>
  <div class="page" :class="{ populated: sessions.length }">
    <header class="masthead">
      <div class="wrap top">
        <a class="brand" href="#">
          <img src="/wow/logo.png" width="104" height="85" alt="World of Warcraft Forever">
          <span>GORA <em>Chronicle</em></span>
        </a>
        <nav class="sections" aria-label="Разделы">
          <a v-for="page in pages" :key="page.id" :href="'#' + page.id" :aria-current="view === page.id ? 'page' : undefined">
            <GameIcon :icon="page.icon" />{{ page.name }}
          </a>
        </nav>
        <span v-if="data" class="status" :class="{ online: data.installed && !data.failed && !error }">
          {{ error || data.failed ? 'Ошибка чтения' : data.installed ? 'Аддон установлен' : 'Нет аддона' }}
        </span>
        <button class="ruby" aria-label="Обновить" @click="update">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.3" aria-hidden="true">
            <path v-if="refreshed" d="m3 12 6 6L21 6" />
            <path v-else d="M21 3v6h-6M3 21v-6h6M21 9a9.5 9.5 0 0 0-17-2M3 15a9.5 9.5 0 0 0 17 2" />
          </svg>
          <span aria-live="polite">{{ refreshed ? 'Обновлено' : 'Обновить' }}</span>
        </button>
      </div>
    </header>

    <div v-if="view === 'journal'" class="camp">
      <h1>
        <span>Хроника</span>
        <small>приключений</small>
      </h1>
      <div class="rail" aria-hidden="true"><i /></div>
    </div>

    <main class="wrap" :class="{ explorer: view !== 'journal' }">
      <p v-if="error" class="warning" role="alert">Не удалось открыть локальную базу. Проверь сервер и обнови страницу.</p>
      <p v-if="data?.failed" class="warning" role="alert">Не удалось прочитать сохранение. Показываем доступные данные и повторим попытку автоматически.</p>
      <template v-if="sessions.length">
        <div class="tools">
          <template v-if="demo">
            <strong>Пример · вымышленные данные</strong>
            <a class="text-button" href="#">К настройке</a>
          </template>
          <span v-else-if="latest">Последняя запись · {{ day(latest) }} · {{ clock(latest) }}</span>
          <button class="text-button" @click="commands?.showModal()">Команды аддона</button>
        </div>
        <nav class="tabs" aria-label="Персонажи">
          <button v-if="multiple" :aria-pressed="!active" @click="selected = ''">
            <GameIcon icon="inv_misc_book_07" />Все герои
          </button>
          <button v-for="s in heroes" :key="s.character" :aria-pressed="active?.character === s.character" @click="selected = s.character">
            <GameIcon :icon="classIcon(s)" />{{ s.name }}
            <span v-if="view !== 'journal'">{{ classes[s.className] || s.className }} · {{ s.level }}</span>
          </button>
        </nav>
        <CharacterArmory v-if="view === 'armory' && active" :key="active.character" :hero="active" />
        <template v-else-if="view === 'map' && active">
          <nav class="layer-bar framed" aria-label="Режим карты">
            <a v-for="layer in layers" :key="layer.id" :href="'#' + layer.id" :aria-current="section === layer.id ? 'page' : undefined">{{ layer.name }}</a>
          </nav>
          <TravelMap v-if="section === 'map'" :key="active.character" v-model:route-id="routeId" :replay="replay"
            :sessions="filtered" :examples="demo ? paths : undefined" />
          <AreaMap v-else :key="section + active.character" :sessions="filtered" :examples="demo ? paths : undefined"
            :heat="section === 'heat'" :focus="focusDeath?.character === active.character ? focusDeath.event : undefined" @route="showRoute" />
        </template>
        <LevelHistory v-else-if="view === 'progress' && active" :hero="active" :sessions="filtered" :all="sessions" />
        <DeathHistory v-else-if="view === 'deaths'" :sessions="filtered" :all="!active" @locate="showDeath" />
        <ActivityCalendar v-else-if="view === 'activity'" :key="active?.character || 'all'" :sessions="filtered" />
        <SessionJournal v-else :key="active?.character || 'all'" :sessions="filtered" @route="showRoute" />
      </template>
      <div v-else-if="data" class="welcome">
        <section class="framed quest paper">
          <div class="quest-heading">
            <div class="mark" aria-hidden="true">!</div>
            <h2>{{ data.files ? 'В ожидании героя' : 'Первая запись' }}</h2>
          </div>
          <p>После сохранения запись появится здесь в течение 15 секунд.</p>
          <h3>Цели задания</h3>
          <ol class="objectives">
            <li v-if="!data.installed">Установи аддон из корня проекта <code>npm run addon:install</code></li>
            <li>Войди в WoW Forever за своим персонажем.</li>
            <li>Введи <code>/gwow</code> в чате, чтобы проверить сбор статистики.</li>
            <li>Перейди к выбору персонажа или введи <code>/reload</code>.</li>
          </ol>
          <a class="preview" href="#journal">Посмотреть пример <span aria-hidden="true">›</span></a>
        </section>
        <CommandList />
      </div>
      <p v-else-if="!error" role="status" class="loading">Ищем сохранения…</p>
    </main>
    <dialog ref="commands" aria-label="Команды аддона" @click.self="commands?.close()">
      <CommandList closable @close="commands?.close()" />
    </dialog>
    <footer class="wrap">
      <span>Данные хранятся на этом компьютере</span>
      <a href="https://worldofwarcraft.blizzard.com/ru-ru/forever/" target="_blank" rel="noopener noreferrer">World of Warcraft © Blizzard Entertainment</a>
    </footer>
  </div>
</template>
