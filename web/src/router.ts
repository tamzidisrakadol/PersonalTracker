import { createRouter, createWebHistory } from 'vue-router'
import { pb } from './lib/pb'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/today' },
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue') },
    { path: '/today', name: 'today', component: () => import('./views/TodayView.vue') },
    // Tickets / Overview / Setup land here next.
  ],
})

router.beforeEach((to) => {
  if (to.name !== 'login' && !pb.authStore.isValid) return { name: 'login' }
  if (to.name === 'login' && pb.authStore.isValid) return { name: 'today' }
})

export default router
