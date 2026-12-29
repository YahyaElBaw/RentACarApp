<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Car, Minus, Square, Copy, X, RefreshCw, Download, Check, ArrowLeft } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const isMaximized = ref(true)
let cleanup: (() => void) | null = null
let cleanupUpdate: (() => void) | null = null

const electron = (window as any).electronAPI
const isElectron = !!electron

declare const __APP_VERSION__: string
const appVersion = ref(typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '3.5.4')
const updateState = ref<'idle' | 'checking' | 'downloading' | 'downloaded' | 'up-to-date' | 'error'>('idle')
const updatePercent = ref(0)
const updateVersion = ref('')
const updateErrorMsg = ref('')

const pageLabels: Record<string, string> = {
  dashboard: 'Tableau de bord',
  availability: 'Disponibilité',
  cars: 'Voitures',
  'car-detail': 'Fiche Véhicule',
  clients: 'Clients',
  'client-detail': 'Dossier Client',
  contrats: 'Contrats',
  'contrat-detail': 'Dossier Contrat',
  'contrat-new': 'Nouveau Contrat',
  reservations: 'Réservations',
  transfers: 'Transferts & Excursions',
  depenses: 'Dépenses',
  accounting: 'Comptabilité',
  settings: 'Paramètres',
  users: 'Personnel',
  agences: 'Agences',
  'agence-detail': 'Dossier Agence',
  logs: 'Logs',
  login: 'RentACar'
}

const pageTitle = computed(() => {
  if (route.name === 'agence-detail') {
    return 'Dossier Agence'
  }
  return pageLabels[String(route.name)] || 'RentACar'
})

const minimize = () => electron?.windowMinimize()
const toggleMaximize = () => electron?.windowToggleMaximize()
const closeWindow = () => electron?.windowClose()

const handleCheckUpdate = async () => {
  if (!electron) return
  if (updateState.value === 'downloaded') {
    electron.quitAndInstallUpdate?.()
    return
  }
  updateState.value = 'checking'
  try {
    const res = await electron.checkForUpdates?.()
    if (res?.status === 'dev-mode') {
      updateState.value = 'up-to-date'
      setTimeout(() => { if (updateState.value === 'up-to-date') updateState.value = 'idle' }, 3000)
    } else if (res?.status === 'error') {
      updateState.value = 'error'
      setTimeout(() => { if (updateState.value === 'error') updateState.value = 'idle' }, 3500)
    }
  } catch {
    updateState.value = 'error'
    setTimeout(() => { if (updateState.value === 'error') updateState.value = 'idle' }, 3500)
  }
}

onMounted(() => {
  if (!electron) return
  electron.getAppVersion?.().then((v: string) => { if (v) appVersion.value = v })
  electron.isMaximized?.().then((v: boolean) => (isMaximized.value = v))
  const handler = (v: boolean) => (isMaximized.value = v)
  electron.onMaximizeChange?.(handler)
  cleanup = () => {
    void handler
  }
  cleanupUpdate = electron.onUpdateStatus?.((payload: any) => {
    if (!payload?.status) return
    if (payload.version) updateVersion.value = payload.version
    if (typeof payload.percent === 'number') updatePercent.value = payload.percent
    if (payload.status === 'checking') updateState.value = 'checking'
    else if (payload.status === 'available' || payload.status === 'downloading') updateState.value = 'downloading'
    else if (payload.status === 'downloaded') updateState.value = 'downloaded'
    else if (payload.status === 'up-to-date') {
      updateState.value = 'up-to-date'
      setTimeout(() => { if (updateState.value === 'up-to-date') updateState.value = 'idle' }, 3000)
    } else if (payload.status === 'error') {
      updateState.value = 'error'
      updateErrorMsg.value = payload.message || 'Erreur inconnue'
      setTimeout(() => { if (updateState.value === 'error') updateState.value = 'idle' }, 5000)
    }
  }) || null
})
onUnmounted(() => {
  cleanup?.()
  cleanupUpdate?.()
})
</script>

<template>
  <div
    v-if="isElectron"
    class="fixed top-0 left-0 right-0 h-[38px] z-[80] bg-white/90 backdrop-blur-md border-b border-slate-200/80 flex items-center select-none"
    style="-webkit-app-region: drag"
    @dblclick="toggleMaximize"
  >
    <!-- Left: Logo + Back Arrow -->
    <div class="flex items-center gap-2 pl-3">
      <button
        v-if="route.path !== '/'"
        type="button"
        @click="router.back()"
        style="-webkit-app-region: no-drag"
        class="w-6 h-6 rounded-lg bg-slate-100 hover:bg-indigo-600 text-slate-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer mr-1"
        title="Retour"
      >
        <ArrowLeft class="w-3.5 h-3.5" />
      </button>
      <div class="w-6 h-6 bg-indigo-600 rounded-lg flex items-center justify-center shadow-sm shadow-indigo-600/30">
        <Car class="text-white w-3.5 h-3.5" />
      </div>
      <span class="text-[13px] font-black tracking-tighter text-slate-900 leading-none pt-px">
        Rent<span class="text-indigo-600">A</span>Car
      </span>
    </div>

    <!-- Center: Current page -->
    <div class="absolute left-1/2 -translate-x-1/2 pointer-events-none">
      <span class="text-[9px] font-black uppercase tracking-[0.25em] text-slate-400 whitespace-nowrap">{{ pageTitle }}</span>
    </div>

    <!-- Right: Update button + Window controls -->
    <div class="ml-auto flex items-stretch h-full" style="-webkit-app-region: no-drag">
      <div class="flex items-center pr-2">
        <button
          type="button"
          @click="handleCheckUpdate"
          :disabled="updateState === 'checking' || updateState === 'downloading'"
          :title="updateState === 'error' && updateErrorMsg ? updateErrorMsg : `Version actuelle v${appVersion} — Cliquer pour vérifier les mises à jour`"
          :class="[
            'h-6 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer border',
            updateState === 'downloaded'
              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500 animate-pulse'
              : updateState === 'up-to-date'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : updateState === 'error'
                  ? 'bg-rose-50 text-rose-600 border-rose-200'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
          ]"
        >
          <Download v-if="updateState === 'downloaded'" class="w-3 h-3" />
          <Check v-else-if="updateState === 'up-to-date'" class="w-3 h-3" />
          <RefreshCw v-else :class="['w-3 h-3', (updateState === 'checking' || updateState === 'downloading') ? 'animate-spin' : '']" />
          <span v-if="updateState === 'checking'">Vérif...</span>
          <span v-else-if="updateState === 'downloading'">MAJ {{ updatePercent }}%</span>
          <span v-else-if="updateState === 'downloaded'">Installer v{{ updateVersion }}</span>
          <span v-else-if="updateState === 'up-to-date'">À jour (v{{ appVersion }})</span>
          <span v-else-if="updateState === 'error'">Réessayer MAJ</span>
          <span v-else>v{{ appVersion }} • MAJ</span>
        </button>
      </div>
      <button @click="minimize" title="Réduire"
        class="w-12 h-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors">
        <Minus class="w-4 h-4" />
      </button>
      <button @click="toggleMaximize" :title="isMaximized ? 'Restaurer' : 'Agrandir'"
        class="w-12 h-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors">
        <component :is="isMaximized ? Copy : Square" class="w-3.5 h-3.5" />
      </button>
      <button @click="closeWindow" title="Fermer"
        class="w-12 h-full flex items-center justify-center text-slate-400 hover:bg-rose-500 hover:text-white transition-colors">
        <X class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>
