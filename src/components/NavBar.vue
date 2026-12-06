<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'

const auth = useAuthStore()
const toast = useToastStore()
const router = useRouter()

function logout() {
  auth.logout()                    // briše token, korisnika i localStorage
  toast.success('You have been logged out.')
  router.push({ name: 'login' })   // vodi na login
}
</script>

<template>
  <nav class="navbar">
    <RouterLink :to="{ name: 'home' }">Home</RouterLink>
    <RouterLink :to="{ name: 'gallery' }">Gallery</RouterLink>
    <RouterLink :to="{ name: 'draw' }">New</RouterLink>

    <div class="spacer"></div>

    <!-- samo ako korisnik NIJE ulogovan -->
    <template v-if="!auth.isLoggedIn">
      <RouterLink :to="{ name: 'login' }">Login</RouterLink>
      <RouterLink :to="{ name: 'register' }">Register</RouterLink>
    </template>

    <!-- samo ako korisnik JESTE ulogovan -->
    <template v-else>
      <span class="user">{{ auth.username }}</span>
      <RouterLink :to="{ name: 'gallery', query: { author: auth.userId } }">
        My Gallery
      </RouterLink>
      <a href="#" @click.prevent="logout">Logout</a>
    </template>
  </nav>
</template>

<style scoped>
.navbar {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  padding: 1rem 2rem;
  background: #1e1f22;
  font-family: 'Franklin Gothic Medium', 'Arial Narrow', Arial, sans-serif;
  font-size: 1.1rem;
}
.spacer {
  flex: 1;
}
.navbar a {
  color: #9a9ca3;
  text-decoration: none;
}
.navbar a.router-link-exact-active {
  color: #fff;
}

/* korisničko ime: plava "značka" da se izdvoji od ostalih stavki */
.user {
  padding: 0.25rem 0.8rem;
  background: rgba(88, 101, 242, 0.18);
  border: 1px solid rgba(88, 101, 242, 0.55);
  border-radius: 999px;
  color: #8ea1ff;
  font-weight: 600;
}
</style>