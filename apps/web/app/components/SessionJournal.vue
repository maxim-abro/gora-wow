<script setup lang="ts">
import type { Moment, Session } from '../../shared/journal'

const props = defineProps<{ all: Session[] }>()
const selected = ref('')
const classes: Record<string, string> = {
  DRUID: 'Друид', WARRIOR: 'Воин', PALADIN: 'Паладин', SHAMAN: 'Шаман',
  HUNTER: 'Охотник', PRIEST: 'Жрец', WARLOCK: 'Чернокнижник', MAGE: 'Маг', ROGUE: 'Разбойник',
}
const icons: Record<string, string> = {
  level: 'achievement_quests_completed_08', quest: 'inv_scroll_03', zone: 'inv_misc_map_01',
  equipment: 'ability_dualwield', death: 'inv_misc_bone_skull_01', enter: 'achievement_dungeon_uldaman',
  skill: 'achievement_guildperk_fasttrack', bossEnd: 'ability_creature_cursed_02',
  photo: 'inv_misc_spyglass_03', note: 'spell_magic_featherfall',
}
const heroes = computed(() => Array.from(new Map(props.all.map(s => [s.character, s])).values()))
const sessions = computed(() => props.all.filter(s => !selected.value || s.character === selected.value))
function classIcon(s: Session) {
  return Object.hasOwn(classes, s.className) ? 'classicon_' + s.className.toLowerCase() : 'inv_misc_book_07'
}
const totals = computed(() => {
  const count = (key: 'duration' | 'xp' | 'quests' | 'deaths') =>
    sessions.value.reduce((sum, s) => sum + s[key], 0)
  return [
    { title: 'В игре', value: duration(count('duration')), icon: 'inv_misc_pocketwatch_01' },
    { title: 'Получено опыта', value: count('xp').toLocaleString('ru-RU'), icon: 'achievement_guildperk_fasttrack' },
    { title: 'Задания', value: count('quests'), icon: 'inv_scroll_03' },
    { title: 'Смерти', value: count('deaths'), icon: 'inv_misc_bone_skull_01' },
  ]
})
const day = (t: number) => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const shortDay = (t: number) => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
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
</script>

<template>
  <nav class="tabs" aria-label="Персонажи">
    <button :aria-pressed="!selected" @click="selected = ''">
      <GameIcon icon="inv_misc_book_07" />Все герои
    </button>
    <button v-for="s in heroes" :key="s.character" :aria-pressed="selected === s.character" @click="selected = s.character">
      <GameIcon :icon="classIcon(s)" />{{ s.name }}
    </button>
  </nav>

  <section class="totals framed">
    <div v-for="stat in totals" :key="stat.title" class="stat">
      <GameIcon :icon="stat.icon" />
      <div><span>{{ stat.title }}</span><strong>{{ stat.value }}</strong></div>
    </div>
  </section>

  <h2 class="chapter">Игровые сессии</h2>
  <div :key="selected">
    <details v-for="(s, index) in sessions" :key="s.id" class="framed session" :open="index === 0">
      <summary>
        <GameIcon :icon="classIcon(s)" />
        <div class="hero">
          <strong :data-class="s.className">{{ s.name }}</strong>
          <span>{{ classes[s.className] || s.className }} · {{ s.level }} ур.</span>
        </div>
        <div class="time">
          <time :datetime="new Date(s.start * 1000).toISOString()" class="long-date">{{ day(s.start) }} · {{ clock(s.start) }}</time>
          <time class="short-date">{{ shortDay(s.start) }} · {{ clock(s.start) }}</time>
          <span>{{ duration(s.duration) }}</span>
        </div>
        <i aria-hidden="true"></i>
      </summary>
      <div class="paper ledger">
        <div class="facts">
          <span>+{{ s.xp.toLocaleString('ru-RU') }} опыта</span>
          <span>Задания · {{ s.quests }}</span>
          <span>Смерти · {{ s.deaths }}</span>
          <span v-if="s.gold">{{ money(s.gold) }}</span>
          <span>Точки маршрута · {{ s.points }}</span>
        </div>
        <div v-if="Object.keys(s.forms).length" class="facts forms">
          <span v-for="(seconds, name) in s.forms" :key="name">{{ name }} · {{ duration(seconds) }}</span>
        </div>
        <p v-if="s.warnings" class="alert">Ошибки записи ({{ s.warnings }}). Данные могут быть неполными.</p>
        <ol v-if="s.highlights.length" class="timeline">
          <li v-for="(e, i) in s.highlights" :key="i">
            <time>{{ clock(e.t) }}</time>
            <GameIcon :icon="icons[e.kind] || 'inv_misc_book_07'" />
            <strong>{{ label(e) }}</strong>
            <span v-if="e.kind !== 'zone'">{{ e.zone }}</span>
          </li>
        </ol>
        <p v-else>За эту сессию пока нет заметных событий.</p>
      </div>
    </details>
  </div>
</template>
