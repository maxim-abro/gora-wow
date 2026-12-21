<script setup lang="ts">
import type { Snapshot } from '../../shared/journal'
import { description, talentTrees, type ClassTalents } from '../talents'
import { wowhead } from '../wowhead'

const { snapshot, className } = defineProps<{ snapshot: Snapshot, className: string }>()
const { data, status } = useFetch<ClassTalents>('/wow/talent-trees-71542-ru.json', { server: false })
const build = computed(() => talentTrees(snapshot, data.value?.[className]))
const known = computed(() => snapshot.talentsKnown || build.value.total > 0)
const branchId = ref<number>()
const current = computed(() => branchId.value ?? build.value.trees.reduce(
  (best, tree) => !best || tree.points > best.points ? tree : best, build.value.trees[0])?.id)
const pinned = ref<number>()
const preview = ref<number>()
const shown = computed(() => pinned.value ?? preview.value)

function close() {
  pinned.value = undefined
  preview.value = undefined
}
function outside(event: Event) {
  if (shown.value && event.target instanceof Element && !event.target.closest('.talent-node, .talent-tip')) close()
}
function escape(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}
onMounted(() => {
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', escape)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', escape)
})
</script>

<template>
  <details class="talents" open @toggle="close">
    <summary>
      <h3>Таланты</h3>
      <span class="allocation">
        <template v-if="known">Вложено очков · <b>{{ build.total }}</b></template>
        <template v-else>Нет данных</template>
      </span>
      <span class="distribution" v-if="known && build.trees.length">
        <template v-for="tree in build.trees" :key="tree.id">{{ tree.name }} <b>{{ tree.points }}</b></template>
      </span>
      <i aria-hidden="true" />
    </summary>
    <p v-if="!known" class="notice">В сохранении нет сведений о талантах. Открой таланты в игре и введи <code>/reload</code>.</p>
    <p v-else-if="status === 'pending'" class="notice">Загружаем дерево талантов…</p>
    <template v-else-if="build.trees.length">
      <div class="branch-picker" role="group" aria-label="Ветка талантов">
        <button v-for="tree in build.trees" :key="tree.id" :aria-pressed="current === tree.id"
          @click="branchId = tree.id; close()">{{ tree.name }} <b>{{ tree.points }}</b></button>
      </div>
      <div class="branches">
        <section v-for="tree in build.trees" :key="tree.id" class="branch" :aria-label="tree.name"
          :class="{ current: tree.id === current, learned: tree.points }">
          <h4>{{ tree.name }}<span>{{ tree.points }}</span></h4>
          <div class="art" :style="{ backgroundImage: 'url(/wow/talents-' + tree.id + '.jpg)' }">
            <div class="board">
              <div v-for="node in tree.nodes" :key="node.id" class="cell"
                :style="{ gridColumn: node.col + 1, gridRow: node.row + 1 }">
                <span v-for="req in node.requires" :key="req.parent.id" aria-hidden="true" class="arrow"
                  :class="{ met: req.met, across: node.row === req.parent.row }"
                  :style="{
                    left: (req.parent.col + .5) * 25 + '%', top: (req.parent.row + .5) / 7 * 100 + '%',
                    '--span': node.row === req.parent.row ? (node.col - req.parent.col) * 25 + '%' : (node.row - req.parent.row) / 7 * 100 + '%',
                  }" />
                <button class="talent-node" :data-entry="node.id" :aria-expanded="pinned === node.id"
                  :class="{ trained: node.rank, full: node.rank === node.max, locked: node.locked && !node.rank }"
                  :aria-label="node.name + ' · ранг ' + node.rank + ' из ' + node.max"
                  @pointerenter="($event.pointerType === 'mouse') && (preview = node.id)" @pointerleave="preview = undefined"
                  @focus="preview = node.id; pinned = undefined" @blur="preview = undefined" @click="pinned === node.id ? close() : pinned = node.id">
                  <GameIcon :icon="node.icon" />
                  <b>{{ node.rank }}/{{ node.max }}</b>
                </button>
                <TalentTip v-if="shown === node.id" :pinned="pinned === node.id" @close="close">
                  <strong>{{ node.name }}</strong>
                  <span>Ранг {{ node.rank }} / {{ node.max }}</span>
                  <p>{{ description(node.descriptions, node.rank || 1) }}</p>
                  <template v-if="node.rank > 0 && node.rank < node.max">
                    <span>Следующий ранг</span>
                    <p>{{ description(node.descriptions, node.rank + 1) }}</p>
                  </template>
                  <div v-if="node.locked && !node.rank" class="requires">
                    <p v-if="node.points > tree.points">Требуется очков в ветке «{{ tree.name }}» · {{ node.points }}</p>
                    <template v-for="req in node.requires" :key="req.parent.id">
                      <p v-if="!req.met">Требуется «{{ req.parent.name }}» · ранг {{ req.rank }}</p>
                    </template>
                  </div>
                  <template v-if="pinned === node.id">
                    <WowheadLink :href="wowhead('spell', node.spell)" :name="node.name" />
                    <button class="dismiss" aria-label="Закрыть описание" @click="close">×</button>
                  </template>
                </TalentTip>
              </div>
            </div>
          </div>
        </section>
      </div>
      <div class="legend">
        <span>Изучено</span><span>Максимальный ранг</span>
        <small>Нажми на талант, чтобы увидеть его эффект и открыть Wowhead.</small>
      </div>
    </template>
    <p v-else class="notice">Справочник для этого класса недоступен.</p>
    <div v-if="build.unknown.length && status !== 'pending'" class="notice">
      <p v-for="node in build.unknown" :key="node.id">
        <WowheadLink :href="wowhead('spell', node.spell)">{{ node.name }}</WowheadLink>
        · {{ node.rank }}<template v-if="node.max"> / {{ node.max }}</template>
      </p>
    </div>
  </details>
