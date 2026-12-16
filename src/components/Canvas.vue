<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useDrawingStore } from '../stores/drawing'
import type { RemoteCursor } from '../composables/useCollab'

defineProps<{ cursors?: RemoteCursor[] }>()
const emit = defineEmits<{ cursor: [x: number | null, y: number | null] }>()

const store = useDrawingStore()
const isDrawing = ref(false)

const CELL = 24 // px, isto kao u CSS-u
const PADDING = 12 // px, padding oko platna (.frame)

function onDown(x: number, y: number) {
  isDrawing.value = true
  store.paint(x, y)
}
function onOver(x: number, y: number) {
  emit('cursor', x, y)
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
    <div
      class="canvas"
      :style="{ gridTemplateColumns: `repeat(${store.size}, ${CELL}px)` }"
      @mouseleave="emit('cursor', null, null)"
    >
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

    <!-- kursori drugih korisnika: okvir oko ćelije + ime -->
    <template v-for="c in cursors ?? []" :key="c.clientId">
      <div
        v-if="c.x < store.size && c.y < store.size"
        class="remote-cursor"
        :style="{
          left: `${PADDING + c.x * CELL}px`,
          top: `${PADDING + c.y * CELL}px`,
          '--cursor-color': c.color,
        }"
      >
        <span class="remote-name">{{ c.username }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.frame {
  position: relative;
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

.remote-cursor {
  position: absolute;
  width: 24px;
  height: 24px;
  box-sizing: border-box;
  border: 2px solid var(--cursor-color);
  border-radius: 3px;
  pointer-events: none; /* ne smeta crtanju ispod */
  transition: left 0.05s linear, top 0.05s linear;
  z-index: 2;
}
.remote-name {
  position: absolute;
  left: -2px;
  bottom: 100%;
  margin-bottom: 2px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--cursor-color);
  color: #111;
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
}
</style>