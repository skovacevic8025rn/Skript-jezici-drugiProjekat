<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useDrawingStore } from '../stores/drawing'

const store = useDrawingStore()
const isDrawing = ref(false)

function onDown(x: number, y: number) {
  isDrawing.value = true
  store.paint(x, y)
}
function onOver(x: number, y: number) {
  if (isDrawing.value) store.paint(x, y)
}
function stop() {
  isDrawing.value = false
}

onMounted(() => window.addEventListener('mouseup', stop))
onUnmounted(() => window.removeEventListener('mouseup', stop))
</script>

<template>
  <div class="frame">
    <!-- redovi (y), pa kolone (x); v-for nad brojem krece od 1, zato x - 1 i y - 1 -->
    <div class="canvas" :style="{ gridTemplateColumns: `repeat(${store.size}, 24px)` }">
      <template v-for="y in store.size" :key="y">
        <div
          v-for="x in store.size"
          :key="x"
          class="cell"
          :style="{ backgroundColor: store.grid[x - 1]?.[y - 1] }"
          @mousedown.prevent="onDown(x - 1, y - 1)"
          @mouseover="onOver(x - 1, y - 1)"
        />
      </template>
    </div>
  </div>
</template>

<style scoped>
.frame {
  width: fit-content;
  padding: 12px;
  background: #1e1f22;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}
.canvas {
  display: grid;
  width: fit-content;
  user-select: none;
  cursor: crosshair;
  border-radius: 4px;
  overflow: hidden;
  background: #fff;
}
.cell {
  width: 24px;
  height: 24px;
  box-sizing: border-box;
  border: 1px solid rgba(0, 0, 0, 0.08);
}
.cell:hover {
  box-shadow: inset 0 0 0 2px rgba(88, 101, 242, 0.9);
}
</style>