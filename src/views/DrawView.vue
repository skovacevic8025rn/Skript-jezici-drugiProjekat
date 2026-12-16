<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ToolPanel from '../components/ToolPanel.vue'
import Canvas from '../components/Canvas.vue'
import { createPicture, getPicture, updatePicture } from '../api/pictures'
import { useDrawingStore } from '../stores/drawing'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { errorMessage } from '../api/errors'
import { useCollab } from '../composables/useCollab'

const route = useRoute()
const router = useRouter()
const store = useDrawingStore()
const auth = useAuthStore()
const toast = useToastStore()

// id crteža iz rute /draw/:id (undefined na /new)
const pictureId = computed(() => route.params.id as string | undefined)
const isExisting = computed(() => !!pictureId.value)

const name = ref('')            // ime za NOVI crtež (input)
const pictureName = ref('')     // ime učitanog crteža (prikaz)
const authorName = ref('')
const loadingPicture = ref(false)
const loadError = ref('')

const nameError = ref('')
const saving = ref(false)

// reaguje na promenu rute: /new -> prazno platno, /draw/:id -> učitaj crtež
watch(
  pictureId,
  async (id) => {
    loadError.value = ''
    if (!id) {
      store.reset()
      name.value = ''
      pictureName.value = ''
      authorName.value = ''
      nameError.value = ''
      return
    }

    loadingPicture.value = true
    try {
      const res = await getPicture(id)
      if (pictureId.value !== id) return // korisnik je u međuvremenu otišao drugde
      store.load(res.picture.picture_data)
      pictureName.value = res.picture.name
      authorName.value = res.picture.author.username
    } catch (e) {
      loadError.value = errorMessage(e, 'Failed to load the drawing. Please try again.')
    } finally {
      loadingPicture.value = false
    }
  },
  { immediate: true },
)

// kolaborativno crtanje: samo na postojećem, učitanom crtežu
const collabReady = computed(() => isExisting.value && !loadingPicture.value && !loadError.value)
const { status: collabStatus, peerNames, cursors, sendCursor } = useCollab(pictureId, collabReady)

async function save() {
  nameError.value = ''

  if (!auth.isLoggedIn) {
    toast.error('You must be logged in to save a drawing.')
    return
  }

  saving.value = true
  try {
    if (isExisting.value) {
      // postojeći crtez -> samo PATCH sa novim stanjem platna
      await updatePicture(pictureId.value!, { picture_data: store.grid })
      toast.success('Changes saved.')
    } else {
      // novi crtež -> ime ne sme biti prazno (API dozvoljava 1–40 karaktera)
      const trimmed = name.value.trim()
      if (!trimmed) {
        nameError.value = 'Drawing name must not be empty.'
        return
      }
      if (trimmed.length > 40) {
        nameError.value = 'Drawing name can be at most 40 characters long.'
        return
      }
      const res = await createPicture(trimmed, store.grid)
      toast.success('Drawing saved.')
      // prebaci na stranu sačuvanog crteža, da sledeći Save radi PATCH
      router.replace({ name: 'draw-existing', params: { id: res.picture_id } })
    }
  } catch (e) {
    toast.error(errorMessage(e, 'Failed to save the drawing. Please try again.'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div v-if="loadingPicture" class="status">Loading drawing…</div>

  <div v-else-if="loadError" class="status">
    <p class="err">{{ loadError }}</p>
    <RouterLink :to="{ name: 'draw' }">Start a new drawing</RouterLink>
  </div>

  <div v-else class="draw">
    <ToolPanel />

    <div class="main">
      <!-- učitan crtež: prikaži ime i autora -->
      <div v-if="isExisting" class="title">
        <h2>{{ pictureName }}</h2>
        <span class="author">by {{ authorName }}</span>
      </div>

      <div class="save-row">
        <!-- ime se unosi samo za novi crtež -->
        <input
          v-if="!isExisting"
          v-model="name"
          class="name-input"
          type="text"
          placeholder="Drawing name"
          maxlength="40"
        />
        <button class="save-btn" :disabled="saving" @click="save">
          {{ saving ? 'Saving…' : 'Save' }}
        </button>
      </div>
      <small v-if="nameError" class="err">{{ nameError }}</small>

      <!-- ko je još na ovom crtežu -->
      <small v-if="isExisting && auth.isLoggedIn" class="collab">
        <template v-if="collabStatus === 'connected'">
          Live ·
          {{ peerNames.length ? `also here: ${peerNames.join(', ')}` : 'you are the only one here' }}
        </template>
        <template v-else-if="collabStatus === 'connecting'">Connecting…</template>
        <template v-else>Offline (live drawing unavailable)</template>
      </small>

      <Canvas :cursors="cursors" @cursor="sendCursor" />
    </div>
  </div>
</template>

<style scoped>
.draw {
  display: flex;
  gap: 2rem;
  padding: 2rem;
  align-items: flex-start;
}
.main {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.status {
  padding: 2rem;
}
.title {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
}
.title h2 {
  margin: 0;
}
.author {
  color: #9a9ca3;
  font-size: 0.9rem;
}
.save-row {
  display: flex;
  gap: 0.5rem;
  align-items: stretch;
}

.name-input {
  padding: 0.55rem 0.8rem;
  border: 1px solid #3a3c42;
  border-radius: 6px;
  background: #1e1f22;
  color: #e6e6e6;
  font-size: 0.95rem;
  outline: none;
  transition: border-color 0.15s;
}
.name-input:focus {
  border-color: #5865f2;
}

.save-btn {
  padding: 0.55rem 1.4rem;
  border: none;
  border-radius: 6px;
  background: #5865f2;
  color: #fff;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, transform 0.05s;
}
.save-btn:hover:not(:disabled) {
  background: #4752c4;
}
.save-btn:active:not(:disabled) {
  transform: translateY(1px);
}
.save-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.err {
  color: #ff7b7f;
}
.collab {
  color: #9a9ca3;
}
</style>