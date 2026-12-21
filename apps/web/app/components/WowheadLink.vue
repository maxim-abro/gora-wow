<script setup lang="ts">
defineProps<{ href?: string, name?: string }>()
</script>

<template>
  <a v-if="href" :href="href" class="wowhead" target="_blank" rel="noopener noreferrer"
    :aria-label="name ? name + ' на Wowhead в новой вкладке' : undefined"
    :title="(name || 'Открыть') + ' на Wowhead · в новой вкладке'">
    <slot>Wowhead</slot>
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
      <path d="M7 3H3v10h10V9M9 2h5v5M14 2 7 9" />
    </svg>
    <span v-if="!name" class="sr-only"> на Wowhead в новой вкладке</span>
  </a>
  <slot v-else />
</template>

<style scoped>
.wowhead { color: #ffcd72; font-weight: 700; text-underline-offset: 3px }
.wowhead:hover, .wowhead:focus-visible { text-decoration: underline; color: #fff1b1 }
svg { vertical-align: -.07em; margin-left: .2em }
.paper .wowhead { color: #7e2709 }
.paper .wowhead:hover, .paper .wowhead:focus-visible { color: #a12200; outline-color: #783510 }
</style>
