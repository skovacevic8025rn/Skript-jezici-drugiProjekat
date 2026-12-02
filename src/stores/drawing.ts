import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const DEFAULT_SIZE = 16
const BLANK = '#ffffff'

// grid[x][y] = kolona x, red y (isto kao picture_data na API-ju)
const blankGrid = (n: number): string[][] =>
  Array.from({ length: n }, () => Array<string>(n).fill(BLANK))

export const useDrawingStore = defineStore('drawing', () => {
  const color = ref('#000000')
  const tool = ref<'pencil'>('pencil')
  const grid = ref<string[][]>(blankGrid(DEFAULT_SIZE))
  const size = computed(() => grid.value.length)

  function paint(x: number, y: number) {
    grid.value[x]![y] = color.value
  }

  function reset() {
    grid.value = blankGrid(DEFAULT_SIZE)
  }

  // ucitava crtez sa servera u platno
  function load(data: string[][]) {
    grid.value = data.map((col) => [...col])
  }

  return { color, tool, grid, size, paint, reset, load }
})