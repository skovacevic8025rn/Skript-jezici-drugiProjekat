import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast {
  id: number
  type: 'success' | 'error'
  text: string
}

const TOAST_MS = 4000 // koliko dugo obavestenje ostaje na ekranu

export const useToastStore = defineStore('toast', () => {
  const toasts = ref<Toast[]>([])
  let nextId = 1

  function push(type: Toast['type'], text: string) {
    const id = nextId++
    toasts.value.push({ id, type, text })
    setTimeout(() => dismiss(id), TOAST_MS)
  }

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  const success = (text: string) => push('success', text)
  const error = (text: string) => push('error', text)

  return { toasts, success, error, dismiss }
})