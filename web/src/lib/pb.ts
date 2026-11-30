import PocketBase from 'pocketbase'

// Dev: VITE_PB_URL points at the local PocketBase (see .env.development).
// Prod: PocketBase serves the built SPA, so same-origin.
export const pb = new PocketBase(import.meta.env.VITE_PB_URL || window.location.origin)

// Realtime + our own reloads cancel each other otherwise.
pb.autoCancellation(false)
