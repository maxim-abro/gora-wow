<script setup lang="ts">
import type { Chronicle, Moment } from '../shared/journal'

const { data, refresh, status, error } = await useFetch<Chronicle>('/api/chronicle', { server: false })
let timer: ReturnType<typeof setInterval>
onMounted(() => {
  timer = setInterval(() => {
    if (!document.hidden && status.value !== 'pending') refresh()
  }, 15000)
})
onUnmounted(() => clearInterval(timer))

const selected = ref('')
const all = computed(() => data.value?.sessions || [])
const heroes = computed(() => Array.from(new Map(all.value.map(s => [s.character, s.name]))))
const sessions = computed(() => all.value.filter(s => !selected.value || s.character === selected.value))
const totals = computed(() => {
  const count = (key: 'duration' | 'xp' | 'quests' | 'deaths') =>
    sessions.value.reduce((sum, s) => sum + s[key], 0)
  return [
    ['В игре', duration(count('duration'))], ['Получено опыта', count('xp').toLocaleString('ru-RU')],
    ['Задания', count('quests')], ['Смерти', count('deaths')],
  ]
})
const day = (t: number) => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const clock = (t: number) => new Date(t * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
function duration(t: number) {
  const h = Math.floor(t / 3600)
  return (h ? h + ' ч ' : '') + (t < 60 ? t + ' с' : Math.floor(t / 60) % 60 + ' мин')
}
function money(n: number) {
  const v = Math.abs(n)
  return (n < 0 ? '−' : '+') + [Math.floor(v / 10000) + ' з.', Math.floor(v / 100) % 100 + ' с.', v % 100 + ' м.']
    .filter(part => !part.startsWith('0 ')).join(' ')
}
function label(e: Moment) {
  const name = e.name || '#' + e.id
  switch (e.kind) {
    case 'level': return 'Новый уровень · ' + e.level
    case 'quest': return 'Сдано задание «' + name + '»'
    case 'enter': return 'Вход в подземелье · ' + name
    case 'death': return 'Гибель персонажа'
    case 'equipment': return e.after
      ? 'Надето · ' + (e.after.link?.match(/\[(.+?)\]/)?.[1] || '#' + e.after.id)
      : 'Снято снаряжение · слот ' + e.slot
    case 'skill': return name + ' · ' + (e.previous != null ? e.previous + ' → ' : '') + e.value
    case 'bossEnd': return (e.result === 1 ? 'Победа · ' : 'Попытка · ') + name
    case 'photo': return 'Снимок экрана'
    case 'note': return e.text
    case 'zone': return e.zone
    default: return e.kind
  }
}
const copied = ref('')
async function copy(command: string) {
  try {
    await navigator.clipboard.writeText(command)
    copied.value = command
    setTimeout(() => { copied.value = '' }, 1600)
  } catch { window.prompt('Скопируй команду', command) }
}
</script>

<template>
  <div class="page">
    <header>
      <div class="wrap top">
        <div class="brand">
          <svg width="37" height="32" viewBox="0 0 42 36" fill="none" aria-hidden="true">
            <path d="M2 32 19 3l9 15 3-5 10 19H2ZM11 32l8-14 8 14M19 18l4 6 5-6" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
          </svg>
          GORA
        </div>
        <span class="edition">WoW Forever</span>
        <button class="refresh" @click="refresh()">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M21 3v6h-6M3 21v-6h6M21 9a9.5 9.5 0 0 0-17-2M3 15a9.5 9.5 0 0 0 17 2"/>
          </svg>
          {{ data && status === 'pending' ? 'Проверяю…' : 'Обновить' }}
        </button>
      </div>
    </header>
    <div class="cover">
      <div class="wrap">
        <small>Личный дневник</small>
        <h1>Хроника приключений</h1>
        <p v-if="all.length">Последнее сохранение · {{ day(all[0]!.end) }}, {{ clock(all[0]!.end) }}</p>
        <p v-else>Путь твоих героев по Азероту</p>
      </div>
    </div>
    <main class="wrap">
      <p v-if="error" class="warning" role="alert">Не удалось открыть локальную базу. Проверь сервер и обнови страницу.</p>
      <p v-if="data?.failed" class="warning" role="alert">Не удалось прочитать сохранение. Показываем доступные данные и повторим попытку автоматически.</p>
      <template v-if="all.length">
        <nav aria-label="Персонажи">
          <button :aria-pressed="!selected" @click="selected = ''">Все герои</button>
          <button v-for="[id, name] in heroes" :key="id" :aria-pressed="selected === id" @click="selected = id">{{ name }}</button>
        </nav>
        <section class="summary panel">
          <div v-for="[title, value] in totals" :key="title">
            <span>{{ title }}</span><strong>{{ value }}</strong>
          </div>
        </section>
        <h2>Игровые сессии</h2>
        <details v-for="(s, index) in sessions" :key="s.id" class="panel session" :open="index === 0">
          <summary>
            <div class="hero">
              <strong>{{ s.name }}</strong>
              <span>{{ ({ DRUID: 'Друид', WARRIOR: 'Воин' } as Record<string, string>)[s.className] || s.className }} · {{ s.level }} ур.</span>
            </div>
            <div class="time">{{ day(s.start) }} · {{ clock(s.start) }} <span>{{ duration(s.duration) }}</span></div>
            <i aria-hidden="true">⌄</i>
          </summary>
          <div class="facts">
            <span>+{{ s.xp }} опыта</span><span>Задания · {{ s.quests }}</span><span>Смерти · {{ s.deaths }}</span>
            <span v-if="s.gold">{{ money(s.gold) }}</span><span>Точки маршрута · {{ s.points }}</span>
          </div>
          <div v-if="Object.keys(s.forms).length" class="facts">
            <span v-for="(seconds, name) in s.forms" :key="name">{{ name }} · {{ duration(seconds) }}</span>
          </div>
          <p v-if="s.warnings" class="warning">Во время записи возникли ошибки ({{ s.warnings }}). Данные могут быть неполными.</p>
          <ol v-if="s.highlights.length">
            <li v-for="(e, i) in s.highlights" :key="i">
              <time>{{ clock(e.t) }}</time><div>{{ label(e) }}</div><span v-if="e.kind !== 'zone'">{{ e.zone }}</span>
            </li>
          </ol>
          <p v-else>За эту сессию пока нет заметных событий.</p>
        </details>
      </template>
      <section v-else-if="data" class="panel setup">
        <div class="intro">
          <small :class="{ ready: data.installed }">{{ data.installed ? 'Аддон установлен' : 'Настройка' }}</small>
          <h2>{{ data.files ? 'Ждём события' : 'Первая запись' }}</h2>
          <p>Хроника появится здесь после сохранения в игре. Страница проверяет обновления каждые 15 секунд.</p>
        </div>
        <ol>
          <li v-if="!data.installed"><b>0</b><div>Установи аддон из корня проекта</div><code>npm run addon:install</code></li>
          <li><b>1</b><div>Открой WoW Forever и зайди за персонажа</div></li>
          <li><b>2</b><div>Проверь статистику в чате игры</div><button @click="copy('/gwow')">{{ copied === '/gwow' ? 'Скопировано' : '/gwow' }}</button></li>
          <li><b>3</b><div>Выйди из персонажа или перезагрузи интерфейс</div><button @click="copy('/reload')">{{ copied === '/reload' ? 'Скопировано' : '/reload' }}</button></li>
        </ol>
      </section>
      <p v-else-if="!error" role="status">Ищем сохранения…</p>
    </main>
    <footer class="wrap"><span>GORA Chronicle</span>Данные хранятся на этом компьютере</footer>
  </div>
</template>

<style>
*{box-sizing:border-box}
body{margin:0;background:#101b1e;color:#f4eee0;font:15px/1.5 'Manrope Variable',sans-serif}
button{color:inherit;font:inherit;font-weight:650;cursor:pointer;background:transparent;border:0}
button:hover,button:focus-visible,summary:hover{color:#ffdc94}
button:focus-visible,summary:focus-visible{outline:2px solid #ffc678}
.page{min-height:100svh;display:flex;flex-direction:column}
.wrap{width:min(1080px,90%);margin:0 auto}
.top,.brand,button,summary,footer,.facts,nav{display:flex;align-items:center;gap:12px}
header{background:#0d191b;border-bottom:1px solid #edcd8c30}
.top{height:74px}
.brand{font-weight:800;letter-spacing:4px;font-size:19px;color:#edc482}
.edition{padding-left:20px;margin-left:6px;border-left:1px solid #384241;color:#bdc8c0}
.refresh{margin-left:auto;font-size:14px}
.cover{background:linear-gradient(90deg,#0d1b20f5,#0f1d21ba 32%,transparent 75%),url('/ridge.svg') center 50% / cover;display:grid;align-items:center;min-height:272px;border-bottom:1px solid #304040}
small{display:block;color:#f0c58a;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:2.5px}
h1,h2{font-family:Georgia,'Times New Roman',serif;font-weight:400;line-height:1.12;letter-spacing:-.025em}
h1{font-size:clamp(38px,5vw,63px);margin:13px 0}
h2{font-size:33px;margin:32px 0 18px}
p{margin:0;color:#b1bfbd;line-height:1.7}
.cover p{color:#d2dcd4;font-size:16px}
main{padding:38px 0 64px;flex:1}
.panel{border:1px solid #354646;background:#18272a;border-radius:16px}
.setup{display:grid;grid-template-columns:0.88fr 1.5fr;gap:7%;padding:44px}
.intro h2{margin:14px 0}
.ready{color:#96d6ad;letter-spacing:1.7px}
.ready:before{content:'';display:inline-block;width:7px;height:7px;margin:0 10px 1px 0;border-radius:50%;background:#96d6ad}
ol{list-style:none;padding:0;margin:0}
li{display:flex;align-items:center;gap:18px;padding:15px 0}
li + li{border-top:1px solid #354445}
li div{flex:1;overflow-wrap:anywhere}
li b{border-radius:50%;width:30px;height:30px;display:grid;place-items:center;background:#e8c18612;color:#e8c186;border:1px solid #e8c18640;font-size:13px}
li button,code{font:14px ui-monospace,monospace;color:#f5ce90;background:#0f1b1f;padding:8px 12px;border:1px solid #48524c;border-radius:6px}
footer{justify-content:space-between;border-top:1px solid #314143;color:#91a5a3;padding:23px 0;font-size:13px}
nav,.facts{flex-wrap:wrap}
nav button{padding:9px 18px;border-radius:30px;color:#b5c5c3;font-size:14px}
nav button[aria-pressed=true]{background:#e8c186;color:#142125}
.summary{display:grid;grid-template-columns:repeat(4,1fr);margin-top:22px;padding:26px 0}
.summary div{padding:0 30px;border-left:1px solid #354646}
.summary div:first-child{border:0}
.summary strong{display:block;font-size:28px;font-weight:650}
.session{margin-bottom:14px;padding:0 28px}
summary{cursor:pointer;list-style:none;padding:20px 0}
summary::-webkit-details-marker{display:none}
summary i{font-style:normal;color:#eeca8f;font-size:22px;line-height:1}
details[open] i{transform:rotate(180deg)}
.hero strong{font-size:22px;margin-right:12px}
.time{margin-left:auto;text-align:right;font-size:14px}
.time span{display:block}
.session span,.summary span,time{color:#b4c3bf;font-size:14px}
.facts{padding:0 0 20px;gap:12px 24px}
.session ol{border-top:1px solid #354646}
.session li:last-child,.session p{padding-bottom:22px}
time{font-variant-numeric:tabular-nums;color:#e6be83}
.warning{color:#ffbd90;margin-bottom:16px}
@media(max-width:760px){
  .top{height:62px}.edition{display:none}
  .cover{min-height:220px;background-position:68% 50%;text-shadow:0 2px 6px #101b1e}
  .cover p{font-size:14px;color:#fff4db}
  h1{max-width:320px}.cover p{font-size:14px}
  main{padding:24px 0 38px}.setup{grid-template-columns:1fr;padding:24px;gap:14px}
  h2{font-size:28px}.summary{grid-template-columns:1fr 1fr;gap:18px 0;padding:20px 0}
  .summary div{padding:0 16px}.summary div:nth-child(odd){border:none}
  .summary strong{font-size:23px}.session{padding:0 17px}
  li{font-size:14px;gap:10px;flex-wrap:wrap}
  .session li span{width:100%;margin-left:48px}
  .hero span{display:block}.time,.session span{font-size:12px}
  nav{gap:4px}nav button{padding:8px 13px}
  footer{flex-direction:column;align-items:start;gap:4px}
}
</style>
