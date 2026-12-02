<script setup lang="ts">
import { watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from './stores/auth'
import { useData } from './stores/data'

const auth = useAuth()
const data = useData()
const router = useRouter()

// Load + subscribe once logged in; reset on logout.
watch(
  () => auth.isLoggedIn,
  async (yes) => {
    if (yes) {
      await data.load()
      await data.subscribe()
    } else {
      data.reset()
    }
  },
  { immediate: true },
)

function logout() {
  auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <RouterView v-if="!auth.isLoggedIn" />
  <div v-else class="app">
    <aside class="side">
      <div class="brand">Work tracker</div>
      <nav>
        <RouterLink to="/today">Today</RouterLink>
        <RouterLink to="/tickets">Tickets</RouterLink>
        <RouterLink to="/overview">Overview</RouterLink>
        <RouterLink to="/history">History</RouterLink>
        <RouterLink to="/summary">Summary</RouterLink>
        <RouterLink to="/setup">Setup</RouterLink>
      </nav>
      <button class="out" @click="logout">Sign out</button>
    </aside>
    <main class="main">
      <RouterView v-if="data.loaded" />
      <p v-else class="mu">Loading…</p>
    </main>
  </div>
</template>

<style scoped>
.app { display: grid; grid-template-columns: 220px 1fr; min-height: 100vh; }
.side { background: var(--sf); border-right: 1px solid var(--ln); padding: 20px 14px; display: flex; flex-direction: column; gap: 10px; }
.brand { font-weight: 700; font-size: 17px; padding: 4px 8px 12px; }
nav { display: flex; flex-direction: column; gap: 4px; }
nav a { padding: 10px 12px; border-radius: 10px; color: var(--mu); text-decoration: none; font-weight: 500; }
nav a:hover { background: var(--sf2); color: var(--ink); }
nav a.router-link-active { background: var(--pr-s); color: var(--pr-ink); font-weight: 600; }
.out { margin-top: auto; min-height: 40px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; }
.main { padding: 28px clamp(16px, 3.5vw, 44px) 60px; }
.mu { color: var(--mu); }
@media (max-width: 860px) {
  .app { display: block; }
  .side { flex-direction: row; align-items: center; height: auto; border-right: 0; border-bottom: 1px solid var(--ln); }
  .out { margin-top: 0; margin-left: auto; }
  }
</style>
