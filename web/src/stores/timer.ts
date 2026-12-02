import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { hoursFromMs } from '../lib/duration'
import { useData } from './data'

// A single running timer, persisted so it survives reloads. Stopping logs the
// elapsed time to the ticket via the same path as the +30m / +1h buttons.
const KEY = 'wt-timer'

interface Running {
  ticketId: string
  at: number // epoch ms the timer started
}

function load(): Running | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Running) : null
  } catch {
    return null
  }
}

export const useTimer = defineStore('timer', () => {
  const running = ref<Running | null>(load())
  const now = ref(Date.now())
  setInterval(() => (now.value = Date.now()), 1000)

  const persist = () => {
    try {
      if (running.value) localStorage.setItem(KEY, JSON.stringify(running.value))
      else localStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
  }

  const runningFor = computed(() => running.value?.ticketId ?? null)
  const elapsedMs = computed(() => (running.value ? Math.max(0, now.value - running.value.at) : 0))

  async function start(ticketId: string) {
    if (running.value) await stop() // one timer at a time
    running.value = { ticketId, at: Date.now() }
    persist()
  }

  // Stop and log the elapsed time. Over 8h it likely ran unattended, so confirm
  // before logging a large block (the user can still log it or discard it).
  async function stop() {
    const r = running.value
    running.value = null
    persist()
    if (!r) return
    const hours = hoursFromMs(Date.now() - r.at)
    if (hours < 0.25) return
    if (hours > 8 && !confirm(`Log ${hours}h? The timer may have been left running.`)) return
    await useData().logTime(r.ticketId, hours)
  }

  function cancel() {
    running.value = null
    persist()
  }

  return { running, runningFor, elapsedMs, start, stop, cancel }
})
