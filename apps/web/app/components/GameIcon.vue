<script setup lang="ts">
defineProps<{ icon: string }>()
</script>

<template>
  <span class="game-icon" aria-hidden="true" :style="{ backgroundImage: 'url(/wow/' + icon + '.jpg)' }" />
</template>
