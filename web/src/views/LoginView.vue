<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../stores/auth'

const auth = useAuth()
const router = useRouter()
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  error.value = ''
  busy.value = true
  try {
    await auth.login(email.value, password.value)
    router.push({ name: 'today' })
  } catch {
    error.value = 'Wrong email or password.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login">
    <form class="card" @submit.prevent="submit">
      <h1>Work tracker</h1>
      <p class="mu">Sign in to continue.</p>
      <label>Email<input v-model="email" type="email" autocomplete="username" required /></label>
      <label>Password<input v-model="password" type="password" autocomplete="current-password" required /></label>
      <p v-if="error" class="err">{{ error }}</p>
      <button class="pri" type="submit" :disabled="busy">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
    </form>
  </div>
</template>

<style scoped>
.login {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 16px;
}
.card {
  background: var(--sf);
  border: 1px solid var(--ln);
  border-radius: var(--r);
  box-shadow: var(--sh);
  padding: 28px;
  width: min(380px, 100%);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
h1 {
  margin: 0;
  font-size: 24px;
}
.mu {
  margin: 0;
  color: var(--mu);
}
label {
  display: block;
  font-size: 14px;
  font-weight: 600;
}
input {
  margin-top: 6px;
  width: 100%;
  min-height: 44px;
  padding: 9px 12px;
  border: 1px solid var(--ln);
  border-radius: 10px;
  background: var(--sf);
  color: var(--ink);
  font: inherit;
}
.err {
  margin: 0;
  color: var(--da);
  font-size: 14px;
}
button.pri {
  min-height: 44px;
  border: 0;
  border-radius: 10px;
  background: var(--pr);
  color: var(--on-pr);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
button.pri:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
