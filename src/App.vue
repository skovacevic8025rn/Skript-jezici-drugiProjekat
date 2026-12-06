<script setup lang="ts">
import NavBar from './components/NavBar.vue'
import ToastHost from './components/ToastHost.vue'
</script>

<template>
  <NavBar />
  <RouterView />
  <ToastHost />
</template>