<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Thumbnail from '../components/Thumbnail.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { deletePicture, listPictures, updatePicture, type Picture } from '../api/pictures'
import { useAuthStore } from '../stores/auth'

const PAGE_SIZE = 12 // API dozvoljava 1–25

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const pictures = ref<Picture[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref('')

// feedback za rename/delete (prikazuje se na vrhu)
const message = ref('')
const messageIsError = ref(false)

const ERRORS: Record<string, string> = {
  NOT_AUTHENTICATED: 'You must be logged in to do that.',
  NOT_YOURS: 'You can only change your own drawings.',
  NO_SUCH_ENTITY: 'This drawing does not exist.',
  INVALID_DATA: 'The entered data is not valid.',
}
const errorText = (e: unknown, fallback: string) => ERRORS[(e as Error).message] ?? fallback

// strana i filter čitamo iz adrese: /gallery?page=2&author=<id>
const page = computed(() => Math.max(1, parseInt(String(route.query.page ?? '1')) || 1))
const author = computed(() => (route.query.author ? String(route.query.author) : undefined))
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const isMyGallery = computed(() => !!author.value && author.value === auth.userId)
const authorLabel = computed(() => pictures.value[0]?.author.username ?? 'the selected author')

let requestCounter = 0 // da stariji (sporiji) odgovor ne pregazi noviji

async function load() {
  const current = ++requestCounter
  loading.value = true
  loadError.value = ''
  try {
    const res = await listPictures({ page: page.value, limit: PAGE_SIZE, author: author.value })
    if (current !== requestCounter) return
    pictures.value = res.pictures
    total.value = res.total
  } catch (e) {
    if (current !== requestCounter) return
    pictures.value = []
    total.value = 0
    loadError.value = errorText(e, 'Failed to load drawings. Please try again.')
  } finally {
    if (current === requestCounter) loading.value = false
  }
}

// svaka promena query parametara (strana, autor) ponovo učitava listu
watch(() => route.query, load, { immediate: true })

function goToPage(p: number) {
  router.push({ query: { ...route.query, page: String(p) } })
}
function filterByAuthor(userId: string) {
  router.push({ query: { author: userId } }) // nova pretraga kreće od prve strane
}
function clearFilter() {
  router.push({ query: {} })
}

const isMine = (p: Picture) => auth.userId === p.author.user_id

// ---------- preimenovanje ----------
const editingId = ref<string | null>(null)
const editName = ref('')
const editError = ref('')
const renaming = ref(false)

function startRename(p: Picture) {
  editingId.value = p.picture_id
  editName.value = p.name
  editError.value = ''
}

async function saveRename(p: Picture) {
  const trimmed = editName.value.trim()
  if (!trimmed) {
    editError.value = 'Drawing name must not be empty.'
    return
  }
  if (trimmed.length > 40) {
    editError.value = 'Drawing name can be at most 40 characters long.'
    return
  }

  renaming.value = true
  try {
    await updatePicture(p.picture_id, { name: trimmed })
    p.name = trimmed
    editingId.value = null
    messageIsError.value = false
    message.value = 'Drawing renamed.'
  } catch (e) {
    messageIsError.value = true
    message.value = errorText(e, 'Failed to rename the drawing.')
  } finally {
    renaming.value = false
  }
}

// ---------- brisanje (sa potvrdom) ----------
const toDelete = ref<Picture | null>(null)
const deleting = ref(false)

async function confirmDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await deletePicture(toDelete.value.picture_id)
    toDelete.value = null
    messageIsError.value = false
    message.value = 'Drawing deleted.'
    // ako je obrisan poslednji crtež na strani, vrati se na prethodnu
    if (pictures.value.length === 1 && page.value > 1) goToPage(page.value - 1)
    else await load()
  } catch (e) {
    toDelete.value = null
    messageIsError.value = true
    message.value = errorText(e, 'Failed to delete the drawing.')
  } finally {
    deleting.value = false
  }
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
</script>

