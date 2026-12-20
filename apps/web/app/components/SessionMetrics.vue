<script setup lang="ts">
import type { Session } from '../../shared/journal'
import { duration, money } from '../format'

const { session } = defineProps<{ session: Session }>()
const stats = computed(() => session.metrics)
const skills = computed(() => Object.entries(stats.value.skillGains).sort((a, b) => b[1] - a[1]))
const number = (n: number) => n.toLocaleString('ru-RU')
const amount = (n: number) => n ? money(n).slice(1) : '0 м.'
const elapsed = (n: number) => n >= 3600 ? duration(n) : n >= 60 ? Math.floor(n / 60) + ' мин ' + n % 60 + ' с' : n + ' с'
const fraction = (part: number, total: number) => total ? Math.min(100, Math.round(100 * part / total)) : 0
</script>

<template>
  <section class="metrics" aria-label="Статистика сессии">
    <div class="columns">
      <section>
        <div class="headline">
          <GameIcon icon="achievement_guildperk_fasttrack" />
          <div><h4>Опыта в час</h4><strong>{{ stats.xpPerHour == null ? '—' : number(stats.xpPerHour) }}</strong></div>
        </div>
        <dl>
          <div><dt>Всего опыта</dt><dd>+{{ number(session.xp) }}</dd></div>
          <div><dt>Задания</dt><dd>{{ session.quests }}</dd></div>
          <div v-if="stats.questXP != null && session.xp">
            <dt>За задания</dt><dd>{{ number(stats.questXP) }} · {{ fraction(stats.questXP, session.xp) }}%</dd>
          </div>
          <div v-else><dt>В игре</dt><dd>{{ elapsed(session.duration) }}</dd></div>
        </dl>
        <div v-if="stats.questXP != null && session.xp" class="meter" aria-hidden="true">
          <span :style="{ width: fraction(stats.questXP, session.xp) + '%' }" />
        </div>
      </section>
      <section class="battles">
        <div class="headline">
          <GameIcon icon="ability_dualwield" />
          <div>
            <h4>Убийства · всего</h4>
            <strong v-if="stats.kills">{{ stats.kills.partial ? '≥ ' : '' }}{{ number(stats.kills.total) }}</strong>
            <strong v-else class="missing">Нет данных</strong>
          </div>
        </div>
        <dl>
          <div><dt>Боёв</dt><dd>{{ number(stats.fights) }}</dd></div>
          <div><dt>Смерти</dt><dd>{{ session.deaths }}</dd></div>
          <div><dt>В бою</dt><dd>{{ elapsed(stats.combatSeconds) }} · {{ fraction(stats.combatSeconds, session.duration) }}%</dd></div>
        </dl>
        <div class="meter" aria-hidden="true"><span :style="{ width: fraction(stats.combatSeconds, session.duration) + '%' }" /></div>
      </section>
      <section>
        <div class="headline">
          <GameIcon icon="inv_misc_bag_10" />
          <div><h4>Баланс за сессию</h4><strong>{{ session.gold ? money(session.gold) : '0 м.' }}</strong></div>
        </div>
        <dl>
          <div><dt>Получено</dt><dd>{{ amount(stats.received) }}</dd></div>
          <div><dt>Потрачено</dt><dd>{{ amount(stats.spent) }}</dd></div>
          <div><dt>Получено предметов</dt><dd>{{ number(stats.items) }}</dd></div>
        </dl>
      </section>
    </div>
    <div class="breakdown">
      <p v-if="stats.kills">
        <b>Убийства</b>
        <span>Персонаж и питомец · {{ stats.kills.personal }}</span>
        <span>Союзники · {{ stats.kills.total - stats.kills.personal - stats.kills.unknown }}</span>
        <span v-if="stats.kills.unknown">Последний удар неизвестен · {{ stats.kills.unknown }}</span>
        <span v-if="stats.kills.partial">Данные за часть сессии</span>
      </p>
      <p v-else class="legacy">В этой записи нет счётчика убийств. Он доступен с версии аддона 0.3.0.</p>
      <p v-if="session.level > stats.startLevel || stats.afkSeconds">
        <template v-if="session.level > stats.startLevel"><b>Уровень</b><span>{{ stats.startLevel }} → {{ session.level }}</span></template>
        <span v-if="stats.afkSeconds">Вдали от клавиатуры · {{ elapsed(stats.afkSeconds) }}</span>
      </p>
      <p v-if="skills.length"><b>Навыки</b><span v-for="[name, gain] in skills" :key="name">{{ name }} <em>+{{ gain }}</em></span></p>
      <p v-if="Object.keys(session.forms).length">
        <b>{{ session.className === 'WARRIOR' ? 'Стойки' : 'Облики' }}</b>
        <span v-for="(seconds, name) in session.forms" :key="name">{{ name }} · {{ elapsed(seconds) }}</span>
      </p>
    </div>
  </section>
</template>

<style scoped>
.metrics { color: #47240d; font-variant-numeric: tabular-nums }
.columns { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 2px 0 18px }
.columns section { padding-inline: clamp(16px, 2.3vw, 36px) }
.columns section:first-child { padding-left: 0 }
.columns section:last-child { padding-right: 0 }
.columns section + section { border-left: 1px solid #98622a77 }
.headline { display: flex; align-items: center; gap: 15px; min-height: 60px }
.headline .game-icon { width: 42px; height: 42px; margin-left: 3px; box-shadow: 0 0 0 2px #62340f, 0 3px 6px #5528076e }
h4 { font-size: 15px; font-weight: 400; margin: 0; color: #704221 }
.headline strong { display: block; font: 700 31px/1.12 var(--title); font-variant-numeric: lining-nums; color: #461e0c }
.headline .missing { font-size: 24px; color: #784b27 }
dl { margin: 12px 0 0 }
dl div { display: flex; justify-content: space-between; gap: 10px; font-size: 16px; line-height: 1.65 }
dd { font-weight: 700; margin: 0; text-align: right }
.meter { height: 6px; margin-top: 8px; background: #6633142e; box-shadow: inset 0 1px 2px #4d240f66; border-radius: 4px; overflow: hidden }
.meter span { display: block; height: 100%; background: linear-gradient(#ac6cce, #5c257f) }
.battles .meter span { background: linear-gradient(#c95033, #8e240b) }
.breakdown { border-block: 1px solid #93632b66; padding: 11px 0 13px }
.metrics .breakdown p { margin: 0; display: flex; flex-wrap: wrap; gap: 2px 18px; font-size: 16px }
.metrics .breakdown p + p { margin-top: 5px }
.metrics .breakdown .legacy { font-size: 14px; color: #6a4020; margin-bottom: 10px }
.breakdown b { min-width: 77px }
.breakdown em { font-weight: 700; font-style: normal; color: #335218 }
@media (max-width: 940px) {
  .columns { grid-template-columns: 1fr; gap: 12px; padding: 0 0 11px }
  .columns section, .columns section + section { padding: 0; border-left: 0 }
  .columns section + section { border-top: 1px solid #93632b55; padding-top: 11px }
  .headline { min-height: 0; gap: 10px }
  .headline .game-icon { width: 30px; height: 30px }
  .headline div { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex: 1 }
  h4 { font-size: 16px; font-weight: 700 }
  .headline strong, .headline .missing { font-size: 22px; text-align: right }
  dl { margin-top: 6px }
  .metrics .breakdown p { font-size: 15px; gap: 2px 12px }
  .breakdown b { min-width: 0 }
}
</style>
