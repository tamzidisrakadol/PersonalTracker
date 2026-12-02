import PocketBase from 'pocketbase'
import { DEMO, makeDemoPb } from './demo'

function realPb() {
  // Dev: VITE_PB_URL points at the local PocketBase (see .env.development).
  // Prod: PocketBase serves the built SPA, so same-origin.
  const p = new PocketBase(import.meta.env.VITE_PB_URL || window.location.origin)
  p.autoCancellation(false) // realtime + our own reloads cancel each other otherwise
  return p
}

// Demo build (GitHub Pages): no backend/login — a mock PB over in-memory sample data.
export const pb: PocketBase = (DEMO ? (makeDemoPb() as unknown as PocketBase) : realPb())
