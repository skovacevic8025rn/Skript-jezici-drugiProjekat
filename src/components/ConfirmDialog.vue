<script setup lang="ts">
defineProps<{ title: string; text: string; confirmText?: string; busy?: boolean }>()
defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <div class="backdrop" @click.self="$emit('cancel')">
    <div class="dialog" role="dialog" aria-modal="true">
      <h3>{{ title }}</h3>
      <p>{{ text }}</p>
      <div class="actions">
        <button class="btn cancel" :disabled="busy" @click="$emit('cancel')">Cancel</button>
        <button class="btn danger" :disabled="busy" @click="$emit('confirm')">
          {{ busy ? 'Deleting…' : (confirmText ?? 'Confirm') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.6);
  z-index: 100;
}
.dialog {
  width: 90%;
  max-width: 380px;
  padding: 1.5rem;
  background: #1e1f22;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
}
h3 {
  margin: 0 0 0.5rem;
}
p {
  margin: 0;
  color: #b5b7bd;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.5rem;
}
.btn {
  padding: 0.55rem 1.1rem;
  border: none;
  border-radius: 6px;
  color: #fff;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
}
.cancel {
  background: #4e5058;
}
.cancel:hover:not(:disabled) {
  background: #5d5f68;
}
.danger {
  background: #da373c;
}
.danger:hover:not(:disabled) {
  background: #b82c30;
}
.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>