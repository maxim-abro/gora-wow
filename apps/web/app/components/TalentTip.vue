<script setup lang="ts">
const { pinned } = defineProps<{ pinned: boolean }>()
const emit = defineEmits<{ close: [] }>()
const tip = ref<HTMLElement>()

// Prefer the side of the icon. On narrow screens use the larger space above or below it.
function position() {
  const box = tip.value
  const anchor = box?.previousElementSibling
  if (!box || !anchor) return
  const rect = anchor.getBoundingClientRect()
  const gap = 12
  const w = document.documentElement.clientWidth
  const h = window.innerHeight
  if (rect.bottom <= 0 || rect.top >= h) {
    emit('close')
    return
  }
  const width = box.offsetWidth
  const right = rect.right + gap
  const left = rect.left - gap - width
  let x = right + width + gap <= w ? right : left
  let y = rect.top
  let max = h - 2 * gap
  if (x < gap) {
    x = Math.max(gap, Math.min(rect.left + rect.width / 2 - width / 2, w - width - gap))
    const above = rect.top > h - rect.bottom
    max = (above ? rect.top : h - rect.bottom) - 2 * gap
    y = above ? rect.top - gap - box.scrollHeight - 4 : rect.bottom + gap
  }
  box.style.maxHeight = Math.max(100, max) + 'px'
  box.style.left = x + 'px'
  box.style.top = Math.max(gap, Math.min(y, h - box.offsetHeight - gap)) + 'px'
}
onMounted(() => {
  position()
  window.addEventListener('resize', position)
  window.addEventListener('scroll', position)
})
onUnmounted(() => {
  window.removeEventListener('resize', position)
  window.removeEventListener('scroll', position)
})
watch(() => pinned, position, { flush: 'post' })
</script>

<template>
  <div ref="tip" class="talent-tip" :class="{ pinned }">
    <slot />
  </div>
</template>

<style scoped>
.talent-tip {
  z-index: 3; background: linear-gradient(#16162afc,#070915fc); box-shadow: 0 4px 12px #000a, inset 0 0 0 1px #050409;
  position: fixed; width: min(340px, calc(100vw - 24px)); padding: 12px 14px; border: 2px solid #aea18d; border-radius: 6px;
  color: #ffdb70; font: 15px/1.24 'PT Sans', sans-serif; pointer-events: none; white-space: pre-line;
  overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;
}
.talent-tip.pinned { pointer-events: auto }
</style>
