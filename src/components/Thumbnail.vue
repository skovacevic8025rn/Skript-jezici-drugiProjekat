<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

const props = withDefaults(defineProps<{ data: string[][]; px?: number }>(), { px: 140 })
const el = ref<HTMLCanvasElement | null>(null)

// crta minijaturu: svaka ćelija crteža je mali kvadrat na canvasu
function draw() {
  const ctx = el.value?.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, props.px, props.px)

  const n = props.data.length
  if (!n) return
  const cell = props.px / n

  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      ctx.fillStyle = props.data[x]?.[y] ?? '#ffffff'
      // +1 sprečava tanke linije između ćelija
      ctx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell) + 1, Math.ceil(cell) + 1)
    }
  }
}

onMounted(draw)
watch(() => props.data, draw, { deep: true })
</script>

<template>
  <canvas ref="el" class="thumb" :width="px" :height="px" :style="{ width: px + 'px', height: px + 'px' }" />
</template>

<style scoped>
.thumb {
  display: block;
  border-radius: 6px;
  border: 1px solid #3a3c42;
  background: #fff;
  image-rendering: pixelated;
}
</style>