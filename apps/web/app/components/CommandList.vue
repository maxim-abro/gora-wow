<script setup lang="ts">
defineProps<{ closable?: boolean }>()
defineEmits<{ close: [] }>()

const commands = [
  { command: '/gwow', icon: 'inv_misc_book_07', title: 'Статистика сессии' },
  { command: '/gwow note', icon: 'spell_magic_featherfall', title: 'Добавить заметку', argument: 'текст' },
  { command: '/gwow photo', icon: 'inv_misc_spyglass_03', title: 'Сделать снимок' },
  { command: '/reload', icon: 'inv_misc_rune_01', title: 'Сохранить и перезагрузить интерфейс' },
]
const copied = ref('')
let reset: ReturnType<typeof setTimeout>
onUnmounted(() => clearTimeout(reset))
async function copy(command: string) {
  try {
    await navigator.clipboard.writeText(command)
    copied.value = command
    clearTimeout(reset)
    reset = setTimeout(() => { copied.value = '' }, 1600)
  } catch {
    window.prompt('Скопируй команду', command)
  }
}
</script>

<template>
  <section class="framed commands">
    <button v-if="closable" class="dismiss" aria-label="Закрыть" @click="$emit('close')">×</button>
    <h2>Команды аддона</h2>
    <button
      v-for="row in commands" :key="row.command" class="spell"
      :aria-label="'Копировать ' + row.command" :title="'Копировать ' + row.command"
      @click="copy(row.command)"
    >
      <GameIcon :icon="row.icon" />
      <span class="spell-label">
        <strong>{{ row.command }}<em v-if="row.argument"> {{ row.argument }}</em></strong>
        <span>{{ copied === row.command ? 'Скопировано!' : row.title }}</span>
      </span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
        <path v-if="copied === row.command" d="m3 12 6 6L21 6" />
        <path v-else d="M8 8h12v13H8zM15 5V3H3v13h2" />
      </svg>
    </button>
    <span class="sr-only" aria-live="polite">{{ copied && 'Скопировано ' + copied }}</span>
  </section>
</template>
