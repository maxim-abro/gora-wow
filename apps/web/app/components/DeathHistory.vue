<script setup lang="ts">
import type { Moment, Session } from '../../shared/journal'
import { classIcon, day, eventClock } from '../format'
import { deathLog, located } from '../history'
import { playTime } from '../journalDays'

const { sessions, all } = defineProps<{ sessions: Session[], all: boolean }>()
defineEmits<{ locate: [s: Session, event: Moment] }>()
const entries = computed(() => deathLog(sessions))
const heroes = computed(() => sessions.filter(s => s.armory).map(s => {
  const log = entries.value.filter(d => d.session.character === s.character)
  const best = log.reduce((max, d) => Math.max(max, d.event.aliveSeconds ?? 0), s.alive ?? 0)
  return { hero: s, deaths: log.length, best }
}))
</script>

<template>
  <section class="framed ledger">
    <div class="history-title">
      <GameIcon icon="inv_misc_bone_skull_01" />
      <h2>История смертей</h2>
      <span>Всего · {{ entries.length }}</span>
    </div>
    <div v-for="row in heroes" :key="row.hero.character" class="compare-row life">
      <GameIcon :icon="classIcon(row.hero)" />
      <strong>{{ row.hero.name }}</strong>
      <span>Смерти <b>{{ row.deaths }}</b></span>
      <span>Рекорд без смертей <b>{{ playTime(row.best) }}</b></span>
      <span>Сейчас <b>{{ row.hero.alive == null ? 'Погиб' : playTime(row.hero.alive) }}</b></span>
    </div>
    <div class="paper ledger-body">
      <p v-if="!entries.length" class="empty-log">С момента начала записи герой ещё не погибал.</p>
      <ol v-else>
        <li v-for="{ session: s, event: e } of entries" :key="s.id + '/' + e.t" class="death-row">
          <GameIcon icon="inv_misc_bone_skull_01" />
          <div><strong>{{ day(e.t) }}</strong><small>{{ eventClock(e.t) }}</small></div>
          <div><strong v-if="all">{{ s.name }}</strong><small>Уровень {{ e.level ?? '—' }}</small></div>
          <div>
            <strong>{{ e.zone || 'Локация неизвестна' }}</strong>
            <small v-if="e.subzone && e.subzone !== e.zone">{{ e.subzone }}</small>
            <small v-if="located(e)">{{ (e.x / 100).toFixed(1) }} · {{ (e.y / 100).toFixed(1) }}</small>
          </div>
          <div><small>До гибели</small>{{ e.aliveSeconds == null ? '—' : playTime(e.aliveSeconds) }}</div>
          <button v-if="located(e)" class="route-link" @click="$emit('locate', s, e)">На карте</button>
          <small v-else>Нет координат</small>
        </li>
      </ol>
    </div>
    <div class="caption">Время жизни считается с начала записи или воскрешения. Время вне игры и в облике духа исключено.</div>
  </section>
</template>
