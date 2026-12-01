<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { register } from '../api/auth'

const router = useRouter()

const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const submitted = ref(false)
const loading = ref(false)
const serverError = ref('')

// username: required, 2–32
const usernameError = computed(() => {
  if (!username.value) return 'Korisničko ime je obavezno.'
  if (username.value.length < 2 || username.value.length > 32)
    return 'Korisničko ime mora imati 2–32 karaktera.'
  return ''
})

// password: required, 8–128
const passwordError = computed(() => {
  if (!password.value) return 'Lozinka je obavezna.'
  if (password.value.length < 8 || password.value.length > 128)
    return 'Lozinka mora imati 8–128 karaktera.'
  return ''
})

// password == confirm_password
const confirmError = computed(() => {
  if (!confirmPassword.value) return 'Ponovite lozinku.'
  if (confirmPassword.value !== password.value) return 'Lozinke se ne poklapaju.'
  return ''
})

const ERRORS: Record<string, string> = {
  DUPLICATE_USERNAME: 'Korisničko ime je već zauzeto.',
  LOGGED_IN: 'Već ste prijavljeni.',
  INVALID_DATA: 'Uneti podaci nisu ispravni.',
}

async function submit() {
  submitted.value = true
  serverError.value = ''
  if (usernameError.value || passwordError.value || confirmError.value) return

  loading.value = true
  try {
    await register(username.value, password.value)
    router.push({ name: 'login' }) // posle uspeha idi na login
  } catch (e) {
    console.error('REGISTER GREŠKA:', e)
    const code = (e as Error).message
    serverError.value = ERRORS[code] ?? 'Greška pri registraciji. Pokušajte ponovo.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="register">
    <h1>Register</h1>
    <form @submit.prevent="submit" novalidate>
      <label>
        Korisničko ime
        <input v-model="username" type="text" autocomplete="username" />
        <small v-if="submitted && usernameError" class="err">{{ usernameError }}</small>
      </label>

      <label>
        Lozinka
        <input v-model="password" type="password" autocomplete="new-password" />
        <small v-if="submitted && passwordError" class="err">{{ passwordError }}</small>
      </label>

      <label>
        Ponovite lozinku
        <input v-model="confirmPassword" type="password" autocomplete="new-password" />
        <small v-if="submitted && confirmError" class="err">{{ confirmError }}</small>
      </label>

      <p v-if="serverError" class="err">{{ serverError }}</p>

      <button type="submit" :disabled="loading">
        {{ loading ? 'Kreiranje…' : 'Registruj se' }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.register {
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