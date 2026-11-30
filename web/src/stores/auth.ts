import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { pb } from '../lib/pb'

export const useAuth = defineStore('auth', () => {
  const user = ref(pb.authStore.record)
  pb.authStore.onChange(() => {
    user.value = pb.authStore.record
  })

  // Tie to the reactive `user` ref (updated by onChange) so it reacts to login/logout.
  const isLoggedIn = computed(() => !!user.value && pb.authStore.isValid)

  async function login(email: string, password: string) {
    await pb.collection('users').authWithPassword(email, password)
  }
  function logout() {
    pb.authStore.clear()
  }

  return { user, isLoggedIn, login, logout }
})
