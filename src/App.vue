<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ApiError, createReceiptJob, getJob, listStructures, searchArchive, searchReceipts, type ArchiveEntry, type Job, type SearchHit, type Structure } from './api'
import { contractDateWindow, validateDateRange } from './date-validation'

const dateWindow = contractDateWindow()
const structures = ref<Structure[]>([])
const selectedStructureId = ref('')
const structuresLoading = ref(false)
const structuresError = ref('')

const fromDate = ref(dateWindow.earliest)
const toDate = ref(dateWindow.latest)
const dateErrors = computed(() => validateDateRange(fromDate.value, toDate.value))
const selectedStructure = computed(() => structures.value.find(({ id }) => id === selectedStructureId.value))

const job = ref<Job | null>(null)
const jobLoading = ref(false)
const jobError = ref('')

const protocol = ref('')
const archiveEntries = ref<ArchiveEntry[]>([])
const archiveSearched = ref(false)
const archiveLoading = ref(false)
const archiveError = ref('')

const contentQuery = ref('')
const contentHits = ref<SearchHit[]>([])
const contentSearched = ref(false)
const contentLoading = ref(false)
const contentNotice = ref('')
const contentError = ref('')

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'The local backend could not be reached. Check the service and retry.'
}

async function loadStructures() {
  structuresLoading.value = true
  structuresError.value = ''
  try {
    structures.value = (await listStructures()).data
    if (!selectedStructureId.value && structures.value[0]) selectedStructureId.value = structures.value[0].id
  } catch (error) {
    structuresError.value = errorMessage(error)
  } finally {
    structuresLoading.value = false
  }
}

async function launchJob() {
  if (!selectedStructureId.value || dateErrors.value.length) return
  jobLoading.value = true
  jobError.value = ''
  try {
    job.value = await createReceiptJob(selectedStructureId.value, fromDate.value, toDate.value)
  } catch (error) {
    jobError.value = errorMessage(error)
  } finally {
    jobLoading.value = false
  }
}

async function refreshJob() {
  if (!job.value) return
  jobLoading.value = true
  jobError.value = ''
  try {
    job.value = await getJob(job.value.id)
  } catch (error) {
    jobError.value = errorMessage(error)
  } finally {
    jobLoading.value = false
  }
}

async function search() {
  archiveSearched.value = true
  archiveError.value = ''
  archiveEntries.value = []
  if (!selectedStructureId.value || dateErrors.value.length) return
  archiveLoading.value = true
  try {
    archiveEntries.value = (await searchArchive(selectedStructureId.value, fromDate.value, toDate.value, protocol.value)).data
  } catch (error) {
    archiveError.value = errorMessage(error)
  } finally {
    archiveLoading.value = false
  }
}

async function searchContent() {
  if (!selectedStructureId.value || !contentQuery.value.trim()) return
  contentSearched.value = true
  contentLoading.value = true
  contentNotice.value = ''
  contentError.value = ''
  contentHits.value = []
  try {
    contentHits.value = (await searchReceipts(selectedStructureId.value, contentQuery.value)).data
    if (!contentHits.value.length) contentNotice.value = 'No archived receipt matches that text.'
  } catch (error) {
    // The route is optional: a disabled feature is a state, not a failure.
    if (error instanceof ApiError && error.code === 'search_disabled') {
      contentNotice.value = 'Content search is not enabled for this structure.'
    } else if (error instanceof ApiError && error.code === 'index_unavailable') {
      contentNotice.value = 'The content index for this structure has not been built yet.'
    } else {
      contentError.value = errorMessage(error)
    }
  } finally {
    contentLoading.value = false
  }
}

function statusLabel(state: Job['state']): string {
  return state.replace('_', ' ')
}

onMounted(loadStructures)
</script>

