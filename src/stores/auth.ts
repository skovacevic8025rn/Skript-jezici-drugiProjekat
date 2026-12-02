import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { login as apiLogin } from '../api/auth'

const KEY = 'pixel-auth'

export const useAuthStore = defineStore('auth', () => {
  const saved = JSON.parse(localStorage.getItem(KEY) || 'null')

  const token = ref<string | null>(saved?.token ?? null)
  const userId = ref<string | null>(saved?.userId ?? null)
  const username = ref<string | null>(saved?.username ?? null)

  const isLoggedIn = computed(() => !!token.value)

  // poziva API, a na uspeh upise sesiju u store i localStorage
  async function login(user: string, password: string) {
    const res = await apiLogin(user, password)
    token.value = res.token
    userId.value = res.user_id
    username.value = res.username
    localStorage.setItem(
      KEY,
      JSON.stringify({ token: res.token, userId: res.user_id, username: res.username }),
    )
  }

  function logout() {
    token.value = null
    userId.value = null
    username.value = null
    localStorage.removeItem(KEY)
  }

  return { token, userId, username, isLoggedIn, login, logout }
})