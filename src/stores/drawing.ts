
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const MIN_SIZE = 1
export const MAX_SIZE = 24
export const DEFAULT_SIZE = 16
export const BLANK_COLOR = '#ffffff'

const blankGrid = (n: number): string[][] =>
  Array.from({ length: n }, () => Array<string>(n).fill(BLANK_COLOR))

export const useDrawingStore = defineStore('drawing', () => {
  const color = ref('#000000')
  const tool = ref<'pencil' | 'eraser'>('pencil')

  const grid = ref<string[][]>(blankGrid(DEFAULT_SIZE))

  // Cuva ceo crtez, cak i kada smanjimo vidljivo platno.
  const fullGrid = ref<string[][]>(blankGrid(MAX_SIZE))

  const size = computed(() => grid.value.length)

  function paint(x: number, y: number) {
    const newColor = tool.value === 'eraser'
      ? BLANK_COLOR
      : color.value

    grid.value[x]![y] = newColor
    fullGrid.value[x]![y] = newColor
  }

  function resize(n: number) {
    const next = Math.min(
      MAX_SIZE,
      Math.max(MIN_SIZE, Math.round(n) || MIN_SIZE)
    )

    if (next === size.value) return

    // Prikazujemo samo deo matrice koji odgovara novoj velicini.
    // Ostatak crteza ostaje sacuvan u fullGrid.
    const result = blankGrid(next)

    for (let x = 0; x < next; x++) {
      for (let y = 0; y < next; y++) {
        result[x]![y] = fullGrid.value[x]![y]!
      }
    }

    grid.value = result
  }

  function reset() {
    grid.value = blankGrid(DEFAULT_SIZE)
    fullGrid.value = blankGrid(MAX_SIZE)
  }

  function load(data: string[][]) {
    const loadedSize = Math.min(MAX_SIZE, Math.max(MIN_SIZE, data.length))

    fullGrid.value = blankGrid(MAX_SIZE)

    for (let x = 0; x < Math.min(data.length, MAX_SIZE); x++) {
      for (let y = 0; y < Math.min(data[x]!.length, MAX_SIZE); y++) {
        fullGrid.value[x]![y] = data[x]![y]!
      }
    }

    grid.value = blankGrid(loadedSize)

    for (let x = 0; x < loadedSize; x++) {
      for (let y = 0; y < loadedSize; y++) {
        grid.value[x]![y] = fullGrid.value[x]![y]!
      }
    }
  }

  return {
    color,
    tool,
    grid,
    size,
    paint,
    resize,
    reset,
    load
  }
})
