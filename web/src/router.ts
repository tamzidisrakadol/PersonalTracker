import { createRouter, createWebHashHistory } from 'vue-router'
import { pb } from './lib/pb'

// Hash history: PocketBase serves the built SPA from pb_public with no server-side
// route fallback needed. (Also matches the prototype, which routed on location.hash.)
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/today' },
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue') },
    { path: '/today', name: 'today', component: () => import('./views/TodayView.vue') },
    { path: '/tickets', name: 'tickets', component: () => import('./views/TicketsView.vue') },
    { path: '/overview', name: 'overview', component: () => import('./views/OverviewView.vue') },
    { path: '/history', name: 'history', component: () => import('./views/HistoryView.vue') },
    { path: '/summary', name: 'summary', component: () => import('./views/SummaryView.vue') },
    { path: '/setup', name: 'setup', component: () => import('./views/SetupView.vue') },
  ],
})

router.beforeEach((to) => {
  if (to.name !== 'login' && !pb.authStore.isValid) return { name: 'login' }
  if (to.name === 'login' && pb.authStore.isValid) return { name: 'today' }
})

export default router
