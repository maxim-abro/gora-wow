<script setup lang="ts">
import type { Attributes, GearItem, Session } from '../../shared/journal'
import { wowhead } from '../wowhead'
import { classes, classIcon, clock, day, money } from '../format'

const { hero } = defineProps<{ hero: Session }>()
const snap = computed(() => hero.armory!)
const portrait = computed(() => Object.hasOwn(classes, hero.className) ? hero.className.toLowerCase() : '')
const factions: Record<string, string> = { Horde: 'Орда', Alliance: 'Альянс' }
const resources: Record<string, string> = { MANA: 'Мана', ENERGY: 'Энергия', RAGE: 'Ярость', FOCUS: 'Концентрация' }
const names = ['', 'Голова', 'Шея', 'Плечи', 'Рубашка', 'Грудь', 'Пояс', 'Ноги', 'Ступни', 'Запястья',
  'Кисти рук', 'Кольцо 1', 'Кольцо 2', 'Аксессуар 1', 'Аксессуар 2', 'Спина', 'Правая рука', 'Левая рука', 'Дальний бой', 'Гербовая накидка']
const icons = ['', 'inv_helmet_15', 'inv_jewelry_necklace_01', 'inv_shoulder_06', 'inv_shirt_01',
  'inv_chest_leather_03', 'inv_belt_03', 'inv_pants_03', 'inv_boots_05', 'inv_bracer_08', 'inv_gauntlets_05',
  'inv_jewelry_ring_02', 'inv_jewelry_ring_03', 'inv_misc_gem_pearl_05', 'inv_misc_gem_sapphire_02',
  'inv_misc_cape_06', 'inv_staff_21', 'inv_shield_04', 'inv_weapon_bow_07', 'inv_shirt_guildtabard_01']
const warriorIcons: Record<number, string> = { 5: 'inv_chest_chain_05', 7: 'inv_pants_04', 8: 'inv_boots_01', 10: 'inv_gauntlets_04', 16: 'inv_axe_04' }
const groups = [[1, 2, 3, 15, 5, 4, 19, 9], [10, 6, 7, 8, 11, 12, 13, 14], [16, 17, 18]]
const qualities = ['Низкое', 'Обычное', 'Необычное', 'Редкое', 'Эпическое', 'Легендарное', 'Артефакт', 'Наследуемое']
const colors = ['9d9d9d', 'ffffff', '1eff00', '0070dd', 'a335ee', 'ff8000', 'e6cc80', '00ccff']
const primary = ['Сила', 'Ловкость', 'Выносливость', 'Интеллект', 'Дух']
const modifiers: Record<string, string> = {
  STRENGTH: 'Сила', AGILITY: 'Ловкость', STAMINA: 'Выносливость', INTELLECT: 'Интеллект', SPIRIT: 'Дух',
  ARMOR: 'Броня', RESISTANCE0_NAME: 'Броня', HEALTH: 'Здоровье', MANA: 'Мана', ATTACK_POWER: 'Сила атаки', SPELL_POWER: 'Сила заклинаний',
  CRIT_RATING: 'Критический удар', HIT_RATING: 'Меткость', DEFENSE_SKILL_RATING: 'Защита',
}
function bonus(key: string) {
  return modifiers[key.replace(/^ITEM_MOD_|_SHORT$/g, '')] || key
}
function title(item?: GearItem) {
  return item?.name || item?.link?.match(/\[(.+?)\]/)?.[1] || '#' + item?.id
}
function quality(item?: GearItem) {
  if (!item) return -1
  return item.quality ?? colors.indexOf(item.link?.match(/\|cff([a-f0-9]{6})/i)?.[1]?.toLowerCase() ?? '')
}
function icon(slot: number) {
  return (hero.className === 'WARRIOR' && warriorIcons[slot]) || icons[slot] || 'inv_misc_questionmark'
}
function percent(n?: number) {
  return n == null ? undefined : n.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '%'
}
function statRows(s: Attributes) {
  return [
    [
      ['Здоровье', s.health],
      [resources[s.resource || ''] || s.resource || 'Ресурс', s.power],
      ['Броня', s.armor],
    ],
    primary.map((label, i) => {
      const stat = s.stats?.[i+1]
      return [label, stat?.effective ?? stat?.base]
    }),
    [['Сила атаки', s.attack], ['Крит. удар', percent(s.crit)], ['Уклонение', percent(s.dodge)], ['Парирование', percent(s.parry)]],
  ].map(rows => rows.filter(([, value]) => value != null)).filter(rows => rows.length)
}
const stats = computed(() => statRows(snap.value))
const earlier = computed(() => snap.value.previousStats)
const hasPrimary = computed(() => Object.values(snap.value.stats || {}).some(v => v?.base || v?.effective))
const dialog = ref<HTMLDialogElement>()
const slotId = ref(0)
const item = computed(() => snap.value.gear?.[slotId.value])
function inspect(slot: number) {
  slotId.value = slot
  dialog.value?.showModal()
}
watch(item, v => { if (!v) dialog.value?.close() })
</script>

