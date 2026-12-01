<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { login } from '../api/auth'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const auth = useAuthStore()

const username = ref('')
const password = ref('')
const submitted = ref(false)   // greške prikazujemo tek posle prvog klika na dugme
const loading = ref(false)
const serverError = ref('')

// validacija: username 2–32, password 8–128, oba required
const usernameError = computed(() => {
  if (!username.value) return 'Korisničko ime je obavezno.'
  if (username.value.length < 2 || username.value.length > 32)
    return 'Korisničko ime mora imati 2–32 karaktera.'
  return ''
})
const passwordError = computed(() => {
  if (!password.value) return 'Lozinka je obavezna.'
  if (password.value.length < 8 || password.value.length > 128)
    return 'Lozinka mora imati 8–128 karaktera.'
  return ''
})

const ERRORS: Record<string, string> = {
  INCORRECT_CREDENTIALS: 'Pogrešno korisničko ime ili lozinka.',
  LOGGED_IN: 'Već ste prijavljeni.',
  INVALID_DATA: 'Uneti podaci nisu ispravni.',
}

async function submit() {
  submitted.value = true
  serverError.value = ''
  if (usernameError.value || passwordError.value) return

  loading.value = true
  try {
    await auth.login(username.value, password.value)
    router.push('/')
  } catch (e) {
    const code = (e as Error).message
    serverError.value = ERRORS[code] ?? 'Greška pri prijavi. Pokušajte ponovo.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login">
    <h1>Login</h1>
    <form @submit.prevent="submit" novalidate>
      <label>
        Korisničko ime
        <input v-model="username" type="text" autocomplete="username" />
        <small v-if="submitted && usernameError" class="err">{{ usernameError }}</small>
      </label>

      <label>
        Lozinka
        <input v-model="password" type="password" autocomplete="current-password" />
        <small v-if="submitted && passwordError" class="err">{{ passwordError }}</small>
      </label>

      <p v-if="serverError" class="err">{{ serverError }}</p>

      <button type="submit" :disabled="loading">
        {{ loading ? 'Prijavljivanje…' : 'Prijavi se' }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.login {
  max-width: 340px;
  margin: 3rem auto;
}
form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
label {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.err {
  color: #ff7b7f;
}
</style>