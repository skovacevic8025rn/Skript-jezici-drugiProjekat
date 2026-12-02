import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const MIN_SIZE = 1
export const MAX_SIZE = 24
export const DEFAULT_SIZE = 16
export const BLANK_COLOR = '#ffffff' // boja "praznog" platna i gumice, definisana jednom

// grid[x][y] = kolona x, red y (isto kao picture_data na API-ju)
const blankGrid = (n: number): string[][] =>
  Array.from({ length: n }, () => Array<string>(n).fill(BLANK_COLOR))

export const useDrawingStore = defineStore('drawing', () => {
  const color = ref('#000000')
  const tool = ref<'pencil' | 'eraser'>('pencil')
  const grid = ref<string[][]>(blankGrid(DEFAULT_SIZE))
  const size = computed(() => grid.value.length)

  // olovka boji izabranom bojom, gumica vraća ćeliju na belu (pozadinu)
  function paint(x: number, y: number) {
    grid.value[x]![y] = tool.value === 'eraser' ? BLANK_COLOR : color.value
  }

  // Promena veličine: crtež se NE briše, kopira se presek starog i novog platna.
  // Veće platno -> crtež ostaje gore levo, nove ćelije su prazne.
  // Manje platno -> odseku se ćelije koje ne staju.
  function resize(n: number) {
    const next = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(n) || MIN_SIZE))
    if (next === size.value) return

    const result = blankGrid(next)
    const keep = Math.min(next, size.value)
    for (let x = 0; x < keep; x++) {
      for (let y = 0; y < keep; y++) {
        result[x]![y] = grid.value[x]![y]!
      }
    }
    grid.value = result
  }

  function reset() {
    grid.value = blankGrid(DEFAULT_SIZE)
  }

  // učitava crtež sa servera u platno
  function load(data: string[][]) {
    grid.value = data.map((col) => [...col])
  }

  return { color, tool, grid, size, paint, resize, reset, load }
})