<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { errorMessage } from '../api/errors'

const router = useRouter()
const auth = useAuthStore()
const toast = useToastStore()

const username = ref('')
const password = ref('')
const submitted = ref(false) // greške prikazujemo tek posle prvog klika na dugme
const loading = ref(false)

// validacija: username 2–32, password 8–128, oba required
const usernameError = computed(() => {
  if (!username.value) return 'Username is required.'
  if (username.value.length < 2 || username.value.length > 32)
    return 'Username must be 2–32 characters long.'
  return ''
})
const passwordError = computed(() => {
  if (!password.value) return 'Password is required.'
  if (password.value.length < 8 || password.value.length > 128)
    return 'Password must be 8–128 characters long.'
  return ''
})

async function submit() {
  submitted.value = true
  if (usernameError.value || passwordError.value) return

  loading.value = true
  try {
    await auth.login(username.value, password.value)
    toast.success(`Welcome back, ${auth.username}!`)
    router.push({ name: 'home' })
  } catch (e) {
    toast.error(errorMessage(e, 'Login failed. Please try again.'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="page">
    <div class="card">
      <h1>Welcome back</h1>
      <p class="subtitle">Log in to save and edit your drawings.</p>

      <form @submit.prevent="submit" novalidate>
        <div class="field">
          <label for="username">Username</label>
          <input
            id="username"
            v-model="username"
            type="text"
            autocomplete="username"
            placeholder="Your username"
            :class="{ invalid: submitted && usernameError }"
          />
          <small v-if="submitted && usernameError" class="err">{{ usernameError }}</small>
        </div>

        <div class="field">
          <label for="password">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            placeholder="Your password"
            :class="{ invalid: submitted && passwordError }"
          />
          <small v-if="submitted && passwordError" class="err">{{ passwordError }}</small>
        </div>

        <button type="submit" class="submit-btn" :disabled="loading">
          {{ loading ? 'Logging in…' : 'Log in' }}
        </button>
      </form>

      <p class="switch">
        Don't have an account?
        <RouterLink :to="{ name: 'register' }">Register</RouterLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  justify-content: center;
  padding: 3rem 1rem;
}

.card {
  width: 100%;
  max-width: 380px;
  padding: 2rem;
  background: #1e1f22;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}

h1 {
  margin: 0 0 0.25rem;
  font-size: 1.6rem;
}
.subtitle {
  margin: 0 0 1.5rem;
  color: #9a9ca3;
  font-size: 0.95rem;
}

form {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #b5b7bd;
}

input {
  padding: 0.7rem 0.85rem;
  background: #2b2d31;
  border: 1px solid #3a3c42;
  border-radius: 8px;
  color: #e6e6e6;
  font-size: 1rem;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
input::placeholder {
  color: #6d6f78;
}
input:focus {
  border-color: #5865f2;
  box-shadow: 0 0 0 3px rgba(88, 101, 242, 0.25);
}
input.invalid {
  border-color: #da373c;
}

.err {
  color: #ff7b7f;
  font-size: 0.82rem;
}

.submit-btn {
  margin-top: 0.4rem;
  padding: 0.8rem;
  border: none;
  border-radius: 8px;
  background: #5865f2;
  color: #fff;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, transform 0.05s;
}
.submit-btn:hover:not(:disabled) {
  background: #4752c4;
}
.submit-btn:active:not(:disabled) {
  transform: translateY(1px);
}
.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.switch {
  margin: 1.5rem 0 0;
  text-align: center;
  color: #9a9ca3;
  font-size: 0.9rem;
}
.switch a {
  color: #8ea1ff;
  text-decoration: none;
}
.switch a:hover {
  text-decoration: underline;
}
</style>