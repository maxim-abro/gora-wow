<script setup lang="ts">
import type { Session } from '../../shared/journal'
import { classes, classIcon, clock, duration, day, shortDay } from '../format'

const { sessions } = defineProps<{ sessions: Session[] }>()
const emit = defineEmits<{ route: [session: Session] }>()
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

  <h2 class="chapter">Игровые сессии</h2>
  <div>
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
        <SessionMetrics v-if="s.metrics" :session="s" />
        <p v-if="s.warnings" class="alert">Ошибки записи ({{ s.warnings }}). Данные могут быть неполными.</p>
        <SessionEvents :session="s" @route="emit('route', s)" />
      </div>
    </details>
  </div>
</template>
