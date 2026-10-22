import { ref } from 'vue'

// Global in-memory unlock state for ComptabiliteView.
// Resets to false upon page refresh (F5) or when navigating away from /comptabilite.
const isUnlocked = ref(false)

export function useComptabiliteLock() {
  const lock = () => {
    isUnlocked.value = false
  }

  const unlock = () => {
    isUnlocked.value = true
  }

  return {
    isUnlocked,
    lock,
    unlock
  }
}