<template>
  <main class="gallery">
    <h1>{{ isMyGallery ? 'My Gallery' : 'Gallery' }}</h1>

    <p v-if="author" class="filter">
      <template v-if="isMyGallery">Showing only your drawings.</template>
      <template v-else>
        Showing drawings by <strong>{{ authorLabel }}</strong>.
      </template>
      <button class="link-btn" @click="clearFilter">Show all</button>
    </p>

    <p v-if="message" :class="messageIsError ? 'err' : 'ok'">{{ message }}</p>

    <p v-if="loading" class="status">Loading drawings…</p>
    <p v-else-if="loadError" class="status err">{{ loadError }}</p>
    <p v-else-if="pictures.length === 0" class="status">No drawings to show.</p>

    <div v-else class="grid">
      <article v-for="p in pictures" :key="p.picture_id" class="card">
        <!-- klik na crtež otvara Draw sa tim crtežom -->
        <RouterLink :to="{ name: 'draw-existing', params: { id: p.picture_id } }">
          <Thumbnail :data="p.picture_data" :px="140" />
        </RouterLink>

        <div v-if="editingId === p.picture_id" class="rename">
          <input v-model="editName" type="text" maxlength="40" @keyup.enter="saveRename(p)" />
          <small v-if="editError" class="err">{{ editError }}</small>
          <div class="row">
            <button class="mini primary" :disabled="renaming" @click="saveRename(p)">Save</button>
            <button class="mini" @click="editingId = null">Cancel</button>
          </div>
        </div>
        <RouterLink
          v-else
          class="name"
          :to="{ name: 'draw-existing', params: { id: p.picture_id } }"
        >
          {{ p.name }}
        </RouterLink>

        <!-- klik na autora filtrira galeriju po tom autoru -->
        <button class="author" @click="filterByAuthor(p.author.user_id)">
          {{ p.author.username }}
        </button>
        <span class="date">{{ formatDate(p.created_at) }}</span>

        <!-- rename i delete samo na svojim crtežima -->
        <div v-if="isMine(p) && editingId !== p.picture_id" class="row">
          <button class="mini" @click="startRename(p)">Rename</button>
          <button class="mini danger" @click="toDelete = p">Delete</button>
        </div>
      </article>
    </div>

    <div v-if="total > PAGE_SIZE" class="pager">
      <button class="mini" :disabled="page <= 1" @click="goToPage(page - 1)">‹ Previous</button>
      <span>Page {{ page }} of {{ totalPages }}</span>
      <button class="mini" :disabled="page >= totalPages" @click="goToPage(page + 1)">Next ›</button>
    </div>

    <ConfirmDialog
      v-if="toDelete"
      title="Delete drawing"
      :text="`Are you sure you want to delete “${toDelete.name}”? This cannot be undone.`"
      confirm-text="Delete"
      :busy="deleting"
      @confirm="confirmDelete"
      @cancel="toDelete = null"
    />
  </main>
</template>

<style scoped>
.gallery {
  padding: 1rem 2rem 3rem;
}
.status {
  padding: 1rem 0;
}
.filter {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: #b5b7bd;
}
.link-btn {
  padding: 0;
  border: none;
  background: none;
  color: #8ea1ff;
  font-size: inherit;
  cursor: pointer;
}
.link-btn:hover {
  text-decoration: underline;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 1rem;
}
.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
  padding: 0.8rem;
  background: #1e1f22;
  border-radius: 12px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
}
.name {
  color: #fff;
  font-weight: 600;
  text-decoration: none;
  word-break: break-word;
}
.name:hover {
  text-decoration: underline;
}
.author {
  padding: 0;
  border: none;
  background: none;
  color: #8ea1ff;
  font-size: 0.9rem;
  cursor: pointer;
}
.author:hover {
  text-decoration: underline;
}
.date {
  color: #80828a;
  font-size: 0.78rem;
}

.row {
  display: flex;
  gap: 0.4rem;
  margin-top: 0.2rem;
}
.rename {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  width: 100%;
}
.rename input {
  width: 100%;
  box-sizing: border-box;
  padding: 0.4rem 0.6rem;
  border: 1px solid #3a3c42;
  border-radius: 6px;
  background: #2b2d31;
  color: #e6e6e6;
  outline: none;
}
.rename input:focus {
  border-color: #5865f2;
}

.mini {
  padding: 0.3rem 0.7rem;
  border: none;
  border-radius: 6px;
  background: #4e5058;
  color: #fff;
  font-size: 0.8rem;
  cursor: pointer;
}
.mini:hover:not(:disabled) {
  background: #5d5f68;
}
.mini.primary {
  background: #5865f2;
}
.mini.primary:hover:not(:disabled) {
  background: #4752c4;
}
.mini.danger {
  background: #da373c;
}
.mini.danger:hover:not(:disabled) {
  background: #b82c30;
}
.mini:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  margin-top: 1.5rem;
}

.err {
  color: #ff7b7f;
}
.ok {
  color: #57f287;
}
</style>