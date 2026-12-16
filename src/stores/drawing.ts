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

  // Boji jednu celiju (koriste je i lokalno crtanje i tudje izmene preko WebSocket-a).
  function setCell(x: number, y: number, newColor: string) {
    if (!fullGrid.value[x] || y < 0 || y >= MAX_SIZE) return
    fullGrid.value[x]![y] = newColor
    if (grid.value[x] && y < grid.value.length) grid.value[x]![y] = newColor
  }

  // Lokalno crtanje: boja zavisi od izabrane alatke.
  function paint(x: number, y: number) {
    setCell(x, y, tool.value === 'eraser' ? BLANK_COLOR : color.value)
  }

  // Menja vidljivu velicinu platna; ostatak crteza ostaje u fullGrid.
  function applySize(n: number) {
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

  // Lokalna promena velicine (klizac); odvojena od applySize da bi se
  // slala ostalim korisnicima, a tudja promena ne bi bila vracana nazad.
  function resize(n: number) {
    applySize(n)
  }

  // Stanje iz sobe (poruka 'sync'): velicina + celo 24x24 platno.
  function setState(newSize: number, full: string[][]) {
    fullGrid.value = blankGrid(MAX_SIZE)
    for (let x = 0; x < Math.min(full.length, MAX_SIZE); x++) {
      for (let y = 0; y < Math.min(full[x]!.length, MAX_SIZE); y++) {
        fullGrid.value[x]![y] = full[x]![y]!
      }
    }
    const n = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(newSize) || MIN_SIZE))
    grid.value = blankGrid(n)
    for (let x = 0; x < n; x++) {
      for (let y = 0; y < n; y++) {
        grid.value[x]![y] = fullGrid.value[x]![y]!
      }
    }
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
    load,
    setCell,
    applySize,
    setState
  }
})