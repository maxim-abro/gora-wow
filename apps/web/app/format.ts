import type { Moment, Session } from '../shared/journal'

export const classes: Record<string, string> = {
  DRUID: 'Друид', WARRIOR: 'Воин', PALADIN: 'Паладин', SHAMAN: 'Шаман',
  HUNTER: 'Охотник', PRIEST: 'Жрец', WARLOCK: 'Чернокнижник', MAGE: 'Маг', ROGUE: 'Разбойник',
}
export const icons: Record<string, string> = {
  level: 'achievement_quests_completed_08', quest: 'inv_scroll_03', zone: 'inv_misc_map_01',
  equipment: 'ability_dualwield', death: 'inv_misc_bone_skull_01', enter: 'achievement_dungeon_uldaman',
  skill: 'achievement_guildperk_fasttrack', bossEnd: 'ability_creature_cursed_02',
  photo: 'inv_misc_spyglass_03', note: 'spell_magic_featherfall',
}
export function classIcon(s: Session) {
  return Object.hasOwn(classes, s.className) ? 'classicon_' + s.className.toLowerCase() : 'inv_misc_book_07'
}
export const day = (t: number) => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
export const shortDay = (t: number) => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
export const clock = (t: number) => new Date(t * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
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
    case 'quest': return 'Сдано задание «' + name + '»'
    case 'enter': return 'Вход в подземелье · ' + name
    case 'death': return 'Гибель персонажа'
    case 'equipment': return e.after
      ? 'Надето · ' + (e.after.link?.match(/\[(.+?)\]/)?.[1] || '#' + e.after.id)
      : 'Снято снаряжение · слот ' + e.slot
    case 'skill': return name + ' · ' + (e.previous != null ? e.previous + ' → ' : '') + e.value
    case 'bossEnd': return (e.result === 1 ? 'Победа · ' : 'Попытка · ') + name
    case 'photo': return 'Снимок экрана'
    case 'note': return e.text || 'Заметка'
    case 'zone': return e.zone
    default: return e.kind
  }
}