<template>
  <section class="armory framed" aria-label="Оружейная">
    <div class="identity">
      <GameIcon :icon="classIcon(hero)" />
      <div>
        <h2>{{ hero.name }} <small>{{ hero.level }} ур.</small></h2>
        <p>{{ [snap.race, classes[hero.className] || hero.className, factions[snap.faction || ''], snap.realm].filter(Boolean).join(' · ') }}</p>
      </div>
      <div v-if="snap.cap && snap.xp != null" class="experience">
        <p>Опыт <b>{{ snap.xp.toLocaleString('ru-RU') }} / {{ snap.cap.toLocaleString('ru-RU') }}</b></p>
        <div><i :style="{ width: Math.min(100, 100 * snap.xp / snap.cap) + '%' }" /></div>
      </div>
    </div>
    <ActiveTalents :snapshot="snap" :class-name="hero.className" />
    <div class="equipment">
      <div class="dressing" :style="portrait ? { backgroundImage: 'url(/wow/scene-' + portrait + '.jpg)' } : {}">
        <figure v-if="portrait">
          <img :src="'/wow/portrait-' + portrait + '.png'" alt="" @error="($event.target as HTMLImageElement).hidden = true">
          <figcaption>Иллюстрация класса</figcaption>
        </figure>
        <div v-for="(group, i) in groups" :key="i" class="gear" :class="['left', 'right', 'weapons'][i]">
          <button v-for="slot in group" :key="slot" class="slot" :disabled="!snap.gear?.[slot]"
            :aria-label="names[slot] + ' · ' + (snap.gear?.[slot] ? title(snap.gear[slot]) : 'Пусто')"
            :data-quality="quality(snap.gear?.[slot])" @click="inspect(slot)">
            <GameIcon :icon="icon(slot)" />
            <span class="slot-text">
              <strong v-if="snap.gear?.[slot]">{{ title(snap.gear[slot]) }}</strong>
              <small>{{ names[slot] }}<template v-if="snap.gear?.[slot]?.level"> · {{ snap.gear[slot]?.level }}</template></small>
            </span>
          </button>
        </div>
      </div>
      <aside class="attributes">
        <h3>Характеристики</h3>
        <p class="form-name">
          {{ [snap.formName, snap.statsAt && snap.statsAt < hero.end ? 'Замер в ' + clock(snap.statsAt) : ''].filter(Boolean).join(' · ') }}
        </p>
        <dl v-for="(rows, i) in stats" :key="i">
          <div v-for="([label, value]) in rows" :key="label">
            <dt>{{ label }}</dt><dd>{{ value }}</dd>
          </div>
        </dl>
        <p v-if="!hasPrimary" class="stats-help">
          {{ stats.length ? 'Часть характеристик недоступна.' : 'Нет характеристик для этого состояния.' }}
          Для нового замера введи <code>/reload</code> вне боя.
        </p>
        <details v-if="earlier" class="prior-stats" open>
          <summary>
            <span>Ранее · {{ earlier.level }} ур.<small>{{ [earlier.formName, earlier.statsAt && clock(earlier.statsAt)].filter(Boolean).join(' · ') }}</small></span>
            <i aria-hidden="true" />
          </summary>
          <dl v-for="(rows, i) in statRows(earlier)" :key="i">
            <div v-for="([label, value]) in rows" :key="label">
              <dt>{{ label }}</dt><dd>{{ value }}</dd>
            </div>
          </dl>
        </details>
        <div class="possessions">
          <p v-if="snap.money != null"><span>Монеты</span> {{ money(snap.money).slice(1) || '0 м.' }}</p>
          <p v-if="snap.zone">{{ snap.zone }}<template v-if="snap.subzone && snap.subzone !== snap.zone"> · {{ snap.subzone }}</template></p>
        </div>
      </aside>
    </div>
    <div class="caption"><span>Значки обозначают слоты. Нажми на вещь для подробностей.</span><span>Снимок · {{ day(hero.end) }} · {{ clock(hero.end) }}</span></div>
  </section>
  <dialog ref="dialog" class="item-dialog" aria-label="Описание предмета" @click.self="dialog?.close()">
    <div v-if="item" class="tooltip" :data-quality="quality(item)">
      <button class="dismiss" aria-label="Закрыть" @click="dialog?.close()">×</button>
      <div class="item-name"><GameIcon :icon="icon(slotId)" /><h3>{{ title(item) }}</h3></div>
      <p v-if="item.level" class="ilvl">Уровень предмета {{ item.level }}</p>
      <p>{{ [names[slotId], item.subtype || item.kind, qualities[quality(item)]].filter(Boolean).join(' · ') }}</p>
      <p v-for="(amount, key) in item.bonuses" :key="key" class="bonus">{{ amount > 0 ? '+' : '' }}{{ amount }} {{ bonus(key) }}</p>
      <p v-if="item.durability != null && item.durabilityMax">Прочность {{ item.durability }} / {{ item.durabilityMax }}</p>
      <p v-if="item.required">Требуется уровень {{ item.required }}</p>
      <div class="item-links">
        <small>ID {{ item.id }}</small>
        <WowheadLink :href="wowhead('item', item.id)" :name="title(item)" />
      </div>
    </div>
  </dialog>
</template>
