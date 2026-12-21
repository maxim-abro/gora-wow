import type { Moment, Session } from '../shared/journal'

export const classes: Record<string, string> = {
  DRUID: 'Друид', WARRIOR: 'Воин', PALADIN: 'Паладин', SHAMAN: 'Шаман',
  HUNTER: 'Охотник', PRIEST: 'Жрец', WARLOCK: 'Чернокнижник', MAGE: 'Маг', ROGUE: 'Разбойник',
}
export const icons: Record<string, string> = {
  level: 'achievement_quests_completed_08', quest: 'inv_scroll_03', zone: 'inv_misc_map_01',
  accepted: 'inv_scroll_03', loot: 'inv_misc_bag_10', equipment: 'ability_dualwield', death: 'inv_misc_bone_skull_01', enter: 'achievement_dungeon_uldaman',
  skill: 'achievement_guildperk_fasttrack', bossEnd: 'ability_creature_cursed_02',
  photo: 'inv_misc_spyglass_03', note: 'spell_magic_featherfall',
}
export function classIcon(s: Session) {
  return Object.hasOwn(classes, s.className) ? 'classicon_' + s.className.toLowerCase() : 'inv_misc_book_07'
}
export const day = (t: number) => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
export const shortDay = (t: number) => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
export const clock = (t: number) => new Date(t * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
const eventTime = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
export const eventClock = (t: number) => eventTime.format(t * 1000)

export function questStatus(e: Moment) {
  function timestamp(t: number) {
    return (day(t) === day(e.t) ? '' : day(t) + ' · ') + eventClock(t)
  }
  if (e.kind === 'accepted') {
    if (e.turnedInAt) return 'Сдано в ' + timestamp(e.turnedInAt)
    if (e.inQuestLog) return 'В журнале заданий'
  }
  if (e.kind === 'quest') {
    return [e.acceptedAt && 'Принято в ' + timestamp(e.acceptedAt),
      e.rewardXP && '+' + e.rewardXP.toLocaleString('ru-RU') + ' опыта'].filter(Boolean).join(' · ')
  }
}

export function duration(t: number) {
  const h = Math.floor(t / 3600)
  return (h ? h + ' ч ' : '') + (t < 60 ? t + ' с' : Math.floor(t / 60) % 60 + ' мин')
}
export function money(n: number) {
  const v = Math.abs(n)
  return (n < 0 ? '−' : '+') + [Math.floor(v / 10000) + ' з.', Math.floor(v / 100) % 100 + ' с.', v % 100 + ' м.']
    .filter(part => !part.startsWith('0 ')).join(' ')
}
export function label(e: Moment) {
  const name = e.name || '#' + e.id
  switch (e.kind) {
    case 'level': return 'Новый уровень · ' + e.level
    case 'accepted':
    case 'quest': {
      const action = e.kind === 'accepted' ? 'Принято задание' : 'Сдано задание'
      return action + (e.name ? ' «' + e.name + '»' : '') + (e.id ? ' №' + e.id : '')
    }
    case 'loot': return 'Получено · ' + name + (e.count && e.count > 1 ? ' × ' + e.count : '')
    case 'enter': return 'Вход в подземелье · ' + name
    case 'death': return 'Гибель персонажа'
    case 'equipment': {
      const item = e.after ?? e.before
      const title = item?.name || item?.link?.match(/\[([^\]]+)\]/)?.[1] || (item?.id ? '#' + item.id : 'слот ' + e.slot)
      return (e.after ? 'Надето · ' : 'Снято · ') + title
    }
    case 'skill': return name + ' · ' + (e.previous != null ? e.previous + ' → ' : '') + e.value
    case 'bossEnd': return (e.result === 1 ? 'Победа · ' : 'Попытка · ') + name
    case 'photo': return 'Снимок экрана'
    case 'note': return e.text || 'Заметка'
    case 'zone': return e.subzone || e.zone
    default: return e.kind
  }
}
