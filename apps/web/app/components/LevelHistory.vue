<script setup lang="ts">
import type { Session } from '../../shared/journal'
import { classIcon, classes, day, clock, duration } from '../format'
import { progression } from '../history'
import { playTime } from '../journalDays'

const { hero, sessions, all } = defineProps<{ hero: Session, sessions: Session[], all: Session[] }>()
const stats = computed(() => progression(sessions))
const longest = computed(() => Math.max(1, ...stats.value.rows.map(r => r.seconds)))
const number = (v?: number | null) => v?.toLocaleString('ru-RU') ?? '—'
const scene = computed(() => Object.hasOwn(classes, hero.className) ? 'url(/wow/scene-' + hero.className.toLowerCase() + '.jpg)' : '')
const compare = computed(() => all.filter(s => s.armory).map(s => {
  const games = all.filter(g => g.character === s.character)
  const seconds = games.reduce((sum, g) => sum + g.duration, 0)
  const xp = games.reduce((sum, g) => sum + g.xp, 0)
  const gains = games.reduce((sum, g) => sum + g.highlights.filter(e => e.kind === 'level').length, 0)
  return { hero: s, seconds, gains, pace: seconds ? Math.round(xp * 3600 / seconds) : null }
}))
</script>

<template>
  <section class="framed ledger">
    <div class="history-banner" :style="{ backgroundImage: scene }">
      <div>
        <h2>История прокачки</h2>
        <p>{{ hero.name }} · {{ hero.level }} уровень</p>
        <div v-if="hero.armory?.cap && hero.armory.xp != null" class="experience">
          <p>Опыт <b>{{ number(hero.armory.xp) }} / {{ number(hero.armory.cap) }}</b></p>
          <div><i :style="{ width: Math.min(100, 100 * hero.armory.xp / hero.armory.cap) + '%' }" /></div>
        </div>
      </div>
      <div class="banner-metrics">
        <p>Опыт в час на уровне<strong>{{ number(stats.current?.pace) }}</strong></p>
        <p v-if="stats.eta != null">До {{ hero.level + 1 }} уровня<strong>≈ {{ duration(stats.eta) }}</strong></p>
        <p v-if="stats.fastest">Быстрее всего · {{ stats.fastest.level }} → {{ stats.fastest.level + 1 }}<strong>{{ duration(stats.fastest.seconds) }}</strong></p>
        <p v-if="stats.slowest">Дольше всего · {{ stats.slowest.level }} → {{ stats.slowest.level + 1 }}<strong>{{ duration(stats.slowest.seconds) }}</strong></p>
      </div>
    </div>
    <div class="paper ledger-body">
      <div class="level-grid table-head">
        <span>Уровень</span><span>Дата повышения</span><span>В игре</span><span>Опыт</span><span>Опыт/ч</span><span>Убийства</span><span>Смерти</span>
      </div>
      <ol>
        <li v-for="r of stats.rows" :key="r.level" class="level-grid" :class="{ current: r.level === hero.level }">
          <div class="stage">
            <b>{{ r.level }}</b>
            <span v-if="r.completed">→ {{ r.level + 1 }}</span>
            <small v-if="r.partial">Неполная запись</small>
          </div>
          <div class="level-date">
            <template v-if="r.completed">{{ day(r.end) }}<small>{{ clock(r.end) }} · {{ r.zone || 'Локация неизвестна' }}</small></template>
            <strong v-else-if="r.level === hero.level">Текущий уровень</strong>
            <span v-else>Нет даты повышения</span>
          </div>
          <div class="level-time">
            {{ playTime(r.seconds) }}
            <div class="time-meter"><i :style="{ width: 100 * r.seconds / longest + '%' }" /></div>
          </div>
          <span data-label="Опыт">{{ number(r.xp) }}</span>
          <span data-label="Опыт/ч">{{ number(r.pace) }}</span>
          <span data-label="Убийства">{{ r.kills == null && r.knownKills ? '≥ ' + number(r.knownKills) : number(r.kills) }}</span>
          <span data-label="Смерти">{{ r.deaths }}</span>
        </li>
      </ol>
    </div>
    <div class="caption">
      <span>Прогноз по темпу текущего уровня. В рекордах учитываются только полностью записанные уровни.</span>
      <span>Убийства включают группу. ≥ означает минимум, прочерк — нет данных.</span>
    </div>
  </section>
  <template v-if="compare.length > 1">
    <h2 class="chapter">Сравнение героев</h2>
    <div class="framed ledger">
      <div v-for="row in compare" :key="row.hero.character" class="compare-row">
        <GameIcon :icon="classIcon(row.hero)" />
        <strong>{{ row.hero.name }} · {{ row.hero.level }}</strong>
        <span>В игре <b>{{ duration(row.seconds) }}</b></span>
        <span>Получено уровней <b>{{ row.gains }}</b></span>
        <span>Опыт в час <b>{{ number(row.pace) }}</b></span>
      </div>
    </div>
  </template>
</template>