</template>

<style scoped>
.talents { --trained: #75fa69; --max: #ffd447; border-top: 1px solid #7d613d; background: #100b07a1; padding-inline: 16px }
.talents summary { color: #dec8a8; font-size: 15px; padding: 11px 6px; gap: 6px 19px; flex-wrap: wrap }
.talents h3 { font-size: 25px; color: var(--gold) }
.talents summary i { margin-left: auto }
.allocation b, .distribution b { color: #ffda84 }
.distribution b { margin-right: 14px }
.talents[open] .distribution, .branch-picker { display: none }
.notice { padding: 6px 6px 15px; font-size: 16px }
.branches { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px }
.branch { --size: clamp(36px, 3.65vw, 43px); border: 1px solid #896339; box-shadow: 0 2px 6px #0009; border-radius: 4px; background: #181619 }
.branch.learned { border-color: #e6ba69 }
.branch h4 {
  margin: 0; display: flex; align-items: center; justify-content: center; gap: 12px;
  padding: 8px; color: #efd6ab; font: 700 22px/1.1 var(--title);
  border-bottom: 1px solid #866133; background: linear-gradient(#38261bbd,#140d0ae6), var(--hide);
  text-shadow: 0 2px 3px #000; box-shadow: inset 0 1px #ffda8b30;
}
.branch.learned h4 { background: linear-gradient(#772819d9, #3c110bf2), var(--hide); color: #ffde93 }
.branch h4 span { font: 700 16px/1.3 'PT Sans', sans-serif; color: #ffe193; border: 1px solid #9a6f3a; border-radius: 4px; padding: 0 8px; background: #150e0bab }
.art { padding: 8px 5% 12px; position: relative; background: center/cover; box-shadow: inset 0 0 22px 4px #000b }
.art::before { content: ''; position: absolute; inset: 0; background: linear-gradient(#04060a48, #0503088c) }
.board { position: relative; display: grid; grid-template: repeat(7, calc(var(--size) + 19px)) / repeat(4,1fr) }
.cell { display: grid; place-items: center }
.talent-node {
  position: relative; z-index: 1; width: var(--size); height: var(--size); border-radius: 5px;
  color: #d3c8b3; box-shadow: 0 0 0 2px #0e0907, 0 2px 6px #000;
}
.talent-node .game-icon { width: 100%; height: 100%; border: 2px solid currentColor; box-shadow: inset 0 0 4px 1px #000c; filter: saturate(.35) brightness(.84) }
.talent-node.locked { color: #b6afa4 }
.locked .game-icon { filter: grayscale(1) brightness(.61) }
.trained { color: var(--trained) }
.full { color: var(--max) }
.trained .game-icon, .talent-node:hover .game-icon, .talent-node:focus-visible .game-icon { filter: none }
.trained { box-shadow: 0 0 0 1px #100900, 0 0 8px currentColor }
.talent-node b {
  position: absolute; right: -7px; bottom: -7px; border-radius: 4px; background: #090807; border: 1px solid #7d6b51;
  padding: 1px 4px; font: 700 13px/1.05 'PT Sans', sans-serif;
}
.trained b { border-color: currentColor }
.talent-node:hover, .talent-node[aria-expanded=true] { outline: 2px solid #fff2c9; outline-offset: 1px }
.arrow {
  position: absolute; width: 6px; height: calc(var(--span) - var(--size)/2 - 9px); transform: translateX(-50%);
  color: #9c8a6c; background: currentColor; box-shadow: 0 0 0 2px #181209, inset 0 0 2px #000;
}
.arrow::after {
  content: ''; position: absolute; top: 100%; left: -5px; border: 8px solid transparent;
  border-top: 9px solid currentColor; border-bottom: none; filter: drop-shadow(0 1px 2px #000);
}
.arrow.across { height: 6px; width: calc(var(--span) - var(--size)/2 - 9px); transform: translateY(-50%) }
.arrow.across::after { left: 100%; top: -5px; border: 8px solid transparent; border-left: 9px solid currentColor; border-right: none }
.arrow.met { color: var(--max) }
.talent-tip strong { display: block; padding-right: 19px; color: #fff; font-size: 17px }
.talent-tip span { display: block; color: #ded8cb; margin: 5px 0 2px }
.talent-tip .requires { margin-top: 8px; color: #ff8673 }
.talent-tip .dismiss { top: 3px; right: 3px }
.talent-tip a { display: inline-block; margin-top: 10px; text-decoration: underline }
.legend { display: flex; align-items: center; gap: 7px 20px; flex-wrap: wrap; padding: 12px 3px; color: #dec9a7; font-size: 14px }
.legend span::before { content: ''; display: inline-block; width: 8px; height: 8px; border: 2px solid var(--trained); border-radius: 3px; margin-right: 7px }
.legend span + span::before { border-color: var(--max) }
.legend small { font-size: inherit; margin-left: auto }
@media (max-width: 840px) {
  .talents { padding-inline: 10px }
  .talents summary { gap: 5px 11px; padding-inline: 3px }
  .talents h3 { font-size: 23px }
  .distribution { display: none }
  .branch-picker { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 4px }
  .branch-picker button { justify-content: center; flex-direction: column; padding: 6px 3px; border: 1px solid #92693d; border-bottom: 0; border-radius: 4px 4px 0 0; font-size: 14px; overflow-wrap: anywhere; background: linear-gradient(#38271e,#150d0b) }
  .branch-picker button[aria-pressed=true] { background: linear-gradient(#852516, #48120d); border-color: #d6a461; color: #ffdf86 }
  .branch-picker b { color: #ffda84 }
  .branches { display: block }
  .branch { --size: clamp(35px, 10.1vw, 43px) }
  .branch h4, .branch:not(.current) { display: none }
  .board { max-width: 350px; margin: auto }
  .legend { gap: 6px 12px }
  .legend small { margin-left: 0 }
}
</style>
