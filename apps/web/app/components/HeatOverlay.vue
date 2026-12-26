<script setup lang="ts">
import type { Cell } from '../../shared/heat'

const { cells } = defineProps<{ cells: Cell[] }>()
const layer = ref<HTMLCanvasElement>()

// Accumulate dwell seconds before coloring. Overlapping stops add up regardless of draw order.
watchEffect(() => {
  const canvas = layer.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  const { width, height } = canvas
  const grid = new Float32Array(width * height)
  const radius = 19
  let peak = 0
  for (const cell of cells) {
    const cx = Math.round(cell.x * width / 10000)
    const cy = Math.round(cell.y * height / 10000)
    for (let y = Math.max(0, cy - radius); y <= Math.min(height - 1, cy + radius); y++) {
      for (let x = Math.max(0, cx - radius); x <= Math.min(width - 1, cx + radius); x++) {
        const d = ((x - cx) ** 2 + (y - cy) ** 2) / radius ** 2
        if (d >= 1) continue
        const i = y * width + x
        const weight = grid[i]! + cell.seconds * (1 - d) ** 4
        peak = Math.max(peak, weight)
        grid[i] = weight
      }
    }
  }
  const image = ctx.createImageData(width, height)
  const colors = [[26, 127, 235], [52, 231, 207], [255, 226, 79], [255, 114, 20], [211, 13, 30]]
  for (const [i, weight] of grid.entries()) {
    if (!weight) continue
    const v = Math.min(1, Math.log1p(weight) / Math.log1p(peak))
    const slot = Math.min(3, Math.floor(v * 4))
    const f = v * 4 - slot
    for (let c = 0; c < 3; c++) image.data[4 * i + c] = colors[slot]![c]! * (1 - f) + colors[slot + 1]![c]! * f
    image.data[4 * i + 3] = 235 * Math.min(1, v * 2.8)
  }
  ctx.putImageData(image, 0, 0)
})
</script>

<template>
  <canvas ref="layer" class="heat-overlay" width="600" height="400" aria-hidden="true" />
</template>
