<script setup lang="ts">
import { ref, watch } from 'vue'
import { useDrawingStore, MIN_SIZE, MAX_SIZE } from '../stores/drawing'

const store = useDrawingStore()

// vrednost koju klizač trenutno pokazuje (dok ga vučeš platno se ne menja)
const pending = ref(store.size)
watch(
  () => store.size,
  (s) => (pending.value = s),
)

function onInput(e: Event) {
  pending.value = Number((e.target as HTMLInputElement).value)
}
// platno se menja tek kad pustiš klizač, da usput ne odseče crtež
function onChange(e: Event) {
  store.resize(Number((e.target as HTMLInputElement).value))
}
</script>

<template>
  <div class="panel">
    <button
      class="tool-btn"
      :class="{ active: store.tool === 'pencil' }"
      @click="store.tool = 'pencil'"
    >
      ✎ Pencil
    </button>

    <button
      class="tool-btn"
      :class="{ active: store.tool === 'eraser' }"
      @click="store.tool = 'eraser'"
    >
      <span class="eraser-icon"></span> Eraser
    </button>

    <label class="color">
      Color
      <!-- izbor boje automatski vraća olovku -->
      <input type="color" v-model="store.color" @input="store.tool = 'pencil'" />
    </label>

    <label class="size">
      Size: {{ pending }} × {{ pending }}
      <input
        type="range"
        :min="MIN_SIZE"
        :max="MAX_SIZE"
        :value="pending"
        @input="onInput"
        @change="onChange"
      />
      <small>{{ MIN_SIZE }}–{{ MAX_SIZE }}. Shrinking cuts off cells outside the new size.</small>
    </label>
  </div>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  min-width: 170px;
  max-width: 190px;
  background: #1e1f22;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}

.tool-btn {
  padding: 0.6rem 0.9rem;
  border: 1px solid #3a3c42;
  border-radius: 8px;
  background: #2b2d31;
  color: #e6e6e6;
  font-size: 0.95rem;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.tool-btn:hover {
  background: #35373c;
}
.tool-btn.active {
  background: rgba(88, 101, 242, 0.2);
  border-color: #5865f2;
  color: #fff;
}

/* školska gumica: plavi omot + roze gumica */
.eraser-icon {
  display: inline-block;
  width: 24px;
  height: 12px;
  margin-right: 6px;
  vertical-align: middle;
  border-radius: 3px;
  background: linear-gradient(to right, #5865f2 0 42%, #ff8fab 42% 100%);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.35);
  transform: rotate(-20deg);
}

.color,
.size {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: #b5b7bd;
}
.color input {
  width: 100%;
  height: 36px;
  padding: 0;
  border: 1px solid #3a3c42;
  border-radius: 8px;
  background: #2b2d31;
  cursor: pointer;
}
.size input {
  width: 100%;
  accent-color: #5865f2;
  cursor: pointer;
}
.size small {
  font-weight: 400;
  color: #80828a;
  line-height: 1.3;
}
</style>