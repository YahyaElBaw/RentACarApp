<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { Download, RefreshCw, X, CheckCircle2 } from 'lucide-vue-next'

const status = ref<'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'up-to-date' | 'error'>('idle')
const version = ref<string>('')
const percent = ref<number>(0)
const dismissed = ref(false)
let unsubscribe: (() => void) | null = null

onMounted(() => {
  const api = (window as any).electronAPI
  if (!api?.onUpdateStatus) return

  unsubscribe = api.onUpdateStatus((payload: any) => {
    if (!payload?.status) return
    status.value = payload.status
    if (payload.version) version.value = payload.version
    if (typeof payload.percent === 'number') percent.value = payload.percent
    if (payload.status === 'available' || payload.status === 'downloading' || payload.status === 'downloaded') {
      dismissed.value = false
    }
  })
})

onUnmounted(() => {
  if (unsubscribe) unsubscribe()
})

const installNow = () => {
  ;(window as any).electronAPI?.quitAndInstallUpdate?.()
}
</script>

<template>
  <div
    v-if="!dismissed && (status === 'downloading' || status === 'downloaded' || status === 'available')"
    class="fixed bottom-5 right-5 z-[120] max-w-sm w-full bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700/80 p-4 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300"
  >
    <div class="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center shrink-0 mt-0.5">
      <CheckCircle2 v-if="status === 'downloaded'" class="w-5 h-5 text-emerald-400" />
      <Download v-else class="w-5 h-5 text-indigo-400 animate-bounce" />
    </div>

    <div class="flex-1 min-w-0">
      <p class="text-xs font-black uppercase tracking-wider text-slate-100">
        <template v-if="status === 'downloaded'">
          Mise à jour v{{ version }} prête !
        </template>
        <template v-else-if="status === 'downloading'">
          Téléchargement v{{ version }} ({{ percent }}%)
        </template>
        <template v-else>
          Nouvelle version v{{ version }} disponible
        </template>
      </p>

      <div v-if="status === 'downloading'" class="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden mt-2">
        <div class="h-full bg-indigo-500 transition-all duration-300" :style="{ width: `${percent}%` }"></div>
      </div>

      <p v-else-if="status === 'downloaded'" class="text-[11px] text-slate-300 mt-1 leading-snug">
        Redémarrez l'application pour installer la dernière version automatiquement.
      </p>

      <div v-if="status === 'downloaded'" class="mt-3 flex items-center gap-2">
        <button
          type="button"
          @click="installNow"
          class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          Redémarrer &amp; Installer
        </button>
        <button
          type="button"
          @click="dismissed = true"
          class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold transition-all cursor-pointer"
        >
          Plus tard
        </button>
      </div>
    </div>

    <button
      type="button"
      @click="dismissed = true"
      class="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
      title="Fermer"
    >
      <X class="w-4 h-4" />
    </button>
  </div>
</template>
