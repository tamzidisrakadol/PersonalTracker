<script setup lang="ts">
import { computed } from 'vue'
import { useData } from '../stores/data'
import { useTimer } from '../stores/timer'

const d = useData()
const timer = useTimer()

const hrs = (h: number): string => (Math.round(h * 4) / 4).toString().replace(/\.0+$/, '') + 'h'
const teamName = (id: string) => d.teams.find((t) => t.id === id)?.name ?? '?'
const projName = (id: string) => d.projects.find((p) => p.id === id)?.name ?? '?'

const total = computed(() => d.planToday.rows.reduce((s, x) => s + x.alloc, 0))
const openCount = computed(() => d.tickets.filter((t) => t.status !== 'Done').length)

const clock = (ms: number): string => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const runningTitle = computed(() => {
  const t = d.tickets.find((x) => x.id === timer.runningFor)
  return t ? `${t.key ? t.key + ' ' : ''}${t.title}` : ''
})
</script>

<template>
  <div class="wrap">
    <header class="top">
      <div>
        <h2>{{ d.settings.workdays.includes(new Date().getDay()) ? 'Today’s plan' : 'Day off — next workday' }}</h2>
        <p class="mu">Hours each ticket needs to hit its deadline; spare time goes to higher priorities.</p>
      </div>
      <div class="cap" :class="{ over: d.planToday.short.length }">
        <b>{{ hrs(total) }}</b><span>of {{ hrs(d.planToday.cap) }} planned</span>
      </div>
    </header>

    <div v-if="timer.runningFor" class="timerbar">
      <span>⏱ {{ clock(timer.elapsedMs) }} — {{ runningTitle }}</span>
      <button @click="timer.stop()">Stop &amp; log</button>
    </div>

    <div class="stats">
      <div class="stat"><b>{{ openCount }}</b><span>Open tickets</span></div>
      <div class="stat"><b :class="{ red: d.atRisk.length }">{{ d.atRisk.length }}</b><span>At risk</span></div>
    </div>

    <div v-if="d.planToday.short.length" class="alert">
      Your deadlines need more than {{ hrs(d.planToday.cap) }} today.
      {{ d.planToday.short.length }} ticket{{ d.planToday.short.length > 1 ? 's are' : ' is' }} short of time.
    </div>

    <div v-if="!d.planToday.rows.length" class="empty">No open work with time left. Add a ticket or set estimates.</div>

    <div v-for="x in d.planToday.rows" :key="x.t.id" class="slot">
      <div class="hb"><b>{{ hrs(x.alloc) }}</b><span>today</span></div>
      <div class="body">
        <div class="tt"><span class="key">{{ x.t.key || '—' }}</span>{{ x.t.title }}</div>
        <div class="meta">
          <span class="pill">{{ x.t.pri }}</span>
          <span class="pill">{{ x.t.status }}</span>
          <span>{{ teamName(x.t.team) }} · {{ projName(x.t.project) }}</span>
          <span>{{ hrs(x.t.spent) }} spent · {{ hrs(x.r) }} left</span>
        </div>
      </div>
      <div class="acts">
        <button v-if="timer.runningFor === x.t.id" class="run" @click="timer.stop()">⏱ {{ clock(timer.elapsedMs) }} · Stop</button>
        <button v-else @click="timer.start(x.t.id)">Start</button>
        <button @click="d.logTime(x.t.id, 0.5)">+30m</button>
        <button @click="d.logTime(x.t.id, 1)">+1h</button>
        <button class="ok" @click="d.setStatus(x.t.id, 'Done')">Done</button>
      </div>
    </div>

    <template v-if="d.planToday.later.length">
      <h3>Not scheduled today</h3>
      <ul class="later">
        <li v-for="x in d.planToday.later" :key="x.t.id">
          <span class="key">{{ x.t.key || '—' }}</span>{{ x.t.title }} — {{ hrs(x.r) }} left
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.wrap { max-width: 880px; }
.top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: flex-start; margin-bottom: 16px; }
h2 { margin: 0; font-size: 20px; }
.mu { margin: 4px 0 0; color: var(--mu); font-size: 14px; }
.cap { text-align: right; }
.cap b { display: block; font-size: 24px; }
.cap span { color: var(--mu); font-size: 13px; }
.cap.over b { color: var(--da); }
.stats { display: flex; gap: 12px; margin-bottom: 16px; }
.stat { background: var(--sf2); border-radius: 12px; padding: 12px 16px; }
.stat b { display: block; font-size: 22px; }
.stat span { color: var(--mu); font-size: 13px; }
.red { color: var(--da); }
.alert { background: var(--da-s); color: var(--da); padding: 12px 14px; border-radius: 12px; margin-bottom: 14px; font-size: 14px; }
.empty { color: var(--mu); padding: 32px; text-align: center; border: 1px dashed var(--ln); border-radius: 12px; }
.slot { display: grid; grid-template-columns: 86px 1fr auto; gap: 16px; align-items: center; padding: 16px; border: 1px solid var(--ln); border-radius: 12px; background: var(--sf); margin-bottom: 10px; }
.hb { background: var(--pr-s); color: var(--pr-ink); border-radius: 10px; text-align: center; padding: 10px 4px; }
.hb b { display: block; font-size: 22px; }
.hb span { font-size: 12px; }
.tt { font-weight: 600; }
.key { font-size: 13px; font-weight: 600; color: var(--mu); background: var(--sf2); border-radius: 6px; padding: 1px 7px; margin-right: 6px; }
.meta { display: flex; flex-wrap: wrap; gap: 6px 12px; color: var(--mu); font-size: 14px; margin-top: 6px; }
.pill { font-size: 13px; font-weight: 600; padding: 2px 10px; border-radius: 99px; background: var(--ne-s); color: var(--ne); text-transform: capitalize; }
.acts { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
.acts button { min-height: 38px; padding: 0 12px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; }
.acts button.ok { background: var(--ok-s); color: var(--ok); border-color: transparent; }
.acts button.run { background: var(--pr-s); color: var(--pr-ink); border-color: transparent; font-variant-numeric: tabular-nums; }
.timerbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; background: var(--pr-s); color: var(--pr-ink); padding: 10px 14px; border-radius: 12px; margin-bottom: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
.timerbar button { min-height: 36px; padding: 0 14px; border: 0; border-radius: 10px; background: var(--pr); color: var(--on-pr); font: inherit; font-weight: 600; cursor: pointer; }
h3 { margin: 22px 0 8px; font-size: 16px; }
.later { margin: 0; padding: 0; list-style: none; }
.later li { padding: 8px 0; border-top: 1px solid var(--ln); font-size: 15px; }
@media (max-width: 640px) { .slot { grid-template-columns: 1fr; } .acts { justify-content: flex-start; } }
</style>
