<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useData, type TicketRec } from '../stores/data'
import type { Priority, Status } from '../planner/planner'

const props = defineProps<{ ticket: TicketRec | null }>()
const emit = defineEmits<{ close: [] }>()
const d = useData()

const PRIORITIES: Priority[] = ['critical', 'high', 'medium', 'low']
const STATUSES: Status[] = ['To do', 'In progress', 'In review', 'Blocked', 'Done']
const day = (s: string) => (s ? s.slice(0, 10) : '')

const isNew = !props.ticket
const f = reactive({
  id: props.ticket?.id ?? '',
  key: props.ticket?.key ?? '',
  title: props.ticket?.title ?? '',
  team_id: props.ticket?.team_id ?? d.teams[0]?.id ?? '',
  project_id: props.ticket?.project_id ?? '',
  priority: (props.ticket?.priority ?? 'medium') as Priority,
  status: (props.ticket?.status ?? 'To do') as Status,
  deadline: day(props.ticket?.deadline ?? ''),
  estimate_h: props.ticket?.estimate_h ?? 0,
  spent_h: props.ticket?.spent_h ?? 0,
  notes: props.ticket?.notes ?? '',
  done_at: day(props.ticket?.done_at ?? ''),
})
const error = ref('')
const busy = ref(false)
const newSub = ref('')
// For a ticket being created there is no id yet, so checklist items are buffered here
// and written once the ticket exists (see save()). Editing an existing ticket writes live.
const draft = ref<{ title: string; done: boolean }[]>([])

async function addSub() {
  const t = newSub.value.trim()
  if (!t) return
  if (isNew) draft.value.push({ title: t, done: false })
  else await d.addSubtask(f.id, t)
  newSub.value = ''
}

const teamProjects = computed(() => d.projects.filter((p) => p.team_id === f.team_id))

async function save() {
  if (!f.title.trim()) {
    error.value = 'Give the ticket a title.'
    return
  }
  busy.value = true
  try {
    const rec = await d.saveTicket({ ...f, title: f.title.trim(), key: f.key.trim() })
    if (isNew)
      await Promise.all(draft.value.map((item, i) => d.addSubtask(rec.id, item.title, item.done, i)))
    emit('close')
  } catch {
    error.value = 'Could not save. Try again.'
  } finally {
    busy.value = false
  }
}
async function remove() {
  if (!confirm(`Delete “${f.key ? f.key + ' ' : ''}${f.title}”? Its logged time goes with it.`)) return
  await d.deleteTicket(f.id)
  emit('close')
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <form class="box" @submit.prevent="save">
      <div class="hd">
        <h2>{{ isNew ? 'New ticket' : 'Edit ticket' }}</h2>
        <button type="button" class="x" @click="emit('close')" aria-label="Close">✕</button>
      </div>
      <label class="full">Title<input v-model="f.title" required placeholder="What needs doing?" /></label>
      <label>Key<input v-model="f.key" placeholder="e.g. BRD-120" /></label>
      <label>Priority<select v-model="f.priority"><option v-for="p in PRIORITIES" :key="p" :value="p">{{ p }}</option></select></label>
      <label>Team
        <select v-model="f.team_id">
          <option v-for="t in d.teams" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
      </label>
      <label>Project
        <select v-model="f.project_id">
          <option value="">—</option>
          <option v-for="p in teamProjects" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </label>
      <label>Status<select v-model="f.status"><option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option></select></label>
      <label>Deadline<input v-model="f.deadline" type="date" /></label>
      <label>Estimate (h)<input v-model.number="f.estimate_h" type="number" min="0" step="0.25" /></label>
      <label>Hours spent<input v-model.number="f.spent_h" type="number" min="0" step="0.25" /></label>
      <label class="full">Notes<textarea v-model="f.notes" /></label>

      <div class="full subs">
        <label>Checklist</label>
        <ul v-if="isNew">
          <li v-for="(item, i) in draft" :key="i">
            <input type="checkbox" v-model="item.done" />
            <span :class="{ sdone: item.done }">{{ item.title }}</span>
            <button type="button" class="x2" @click="draft.splice(i, 1)" aria-label="Remove item">✕</button>
          </li>
        </ul>
        <ul v-else>
          <li v-for="s in d.subtasksFor(f.id)" :key="s.id">
            <input type="checkbox" :checked="s.done" @change="d.toggleSubtask(s.id, !s.done)" />
            <span :class="{ sdone: s.done }">{{ s.title }}</span>
            <button type="button" class="x2" @click="d.removeSubtask(s.id)" aria-label="Delete item">✕</button>
          </li>
        </ul>
        <div class="addsub">
          <input v-model="newSub" placeholder="Add a checklist item" @keydown.enter.prevent="addSub" />
          <button type="button" @click="addSub">Add</button>
        </div>
      </div>

      <p v-if="error" class="full err">{{ error }}</p>
      <div class="full foot">
        <button v-if="!isNew" type="button" class="del" @click="remove">Delete</button>
        <span class="sp"></span>
        <button type="button" @click="emit('close')">Cancel</button>
        <button class="pri" type="submit" :disabled="busy">{{ isNew ? 'Add ticket' : 'Save' }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; background: rgb(8 12 20 / 0.55); display: grid; place-items: center; padding: 16px; z-index: 20; backdrop-filter: blur(2px); }
.box { background: var(--sf); border-radius: 18px; padding: 24px; width: min(640px, 100%); max-height: calc(100vh - 32px); overflow: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; box-shadow: 0 20px 60px rgb(0 0 0 / 0.3); }
.full { grid-column: 1 / -1; }
.hd { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: center; }
h2 { margin: 0; font-size: 20px; }
.x { border: 0; background: none; font-size: 18px; cursor: pointer; color: var(--mu); min-height: 32px; }
label { display: block; font-size: 14px; font-weight: 600; }
input, select, textarea { margin-top: 6px; width: 100%; min-height: 44px; padding: 9px 12px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 400; }
textarea { min-height: 80px; resize: vertical; }
.err { margin: 0; color: var(--da); font-size: 14px; }
.foot { display: flex; gap: 10px; align-items: center; padding-top: 10px; border-top: 1px solid var(--ln); }
.sp { flex: 1; }
.foot button { min-height: 44px; padding: 0 16px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; }
.foot .pri { background: var(--pr); color: var(--on-pr); border-color: var(--pr); }
.foot .del { color: var(--da); border-color: transparent; }
.subs ul { list-style: none; margin: 8px 0 0; padding: 0; }
.subs li { display: flex; align-items: center; gap: 10px; padding: 6px 0; }
.subs li input[type=checkbox] { width: 18px; min-height: 18px; margin: 0; flex: none; }
.subs li span { flex: 1; font-weight: 400; }
.subs li span.sdone { color: var(--mu); text-decoration: line-through; }
.subs .x2 { border: 0; background: none; color: var(--mu); cursor: pointer; font-size: 15px; min-height: 28px; padding: 0 4px; }
.addsub { display: flex; gap: 8px; margin-top: 8px; }
.addsub input { margin-top: 0; }
.addsub button { min-height: 44px; padding: 0 16px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; }
@media (max-width: 520px) { .box { grid-template-columns: 1fr; } }
</style>
