<script setup lang="ts">
import type { Chronicle } from '../shared/journal'
import { example } from './example'

const { data, refresh, status, error } = await useFetch<Chronicle>('/api/chronicle', { server: false })
const demo = ref(false)
const commands = ref<HTMLDialogElement>()
const real = computed(() => data.value?.sessions ?? [])
const sessions = computed(() => demo.value && !real.value.length ? example : real.value)
const latest = computed(() => real.value[0]?.end)
const refreshed = ref(false)
let refreshTimeout: ReturnType<typeof setTimeout>
let timer: ReturnType<typeof setInterval>
onMounted(() => {
  timer = setInterval(() => {
    if (!document.hidden && status.value !== 'pending') refresh()
  }, 15000)
})
onUnmounted(() => {
  clearInterval(timer)
  clearTimeout(refreshTimeout)
})
watch(latest, (value) => { if (value) demo.value = false })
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
        <div class="brand">
          <img src="/wow/logo.png" width="104" height="85" alt="World of Warcraft Forever">
          <span>GORA <em>Chronicle</em></span>
        </div>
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

    <div class="camp">
      <h1>
        <span>Хроника</span>
        <small>приключений</small>
      </h1>
      <div class="rail" aria-hidden="true"><i /></div>
    </div>

    <main class="wrap">
      <p v-if="error" class="warning" role="alert">Не удалось открыть локальную базу. Проверь сервер и обнови страницу.</p>
      <p v-if="data?.failed" class="warning" role="alert">Не удалось прочитать сохранение. Показываем доступные данные и повторим попытку автоматически.</p>
      <template v-if="sessions.length">
        <div class="tools">
          <template v-if="demo">
            <strong>Пример хроники</strong>
            <button class="text-button" @click="demo = false">Вернуться к настройке</button>
          </template>
          <span v-else-if="latest">Последняя запись · {{ new Date(latest * 1000).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' }) }}</span>
          <button class="text-button" @click="commands?.showModal()">Команды аддона</button>
        </div>
        <SessionJournal :key="demo ? 'example' : 'saved'" :all="sessions" />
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
          <button class="preview" @click="demo = true">Посмотреть пример <span aria-hidden="true">›</span></button>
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
