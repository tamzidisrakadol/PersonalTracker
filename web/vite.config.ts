import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const isDemo = process.env.VITE_DEMO === '1'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the demo under /PersonalTracker/; the real app is same-origin.
  base: isDemo ? '/PersonalTracker/' : '/',
  plugins: [
    vue(),
    tailwindcss(),
    VitePWA({
      disable: isDemo, // demo is a throwaway static build; no service worker
      registerType: 'autoUpdate',
      manifest: {
        name: 'Work Tracker',
        short_name: 'Tracker',
        description: 'Personal ticket tracker — how many hours each ticket needs today.',
        theme_color: '#2d5bea',
        background_color: '#0e1014',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell precached. Last-loaded data served offline (read-only).
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/collections'),
            handler: 'NetworkFirst',
            options: { cacheName: 'pb-api', expiration: { maxEntries: 100, maxAgeSeconds: 604800 } },
          },
        ],
      },
    }),
  ],
})