<template>
  <main class="shell">
    <header class="page-header">
      <div>
        <p class="eyebrow">Local archive</p>
        <h1>Alloggiati Archive</h1>
        <p class="intro">Retrieve and preserve receipt metadata for an authorized structure.</p>
      </div>
      <p class="privacy-note">Portal credentials and session tokens stay in the backend.</p>
    </header>

    <section class="panel" aria-labelledby="structures-title">
      <div class="panel-heading">
        <div>
          <p class="eyebrow">1. Choose a source</p>
          <h2 id="structures-title">Structures</h2>
        </div>
        <button type="button" class="secondary" :disabled="structuresLoading" @click="loadStructures">
          {{ structuresLoading ? 'Loading…' : 'Retry' }}
        </button>
      </div>
      <p v-if="structuresLoading" role="status" class="state">Loading structures…</p>
      <div v-else-if="structuresError" class="state error" role="alert">
        <p>{{ structuresError }}</p>
        <button type="button" class="secondary" @click="loadStructures">Retry loading structures</button>
      </div>
      <p v-else-if="!structures.length" class="state">No structures are available.</p>
      <div v-else class="structure-list">
        <label v-for="structure in structures" :key="structure.id" class="structure-option">
          <input v-model="selectedStructureId" type="radio" name="structure" :value="structure.id" />
          <span>
            <strong>{{ structure.display_name }}</strong>
            <small>{{ structure.apartment_ids.length }} apartment{{ structure.apartment_ids.length === 1 ? '' : 's' }} available</small>
          </span>
        </label>
      </div>
      <div v-if="selectedStructure" class="apartment-list">
        <h3>Available apartments</h3>
        <ul>
          <li v-for="apartment in selectedStructure.apartment_ids" :key="apartment">{{ apartment }}</li>
        </ul>
      </div>
    </section>

    <section class="panel" aria-labelledby="job-title">
      <div class="panel-heading">
        <div>
          <p class="eyebrow">2. Retrieve receipts</p>
          <h2 id="job-title">Receipt job</h2>
        </div>
      </div>
      <form class="date-form" @submit.prevent="launchJob">
        <div class="field">
          <label for="job-from">From</label>
          <input id="job-from" v-model="fromDate" type="date" :min="dateWindow.earliest" :max="dateWindow.latest" required />
        </div>
        <div class="field">
          <label for="job-to">To</label>
          <input id="job-to" v-model="toDate" type="date" :min="dateWindow.earliest" :max="dateWindow.latest" required />
        </div>
        <button type="submit" :disabled="jobLoading || !selectedStructure || dateErrors.length > 0">
          {{ jobLoading ? 'Starting…' : 'Start retrieval' }}
        </button>
      </form>
      <ul v-if="dateErrors.length" class="validation-errors" role="alert">
        <li v-for="error in dateErrors" :key="error">{{ error }}</li>
      </ul>
      <p class="hint">The service allows the previous 30 complete days only. Today is excluded.</p>

      <div class="job-status" aria-live="polite">
        <p v-if="jobLoading" role="status" class="state">Loading job status…</p>
        <div v-else-if="jobError" class="state error" role="alert">
          <p>{{ jobError }}</p>
          <button v-if="job" type="button" class="secondary" @click="refreshJob">Retry job status</button>
          <button v-else type="button" class="secondary" @click="launchJob">Retry starting job</button>
        </div>
        <p v-else-if="!job" class="state">No job launched yet.</p>
        <div v-else class="job-card">
          <div>
            <span class="label">Status</span>
            <strong class="status" :data-state="job.state">{{ statusLabel(job.state) }}</strong>
          </div>
          <div>
            <span class="label">Range</span>
            <span>{{ job.from }} → {{ job.to }}</span>
          </div>
          <button type="button" class="secondary" @click="refreshJob">Refresh status</button>
          <p v-if="job.last_error_code" class="error">Error code: {{ job.last_error_code }}</p>
        </div>
      </div>
    </section>

    <section class="panel" aria-labelledby="archive-title">
      <div class="panel-heading">
        <div>
          <p class="eyebrow">3. Inspect preserved files</p>
          <h2 id="archive-title">Archive search</h2>
        </div>
      </div>
      <form class="search-form" @submit.prevent="search">
        <div class="field protocol-field">
          <label for="protocol">Protocol (optional)</label>
          <input id="protocol" v-model="protocol" type="search" maxlength="64" placeholder="Filter by protocol" />
        </div>
        <button type="submit" :disabled="archiveLoading || !selectedStructure || dateErrors.length > 0">
          {{ archiveLoading ? 'Searching…' : 'Search archive' }}
        </button>
      </form>
      <div class="archive-results" aria-live="polite">
        <p v-if="archiveLoading" role="status" class="state">Loading archive entries…</p>
        <div v-else-if="archiveError" class="state error" role="alert">
          <p>{{ archiveError }}</p>
          <button type="button" class="secondary" @click="search">Retry archive search</button>
        </div>
        <p v-else-if="!archiveSearched" class="state">Search to view verified receipts.</p>
        <p v-else-if="!archiveEntries.length" class="state">No verified receipts match this search.</p>
        <div v-else class="table-wrap">
          <table>
            <caption class="sr-only">Verified archive entries</caption>
            <thead><tr><th scope="col">Receipt date</th><th scope="col">Protocol</th><th scope="col">SHA-256</th><th scope="col">Verification</th></tr></thead>
            <tbody>
              <tr v-for="entry in archiveEntries" :key="`${entry.receipt_date}-${entry.protocol}-${entry.sha256}`">
                <td>{{ entry.receipt_date }}</td>
                <td>{{ entry.protocol || '—' }}</td>
                <td><code>{{ entry.sha256 }}</code></td>
                <td>{{ entry.verification_status }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="panel" aria-labelledby="content-title">
      <div class="panel-heading">
        <div>
          <p class="eyebrow">4. Search inside receipts</p>
          <h2 id="content-title">Content search</h2>
        </div>
      </div>
      <form class="search-form" @submit.prevent="searchContent">
        <div class="field protocol-field">
          <label for="content-query">Text to find</label>
          <input id="content-query" v-model="contentQuery" type="search" maxlength="300" placeholder="Guest name, document, protocol" />
        </div>
        <button type="submit" :disabled="contentLoading || !selectedStructure || !contentQuery.trim()">
          {{ contentLoading ? 'Searching…' : 'Search content' }}
        </button>
      </form>
      <p class="hint">Optional local index. It is off unless enabled for this structure.</p>
      <div class="archive-results" aria-live="polite">
        <p v-if="contentLoading" role="status" class="state">Searching archived text…</p>
        <div v-else-if="contentError" class="state error" role="alert">
          <p>{{ contentError }}</p>
          <button type="button" class="secondary" @click="searchContent">Retry content search</button>
        </div>
        <p v-else-if="contentNotice" class="state">{{ contentNotice }}</p>
        <p v-else-if="!contentSearched" class="state">Enter some text to search the archived receipts.</p>
        <div v-else class="table-wrap">
          <table>
            <caption class="sr-only">Receipt text matches</caption>
            <thead><tr><th scope="col">Receipt date</th><th scope="col">Score</th><th scope="col">Match</th><th scope="col">SHA-256</th></tr></thead>
            <tbody>
              <tr v-for="hit in contentHits" :key="`${hit.sha256}-${hit.chunk}`">
                <td>{{ hit.receipt_date }}</td>
                <td>{{ hit.score.toFixed(3) }}</td>
                <td>{{ hit.text.slice(0, 240) }}{{ hit.text.length > 240 ? '…' : '' }}</td>
                <td><code>{{ hit.sha256.slice(0, 16) }}…</code></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="panel secondary-panel" aria-labelledby="preservation-title">
      <p class="eyebrow">5. Preservation</p>
      <h2 id="preservation-title">Export and backup</h2>
      <p>These controls will be enabled when the backend exposes the corresponding contract endpoints.</p>
      <div class="placeholder-actions">
        <button type="button" class="secondary" disabled aria-describedby="preservation-title">Export ZIP (unavailable)</button>
        <button type="button" class="secondary" disabled aria-describedby="preservation-title">Check backup (unavailable)</button>
      </div>
    </section>
  </main>
</template>

<style>
:root { color: #17212b; background: #f3f6f8; font-family: Inter, ui-sans-serif, system-ui, sans-serif; line-height: 1.5; font-synthesis: none; }
* { box-sizing: border-box; }
body { margin: 0; }
button, input { font: inherit; }
button { border: 0; border-radius: .5rem; background: #176b87; color: white; cursor: pointer; font-weight: 700; padding: .7rem 1rem; }
button:hover:not(:disabled) { background: #12566d; }
button:focus-visible, input:focus-visible { outline: 3px solid #f2ad3d; outline-offset: 2px; }
button:disabled { cursor: not-allowed; opacity: .55; }
.shell { margin: 0 auto; max-width: 960px; padding: 2rem 1rem 4rem; }
.page-header { align-items: flex-start; display: flex; gap: 2rem; justify-content: space-between; margin-bottom: 1.5rem; }
h1, h2, h3, p { margin-top: 0; }
h1 { font-size: clamp(2rem, 5vw, 3.2rem); letter-spacing: -.04em; margin-bottom: .35rem; }
h2 { font-size: 1.35rem; margin-bottom: 0; }
h3 { font-size: .9rem; margin-bottom: .35rem; }
.intro { color: #52616b; margin-bottom: 0; }
.eyebrow { color: #176b87; font-size: .74rem; font-weight: 800; letter-spacing: .1em; margin-bottom: .35rem; text-transform: uppercase; }
.privacy-note { background: #e2f1f1; border-radius: .5rem; color: #245c62; font-size: .85rem; max-width: 260px; padding: .7rem; }
.panel { background: white; border: 1px solid #dce5e9; border-radius: .8rem; box-shadow: 0 2px 8px #18323b0d; margin-top: 1rem; padding: 1.25rem; }
.panel-heading { align-items: flex-start; display: flex; justify-content: space-between; margin-bottom: 1rem; }
.secondary { background: transparent; border: 1px solid #9db1ba; color: #24515e; padding: .55rem .8rem; }
.secondary:hover:not(:disabled) { background: #eef5f6; }
.structure-list { display: grid; gap: .6rem; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); }
.structure-option { align-items: flex-start; border: 1px solid #d4e0e4; border-radius: .55rem; cursor: pointer; display: flex; gap: .65rem; padding: .8rem; }
.structure-option:has(input:checked) { border-color: #176b87; box-shadow: 0 0 0 2px #176b8722; }
.structure-option input { margin-top: .25rem; }
.structure-option span { display: grid; gap: .15rem; }
.structure-option small, .hint, .state, .secondary-panel p { color: #63757e; }
.apartment-list { border-top: 1px solid #e8eef0; margin-top: 1rem; padding-top: 1rem; }
.apartment-list ul { display: flex; flex-wrap: wrap; gap: .4rem; list-style: none; margin: 0; padding: 0; }
.apartment-list li { background: #eef5f6; border-radius: 1rem; font-size: .85rem; padding: .25rem .65rem; }
.date-form, .search-form { align-items: end; display: flex; flex-wrap: wrap; gap: .8rem; }
.field { display: grid; gap: .25rem; min-width: 180px; }
.field label { font-size: .85rem; font-weight: 700; }
.field input { border: 1px solid #aebfc6; border-radius: .45rem; color: inherit; min-height: 2.7rem; padding: .5rem .65rem; }
.protocol-field { flex: 1; }
.validation-errors { color: #9c2c2c; margin: .8rem 0 0; padding-left: 1.2rem; }
.hint { font-size: .84rem; margin: .8rem 0 0; }
.state { margin-bottom: 0; padding: .8rem 0; }
.error { color: #9c2c2c; }
.state.error p { margin-bottom: .7rem; }
.job-status, .archive-results { border-top: 1px solid #e8eef0; margin-top: 1.1rem; padding-top: .9rem; }
.job-card { align-items: center; display: flex; flex-wrap: wrap; gap: 1.3rem; }
.job-card > div { display: grid; gap: .15rem; }
.label { color: #63757e; font-size: .75rem; text-transform: uppercase; }
.status { text-transform: capitalize; }
.status[data-state="succeeded"] { color: #197044; }
.status[data-state="permanent_failure"] { color: #9c2c2c; }
.table-wrap { overflow-x: auto; }
table { border-collapse: collapse; min-width: 680px; width: 100%; }
th, td { border-bottom: 1px solid #e3eaed; padding: .7rem .5rem; text-align: left; }
th { font-size: .78rem; text-transform: uppercase; }
code { font-size: .75rem; word-break: break-all; }
.placeholder-actions { display: flex; flex-wrap: wrap; gap: .7rem; }
.sr-only { height: 1px; margin: -1px; overflow: hidden; position: absolute; width: 1px; clip: rect(0, 0, 0, 0); }
@media (max-width: 600px) { .page-header { display: block; } .privacy-note { margin-top: 1rem; max-width: none; } .date-form > *, .search-form > * { width: 100%; } }
</style>
