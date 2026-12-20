<script setup lang="ts">
import type { Snapshot } from '../../shared/journal'

type Talent = { name: string, tree: string, icon: string, max: number, order: number, descriptions: Record<number, string> }
const { snapshot } = defineProps<{ snapshot: Snapshot }>()
const { data: catalog } = useFetch<Record<number, Talent>>('/wow/talents-71542-ru.json', { server: false })
const active = computed(() => Object.entries(snapshot.talents ?? {})
  .filter(([, rank]) => rank > 0)
  .map(([key, rank]) => {
    const id = Number(key)
    const saved = snapshot.talentInfo?.[id]
    const t = catalog.value?.[id]
    const description = t?.descriptions?.[rank]?.split(/<table/i, 1)[0]
      ?.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').trim()
    return {
      id, rank, max: saved?.max || t?.max, icon: t?.icon || 'inv_misc_rune_01',
      tree: t?.tree || 'Другие таланты', order: t?.order ?? id,
      name: saved?.name || t?.name || 'Талант #' + id, description,
    }
  }).sort((a, b) => a.order - b.order))
const total = computed(() => active.value.reduce((sum, t) => sum + t.rank, 0))
const trees = computed(() => {
  const groups = new Map<string, { points: number, talents: typeof active.value }>()
  for (const talent of active.value) {
    const group = groups.get(talent.tree) ?? { points: 0, talents: [] }
    group.talents.push(talent)
    group.points += talent.rank
    groups.set(talent.tree, group)
  }
  return groups
})
</script>

<template>
  <details class="talents" :open="active.length > 0 && active.length <= 3">
    <summary>
      <h3>Активные таланты</h3>
      <span v-for="[name, tree] of trees" :key="name" class="tree-total">{{ name }} <b>{{ tree.points }}</b></span>
      <span v-if="active.length" class="talent-total">Очков · {{ total }}</span>
      <span v-else>{{ snapshot.talentsKnown ? 'Нет вложенных очков' : 'Нет данных' }}</span>
      <i aria-hidden="true" />
    </summary>
    <p v-if="!active.length" class="empty-talents">
      {{ snapshot.talentsKnown ? 'Пока нет изученных талантов.' : 'В сохранении нет сведений о талантах. Открой таланты в игре и введи /reload.' }}
    </p>
    <section v-for="[name, tree] of trees" :key="name" :aria-label="name">
      <h4 v-if="trees.size > 1">{{ name }} · {{ tree.points }}</h4>
      <ul>
        <li v-for="talent in tree.talents" :key="talent.id">
          <GameIcon :icon="talent.icon" />
          <div>
            <strong>{{ talent.name }}</strong>
            <b class="rank">{{ talent.rank }}<template v-if="talent.max"> / {{ talent.max }}</template></b>
            <p v-if="talent.description">{{ talent.description }}</p>
          </div>
        </li>
      </ul>
    </section>
  </details>
</template>

<style scoped>
.talents { border-top: 1px solid #7d613d; background: linear-gradient(110deg, #21150aaa, #100c0abf); padding: 0 22px }
.talents summary { color: #dec8a8; font-size: 15px; padding: 12px 0; gap: 5px 19px; flex-wrap: wrap }
.talents h3 { font-size: 24px; color: var(--gold); margin-right: 4px }
.talents summary i { margin-left: auto }
.talent-total { margin-left: auto }
@media (min-width: 641px) { .talents summary .talent-total + i { margin-left: 0 } }
.tree-total b, .rank { color: #ffda84; margin-left: 5px; white-space: nowrap }
.talents section { padding-bottom: 16px }
.talents ul { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(345px,100%),1fr)); gap: 12px 27px; padding: 0; margin: 0 }
.talents li { display: flex; align-items: flex-start; gap: 14px; padding-block: 4px; line-height: 1.25 }
.talents h4 { border-top: 1px solid #82653d88; padding: 8px 0; color: var(--gold); margin: 0 }
.talents .game-icon { width: 41px; height: 41px; margin: 3px 0 0 3px }
.talents strong { color: #fff1c8 }
.talents p { white-space: pre-line; font-size: 15px; margin-top: 3px; color: #d3c3a9 }
.empty-talents { padding-bottom: 14px }
@media (max-width: 640px) {
  .talents { padding-inline: 13px }
  .talents summary { gap: 4px 10px }
  .talents h3 { width: calc(100% - 36px); font-size: 22px }
  .talents summary i { order: 1 }
  .talents summary span { order: 2 }
  .talents li { gap: 11px }
}
</style>
