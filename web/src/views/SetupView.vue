<script setup lang="ts">
import { ref } from 'vue'
import { useData } from '../stores/data'

const d = useData()
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const importText = ref('')
const importMsg = ref('')
const importing = ref(false)

function setHpd(e: Event) {
  const v = Math.max(1, Number((e.target as HTMLInputElement).value) || 7)
  d.updateSettings({ hpd: v })
}
function toggleDay(i: number, checked: boolean) {
  const w = d.settings.workdays
  d.updateSettings({ workdays: checked ? [...w, i].sort() : w.filter((x) => x !== i) })
}

async function removeTeam(id: string, name: string) {
  if (!confirm(`Remove the team “${name}” and its projects?`)) return
  try {
    await d.removeTeam(id)
  } catch (e) {
    alert((e as Error).message)
  }
}
async function removeProject(id: string, name: string) {
  if (!confirm(`Remove the project “${name}”?`)) return
  try {
    await d.removeProject(id)
  } catch (e) {
    alert((e as Error).message)
  }
}

async function runImport() {
  importMsg.value = ''
  importing.value = true
  try {
    await d.importBackup(JSON.parse(importText.value))
    importText.value = ''
    importMsg.value = 'Imported. Your tickets are now on the server.'
  } catch (e) {
    importMsg.value = (e as Error).message || 'That does not look like a backup.'
  } finally {
    importing.value = false
  }
}
</script>

<template>
  <div>
    <h2>Setup</h2>

    <section class="card">
      <h3>Working time</h3>
      <p class="mu">Count only hours you really spend on tickets. Leave out meetings and breaks.</p>
      <label class="fh">Focus hours per workday
        <input type="number" min="1" max="16" step="0.5" :value="d.settings.hpd" @change="setHpd" />
      </label>
      <div class="days">
        <label v-for="(name, i) in DAYS" :key="i" :class="{ on: d.settings.workdays.includes(i) }">
          <input type="checkbox" :checked="d.settings.workdays.includes(i)" @change="toggleDay(i, ($event.target as HTMLInputElement).checked)" />
          {{ name }}
        </label>
      </div>
    </section>

    <div class="th">
      <h3>Teams and projects</h3>
      <button @click="d.addTeam()">+ Add team</button>
    </div>
    <div class="teams">
      <div v-for="tm in d.teams" :key="tm.id" class="card">
        <label>Team name<input :value="tm.name" @change="d.updateTeam(tm.id, { name: ($event.target as HTMLInputElement).value.trim() || 'Team' })" /></label>
        <label>Project manager<input :value="tm.pm_name" placeholder="Add PM name" @change="d.updateTeam(tm.id, { pm_name: ($event.target as HTMLInputElement).value.trim() })" /></label>
        <div class="lbl">Projects</div>
        <div v-for="p in d.projects.filter((p) => p.team_id === tm.id)" :key="p.id" class="prow">
          <input :value="p.name" @change="d.updateProject(p.id, { name: ($event.target as HTMLInputElement).value.trim() || 'Project' })" />
          <button class="icon" @click="removeProject(p.id, p.name)" aria-label="Remove project">🗑</button>
        </div>
        <div class="trow">
          <button @click="d.addProject(tm.id)">+ Add project</button>
          <button class="danger" @click="removeTeam(tm.id, tm.name)">Remove team</button>
        </div>
      </div>
    </div>

    <section class="card imp">
      <h3>Import from the prototype</h3>
      <p class="mu">Paste the JSON from the old tracker (Setup → Copy backup). Sample tickets are skipped.</p>
      <textarea v-model="importText" placeholder="Paste backup JSON here" />
      <div class="trow">
        <button class="pri" :disabled="importing || !importText.trim()" @click="runImport">{{ importing ? 'Importing…' : 'Import' }}</button>
        <span :class="importMsg.startsWith('Imported') ? 'ok' : 'err'">{{ importMsg }}</span>
      </div>
    </section>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 16px; font-size: 22px; }
h3 { margin: 0 0 4px; font-size: 16px; }
.mu { color: var(--mu); font-size: 14px; margin: 0 0 14px; }
.card { background: var(--sf); border: 1px solid var(--ln); border-radius: var(--r); padding: 20px; margin-bottom: 16px; }
label { display: block; font-size: 14px; font-weight: 600; }
input, textarea { margin-top: 6px; width: 100%; min-height: 44px; padding: 9px 12px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 400; }
.fh { max-width: 220px; }
textarea { min-height: 120px; resize: vertical; font-family: monospace; }
.days { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.days label { display: flex; align-items: center; gap: 8px; border: 1px solid var(--ln); border-radius: 10px; padding: 0 14px; min-height: 44px; font-weight: 500; cursor: pointer; }
.days label.on { background: var(--pr-s); border-color: var(--pr); color: var(--pr-ink); }
.days input { width: 18px; height: 18px; min-height: 0; margin: 0; }
.th { display: flex; justify-content: space-between; align-items: center; margin: 24px 0 12px; }
.teams { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
.lbl { font-size: 14px; font-weight: 600; margin-top: 16px; }
.prow { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
.prow input { margin-top: 0; }
.trow { display: flex; justify-content: space-between; gap: 10px; align-items: center; margin-top: 14px; flex-wrap: wrap; }
button { min-height: 40px; padding: 0 14px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; }
button.pri { background: var(--pr); color: var(--on-pr); border-color: var(--pr); }
button.pri:disabled { opacity: 0.6; cursor: default; }
button.danger { color: var(--da); border-color: transparent; }
button.icon { min-height: 40px; width: 42px; padding: 0; flex: none; }
.ok { color: var(--ok); font-size: 14px; }
.err { color: var(--da); font-size: 14px; }
</style>
