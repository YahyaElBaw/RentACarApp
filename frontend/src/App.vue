<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useSocketStore } from '@/stores/socket'
import {
  LayoutDashboard, Car, Navigation, FileText, Users, Calendar, Wallet,
  LogOut, ShieldCheck, X, Calculator, Bell, AlertCircle, CheckCircle2,
  RefreshCcw, Search, Settings, WifiOff, ScrollText, Radio, Building2,
  Eye as EyeIcon, EyeOff as EyeOffIcon, Monitor, Smartphone,
  CheckSquare, Square, Trash2, Filter, RotateCcw,
  Wrench, Gauge, Clock, ArrowLeft, ArrowRight, AlertTriangle, Sparkles,
  Droplets, Check, Download, RefreshCw, Menu, PanelLeftClose, PanelLeftOpen,
  ChevronRight
} from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge/index'
import { Drawer } from '@/components/ui/drawer'
import { EmptyState } from '@/components/ui/empty-state'
import TitleBar from '@/components/TitleBar.vue'
import UpdateBanner from '@/components/UpdateBanner.vue'
import Toast from 'primevue/toast'
import { PasswordConfirmDialog } from '@/components/ui/password-dialog'
import { dashboardApi, vidangeApi, visiteApi, settingApi, userApi, carApi, depenseApi } from '@/api'
import { useDataCacheStore } from '@/stores/dataCache'
import { onMounted, onUnmounted, reactive } from 'vue'
import { useToast } from 'primevue/usetoast'
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription 
} from '@/components/ui/dialog'
import { useCalculatorStore } from '@/stores/calculator'
import AppCalculatorDrawer from '@/components/AppCalculatorDrawer.vue'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2 as LoaderIcon } from 'lucide-vue-next'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const socketStore = useSocketStore()
const calculatorStore = useCalculatorStore()
const toast = useToast()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const user = computed(() => authStore.user)
const isMobileMenuOpen = ref(false)
const isSidebarCollapsed = ref(localStorage.getItem('sidebar_collapsed') === 'true')
const toggleSidebarCollapsed = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value
  try { localStorage.setItem('sidebar_collapsed', String(isSidebarCollapsed.value)) } catch {}
}

// Agenda Drawer state (top bar button)
const showAgendaDrawer = ref(false)
const agendaLoading = ref(false)
const agendaError = ref(false)
const agendaItems = ref<any[]>([])
const loadAgendaDrawer = async () => {
  if (!isAuthenticated.value) return
  agendaLoading.value = true
  agendaError.value = false
  try {
    const data = await dashboardApi.getStats()
    agendaItems.value = Array.isArray(data?.todayActions) ? data.todayActions : []
  } catch {
    agendaError.value = true
  } finally {
    agendaLoading.value = false
  }
}
watch(showAgendaDrawer, (val) => {
  if (val) loadAgendaDrawer()
})

const isElectron = !!(window as any).electronAPI
const chromePad = computed(() => (isElectron ? 'pt-[38px]' : ''))

// Sidebar App Auto-Update Controls
declare const __APP_VERSION__: string
const appVersion = ref(typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '3.5.4')
const sidebarUpdateState = ref<'idle' | 'checking' | 'downloading' | 'downloaded' | 'up-to-date' | 'error'>('idle')
const sidebarUpdatePercent = ref(0)
const sidebarUpdateVersion = ref('')
let cleanupSidebarUpdate: (() => void) | null = null

const handleSidebarCheckUpdate = async () => {
  const api = (window as any).electronAPI
  if (sidebarUpdateState.value === 'downloaded' && api?.quitAndInstallUpdate) {
    api.quitAndInstallUpdate()
    return
  }

  sidebarUpdateState.value = 'checking'
  if (api?.checkForUpdates) {
    try {
      const res = await api.checkForUpdates()
      if (res?.status === 'dev-mode') {
        sidebarUpdateState.value = 'up-to-date'
        setTimeout(() => { if (sidebarUpdateState.value === 'up-to-date') sidebarUpdateState.value = 'idle' }, 3000)
      } else if (res?.status === 'error') {
        sidebarUpdateState.value = 'error'
        setTimeout(() => { if (sidebarUpdateState.value === 'error') sidebarUpdateState.value = 'idle' }, 3500)
      }
    } catch {
      sidebarUpdateState.value = 'error'
      setTimeout(() => { if (sidebarUpdateState.value === 'error') sidebarUpdateState.value = 'idle' }, 3500)
    }
    return
  }

  // Web fallback: check latest GitHub release
  try {
    const resp = await fetch('https://api.github.com/repos/YahyaElBaw/RentACarApp/releases/latest')
    if (!resp.ok) throw new Error('HTTP ' + resp.status)
    const data = await resp.json()
    const latest = String(data?.tag_name || '').replace(/^v/i, '')
    if (latest && latest !== appVersion.value) {
      sidebarUpdateVersion.value = latest
      sidebarUpdateState.value = 'up-to-date'
      window.open(data.html_url || 'https://github.com/YahyaElBaw/RentACarApp/releases/latest', '_blank')
    } else {
      sidebarUpdateState.value = 'up-to-date'
    }
    setTimeout(() => { if (sidebarUpdateState.value === 'up-to-date') sidebarUpdateState.value = 'idle' }, 3000)
  } catch {
    sidebarUpdateState.value = 'error'
    setTimeout(() => { if (sidebarUpdateState.value === 'error') sidebarUpdateState.value = 'idle' }, 3500)
  }
}

onMounted(() => {
  const api = (window as any).electronAPI
  if (!api) return
  api.getAppVersion?.().then((v: string) => { if (v) appVersion.value = v })
  cleanupSidebarUpdate = api.onUpdateStatus?.((payload: any) => {
    if (!payload?.status) return
    if (payload.version) sidebarUpdateVersion.value = payload.version
    if (typeof payload.percent === 'number') sidebarUpdatePercent.value = payload.percent
    if (payload.status === 'checking') sidebarUpdateState.value = 'checking'
    else if (payload.status === 'available' || payload.status === 'downloading') sidebarUpdateState.value = 'downloading'
    else if (payload.status === 'downloaded') sidebarUpdateState.value = 'downloaded'
    else if (payload.status === 'up-to-date') {
      sidebarUpdateState.value = 'up-to-date'
      setTimeout(() => { if (sidebarUpdateState.value === 'up-to-date') sidebarUpdateState.value = 'idle' }, 3000)
    } else if (payload.status === 'error') {
      sidebarUpdateState.value = 'error'
      setTimeout(() => { if (sidebarUpdateState.value === 'error') sidebarUpdateState.value = 'idle' }, 3500)
    }
  }) || null
})

onUnmounted(() => {
  cleanupSidebarUpdate?.()
})

// Close sidebar on route change
watch(() => route.path, () => {
  isMobileMenuOpen.value = false
})

const menuItems = computed(() => {
  const items = [
    { label: 'menu.dashboard', to: '/', icon: LayoutDashboard },
    { label: 'menu.availability', to: '/availability', icon: Search },
    { label: 'menu.cars', to: '/cars', icon: Car },
    { label: 'menu.contracts', to: '/contrats', icon: FileText },
    { label: 'menu.clients', to: '/clients', icon: Users },
    { label: 'menu.reservations', to: '/reservations', icon: Calendar },
    { label: 'menu.transfers', to: '/transfers', icon: Navigation },
  ];
  
  if (authStore.isAdmin) {
    items.push({ label: 'menu.accounting', to: '/comptabilite', icon: Calculator });
  }
  
  return items;
})

const currentRouteTitle = computed(() => {
  const p = route.path
  if (p === '/') return 'Tableau de bord'
  if (p.startsWith('/availability')) return 'Disponibilité'
  if (p.startsWith('/cars/')) return 'Détail véhicule'
  if (p.startsWith('/cars')) return 'Parc véhicules'
  if (p.startsWith('/contrats')) return 'Contrats'
  if (p.startsWith('/clients')) return 'Clients'
  if (p.startsWith('/reservations')) return 'Réservations'
  if (p.startsWith('/transfers')) return 'Transferts & Excursions'
  if (p.startsWith('/comptabilite')) return 'Comptabilité'
  if (p.startsWith('/depenses')) return 'Dépenses'
  if (p.startsWith('/users')) return 'Personnel'
  if (p.startsWith('/agences')) return 'Agences'
  if (p.startsWith('/settings')) return 'Paramètres'
  if (p.startsWith('/profile')) return 'Mon profil'
  if (p.startsWith('/logs')) return 'Journaux d’audit'
  return 'RentACar'
})

const todayFrenchLabel = computed(() => {
  const raw = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return raw.charAt(0).toUpperCase() + raw.slice(1)
})

const refreshApp = () => {
  window.location.reload()
}

const handleLogout = async () => {
  socketStore.disconnect()
  await authStore.logout()
}

// Global Alerts Logic
const alerts = ref<any[]>([])
const showAlertsModal = ref(false)
const showOnlineUsersModal = ref(false)

const roleLabel = (r: string) => {
  if (r === 'super_admin') return 'Super Admin'
  if (r === 'admin') return 'Admin'
  return 'Opérateur'
}

const roleRank = (r: string) => r === 'super_admin' ? 0 : r === 'admin' ? 1 : 2

const allUsers = ref<any[]>([])
const loadDirectoryUsers = async () => {
  try {
    allUsers.value = await userApi.getAll()
  } catch (err) {
    // ignore
  }
}
const onlineIds = computed(() => new Set(socketStore.onlineUsers.map(u => u.userId)))
const directoryUsers = computed(() =>
  allUsers.value
    .map((u: any) => ({ ...u, online: onlineIds.value.has(u._id) }))
    .sort((a: any, b: any) => Number(b.online) - Number(a.online) || roleRank(a.role) - roleRank(b.role))
)
const onlineUsersCount = computed(() => directoryUsers.value.filter(u => u.online).length)

const devicesFor = (u: any): string[] => {
  const o = socketStore.onlineUsers.find(x => x.userId === (u._id || u.userId))
  return o?.devices?.length ? o.devices : [o?.device || 'pc']
}

watch(showOnlineUsersModal, (val) => {
  if (val) loadDirectoryUsers()
})

watch(showAlertsModal, (val) => {
  if (val) {
    activeDrawerTab.value = 'active'
    fetchAlerts()
    fetchTrashAlerts()
  } else {
    selectMode.value = false
    selectedAlertKeys.value = new Set()
    activeAlertFilter.value = 'all'
  }
})

const appSettings = ref<any>(null)

const fetchSettings = async () => {
  try {
    const res = await settingApi.get()
    appSettings.value = res
  } catch (err) {
    console.error('Failed to fetch settings', err)
  }
}

let isFetchingAlerts = false
const fetchAlerts = async () => {
  if (!isAuthenticated.value || isFetchingAlerts) return
  isFetchingAlerts = true
  try {
    const data = await dashboardApi.getAlerts()
    alerts.value = Array.isArray(data) ? data : data?.alerts || []
  } catch (err) {
    console.error('Failed to fetch alerts', err)
  } finally {
    isFetchingAlerts = false
  }
}



const formatAlertDateTime = (iso: string): string => {
  const d = new Date(iso)
  const date = d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return `${date} à ${time}`
}

const getAlertMeta = (alert: any) => {
  const code = (alert.code || '').toUpperCase()
  const msg = (alert.message || '').toLowerCase()
  const type = (alert.type || '').toLowerCase()

  if (code === 'SPEED' || msg.includes('vitesse') || msg.includes('dépasse la limite')) {
    return {
      category: 'Vitesse GPS',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      borderAccent: 'border-l-rose-500',
      iconBg: 'bg-rose-500 text-white',
      icon: Gauge,
      actionText: 'Voir Flotte GPS',
    }
  }
  if (code === 'KM' || msg.includes('kilométrage')) {
    return {
      category: 'Kilométrage',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      borderAccent: 'border-l-amber-500',
      iconBg: 'bg-amber-500 text-white',
      icon: Gauge,
      actionText: 'Voir Véhicule',
    }
  }
  if (code === 'VIDANGE' || msg.includes('vidange')) {
    return {
      category: 'Vidange Requise',
      badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
      borderAccent: 'border-l-orange-500',
      iconBg: 'bg-orange-500 text-white',
      icon: Wrench,
      actionText: 'Enregistrer Vidange',
    }
  }
  if (code === 'VISITE' || msg.includes('visite technique')) {
    return {
      category: 'Visite Technique',
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
      borderAccent: 'border-l-rose-500',
      iconBg: 'bg-rose-600 text-white',
      icon: ShieldCheck,
      actionText: 'Enregistrer Visite',
    }
  }
  if (code === 'RETOUR' || msg.includes('retour') || msg.includes('retard')) {
    return {
      category: 'Retour Véhicule',
      badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      borderAccent: 'border-l-indigo-500',
      iconBg: 'bg-indigo-600 text-white',
      icon: Clock,
      actionText: 'Consulter Contrat',
    }
  }
  if (code === 'ASSURANCE' || msg.includes('assurance')) {
    return {
      category: 'Assurance',
      badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
      borderAccent: 'border-l-blue-500',
      iconBg: 'bg-blue-600 text-white',
      icon: ShieldCheck,
      actionText: 'Renouveler Assurance',
    }
  }
  if (type === 'critique' || type === 'urgent') {
    return {
      category: 'Urgence',
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
      borderAccent: 'border-l-rose-500',
      iconBg: 'bg-rose-600 text-white',
      icon: AlertTriangle,
      actionText: 'Traiter',
    }
  }
  return {
    category: 'Notification',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    borderAccent: 'border-l-slate-400',
    iconBg: 'bg-slate-700 text-white',
    icon: Bell,
    actionText: 'Détails',
  }
}

const dismissedKeys = ref<Set<string>>(new Set())

const loadDismissedKeys = async () => {
  if (!isAuthenticated.value) return
  try {
    const keys = await dashboardApi.getDismissedKeys()
    dismissedKeys.value = new Set(keys || [])
  } catch {
    // ignore
  }
}

// ── Trash (Corbeille) Management in Drawer (Super Admin only) ──────────────────────────────────
const activeDrawerTab = ref<'active' | 'trash'>('active')
const trashedAlerts = ref<any[]>([])
const loadingTrash = ref(false)

const trashSearch = ref('')
const activeTrashFilter = ref('all')
const trashSelectMode = ref(false)
const selectedTrashIds = ref<Set<string>>(new Set())

const fetchTrashAlerts = async () => {
  if (!isAuthenticated.value || !authStore.isSuperAdmin) return
  loadingTrash.value = true
  try {
    const data = await dashboardApi.getRemovedAlerts()
    trashedAlerts.value = Array.isArray(data) ? data : []
  } catch (err) {
    console.error('Failed to load trash alerts', err)
  } finally {
    loadingTrash.value = false
  }
}

const filteredTrashedAlerts = computed(() => {
  let list = trashedAlerts.value
  if (activeTrashFilter.value !== 'all') {
    list = list.filter((a: any) => a.code === activeTrashFilter.value)
  }
  if (trashSearch.value.trim()) {
    const q = trashSearch.value.toLowerCase().trim()
    list = list.filter((a: any) =>
      (a.message || '').toLowerCase().includes(q) ||
      (a.key || '').toLowerCase().includes(q) ||
      (a.code || '').toLowerCase().includes(q) ||
      (a.dismissedBy?.firstName || '').toLowerCase().includes(q) ||
      (a.dismissedBy?.lastName || '').toLowerCase().includes(q)
    )
  }
  return list
})

const trashFilterCounts = computed(() => {
  const counts: Record<string, number> = { all: trashedAlerts.value.length }
  for (const a of trashedAlerts.value) {
    const code = a.code || 'other'
    counts[code] = (counts[code] || 0) + 1
  }
  return counts
})

const allFilteredTrashSelected = computed(() => {
  const ids = filteredTrashedAlerts.value.map((x: any) => x._id)
  return ids.length > 0 && ids.every((id: string) => selectedTrashIds.value.has(id))
})

const toggleTrashSelectAll = () => {
  if (allFilteredTrashSelected.value) {
    selectedTrashIds.value = new Set()
  } else {
    const ids = filteredTrashedAlerts.value.map((x: any) => x._id)
    selectedTrashIds.value = new Set(ids)
  }
}

const toggleTrashSelection = (id: string) => {
  const s = new Set(selectedTrashIds.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  selectedTrashIds.value = s
}

const restoreTrashedAlert = async (item: any) => {
  if (!item?._id) return
  try {
    await dashboardApi.restoreAlert(item._id)
    trashedAlerts.value = trashedAlerts.value.filter((x) => x._id !== item._id)
    selectedTrashIds.value.delete(item._id)
    if (item.key) dismissedKeys.value.delete(item.key)
    toast.add({ severity: 'success', summary: 'Restaurée', detail: 'Notification restaurée dans les alertes actives', life: 3000 })
    await fetchAlerts()
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: err.response?.data?.message || 'Échec de la restauration', life: 3000 })
  }
}

const bulkRestoreSelectedTrash = async () => {
  const ids = Array.from(selectedTrashIds.value)
  if (!ids.length) return
  try {
    await dashboardApi.bulkRestoreAlerts(ids)
    trashedAlerts.value = trashedAlerts.value.filter((x: any) => !selectedTrashIds.value.has(x._id))
    selectedTrashIds.value = new Set()
    trashSelectMode.value = false
    await fetchAlerts()
    toast.add({ severity: 'success', summary: 'Restauré', detail: `${ids.length} alerte(s) restaurée(s)`, life: 3000 })
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: err.response?.data?.message || 'Échec de la restauration', life: 3000 })
  }
}

const restoreAllTrash = async () => {
  if (!trashedAlerts.value.length) return
  const ids = trashedAlerts.value.map((x) => x._id).filter(Boolean)
  if (!ids.length) return
  try {
    await dashboardApi.bulkRestoreAlerts(ids)
    trashedAlerts.value = []
    selectedTrashIds.value = new Set()
    await fetchAlerts()
    toast.add({ severity: 'success', summary: 'Restauré', detail: 'Toutes les alertes ont été restaurées', life: 3000 })
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: err.response?.data?.message || 'Échec lors de la restauration', life: 3000 })
  }
}

// Password requirement modal for permanent deletion from trash (Super Admin only)
const showTrashDeletePwd = ref(false)
const trashDeletePwd = ref('')
const trashDeleteError = ref(false)
const trashDeleteServerError = ref(false)
const trashDeleting = ref(false)
const pendingTrashDeleteId = ref<string | null>(null)
const isBulkTrashDelete = ref(false)

const askPermanentDeleteTrashedAlert = (item: any) => {
  if (!item?._id || !authStore.isSuperAdmin) return
  isBulkTrashDelete.value = false
  pendingTrashDeleteId.value = item._id
  trashDeletePwd.value = ''
  trashDeleteError.value = false
  trashDeleteServerError.value = false
  showTrashDeletePwd.value = true
}

const askBulkPermanentDeleteSelected = () => {
  if (!selectedTrashIds.value.size || !authStore.isSuperAdmin) return
  isBulkTrashDelete.value = true
  pendingTrashDeleteId.value = null
  trashDeletePwd.value = ''
  trashDeleteError.value = false
  trashDeleteServerError.value = false
  showTrashDeletePwd.value = true
}

const askEmptyTrash = () => {
  if (!trashedAlerts.value.length || !authStore.isSuperAdmin) return
  isBulkTrashDelete.value = true
  selectedTrashIds.value = new Set(trashedAlerts.value.map((x: any) => x._id))
  pendingTrashDeleteId.value = null
  trashDeletePwd.value = ''
  trashDeleteError.value = false
  trashDeleteServerError.value = false
  showTrashDeletePwd.value = true
}

const confirmPermanentDeleteTrash = async () => {
  if (trashDeleting.value || !trashDeletePwd.value) return
  trashDeleteError.value = false
  trashDeleteServerError.value = false
  trashDeleting.value = true
  try {
    if (isBulkTrashDelete.value && selectedTrashIds.value.size > 0) {
      const ids = Array.from(selectedTrashIds.value)
      await dashboardApi.bulkPermanentDeleteAlerts(ids, trashDeletePwd.value)
      trashedAlerts.value = trashedAlerts.value.filter((x: any) => !selectedTrashIds.value.has(x._id))
      selectedTrashIds.value = new Set()
      trashSelectMode.value = false
      showTrashDeletePwd.value = false
      trashDeletePwd.value = ''
      toast.add({ severity: 'success', summary: 'Suppression définitive', detail: `${ids.length} alerte(s) supprimée(s) définitivement`, life: 3000 })
      return
    }

    if (!pendingTrashDeleteId.value) return
    const id = pendingTrashDeleteId.value
    await dashboardApi.permanentDeleteAlert(id, trashDeletePwd.value)
    trashedAlerts.value = trashedAlerts.value.filter((x: any) => x._id !== id)
    selectedTrashIds.value.delete(id)
    showTrashDeletePwd.value = false
    pendingTrashDeleteId.value = null
    trashDeletePwd.value = ''
    toast.add({ severity: 'success', summary: 'Suppression définitive', detail: 'Notification définitivement supprimée de la base de données', life: 3000 })
  } catch (err: any) {
    if (err?.response?.status === 401 || err?.response?.data?.message?.includes('Mot de passe')) {
      trashDeleteError.value = true
    } else {
      trashDeleteServerError.value = true
    }
  } finally {
    trashDeleting.value = false
  }
}

// Alert filters
const activeAlertFilter = ref('all')
const alertFilterOptions = [
  { key: 'all', label: 'Tous', code: null },
  { key: 'VIDANGE', label: 'Vidange', code: 'VIDANGE' },
  { key: 'VISITE', label: 'Visite', code: 'VISITE' },
  { key: 'ASSURANCE', label: 'Assurance', code: 'ASSURANCE' },
  { key: 'INCOMPLETE_CLIENT', label: 'Client', code: 'INCOMPLETE_CLIENT' },
  { key: 'SPEED', label: 'Vitesse', code: 'SPEED' },
]

const filteredAlerts = computed(() => {
  if (activeAlertFilter.value === 'all') return alerts.value
  return alerts.value.filter((a: any) => a.code === activeAlertFilter.value)
})

const alertFilterCount = computed(() => {
  const counts: Record<string, number> = { all: alerts.value.length }
  for (const a of alerts.value) {
    const code = a.code || 'other'
    counts[code] = (counts[code] || 0) + 1
  }
  return counts
})

const sortedAlertFilterOptions = computed(() => {
  const allOption = alertFilterOptions.find(f => f.key === 'all') || alertFilterOptions[0]
  const otherOptions = alertFilterOptions.filter(f => f.key !== 'all')
  const sortedOthers = [...otherOptions].sort((a, b) => {
    const countA = alertFilterCount.value[a.key] || 0
    const countB = alertFilterCount.value[b.key] || 0
    return countB - countA
  })
  return [allOption, ...sortedOthers]
})

// Select mode
const selectMode = ref(false)
const selectedAlertKeys = ref<Set<string>>(new Set())

const toggleSelectMode = () => {
  selectMode.value = !selectMode.value
  if (!selectMode.value) {
    selectedAlertKeys.value = new Set()
  }
}

const toggleAlertSelection = (key: string) => {
  const s = new Set(selectedAlertKeys.value)
  if (s.has(key)) s.delete(key)
  else s.add(key)
  selectedAlertKeys.value = s
}

const allFilteredSelected = computed(() => {
  const keys = filteredAlerts.value.map((a: any) => a.key)
  return keys.length > 0 && keys.every((k: string) => selectedAlertKeys.value.has(k))
})

const toggleSelectAll = () => {
  if (allFilteredSelected.value) {
    selectedAlertKeys.value = new Set()
  } else {
    const keys = filteredAlerts.value.map((a: any) => a.key)
    selectedAlertKeys.value = new Set(keys)
  }
}

const selectedCount = computed(() => selectedAlertKeys.value.size)

const askBulkDismiss = async () => {
  if (!selectedCount.value || !authStore.isAdmin) return
  try {
    const alertPayloads = alerts.value
      .filter((a: any) => selectedAlertKeys.value.has(a.key))
      .map((a: any) => ({
        key: a.key,
        code: a.code || '',
        type: a.type || '',
        message: a.message || '',
        metadata: {
          ...(a.metadata || {}),
          speedAlertId: a.speedAlertId || (a.key?.startsWith('gps:speed:') ? a.key.replace('gps:speed:', '') : undefined),
        },
      }))
    await dashboardApi.bulkDismissAlert(alertPayloads)
    const removedKeys = new Set(selectedAlertKeys.value)
    for (const k of removedKeys) {
      dismissedKeys.value.add(k)
    }
    alerts.value = alerts.value.filter((a: any) => !removedKeys.has(a.key))
    selectedAlertKeys.value = new Set()
    selectMode.value = false
    if (authStore.isSuperAdmin) {
      void fetchTrashAlerts()
    }
    toast.add({ severity: 'success', summary: 'Succès', detail: `${removedKeys.size} notification(s) envoyée(s) à la corbeille`, life: 3000 })
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: err.response?.data?.message || 'Échec du déplacement vers la corbeille', life: 3000 })
  }
}

const askDismissAlert = async (alert: any) => {
  if (!authStore.isAdmin || !alert?.key) return
  try {
    await dashboardApi.dismissAlert(alert.key, undefined, {
      code: alert?.code,
      type: alert?.type,
      message: alert?.message,
      metadata: {
        ...(alert?.metadata || {}),
        speedAlertId: alert?.speedAlertId || (alert.key?.startsWith('gps:speed:') ? alert.key.replace('gps:speed:', '') : undefined),
      },
    })
    dismissedKeys.value.add(alert.key)
    alerts.value = alerts.value.filter((x) => x.key !== alert.key)
    if (authStore.isSuperAdmin) {
      void fetchTrashAlerts()
    }
    toast.add({ severity: 'success', summary: 'Succès', detail: 'Notification envoyée à la corbeille', life: 3000 })
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: err.response?.data?.message || 'Échec du déplacement vers la corbeille', life: 3000 })
  }
}

const isOffline = ref(false)
const isNavigatorOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)
const apiErrorCount = ref(0)
const retrying = ref(false)
const isDismissed = ref(false)
const gpsAppUrl = import.meta.env.VITE_GPS_APP_URL || ''

const handleOnline = () => {
  isNavigatorOnline.value = true
  isOffline.value = false
  isDismissed.value = false
  apiErrorCount.value = 0
}

const handleOffline = () => {
  isNavigatorOnline.value = false
  apiErrorCount.value++
  if (apiErrorCount.value >= 3) {
    isOffline.value = true
  }
}

const handleApiSuccess = () => {
  apiErrorCount.value = 0
  isOffline.value = false
  isDismissed.value = false
}

const handleApiError = () => {
  apiErrorCount.value++
  if (apiErrorCount.value >= 4) {
    isOffline.value = true
  }
}

const dismissOffline = () => {
  isDismissed.value = true
}

const retryConnection = async () => {
  retrying.value = true
  try {
    await dashboardApi.getAppVersion()
    isOffline.value = false
    isDismissed.value = false
    apiErrorCount.value = 0
    toast.add({ severity: 'success', summary: 'Rétabli', detail: 'Connexion établie avec succès !', life: 3000 })
  } catch (err) {
    isOffline.value = true
    toast.add({ severity: 'error', summary: 'Serveur injoignable', detail: 'Le serveur de données ne répond pas ou est trop lent.', life: 3000 })
  } finally {
    retrying.value = false
  }
}

onMounted(() => {
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  window.addEventListener('api-network-error', handleApiError)
  window.addEventListener('api-success', handleApiSuccess)
  if (isAuthenticated.value) {
    fetchSettings()
    fetchAlerts()
    socketStore.connect()
    socketStore.startPresence()
  }
})

onUnmounted(() => {
  window.removeEventListener('online', handleOnline)
  window.removeEventListener('offline', handleOffline)
  window.removeEventListener('api-network-error', handleApiError)
  window.removeEventListener('api-success', handleApiSuccess)
  socketStore.stopPresence()
  socketStore.disconnect()
})

watch(isAuthenticated, (val) => {
  if (val) {
    fetchSettings()
    fetchAlerts()
    socketStore.connect()
    socketStore.startPresence()
  } else {
    socketStore.stopPresence()
    socketStore.disconnect()
    alerts.value = []
    dismissedKeys.value = new Set()
  }
})

// Quick Vidange State
const showVidangeDialog = ref(false)
const submittingVidange = ref(false)
const selectedCarForVidange = ref<any>(null)
const selectedVidangeInterval = ref(10000)
const selectedVidangeFilters = ref<string[]>(['Filtre à Huile'])
const vidangeFilterOptions = ['Filtre à Huile', 'Filtre à Air', 'Filtre Habitacle', 'Filtre Carburant']
const commonOilTypes = ['5W40 Synthétique', '5W30 Long Life', '10W40 Semi-Synth', '15W40 Minérale']

const vidangeForm = reactive({
  date: new Date().toISOString().split('T')[0],
  mileageAtChange: 0,
  oilType: '5W40 Synthétique',
  amount: 0,
  nextChangeMileage: 0,
  notes: ''
})

const applyVidangeInterval = (interval: number) => {
  selectedVidangeInterval.value = interval
  vidangeForm.nextChangeMileage = Number(vidangeForm.mileageAtChange || 0) + interval
}

const onVidangeMileageChange = () => {
  if (selectedVidangeInterval.value) {
    vidangeForm.nextChangeMileage = Number(vidangeForm.mileageAtChange || 0) + selectedVidangeInterval.value
  }
}

const toggleVidangeFilter = (f: string) => {
  const idx = selectedVidangeFilters.value.indexOf(f)
  if (idx >= 0) {
    selectedVidangeFilters.value.splice(idx, 1)
  } else {
    selectedVidangeFilters.value.push(f)
  }
}

// Quick Visite State
const showVisiteDialog = ref(false)
const submittingVisite = ref(false)
const selectedCarForVisite = ref<any>(null)
const visiteForm = reactive({
  date: new Date().toISOString().split('T')[0],
  mileageAtVisit: 0,
  cost: 0,
  result: 'pass',
  nextVisitDate: '',
  notes: ''
})

// Quick Assurance State
const showAssuranceDialog = ref(false)
const submittingAssurance = ref(false)
const selectedCarForAssurance = ref<any>(null)
const selectedAssuranceDuration = ref<number>(12)

const assuranceForm = reactive({
  date: new Date().toISOString().split('T')[0],
  nextInsuranceDate: '',
  amount: 0,
  notes: ''
})

const applyAssuranceDuration = (months: number) => {
  selectedAssuranceDuration.value = months
  const base = assuranceForm.date ? new Date(assuranceForm.date) : new Date()
  const d = new Date(base)
  d.setMonth(d.getMonth() + months)
  assuranceForm.nextInsuranceDate = d.toISOString().split('T')[0]
}

watch(() => assuranceForm.date, (newDate) => {
  if (newDate && selectedAssuranceDuration.value) {
    const d = new Date(newDate)
    d.setMonth(d.getMonth() + selectedAssuranceDuration.value)
    assuranceForm.nextInsuranceDate = d.toISOString().split('T')[0]
  }
})

const submitAssurance = async () => {
  if (!selectedCarForAssurance.value?.carId) return
  submittingAssurance.value = true
  try {
    const carId = selectedCarForAssurance.value.carId
    const carBrand = selectedCarForAssurance.value.carBrand || 'le véhicule'
    const carModel = selectedCarForAssurance.value.carModel || ''
    const carMatricule = selectedCarForAssurance.value.carMatricule || ''

    // 1. Update Car's insuranceDate
    if (assuranceForm.nextInsuranceDate) {
      await carApi.update(carId, {
        insuranceDate: new Date(`${assuranceForm.nextInsuranceDate}T00:00:00.000Z`).toISOString(),
        ...(authStore.user?.phone ? { password: authStore.user.phone } : {})
      })
    }

    // 2. Create Depense for this car
    const descParts = [
      `Assurance ${carBrand} ${carModel}`.trim(),
      assuranceForm.nextInsuranceDate ? `Validité jusqu'au: ${assuranceForm.nextInsuranceDate}` : '',
      assuranceForm.notes?.trim()
    ].filter(Boolean).join(' | ')

    await depenseApi.create({
      car: carId,
      amount: Number(assuranceForm.amount) || 0,
      category: 'Assurance',
      date: new Date(`${assuranceForm.date}T12:00:00.000Z`).toISOString(),
      description: descParts || `Renouvellement Assurance ${carBrand} ${carModel}`
    })

    const cacheStore = useDataCacheStore()
    cacheStore.invalidateCars()
    cacheStore.invalidateDepenses()
    cacheStore.invalidateDashboard()
    window.dispatchEvent(new CustomEvent('dashboard:refresh'))

    toast.add({
      severity: 'success',
      summary: 'Assurance Enregistrée',
      detail: `L'assurance pour ${carBrand} ${carModel} (${carMatricule}) a été renouvelée et enregistrée en dépense avec succès.`,
      life: 5000
    })

    showAssuranceDialog.value = false
    fetchAlerts()
  } catch (err: any) {
    console.error('Failed to renew assurance', err)
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err.response?.data?.message || "Échec de l'enregistrement de l'assurance",
      life: 5000
    })
  } finally {
    submittingAssurance.value = false
  }
}

const handleAlertClick = (alert: any) => {
  const msg = alert.message?.toLowerCase() || ''
  const isVidange = alert.code === 'VIDANGE' || msg.includes('vidange')
  const isVisite = alert.code === 'VISITE' || msg.includes('visite technique')
  const isAssurance = alert.code === 'ASSURANCE' || msg.includes('assurance')

  if (isVidange) {
    selectedCarForVidange.value = alert
    vidangeForm.mileageAtChange = alert.currentMileage || 0
    selectedVidangeInterval.value = appSettings.value?.vidangeLimit || 10000
    vidangeForm.nextChangeMileage = (alert.currentMileage || 0) + selectedVidangeInterval.value
    vidangeForm.date = new Date().toISOString().split('T')[0]
    vidangeForm.oilType = '5W40 Synthétique'
    vidangeForm.amount = 0
    vidangeForm.notes = ''
    selectedVidangeFilters.value = ['Filtre à Huile']
    showVidangeDialog.value = true
    showAlertsModal.value = false
    return
  }

  if (isVisite) {
    selectedCarForVisite.value = alert
    visiteForm.date = new Date().toISOString().split('T')[0]
    visiteForm.mileageAtVisit = alert.currentMileage || 0
    visiteForm.cost = 0
    visiteForm.result = 'pass'
    
    const d = new Date()
    d.setMonth(d.getMonth() + (appSettings.value?.visiteLimit || 6))
    visiteForm.nextVisitDate = d.toISOString().split('T')[0]
    
    showVisiteDialog.value = true
    showAlertsModal.value = false
    return
  }

  if (isAssurance) {
    selectedCarForAssurance.value = alert
    assuranceForm.date = new Date().toISOString().split('T')[0]
    selectedAssuranceDuration.value = 12
    const d = new Date()
    d.setMonth(d.getMonth() + 12)
    assuranceForm.nextInsuranceDate = d.toISOString().split('T')[0]
    assuranceForm.amount = 0
    assuranceForm.notes = ''
    showAssuranceDialog.value = true
    showAlertsModal.value = false
    return
  }
  
  showAlertsModal.value = false
  if (alert.clientId) {
    router.push(`/clients/${alert.clientId}`)
  } else {
    router.push('/cars')
  }
}

const submitVisite = async () => {
  if (!selectedCarForVisite.value?.carId) return
  submittingVisite.value = true
  try {
    const payload = {
      ...visiteForm,
      car: selectedCarForVisite.value.carId
    }
    await visiteApi.create(payload)
    toast.add({ 
      severity: 'success', 
      summary: 'Maintenance Enregistrée', 
      detail: `La visite technique pour ${selectedCarForVisite.value.carBrand} a été enregistrée.`, 
      life: 5000 
    })
    showVisiteDialog.value = false
    fetchAlerts() 
  } catch (err: any) {
    console.error('Failed to create visite', err)
    toast.add({ 
      severity: 'error', 
      summary: 'Erreur', 
      detail: err.response?.data?.message || "Échec de l'enregistrement", 
      life: 5000 
    })
  } finally {
    submittingVisite.value = false
  }
}

watch(() => visiteForm.date, (newDate) => {
  if (newDate) {
    const d = new Date(newDate)
    d.setMonth(d.getMonth() + (appSettings.value?.visiteLimit || 6))
    visiteForm.nextVisitDate = d.toISOString().split('T')[0]
  }
})

const submitVidange = async () => {
  if (!selectedCarForVidange.value?.carId) return
  submittingVidange.value = true
  try {
    const filtersSummary = selectedVidangeFilters.value.length 
      ? `Filtres: ${selectedVidangeFilters.value.join(', ')}` 
      : ''
    const combinedNotes = [filtersSummary, vidangeForm.notes?.trim()].filter(Boolean).join(' — ')

    const payload = {
      ...vidangeForm,
      notes: combinedNotes,
      car: selectedCarForVidange.value.carId
    }
    await vidangeApi.create(payload)
    toast.add({ 
      severity: 'success', 
      summary: 'Maintenance Enregistrée', 
      detail: `La vidange pour ${selectedCarForVidange.value.carBrand || 'le véhicule'} a été enregistrée avec succès.`, 
      life: 5000 
    })
    showVidangeDialog.value = false
    fetchAlerts() // Refresh alerts immediately
  } catch (err: any) {
    console.error('Failed to create vidange', err)
    toast.add({ 
      severity: 'error', 
      summary: 'Erreur', 
      detail: err.response?.data?.message || "Échec de l'enregistrement", 
      life: 5000 
    })
  } finally {
    submittingVidange.value = false
  }
}

watch(() => vidangeForm.mileageAtChange, (newVal) => {
  vidangeForm.nextChangeMileage = newVal + (appSettings.value?.vidangeLimit || 10000)
})
</script>

<template>
  <div class="min-h-screen bg-[var(--ds-bg)] text-[var(--ds-text)] relative">
    <!-- Desktop Electron TitleBar -->
    <TitleBar />

    <!-- Authenticated Layout -->
    <div v-if="isAuthenticated && route.name !== 'login'" class="flex min-h-screen" :class="chromePad">

      <!-- Mobile Sidebar Backdrop -->
      <div
        v-if="isMobileMenuOpen"
        class="fixed inset-0 z-40 bg-[#14171F]/35 lg:hidden transition-opacity duration-200 ease-out"
        @click="isMobileMenuOpen = false"
      ></div>

      <!-- Sidebar (240px expanded, 64px collapsed on desktop; drawer on mobile) -->
      <aside
        :class="[
          'fixed left-0 z-50 flex flex-col bg-[#12132B] text-[#B4B7D6] transition-all duration-200 ease-out lg:translate-x-0',
          isElectron ? 'top-[38px] bottom-0' : 'inset-y-0',
          isSidebarCollapsed ? 'w-[240px] lg:w-[64px]' : 'w-[240px]',
          isMobileMenuOpen ? 'translate-x-0 shadow-[var(--ds-shadow-overlay)]' : '-translate-x-full'
        ]"
      >
        <!-- Logo Header -->
        <div :class="['h-14 px-4 flex items-center border-b border-white/10 shrink-0', isSidebarCollapsed ? 'lg:justify-center lg:px-2' : 'justify-between']">
          <div :class="['flex items-center gap-2.5 cursor-pointer min-w-0', isSidebarCollapsed ? 'lg:hidden' : '']" @click="refreshApp" title="RentACar">
            <div class="w-8 h-8 rounded-[10px] ds-brand-gradient flex items-center justify-center shrink-0 shadow-[var(--ds-shadow-primary)]">
              <Car class="text-white w-[18px] h-[18px] stroke-[1.75]" />
            </div>
            <div v-show="!isSidebarCollapsed" class="min-w-0 lg:block">
              <span class="text-[15px] font-semibold text-white block leading-tight truncate font-['Plus_Jakarta_Sans',sans-serif]">
                RentACar
              </span>
              <span class="text-[11px] text-[#B4B7D6]/80 block leading-tight ds-num">
                v{{ appVersion }}
              </span>
            </div>
          </div>

          <!-- Collapse toggle (desktop) -->
          <button
            type="button"
            @click="toggleSidebarCollapsed"
            class="hidden lg:flex w-8 h-8 rounded-[10px] items-center justify-center text-[#B4B7D6] hover:bg-white/[0.08] hover:text-white transition-colors duration-150 ease-out cursor-pointer shrink-0"
            :title="isSidebarCollapsed ? 'Déplier le menu' : 'Réduire le menu'"
          >
            <PanelLeftOpen v-if="isSidebarCollapsed" class="w-[18px] h-[18px] stroke-[1.5]" />
            <PanelLeftClose v-else class="w-[18px] h-[18px] stroke-[1.5]" />
          </button>

          <!-- Close button (mobile drawer) -->
          <button
            type="button"
            @click="isMobileMenuOpen = false"
            class="lg:hidden min-h-[44px] min-w-[44px] rounded-[10px] flex items-center justify-center text-[#B4B7D6] hover:bg-white/[0.08] hover:text-white transition-colors duration-150 cursor-pointer"
            aria-label="Fermer le menu"
          >
            <X class="w-5 h-5 stroke-[1.5]" />
          </button>
        </div>

        <!-- Navigation Links -->
        <nav class="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
          <router-link
            v-for="item in menuItems"
            :key="item.to"
            :to="item.to"
            v-slot="{ isActive }"
          >
            <div
              :title="isSidebarCollapsed ? t(item.label) : undefined"
              :class="[
                'flex items-center gap-3 px-3 min-h-[44px] sm:min-h-[40px] rounded-[12px] text-[14px] font-medium transition-colors duration-150 ease-out cursor-pointer',
                isSidebarCollapsed ? 'lg:justify-center lg:px-0' : '',
                isActive
                  ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]'
                  : 'text-[#B4B7D6] hover:bg-white/[0.06] hover:text-white'
              ]"
            >
              <component :is="item.icon" :class="['w-[18px] h-[18px] stroke-[1.5] shrink-0', isActive ? 'text-white' : '']" />
              <span :class="['truncate', isSidebarCollapsed ? 'lg:hidden' : '']">{{ t(item.label) }}</span>
            </div>
          </router-link>

          <!-- Optional GPS Live Tracking Dedicated App -->
          <a
            v-if="gpsAppUrl"
            :href="gpsAppUrl"
            target="_blank"
            rel="noopener noreferrer"
            :title="isSidebarCollapsed ? 'Suivi GPS Flotte' : undefined"
            :class="[
              'flex items-center gap-3 px-3 min-h-[44px] sm:min-h-[40px] rounded-[12px] text-[14px] font-medium text-[#B4B7D6] hover:bg-white/[0.06] hover:text-white transition-colors duration-150 ease-out cursor-pointer mt-1',
              isSidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
            ]"
          >
            <Navigation class="w-[18px] h-[18px] stroke-[1.5] shrink-0 text-[#818CF8]" />
            <span :class="['truncate', isSidebarCollapsed ? 'lg:hidden' : '']">Suivi GPS Flotte</span>
            <Badge v-show="!isSidebarCollapsed" variant="green" class="ml-auto hidden lg:inline-flex">Live</Badge>
          </a>

          <!-- Administration Section -->
          <template v-if="authStore.isAdmin">
            <div :class="['pt-4 pb-1.5 px-3 flex items-center gap-2', isSidebarCollapsed ? 'lg:justify-center lg:px-0' : '']">
              <span :class="['text-[12px] font-medium text-[#B4B7D6]/60', isSidebarCollapsed ? 'lg:hidden' : '']">Administration</span>
              <div class="h-px bg-white/10 flex-1"></div>
            </div>

            <router-link to="/users" v-slot="{ isActive }">
              <div
                :title="isSidebarCollapsed ? 'Personnel' : undefined"
                :class="[
                  'flex items-center gap-3 px-3 min-h-[44px] sm:min-h-[40px] rounded-[12px] text-[14px] font-medium transition-colors duration-150 ease-out cursor-pointer',
                  isSidebarCollapsed ? 'lg:justify-center lg:px-0' : '',
                  isActive
                    ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]'
                    : 'text-[#B4B7D6] hover:bg-white/[0.06] hover:text-white'
                ]"
              >
                <ShieldCheck class="w-[18px] h-[18px] stroke-[1.5] shrink-0" />
                <span :class="['truncate', isSidebarCollapsed ? 'lg:hidden' : '']">Personnel</span>
              </div>
            </router-link>

            <router-link to="/agences" v-slot="{ isActive }">
              <div
                :title="isSidebarCollapsed ? 'Agences' : undefined"
                :class="[
                  'flex items-center gap-3 px-3 min-h-[44px] sm:min-h-[40px] rounded-[12px] text-[14px] font-medium transition-colors duration-150 ease-out cursor-pointer',
                  isSidebarCollapsed ? 'lg:justify-center lg:px-0' : '',
                  isActive
                    ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]'
                    : 'text-[#B4B7D6] hover:bg-white/[0.06] hover:text-white'
                ]"
              >
                <Building2 class="w-[18px] h-[18px] stroke-[1.5] shrink-0" />
                <span :class="['truncate', isSidebarCollapsed ? 'lg:hidden' : '']">Agences</span>
              </div>
            </router-link>

            <router-link to="/settings" v-slot="{ isActive }">
              <div
                :title="isSidebarCollapsed ? 'Paramètres' : undefined"
                :class="[
                  'flex items-center gap-3 px-3 min-h-[44px] sm:min-h-[40px] rounded-[12px] text-[14px] font-medium transition-colors duration-150 ease-out cursor-pointer',
                  isSidebarCollapsed ? 'lg:justify-center lg:px-0' : '',
                  isActive
                    ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]'
                    : 'text-[#B4B7D6] hover:bg-white/[0.06] hover:text-white'
                ]"
              >
                <Settings class="w-[18px] h-[18px] stroke-[1.5] shrink-0" />
                <span :class="['truncate', isSidebarCollapsed ? 'lg:hidden' : '']">Paramètres</span>
              </div>
            </router-link>

            <router-link v-if="authStore.isSuperAdmin" to="/logs" v-slot="{ isActive }">
              <div
                :title="isSidebarCollapsed ? 'Journaux d’audit' : undefined"
                :class="[
                  'flex items-center gap-3 px-3 min-h-[44px] sm:min-h-[40px] rounded-[12px] text-[14px] font-medium transition-colors duration-150 ease-out cursor-pointer',
                  isSidebarCollapsed ? 'lg:justify-center lg:px-0' : '',
                  isActive
                    ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]'
                    : 'text-[#B4B7D6] hover:bg-white/[0.06] hover:text-white'
                ]"
              >
                <ScrollText class="w-[18px] h-[18px] stroke-[1.5] shrink-0" />
                <span :class="['truncate', isSidebarCollapsed ? 'lg:hidden' : '']">Journaux d’audit</span>
              </div>
            </router-link>
          </template>
        </nav>

        <!-- Sidebar Footer: Update & User -->
        <div class="p-2.5 border-t border-white/10 space-y-2 shrink-0">
          <button
            type="button"
            @click="handleSidebarCheckUpdate"
            :disabled="sidebarUpdateState === 'checking' || sidebarUpdateState === 'downloading'"
            :title="isSidebarCollapsed ? 'Mise à jour' : undefined"
            :class="[
              'w-full px-3 min-h-[40px] rounded-[12px] text-[12px] font-medium flex items-center transition-colors duration-150 ease-out cursor-pointer',
              isSidebarCollapsed ? 'lg:justify-center lg:px-0' : 'justify-between gap-2',
              sidebarUpdateState === 'downloaded'
                ? 'bg-[#059669] text-white'
                : sidebarUpdateState === 'up-to-date'
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : sidebarUpdateState === 'error'
                    ? 'bg-rose-500/20 text-rose-200'
                    : 'bg-white/[0.06] text-[#B4B7D6] hover:bg-white/[0.12] hover:text-white'
            ]"
          >
            <div class="flex items-center gap-2 min-w-0">
              <Download v-if="sidebarUpdateState === 'downloaded'" class="w-4 h-4 stroke-[1.5] shrink-0" />
              <Check v-else-if="sidebarUpdateState === 'up-to-date'" class="w-4 h-4 stroke-[1.5] shrink-0" />
              <RefreshCw v-else :class="['w-4 h-4 stroke-[1.5] shrink-0', (sidebarUpdateState === 'checking' || sidebarUpdateState === 'downloading') ? 'animate-spin' : '']" />
              <span :class="['truncate', isSidebarCollapsed ? 'lg:hidden' : '']">
                <template v-if="sidebarUpdateState === 'checking'">Vérification...</template>
                <template v-else-if="sidebarUpdateState === 'downloading'">MAJ {{ sidebarUpdatePercent }}%</template>
                <template v-else-if="sidebarUpdateState === 'downloaded'">Installer v{{ sidebarUpdateVersion }}</template>
                <template v-else-if="sidebarUpdateState === 'up-to-date'">À jour</template>
                <template v-else-if="sidebarUpdateState === 'error'">Réessayer MAJ</template>
                <template v-else>Mise à jour</template>
              </span>
            </div>
            <span :class="['text-[11px] ds-num opacity-80 shrink-0', isSidebarCollapsed ? 'lg:hidden' : '']">v{{ appVersion }}</span>
          </button>

          <div
            @click="router.push('/profile'); isMobileMenuOpen = false"
            title="Mon profil & mot de passe"
            :class="[
              'rounded-[12px] p-2.5 flex items-center gap-2.5 bg-white/[0.06] hover:bg-white/[0.11] transition-colors duration-150 cursor-pointer',
              isSidebarCollapsed ? 'lg:justify-center lg:p-1.5' : ''
            ]"
          >
            <div class="relative shrink-0">
              <Avatar class="w-8 h-8 border border-white/15">
                <AvatarFallback class="ds-brand-gradient text-white font-semibold text-[12px]">
                  {{ (user?.lastName?.[0] || 'U').toUpperCase() }}
                </AvatarFallback>
              </Avatar>
              <span class="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#059669] ring-2 ring-[#12132B]"></span>
            </div>
            <div :class="['flex-1 min-w-0', isSidebarCollapsed ? 'lg:hidden' : '']">
              <p class="text-[13px] font-medium truncate text-white leading-tight">{{ user?.lastName }} {{ user?.firstName }}</p>
              <p class="text-[11px] text-[#B4B7D6] truncate leading-tight mt-0.5">{{ roleLabel(user?.role) }}</p>
            </div>
            <button
              @click.stop="handleLogout"
              :class="['min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[10px] text-[#B4B7D6] hover:bg-rose-500/20 hover:text-rose-200 transition-colors duration-150 ease-out cursor-pointer shrink-0', isSidebarCollapsed ? 'lg:hidden' : '']"
              title="Déconnexion"
            >
              <LogOut class="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>
      </aside>

      <!-- Main Content Area -->
      <main :class="['flex-1 flex flex-col min-w-0 transition-all duration-200 ease-out', isSidebarCollapsed ? 'lg:pl-[64px]' : 'lg:pl-[240px]']">
        <!-- Top Bar (56px, translucent white + 12px blur) -->
        <header :class="['h-14 border-b border-[var(--ds-border)] flex items-center justify-between gap-3 px-4 sm:px-6 bg-white/75 backdrop-blur-[12px] sticky z-30 shrink-0', isElectron ? 'top-[38px]' : 'top-0']">
          <div class="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              @click="isMobileMenuOpen = true"
              class="lg:hidden min-h-[44px] min-w-[44px] -ml-2 rounded-[12px] flex items-center justify-center text-[var(--ds-text-secondary)] hover:bg-[#F4F5FB] hover:text-[var(--ds-text)] transition-colors duration-150 cursor-pointer"
              aria-label="Ouvrir le menu"
            >
              <Menu class="w-5 h-5 stroke-[1.5]" />
            </button>

            <button
              v-if="route.path !== '/'"
              type="button"
              @click="router.back()"
              class="min-h-[44px] sm:min-h-[36px] px-3 rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] flex items-center gap-1.5 text-[13px] font-medium transition-colors duration-150 ease-out cursor-pointer shrink-0"
              title="Retour"
            >
              <ArrowLeft class="w-4 h-4 stroke-[1.5]" />
              <span class="hidden sm:inline">Retour</span>
            </button>

            <!-- On Dashboard show today's date in French; on subpages show route breadcrumb -->
            <div v-if="route.path === '/'" class="flex items-center gap-2 min-w-0 text-[14px] text-[var(--ds-text-secondary)] truncate">
              <Calendar class="w-4 h-4 stroke-[1.5] text-[var(--ds-primary)] hidden sm:block shrink-0" />
              <span class="truncate">{{ todayFrenchLabel }}</span>
            </div>
            <div v-else class="flex items-center gap-1.5 min-w-0 text-[14px]">
              <span class="hidden md:inline text-[var(--ds-text-secondary)]">RentACar</span>
              <ChevronRight class="hidden md:inline w-4 h-4 text-[var(--ds-text-secondary)] shrink-0" />
              <span class="font-semibold text-[var(--ds-text)] truncate">{{ currentRouteTitle }}</span>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <!-- Live Server Status -->
            <button
              type="button"
              @click="socketStore.connect()"
              :title="socketStore.isConnected ? 'Serveur connecté en temps réel' : 'Serveur déconnecté — Cliquer pour reconnecter'"
              :class="[
                'inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-full border text-[12px] font-medium transition-colors duration-150 ease-out cursor-pointer',
                socketStore.isConnected
                  ? 'bg-[var(--ds-emerald-tint)] border-[var(--ds-green-border)] text-[var(--ds-emerald)]'
                  : 'bg-[var(--ds-rose-tint)] border-[var(--ds-red-border)] text-[var(--ds-rose)]'
              ]"
            >
              <span :class="['w-2 h-2 rounded-full', socketStore.isConnected ? 'bg-[var(--ds-emerald)]' : 'bg-[var(--ds-rose)]']"></span>
              <span>{{ socketStore.isConnected ? 'Live' : 'Hors ligne' }}</span>
            </button>

            <!-- Active Operators Badge (Super Admin) -->
            <button
              v-if="authStore.isSuperAdmin"
              type="button"
              @click="showOnlineUsersModal = true"
              class="hidden sm:inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-full border border-[var(--ds-green-border)] bg-[var(--ds-emerald-tint)] text-[var(--ds-emerald)] text-[12px] font-medium hover:opacity-90 transition-opacity duration-150 cursor-pointer ds-num"
            >
              <span class="w-2 h-2 rounded-full bg-[var(--ds-emerald)]"></span>
              <span>{{ socketStore.onlineCount }} opérateur{{ socketStore.onlineCount !== 1 ? 's' : '' }}</span>
            </button>

            <!-- Agenda Button -->
            <button
              type="button"
              @click="showAgendaDrawer = true"
              class="min-h-[44px] sm:min-h-[36px] px-3 rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors duration-150 ease-out cursor-pointer"
              title="Agenda du jour"
            >
              <Calendar class="w-[18px] h-[18px] stroke-[1.5] text-[var(--ds-primary)]" />
              <span class="hidden sm:inline">Agenda</span>
            </button>

            <!-- Global Calculator Button -->
            <button
              type="button"
              @click="calculatorStore.toggle()"
              class="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] sm:h-9 sm:w-9 rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer"
              title="Calculatrice et devises"
              aria-label="Calculatrice"
            >
              <Calculator class="w-[18px] h-[18px] stroke-[1.5]" />
            </button>

            <!-- Global Notification Bell -->
            <button
              type="button"
              @click="showAlertsModal = true; loadDismissedKeys().then(() => fetchAlerts())"
              class="relative min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] sm:h-9 sm:w-9 rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell :class="['w-[18px] h-[18px] stroke-[1.5]', alerts.length > 0 ? 'text-[var(--ds-rose)]' : '']" />
              <span
                v-if="alerts.length"
                class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[var(--ds-rose)] text-white rounded-full text-[11px] font-semibold leading-none flex items-center justify-center ds-num"
              >
                {{ alerts.length }}
              </span>
            </button>
          </div>
        </header>

        <!-- Route Content (max 1440px, 24px padding) -->
        <div class="flex-1 w-full max-w-[1440px] mx-auto p-4 sm:p-6">
          <router-view v-slot="{ Component, route }">
            <keep-alive :include="['DashboardView', 'CarListView', 'ContratListView', 'ClientListView', 'ReservationListView']">
              <component :is="Component" :key="route.fullPath" />
            </keep-alive>
          </router-view>
        </div>
      </main>
    </div>

    <div v-else class="bg-[var(--ds-bg)] text-[var(--ds-text)] min-h-screen" :class="chromePad">
      <router-view />
    </div>

    <!-- Agenda Right-Hand Drawer -->
    <Drawer
      v-model:open="showAgendaDrawer"
      side="right"
      title="Agenda du jour"
      description="Départs et retours prévus aujourd’hui"
    >
      <div v-if="agendaLoading" class="space-y-3">
        <div v-for="i in 4" :key="i" class="h-16 rounded-[12px] bg-[#F3F4F6] animate-pulse"></div>
      </div>

      <EmptyState
        v-else-if="agendaError"
        :icon="AlertCircle"
        title="Impossible de charger l’agenda"
        description="Vérifiez votre connexion au serveur et réessayez."
      >
        <template #action>
          <Button variant="secondary" size="sm" @click="loadAgendaDrawer">Réessayer</Button>
        </template>
      </EmptyState>

      <EmptyState
        v-else-if="agendaItems.length === 0"
        :icon="Calendar"
        title="Aucune action aujourd’hui"
        description="Aucun départ ou retour n’est planifié pour aujourd’hui."
      >
        <template #action>
          <Button variant="secondary" size="sm" @click="showAgendaDrawer = false; router.push('/availability')">
            Voir les disponibilités
          </Button>
        </template>
      </EmptyState>

      <div v-else class="space-y-2.5">
        <div
          v-for="item in agendaItems"
          :key="item.id + item.type"
          @click="showAgendaDrawer = false; router.push(item.category === 'contrat' ? `/contrats/${item.id}` : `/reservations?id=${item.id}`)"
          class="p-3.5 rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F7F8FA] transition-colors duration-150 ease-out cursor-pointer flex items-center justify-between gap-3"
        >
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2">
              <Badge :variant="item.type === 'départ' ? 'blue' : 'green'">
                {{ item.type === 'départ' ? 'Départ' : 'Retour' }}
              </Badge>
              <span class="text-[12px] text-[var(--ds-text-secondary)] ds-num">
                {{ new Date(item.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) }}
              </span>
            </div>
            <p class="text-[14px] font-medium text-[var(--ds-text)] truncate">{{ item.clientName }}</p>
            <p class="text-[12px] text-[var(--ds-text-secondary)] truncate">
              {{ item.car?.brand }} {{ item.car?.model }} · <span class="ds-num">{{ item.car?.matricule || 'Non renseigné' }}</span>
            </p>
          </div>
          <ChevronRight class="w-4 h-4 text-[var(--ds-text-secondary)] shrink-0" />
        </div>
      </div>

      <template #footer>
        <div class="flex items-center justify-between gap-2">
          <Button variant="secondary" size="sm" class="flex-1" @click="showAgendaDrawer = false; router.push('/reservations')">
            Réservations
          </Button>
          <Button variant="default" size="sm" class="flex-1" @click="showAgendaDrawer = false; router.push('/contrats/new')">
            Nouvelle location
          </Button>
        </div>
      </template>
    </Drawer>

    <!-- Centralized Alert Sidebar (Redesigned for Crystal-Clear Readability) -->
    <Teleport to="body">
       <transition
          enter-active-class="transition-opacity duration-300 ease-out"
          enter-from-class="opacity-0"
          enter-to-class="opacity-100"
          leave-active-class="transition-opacity duration-200 ease-in"
          leave-from-class="opacity-100"
          leave-to-class="opacity-0"
       >
          <div v-if="showAlertsModal" class="fixed inset-0 z-[1999] bg-[#14173C]/35 backdrop-blur-[4px]" @click="showAlertsModal = false"></div>
       </transition>
       <transition 
          enter-active-class="transition duration-200 ease-out" 
          enter-from-class="translate-x-full opacity-0" 
          enter-to-class="translate-x-0 opacity-100" 
          leave-active-class="transition duration-200 ease-in" 
          leave-from-class="translate-x-0 opacity-100" 
          leave-to-class="translate-x-full opacity-0"
       >
          <div v-if="showAlertsModal" class="fixed inset-y-0 right-0 z-[2000] w-full max-w-xl bg-[var(--ds-bg)] border-l border-[var(--ds-border)] shadow-[var(--ds-shadow-overlay)] flex flex-col p-5 sm:p-6 overflow-hidden">
             <!-- Header -->
             <div class="flex items-center justify-between mb-4 pb-3.5 border-b border-[var(--ds-border)] shrink-0">
               <div class="flex items-center gap-3">
                 <div class="w-11 h-11 rounded-[14px] bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center shrink-0">
                   <Bell class="w-5 h-5 stroke-[1.75]" />
                 </div>
                 <div>
                   <h2 class="text-[18px] font-semibold text-[var(--ds-text)]">
                     Centre d’alertes
                   </h2>
                   <p class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5 ds-num">
                     {{ alerts.length }} notification{{ alerts.length > 1 ? 's' : '' }} en attente
                   </p>
                 </div>
               </div>
               <div class="flex items-center gap-1.5">
                 <button 
                   @click="fetchAlerts" 
                   class="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] bg-[var(--ds-surface)] hover:bg-[#E8EAF2] rounded-[12px] border border-[var(--ds-border)] flex items-center justify-center transition-colors duration-150 cursor-pointer"
                   title="Rafraîchir les alertes"
                 >
                   <RefreshCcw class="w-4 h-4 stroke-[1.5]" />
                 </button>
                 <button 
                   @click="showAlertsModal = false" 
                   class="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#E8EAF2] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] border border-[var(--ds-border)] flex items-center justify-center transition-colors duration-150 cursor-pointer"
                   title="Fermer"
                 >
                   <X class="w-4 h-4 stroke-[1.5]" />
                 </button>
               </div>
             </div>

             <!-- Tab Switcher: Actives vs Corbeille -->
             <div v-if="authStore.isSuperAdmin" class="flex p-1 bg-[#E8EAF2]/70 rounded-[12px] mb-3 shrink-0">
               <button
                 @click="activeDrawerTab = 'active'"
                 :class="[
                   'flex-1 py-2 px-3 rounded-[10px] text-[13px] font-medium flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer',
                   activeDrawerTab === 'active'
                     ? 'bg-[var(--ds-surface)] text-[var(--ds-text)] shadow-xs'
                     : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                 ]"
               >
                 <Bell class="w-4 h-4 stroke-[1.5]" />
                 <span>Actives</span>
                 <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF1F2] text-[#E11D48] ds-num">
                   {{ alerts.length }}
                 </span>
               </button>
               <button
                 @click="activeDrawerTab = 'trash'; fetchTrashAlerts()"
                 :class="[
                   'flex-1 py-2 px-3 rounded-[10px] text-[13px] font-medium flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer',
                   activeDrawerTab === 'trash'
                     ? 'bg-[var(--ds-surface)] text-[#E11D48] shadow-xs'
                     : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                 ]"
               >
                 <Trash2 class="w-4 h-4 stroke-[1.5]" />
                 <span>Corbeille</span>
                 <span v-if="trashedAlerts.length" class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E8EAF2] text-[var(--ds-text-secondary)] ds-num">
                   {{ trashedAlerts.length }}
                 </span>
               </button>
             </div>

             <!-- VIEW 1: ACTIVE ALERTS -->
             <template v-if="activeDrawerTab === 'active'">
             <!-- Filter Pills -->
             <div class="flex gap-2 mb-3 shrink-0 overflow-x-auto pb-1">
               <button
                 v-for="f in sortedAlertFilterOptions"
                 :key="f.key"
                 @click="activeAlertFilter = f.key"
                 :class="[
                   'px-3 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 flex items-center gap-1.5 shrink-0 cursor-pointer border',
                   activeAlertFilter === f.key
                     ? 'ds-brand-gradient text-white border-transparent'
                     : (alertFilterCount[f.key] || 0) > 0
                       ? 'bg-[var(--ds-surface)] text-[var(--ds-primary)] border-[#C7D2FE] hover:bg-[#EEF0FF]'
                       : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] border-[var(--ds-border)] hover:text-[var(--ds-text)]'
                 ]"
               >
                 <span>{{ f.label }}</span>
                 <span :class="[
                   'min-w-[18px] h-[18px] px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center ds-num',
                   activeAlertFilter === f.key
                     ? 'bg-white/20 text-white'
                     : (alertFilterCount[f.key] || 0) > 0
                       ? 'bg-[#EEF0FF] text-[#4F46E5]'
                       : 'bg-[#F4F5FB] text-[var(--ds-text-secondary)]'
                 ]">{{ alertFilterCount[f.key] || 0 }}</span>
               </button>
             </div>

             <!-- Select Mode Controls -->
             <div v-if="authStore.isAdmin && filteredAlerts.length" class="flex items-center justify-between mb-3 px-1 shrink-0">
               <button
                 @click="toggleSelectMode"
                 :class="[
                   'flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-[12px] font-medium transition-colors duration-150 cursor-pointer',
                   selectMode ? 'bg-[#EEF0FF] text-[#4F46E5]' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-[#E8EAF2]/60'
                 ]"
               >
                 <CheckSquare class="w-4 h-4 stroke-[1.5]" />
                 {{ selectMode ? 'Annuler sélection' : 'Mode sélection' }}
               </button>

               <div v-if="selectMode" class="flex items-center gap-2">
                 <button @click="toggleSelectAll" class="text-[12px] font-medium text-[var(--ds-text-secondary)] hover:text-[var(--ds-primary)] transition-colors cursor-pointer flex items-center gap-1">
                   <component :is="allFilteredSelected ? CheckSquare : Square" class="w-4 h-4 stroke-[1.5]" />
                   Tout
                 </button>
                 <button
                   v-if="selectedCount > 0"
                   @click="askBulkDismiss"
                   class="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[var(--ds-rose)] text-white text-[12px] font-medium hover:bg-[#BE123C] transition-colors cursor-pointer"
                 >
                   <Trash2 class="w-3.5 h-3.5 stroke-[1.5]" />
                   Supprimer ({{ selectedCount }})
                 </button>
               </div>
             </div>

             <!-- Alert List (Crystal Clear, Easy to Read) -->
             <div class="flex-1 overflow-y-auto no-scrollbar space-y-3 pb-8">
                <template v-if="filteredAlerts.length">
                   <div 
                     v-for="(alert, idx) in filteredAlerts" 
                     :key="alert.key || idx" 
                     @click="selectMode ? toggleAlertSelection(alert.key) : handleAlertClick(alert)"
                     :class="[
                       'p-4.5 rounded-2xl border-2 transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md relative group',
                       selectedAlertKeys.has(alert.key) 
                         ? 'bg-indigo-50 border-indigo-400' 
                         : 'bg-white border-slate-200/90 hover:border-indigo-300',
                       getAlertMeta(alert).borderAccent
                     ]"
                   >
                     <!-- Top Meta Row -->
                     <div class="flex items-center justify-between gap-2 mb-2">
                       <div class="flex items-center gap-2 min-w-0">
                         <!-- Checkbox (in select mode) -->
                         <button v-if="selectMode" @click.stop="toggleAlertSelection(alert.key)" class="shrink-0 cursor-pointer">
                           <component :is="selectedAlertKeys.has(alert.key) ? CheckSquare : Square" :class="['w-4 h-4', selectedAlertKeys.has(alert.key) ? 'text-indigo-600' : 'text-slate-400']" />
                         </button>

                         <!-- Category Icon Pill -->
                         <div :class="['w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-2xs', getAlertMeta(alert).iconBg]">
                           <component :is="getAlertMeta(alert).icon" class="w-3.5 h-3.5 stroke-[2.4]" />
                         </div>

                         <!-- Category Tag -->
                         <span :class="['px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border', getAlertMeta(alert).badgeClass]">
                           {{ getAlertMeta(alert).category }}
                         </span>

                         <!-- Alert Code Pill if exists -->
                         <span v-if="alert.code" class="text-[8px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200/80">
                           {{ alert.code }}
                         </span>
                       </div>

                       <!-- Timestamp & Delete Button -->
                       <div class="flex items-center gap-2 shrink-0">
                         <span v-if="alert.alertAt" class="text-[10px] font-bold text-slate-400 tabular-nums">
                           {{ formatAlertDateTime(alert.alertAt) }}
                         </span>
                         <button 
                           v-if="authStore.isAdmin && alert.key && !selectMode" 
                           @click.stop="askDismissAlert(alert)" 
                           class="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer" 
                           title="Mettre dans la corbeille"
                         >
                           <Trash2 class="w-3.5 h-3.5" />
                         </button>
                       </div>
                     </div>

                     <!-- Message Body (Easy to Read, High Contrast) -->
                     <p class="text-[13px] font-black text-slate-900 leading-snug tracking-tight">
                       {{ alert.message }}
                     </p>

                     <!-- Bottom Action Indicator Bar -->
                     <div class="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-indigo-600">
                       <span class="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                         <span>{{ getAlertMeta(alert).actionText }}</span>
                         <ArrowRight class="w-3.5 h-3.5 stroke-[2.5]" />
                       </span>
                       <span class="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Cliquez pour agir</span>
                     </div>
                   </div>
                </template>

                <div v-else class="flex flex-col items-center justify-center py-24 text-center space-y-3">
                   <div class="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center shadow-xs">
                     <CheckCircle2 class="w-7 h-7 stroke-[2]" />
                   </div>
                   <div>
                     <p class="text-xs font-black text-slate-700 uppercase tracking-wider">Tout est en ordre</p>
                     <p class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Aucune notification active dans cette catégorie</p>
                   </div>
                </div>
             </div>
             </template>

             <!-- VIEW 2: TRASH (CORBEILLE) - SUPER ADMIN ONLY -->
             <template v-else-if="authStore.isSuperAdmin">
               <!-- Search & Filters in Trash -->
               <div class="space-y-2 mb-3 shrink-0">
                 <div class="relative w-full">
                   <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                   <input
                     v-model="trashSearch"
                     placeholder="Filtrer les notifications supprimées..."
                     class="w-full h-8.5 pl-8 pr-3 text-xs font-bold text-slate-800 bg-white border border-slate-200/90 rounded-xl focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 outline-none"
                   />
                 </div>

                 <!-- Quick Filter Pills for Trash -->
                 <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                   <button
                     v-for="f in alertFilterOptions"
                     :key="'trash-f-' + f.key"
                     @click="activeTrashFilter = f.key"
                     :class="[
                       'px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 cursor-pointer border',
                       activeTrashFilter === f.key
                         ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                         : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100 hover:text-slate-800'
                     ]"
                   >
                     <span>{{ f.label }}</span>
                     <span class="text-[8px] opacity-75 tabular-nums">({{ trashFilterCounts[f.key] || 0 }})</span>
                   </button>
                 </div>
               </div>

               <!-- Trash Toolbar -->
               <div class="flex items-center justify-between mb-3 px-1 shrink-0">
                 <div class="flex items-center gap-2">
                   <button
                     @click="trashSelectMode = !trashSelectMode; if (!trashSelectMode) selectedTrashIds.clear();"
                     :class="[
                       'text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer px-2 py-1 rounded-lg border transition-all',
                       trashSelectMode ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                     ]"
                   >
                     <component :is="trashSelectMode ? CheckSquare : Square" class="w-3.5 h-3.5" />
                     <span>{{ trashSelectMode ? 'Quitter sélection' : 'Sélectionner' }}</span>
                   </button>
                   <button
                     v-if="trashSelectMode"
                     @click="toggleTrashSelectAll"
                     class="text-[9px] font-black uppercase tracking-wider text-slate-500 hover:text-slate-800 cursor-pointer"
                   >
                     {{ allFilteredTrashSelected ? 'Tout désélectionner' : 'Tout sélectionner' }}
                   </button>
                   <button
                     @click="fetchTrashAlerts"
                     class="p-1 text-slate-400 hover:text-slate-800 rounded-lg transition-colors cursor-pointer"
                     title="Rafraîchir la corbeille"
                   >
                     <RefreshCcw :class="['w-3.5 h-3.5', loadingTrash ? 'animate-spin' : '']" />
                   </button>
                 </div>

                 <div class="flex items-center gap-1.5">
                   <template v-if="trashSelectMode && selectedTrashIds.size > 0">
                     <button
                       @click="bulkRestoreSelectedTrash"
                       class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                     >
                       <RotateCcw class="w-3 h-3" />
                       Restaurer ({{ selectedTrashIds.size }})
                     </button>
                     <button
                       @click="askBulkPermanentDeleteSelected"
                       class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[9px] font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                     >
                       <Trash2 class="w-3 h-3" />
                       Supprimer ({{ selectedTrashIds.size }})
                     </button>
                   </template>

                   <template v-else-if="trashedAlerts.length">
                     <button
                       @click="restoreAllTrash"
                       class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer"
                     >
                       <RotateCcw class="w-3 h-3" />
                       Tout restaurer
                     </button>
                     <button
                       @click="askEmptyTrash"
                       class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[9px] font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                     >
                       <Trash2 class="w-3 h-3" />
                       Vider la corbeille
                     </button>
                   </template>
                 </div>
               </div>

               <!-- Trash Alert List -->
               <div class="flex-1 overflow-y-auto no-scrollbar space-y-3 pb-8">
                 <div v-if="loadingTrash" class="flex flex-col items-center justify-center py-24 text-center space-y-3">
                   <LoaderIcon class="w-7 h-7 text-indigo-600 animate-spin" />
                   <p class="text-xs font-bold text-slate-500">Chargement de la corbeille...</p>
                 </div>

                 <template v-else-if="filteredTrashedAlerts.length">
                   <div
                     v-for="item in filteredTrashedAlerts"
                     :key="item._id"
                     @click="trashSelectMode ? toggleTrashSelection(item._id) : null"
                     :class="[
                       'p-4 rounded-2xl border-2 transition-all space-y-2 relative',
                       trashSelectMode && selectedTrashIds.has(item._id)
                         ? 'border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-500/20'
                         : 'border-slate-200/90 bg-white shadow-xs'
                     ]"
                   >
                     <!-- Top Info Row -->
                     <div class="flex items-center justify-between gap-2">
                       <div class="flex items-center gap-2 min-w-0">
                         <button v-if="trashSelectMode" @click.stop="toggleTrashSelection(item._id)" class="cursor-pointer shrink-0">
                           <component :is="selectedTrashIds.has(item._id) ? CheckSquare : Square" :class="['w-4 h-4', selectedTrashIds.has(item._id) ? 'text-indigo-600' : 'text-slate-400']" />
                         </button>
                         <span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                           {{ item.code || 'ALERTE' }}
                         </span>
                         <span v-if="item.createdAt" class="text-[9px] font-bold text-slate-400 tabular-nums">
                           Supprimée le {{ formatAlertDateTime(item.createdAt) }}
                         </span>
                       </div>
                       <span v-if="item.dismissedBy?.firstName" class="text-[9px] font-bold text-slate-500">
                         par {{ item.dismissedBy.firstName }}
                       </span>
                     </div>

                     <!-- Message -->
                     <p class="text-[12px] font-bold text-slate-800 leading-snug">
                       {{ item.message || item.key }}
                     </p>

                     <!-- Action Buttons -->
                     <div class="pt-2 border-t border-slate-100 flex items-center justify-end gap-2" @click.stop>
                       <button
                         @click="restoreTrashedAlert(item)"
                         class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer"
                       >
                         <RotateCcw class="w-3.5 h-3.5" />
                         Restaurer
                       </button>
                       <button
                         @click="askPermanentDeleteTrashedAlert(item)"
                         class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer"
                         title="Supprimer définitivement (mot de passe requis)"
                       >
                         <Trash2 class="w-3.5 h-3.5" />
                         Supprimer définitivement
                       </button>
                     </div>
                   </div>
                 </template>

                 <div v-else class="flex flex-col items-center justify-center py-24 text-center space-y-3">
                   <div class="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 border border-slate-200 flex items-center justify-center shadow-xs">
                     <Trash2 class="w-7 h-7 stroke-[1.8]" />
                   </div>
                   <div>
                     <p class="text-xs font-black text-slate-700 uppercase tracking-wider">
                       {{ trashSearch || activeTrashFilter !== 'all' ? 'Aucune notification correspondante' : 'La corbeille est vide' }}
                     </p>
                     <p class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                       {{ trashSearch || activeTrashFilter !== 'all' ? 'Essayez un autre mot-clé ou filtre' : 'Aucune alerte supprimée pour le moment' }}
                     </p>
                   </div>
                 </div>
               </div>
             </template>
          </div>
       </transition>

       <!-- Calculator Slider Drawer (Side Slider like month calendar) -->
       <AppCalculatorDrawer />
    </Teleport>
    <PasswordConfirmDialog
      :open="showTrashDeletePwd"
      @update:open="(val: boolean) => { if (!val) { showTrashDeletePwd = false; pendingTrashDeleteId = null; isBulkTrashDelete = false; } }"
      v-model:password="trashDeletePwd"
      title="Sécurité"
      subtitle="Suppression Définitive"
      :description="isBulkTrashDelete ? `Entrez votre mot de passe pour supprimer définitivement ${selectedTrashIds.size} notification(s) de la base de données.` : 'Entrez votre mot de passe pour supprimer définitivement cette notification de la base de données.'"
      :confirm-label="isBulkTrashDelete ? `Supprimer (${selectedTrashIds.size})` : 'Supprimer Définitivement'"
      variant="danger"
      :loading="trashDeleting"
      :error="trashDeleteError ? 'Mot de passe incorrect.' : (trashDeleteServerError ? 'Erreur serveur. Réessayez.' : '')"
      @confirm="confirmPermanentDeleteTrash"
    />
    <Dialog v-model:open="showOnlineUsersModal">
      <DialogContent close-variant="dark" class="sm:max-w-md bg-[var(--ds-surface)] rounded-[20px] p-0 overflow-hidden text-[var(--ds-text)]">
        <DialogHeader class="p-5 border-b border-[var(--ds-border)]">
          <div class="flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-[14px] bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
              <Radio class="w-5 h-5 stroke-[1.75]" />
            </div>
            <div>
              <DialogTitle class="text-[18px] font-semibold text-[var(--ds-text)]">Opérateurs en ligne</DialogTitle>
              <DialogDescription class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5 ds-num">
                {{ socketStore.onlineCount }} connecté{{ socketStore.onlineCount !== 1 ? 's' : '' }} en temps réel
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <div class="p-5 max-h-[60vh] overflow-y-auto space-y-4">
          <template v-if="directoryUsers.length">
            <div>
              <p class="text-[12px] font-medium text-[var(--ds-emerald)] mb-2 flex items-center gap-2 ds-num">
                <span class="w-2 h-2 rounded-full bg-[var(--ds-emerald)]"></span>
                En ligne — {{ onlineUsersCount }}
              </p>
              <div class="space-y-2">
                <div v-for="u in directoryUsers.filter(x => x.online)" :key="u._id"
                  class="flex items-center gap-3 p-3 rounded-[14px] bg-[#ECFDF5]/60 border border-[var(--ds-green-border)]">
                  <Avatar class="w-9 h-9 shrink-0">
                    <AvatarFallback class="bg-[#059669] text-white font-semibold text-[12px]">
                      {{ (u.firstName || u.name || '?').charAt(0).toUpperCase() }}
                    </AvatarFallback>
                  </Avatar>
                  <div class="flex-1 min-w-0">
                    <p class="text-[14px] font-medium text-[var(--ds-text)] truncate">{{ u.firstName }} {{ u.lastName }}</p>
                    <p class="text-[12px] text-[var(--ds-text-secondary)]">{{ roleLabel(u.role) }}</p>
                  </div>
                  <Badge variant="green" class="shrink-0">
                    <template v-if="devicesFor(u).some(d => d === 'phone' || d === 'mobile') && devicesFor(u).some(d => d === 'pc' || d === 'desktop')">
                      <Monitor class="w-3 h-3" /> PC · <Smartphone class="w-3 h-3" /> Tél
                    </template>
                    <template v-else-if="devicesFor(u).some(d => d === 'phone' || d === 'mobile')">
                      <Smartphone class="w-3 h-3" /> Tél
                    </template>
                    <template v-else>
                      <Monitor class="w-3 h-3" /> PC
                    </template>
                  </Badge>
                </div>
              </div>
            </div>
            <div v-if="directoryUsers.length - onlineUsersCount > 0">
              <p class="text-[12px] font-medium text-[var(--ds-text-secondary)] mb-2 flex items-center gap-2 pt-1 ds-num">
                <span class="w-2 h-2 rounded-full bg-[#9CA3AF]"></span>
                Hors ligne — {{ directoryUsers.length - onlineUsersCount }}
              </p>
              <div class="space-y-2">
                <div v-for="u in directoryUsers.filter(x => !x.online)" :key="u._id"
                  class="flex items-center gap-3 p-3 rounded-[14px] bg-[#F4F5FB] opacity-75">
                  <Avatar class="w-9 h-9 shrink-0">
                    <AvatarFallback class="bg-[#E8EAF2] text-[var(--ds-text-secondary)] font-semibold text-[12px]">
                      {{ (u.firstName || u.name || '?').charAt(0).toUpperCase() }}
                    </AvatarFallback>
                  </Avatar>
                  <div class="flex-1 min-w-0">
                    <p class="text-[14px] font-medium text-[var(--ds-text)] truncate">{{ u.firstName }} {{ u.lastName }}</p>
                    <p class="text-[12px] text-[var(--ds-text-secondary)]">{{ roleLabel(u.role) }}</p>
                  </div>
                  <Badge variant="gray">Hors ligne</Badge>
                </div>
              </div>
            </div>
          </template>
          <EmptyState
            v-else
            :icon="Radio"
            title="Aucun utilisateur trouvé"
            description="Aucun opérateur n’est enregistré."
          />
        </div>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="showVidangeDialog">
      <DialogContent hideClose class="sm:max-w-xl max-h-[92vh] flex flex-col bg-white border border-slate-200/90 shadow-[0_30px_90px_-20px_rgba(15,23,42,0.4)] rounded-[2.5rem] p-0 overflow-hidden text-slate-800">
        <!-- Header -->
        <DialogHeader class="px-8 py-5.5 bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/90 text-white relative overflow-hidden shrink-0">
          <!-- Ambient Decorative Glow -->
          <div class="absolute -top-12 -right-12 w-48 h-48 bg-amber-500/15 rounded-full blur-3xl pointer-events-none"></div>
          <div class="absolute -bottom-10 -left-10 w-36 h-36 bg-amber-600/10 rounded-full blur-2xl pointer-events-none"></div>
          
          <!-- Custom Close Button -->
          <button 
            type="button" 
            @click="showVidangeDialog = false" 
            class="absolute top-5 right-5 z-20 w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white/80 hover:text-white flex items-center justify-center transition-all duration-200 hover:rotate-90 active:scale-95 cursor-pointer"
            title="Fermer"
          >
            <X class="w-4 h-4" />
          </button>

          <div class="flex items-center gap-4 relative z-10">
            <!-- Icon with Glow -->
            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500/25 to-amber-600/15 border border-amber-400/30 flex items-center justify-center shadow-lg shadow-amber-950/40 text-amber-400 shrink-0">
              <Droplets class="w-6 h-6 stroke-[2.2]" />
            </div>

            <div class="min-w-0 flex-1 pr-8">
              <div class="flex items-center gap-1.5 text-amber-400/90 text-[9px] font-black uppercase tracking-[0.22em]">
                <Wrench class="w-3 h-3" />
                <span>Entretien & Service Moteur</span>
              </div>
              <DialogTitle class="text-xl font-black uppercase tracking-tight text-white mt-0.5">
                Nouvelle <span class="bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-200 bg-clip-text text-transparent">Vidange</span>
              </DialogTitle>
              
              <!-- Vehicle Info Pills -->
              <div class="flex items-center flex-wrap gap-2 mt-1.5">
                <span class="text-xs font-black text-white uppercase tracking-tight">
                  {{ selectedCarForVidange?.carBrand }} {{ selectedCarForVidange?.carModel }}
                </span>
                <span v-if="selectedCarForVidange?.carMatricule" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-900/90 border border-white/20 text-[10px] font-mono font-black text-amber-200 tabular-nums shadow-inner">
                  <Car class="w-3 h-3 text-amber-400" />
                  {{ selectedCarForVidange?.carMatricule }}
                </span>
                <span v-if="selectedCarForVidange?.currentMileage" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/30 text-[9px] font-black text-amber-300 tabular-nums">
                  <Gauge class="w-2.5 h-2.5" />
                  {{ selectedCarForVidange?.currentMileage.toLocaleString() }} KM
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        <!-- Body Content (Scrollable) -->
        <div class="p-6 sm:p-7 space-y-4 overflow-y-auto flex-1 no-scrollbar">
          
          <!-- Section 1: Kilométrage & Seuil Prévu -->
          <div class="bg-gradient-to-b from-amber-50/60 via-white to-slate-50/70 border border-amber-200/70 rounded-2xl p-4 shadow-2xs space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Gauge class="w-3.5 h-3.5 text-amber-600" />
                Kilométrage & Intervalle
              </span>
              <span class="text-[9px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 border border-amber-300/60 uppercase tracking-widest tabular-nums">
                +{{ (Math.max(0, (vidangeForm.nextChangeMileage || 0) - (vidangeForm.mileageAtChange || 0))).toLocaleString() }} KM Prévus
              </span>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-1">
                <Label class="text-[9px] font-black uppercase tracking-widest text-slate-500 pl-1">KM au Compteur</Label>
                <div class="relative">
                  <Input 
                    type="number" 
                    v-model.number="vidangeForm.mileageAtChange" 
                    @input="onVidangeMileageChange" 
                    class="h-11 pl-3.5 pr-12 bg-white border-slate-200/90 rounded-xl font-black text-sm text-slate-900 tabular-nums shadow-2xs focus:ring-4 focus:ring-amber-500/10 focus:border-amber-400" 
                  />
                  <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-400 uppercase tracking-wider pointer-events-none">KM</span>
                </div>
              </div>

              <div class="space-y-1">
                <Label class="text-[9px] font-black uppercase tracking-widest text-amber-700 pl-1">Prochaine Vidange</Label>
                <div class="relative">
                  <Input 
                    type="number" 
                    v-model.number="vidangeForm.nextChangeMileage" 
                    class="h-11 pl-3.5 pr-12 bg-amber-500/10 border-amber-300/90 rounded-xl font-black text-sm text-amber-950 tabular-nums shadow-2xs focus:ring-4 focus:ring-amber-500/10 focus:border-amber-500" 
                  />
                  <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-amber-700 uppercase tracking-wider pointer-events-none">KM</span>
                </div>
              </div>
            </div>

            <!-- Quick Interval Preset Pills -->
            <div class="flex items-center gap-1.5 pt-1 border-t border-amber-100/70">
              <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Raccourcis :</span>
              <div class="flex items-center gap-1.5 flex-wrap">
                <button 
                  v-for="interval in [5000, 10000, 15000, 20000]" 
                  :key="interval" 
                  type="button" 
                  @click="applyVidangeInterval(interval)" 
                  :class="[
                    'px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer border',
                    selectedVidangeInterval === interval 
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs shadow-amber-600/30' 
                      : 'bg-white text-slate-600 border-slate-200/90 hover:border-amber-300 hover:bg-amber-50/50'
                  ]"
                >
                  +{{ interval / 1000 }}k KM
                </button>
              </div>
            </div>
          </div>

          <!-- Section 2: Huile & Filtres -->
          <div class="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4 shadow-2xs space-y-3">
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <Label class="text-[10px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Droplets class="w-3.5 h-3.5 text-indigo-600" />
                  Type d'Huile Moteur
                </Label>
                <span class="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Viscosité</span>
              </div>
              <Input 
                v-model="vidangeForm.oilType" 
                placeholder="ex: 5W40 Synthétique" 
                class="h-11 bg-white border-slate-200/90 rounded-xl font-bold text-xs text-slate-800 focus:ring-4 focus:ring-indigo-600/10 focus:border-indigo-500" 
              />
              
              <!-- Quick Oil Type Chips -->
              <div class="flex items-center gap-1.5 flex-wrap pt-0.5">
                <button 
                  v-for="oil in commonOilTypes" 
                  :key="oil" 
                  type="button" 
                  @click="vidangeForm.oilType = oil" 
                  :class="[
                    'px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer border',
                    vidangeForm.oilType === oil 
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs shadow-indigo-600/30' 
                      : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'
                  ]"
                >
                  {{ oil }}
                </button>
              </div>
            </div>

            <!-- Filters Selection Checkboxes -->
            <div class="pt-2.5 border-t border-slate-200/70 space-y-1.5">
              <span class="text-[9px] font-black uppercase tracking-wider text-slate-500">Filtres Remplacés :</span>
              <div class="grid grid-cols-2 gap-2">
                <button 
                  v-for="f in vidangeFilterOptions" 
                  :key="f" 
                  type="button" 
                  @click="toggleVidangeFilter(f)"
                  :class="[
                    'flex items-center justify-between px-3 py-2 rounded-xl text-[10px] font-bold transition-all border cursor-pointer',
                    selectedVidangeFilters.includes(f)
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300/80 shadow-2xs'
                      : 'bg-white text-slate-600 border-slate-200/80 hover:bg-slate-50'
                  ]"
                >
                  <span>{{ f }}</span>
                  <Check v-if="selectedVidangeFilters.includes(f)" class="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                  <span v-else class="w-3.5 h-3.5 rounded border border-slate-300"></span>
                </button>
              </div>
            </div>
          </div>

          <!-- Section 3: Date & Coût -->
          <div class="grid grid-cols-2 gap-3.5">
            <div class="space-y-1">
              <Label class="text-[9px] font-black uppercase tracking-widest text-slate-500 pl-1 flex items-center gap-1.5">
                <Calendar class="w-3 h-3 text-slate-400" />
                Date du Service
              </Label>
              <Input 
                type="date" 
                v-model="vidangeForm.date" 
                class="h-11 bg-white border-slate-200/90 rounded-xl font-bold text-xs text-slate-800 focus:ring-4 focus:ring-slate-900/5 focus:border-slate-800" 
              />
            </div>

            <div class="space-y-1">
              <Label class="text-[9px] font-black uppercase tracking-widest text-emerald-700 pl-1 flex items-center gap-1.5">
                <Wallet class="w-3 h-3 text-emerald-600" />
                Coût du Service
              </Label>
              <div class="relative">
                <Input 
                  type="number" 
                  step="0.5" 
                  v-model.number="vidangeForm.amount" 
                  placeholder="0.00" 
                  class="h-11 pl-3.5 pr-14 bg-emerald-50/60 border-emerald-200 rounded-xl font-black text-sm text-emerald-950 tabular-nums focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500" 
                />
                <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-emerald-700 uppercase tracking-wider pointer-events-none">TND</span>
              </div>
            </div>
          </div>

          <!-- Section 4: Notes / Observations -->
          <div class="space-y-1">
            <Label class="text-[9px] font-black uppercase tracking-widest text-slate-500 pl-1 flex items-center gap-1.5">
              <FileText class="w-3 h-3 text-slate-400" />
              Observations & Garage
            </Label>
            <textarea 
              v-model="vidangeForm.notes" 
              rows="2"
              class="w-full p-3 rounded-xl border border-slate-200/90 bg-white text-xs font-medium text-slate-800 focus:ring-4 focus:ring-amber-500/10 focus:border-amber-400 outline-none transition-all resize-none shadow-2xs" 
              placeholder="Nom du garage, marque de l'huile (ex: Total Quartz, Castrol), remarques..."
            ></textarea>
          </div>
        </div>

        <!-- Pinned Footer Actions -->
        <div class="flex items-center gap-3 p-4 sm:p-5 border-t border-slate-100 bg-slate-50/90 shrink-0">
          <Button 
            variant="outline" 
            type="button" 
            @click="showVidangeDialog = false" 
            class="w-1/3 h-12 rounded-xl text-slate-600 font-black uppercase text-[10px] tracking-wider border-slate-200 hover:bg-slate-100 transition-all cursor-pointer"
          >
            Annuler
          </Button>
          <Button 
            @click="submitVidange" 
            :disabled="submittingVidange || !vidangeForm.mileageAtChange"
            class="flex-1 h-12 bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800 text-white rounded-xl font-black uppercase tracking-wider text-[11px] shadow-lg shadow-amber-600/25 transition-all active:scale-[0.98] gap-2 cursor-pointer disabled:opacity-50"
          >
            <LoaderIcon v-if="submittingVidange" class="w-4 h-4 animate-spin" />
            <CheckCircle2 v-else class="w-4 h-4" />
            {{ submittingVidange ? 'Enregistrement en cours...' : 'Enregistrer la Vidange' }}
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="showVisiteDialog">
      <DialogContent class="sm:max-w-xl bg-white/95 backdrop-blur-2xl border border-white/80 shadow-[0_25px_70px_-15px_rgba(15,23,42,0.25)] rounded-[2.5rem] p-0 overflow-hidden">
        <DialogHeader class="p-7 bg-gradient-to-r from-rose-600 to-rose-700 text-white relative">
          <div class="flex items-center gap-4 relative z-10">
            <div class="w-13 h-13 bg-white/20 rounded-2xl flex items-center justify-center shadow-lg border border-white/30">
              <ShieldCheck class="w-6 h-6 text-white stroke-[2.2]" />
            </div>
            <div>
              <DialogTitle class="text-xl font-black uppercase tracking-tight">Visite <span class="text-rose-200">Technique</span></DialogTitle>
              <DialogDescription class="text-rose-100 font-bold uppercase text-[9px] tracking-wider mt-0.5">
                {{ selectedCarForVisite?.carBrand }} {{ selectedCarForVisite?.carModel }} — {{ selectedCarForVisite?.carMatricule }}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div class="p-7 space-y-5">
          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <Label class="text-[9px] font-black uppercase tracking-widest text-slate-400 pl-1">Date du service</Label>
              <Input type="date" v-model="visiteForm.date" class="h-12 bg-slate-50/80 border-slate-200/80 rounded-2xl font-bold" />
            </div>
            <div class="space-y-1.5">
              <Label class="text-[9px] font-black uppercase tracking-widest text-slate-400 pl-1">Résultat</Label>
              <select v-model="visiteForm.result" class="w-full h-12 bg-slate-50/80 border border-slate-200/80 rounded-2xl px-3 text-xs font-bold text-slate-800 outline-none focus:ring-4 focus:ring-rose-500/10 focus:border-rose-400">
                <option value="pass">FAVORABLE (Validée)</option>
                <option value="fail">DÉFAVORABLE (Échouée)</option>
              </select>
            </div>
          </div>

          <div class="space-y-1.5">
            <Label class="text-[9px] font-black uppercase tracking-widest text-rose-600 pl-1">Prochaine Visite</Label>
            <Input type="date" v-model="visiteForm.nextVisitDate" class="h-12 rounded-2xl bg-rose-50 border-rose-200 text-rose-700 font-black" />
          </div>

          <div class="space-y-1.5">
            <Label class="text-[9px] font-black uppercase tracking-widest text-emerald-600 pl-1">Coût (TND)</Label>
            <Input type="number" v-model.number="visiteForm.cost" placeholder="0.00" class="h-13 rounded-2xl text-base font-black bg-emerald-50/70 border-emerald-200/80 text-emerald-800" />
          </div>

          <div class="space-y-1.5">
            <Label class="text-[9px] font-black uppercase tracking-widest text-slate-400 pl-1">Notes & Observations</Label>
            <textarea v-model="visiteForm.notes" class="w-full h-20 p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 text-xs font-medium focus:bg-white focus:ring-4 focus:ring-rose-500/10 focus:border-rose-400 outline-none transition-all" placeholder="Détails sur la visite..."></textarea>
          </div>

          <Button 
            @click="submitVisite" 
            :disabled="submittingVisite || !visiteForm.date || !visiteForm.nextVisitDate"
            class="w-full h-14 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg shadow-rose-600/25 transition-all active:scale-[0.98] gap-2.5 cursor-pointer"
          >
            <LoaderIcon v-if="submittingVisite" class="w-4 h-4 animate-spin" />
            {{ submittingVisite ? 'Enregistrement...' : 'Valider la Visite' }}
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    <!-- Quick Assurance Renewal Dialog -->
    <Dialog v-model:open="showAssuranceDialog">
      <DialogContent class="sm:max-w-xl bg-white/95 backdrop-blur-2xl border border-white/80 shadow-[0_25px_70px_-15px_rgba(15,23,42,0.25)] rounded-[2.5rem] p-0 overflow-hidden flex flex-col max-h-[90vh]">
        <!-- Dialog Header -->
        <DialogHeader class="p-6 sm:p-7 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white relative shrink-0">
          <div class="flex items-center gap-4 relative z-10">
            <div class="w-13 h-13 bg-gradient-to-br from-blue-500/25 to-blue-600/15 border border-blue-400/30 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-950/40 text-blue-400 shrink-0">
              <ShieldCheck class="w-6 h-6 stroke-[2.2]" />
            </div>

            <div class="min-w-0 flex-1 pr-8">
              <div class="flex items-center gap-1.5 text-blue-400/90 text-[9px] font-black uppercase tracking-[0.22em]">
                <FileText class="w-3 h-3" />
                <span>Assurance & Conformité Véhicule</span>
              </div>
              <DialogTitle class="text-xl font-black uppercase tracking-tight text-white mt-0.5">
                Renouvellement <span class="bg-gradient-to-r from-blue-400 via-sky-300 to-indigo-200 bg-clip-text text-transparent">Assurance</span>
              </DialogTitle>
              
              <!-- Vehicle Info Pills -->
              <div class="flex items-center flex-wrap gap-2 mt-1.5">
                <span class="text-xs font-black text-white uppercase tracking-tight">
                  {{ selectedCarForAssurance?.carBrand }} {{ selectedCarForAssurance?.carModel }}
                </span>
                <span v-if="selectedCarForAssurance?.carMatricule" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-900/90 border border-white/20 text-[10px] font-mono font-black text-blue-200 tabular-nums shadow-inner">
                  <Car class="w-3 h-3 text-blue-400" />
                  {{ selectedCarForAssurance?.carMatricule }}
                </span>
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-400/30 text-[9px] font-black text-blue-300 uppercase">
                  {{ selectedCarForAssurance?.message || 'Alerte Expiration' }}
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        <!-- Body Content (Scrollable) -->
        <div class="p-6 sm:p-7 space-y-4 overflow-y-auto flex-1 no-scrollbar">
          
          <!-- Section 1: Validité & Durée -->
          <div class="bg-gradient-to-b from-blue-50/60 via-white to-slate-50/70 border border-blue-200/70 rounded-2xl p-4 shadow-2xs space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Calendar class="w-3.5 h-3.5 text-blue-600" />
                Période de Couverture
              </span>
              <span class="text-[9px] font-black px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-800 border border-blue-300/60 uppercase tracking-widest tabular-nums">
                {{ selectedAssuranceDuration === 12 ? '1 An (12 Mois)' : selectedAssuranceDuration === 6 ? '6 Mois' : `${selectedAssuranceDuration} Mois` }}
              </span>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-1">
                <Label class="text-[9px] font-black uppercase tracking-widest text-slate-500 pl-1">Date d'Effet / Début</Label>
                <Input 
                  type="date" 
                  v-model="assuranceForm.date" 
                  class="h-11 bg-white border-slate-200/90 rounded-xl font-bold text-xs text-slate-900 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400" 
                />
              </div>

              <div class="space-y-1">
                <Label class="text-[9px] font-black uppercase tracking-widest text-blue-700 pl-1">Nouvelle Échéance</Label>
                <Input 
                  type="date" 
                  v-model="assuranceForm.nextInsuranceDate" 
                  class="h-11 bg-blue-50/80 border-blue-300/90 rounded-xl font-black text-xs text-blue-950 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500" 
                />
              </div>
            </div>

            <!-- Quick Duration Preset Pills -->
            <div class="flex items-center gap-1.5 pt-1 border-t border-blue-100/70">
              <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Durée :</span>
              <div class="flex items-center gap-1.5 flex-wrap">
                <button 
                  v-for="duration in [3, 6, 12]" 
                  :key="duration" 
                  type="button" 
                  @click="applyAssuranceDuration(duration)" 
                  :class="[
                    'px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer border',
                    selectedAssuranceDuration === duration 
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs shadow-blue-600/30' 
                      : 'bg-white text-slate-600 border-slate-200/90 hover:border-blue-300 hover:bg-blue-50/50'
                  ]"
                >
                  {{ duration === 12 ? '1 An (12 Mois)' : `${duration} Mois` }}
                </button>
              </div>
            </div>
          </div>


          <!-- Section 3: Coût / Montant & Auto Dépense -->
          <div class="bg-gradient-to-br from-emerald-50/80 via-white to-slate-50/80 border border-emerald-200/80 rounded-2xl p-4 shadow-2xs space-y-2">
            <div class="flex items-center justify-between">
              <Label class="text-[10px] font-black uppercase tracking-widest text-emerald-800 flex items-center gap-1.5">
                <Wallet class="w-3.5 h-3.5 text-emerald-600" />
                Montant de la Prime (Enregistré en Dépense)
              </Label>
              <span class="text-[8px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                Automatique
              </span>
            </div>

            <div class="relative">
              <Input 
                type="number" 
                step="0.5" 
                v-model.number="assuranceForm.amount" 
                placeholder="0.00" 
                class="h-12 pl-4 pr-14 bg-white border-emerald-300 rounded-xl font-black text-base text-emerald-950 tabular-nums focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 shadow-inner" 
              />
              <span class="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-black text-emerald-700 uppercase tracking-wider pointer-events-none">TND</span>
            </div>

            <p class="text-[9px] font-bold text-emerald-700/90 flex items-center gap-1 pt-0.5">
              <CheckCircle2 class="w-3 h-3 text-emerald-600 shrink-0" />
              Ce montant sera automatiquement inscrit comme dépense sous la catégorie "Assurance" affectée à ce véhicule.
            </p>
          </div>

          <!-- Section 4: Remarques / Observations -->
          <div class="space-y-1">
            <Label class="text-[9px] font-black uppercase tracking-widest text-slate-500 pl-1 flex items-center gap-1.5">
              <FileText class="w-3 h-3 text-slate-400" />
              Observations & Agence d'Assurance
            </Label>
            <textarea 
              v-model="assuranceForm.notes" 
              rows="2"
              class="w-full p-3 rounded-xl border border-slate-200/90 bg-white text-xs font-medium text-slate-800 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400 outline-none transition-all resize-none shadow-2xs" 
              placeholder="Agence de courtage, formule Tous Risques / Tiers, remarques..."
            ></textarea>
          </div>
        </div>

        <!-- Pinned Footer Actions -->
        <div class="flex items-center gap-3 p-4 sm:p-5 border-t border-slate-100 bg-slate-50/90 shrink-0">
          <Button 
            variant="outline" 
            type="button" 
            @click="showAssuranceDialog = false" 
            class="w-1/3 h-12 rounded-xl text-slate-600 font-black uppercase text-[10px] tracking-wider border-slate-200 hover:bg-slate-100 transition-all cursor-pointer"
          >
            Annuler
          </Button>
          <Button 
            @click="submitAssurance" 
            :disabled="submittingAssurance || !assuranceForm.date || !assuranceForm.nextInsuranceDate"
            class="flex-1 h-12 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white rounded-xl font-black uppercase tracking-wider text-[11px] shadow-lg shadow-blue-600/25 transition-all active:scale-[0.98] gap-2 cursor-pointer disabled:opacity-50"
          >
            <LoaderIcon v-if="submittingAssurance" class="w-4 h-4 animate-spin" />
            <ShieldCheck v-else class="w-4 h-4" />
            {{ submittingAssurance ? 'Enregistrement en cours...' : 'Valider & Enregistrer en Dépense' }}
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    <div 
      v-if="isOffline && !isDismissed" 
      class="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-slate-950/95 backdrop-blur-md text-white px-6 text-center animate-in fade-in duration-500 animate-out fade-out"
    >
      <div class="relative max-w-md w-full bg-slate-900/80 border border-slate-800 rounded-[3rem] p-10 shadow-2xl overflow-hidden flex flex-col items-center">
         <div class="absolute -right-16 -top-16 w-36 h-36 bg-destructive/10 rounded-full blur-[40px]"></div>
         <div class="absolute -left-16 -bottom-16 w-36 h-36 bg-primary/10 rounded-full blur-[40px]"></div>

         <!-- Wifi Off Animated Icon -->
         <div class="w-24 h-24 bg-destructive/10 border-2 border-destructive/20 text-destructive rounded-[2.5rem] flex items-center justify-center mb-8 rotate-3 shadow-inner relative group">
           <WifiOff class="w-12 h-12 stroke-[2] animate-pulse" />
         </div>

         <h2 class="text-3xl font-black uppercase tracking-tight mb-2 italic">
           Connexion <span class="text-primary">Perdue</span>
         </h2>
         <p class="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400 mb-6">
           Impossible de charger les données système
         </p>

         <div class="bg-slate-950/50 border border-slate-850 p-6 rounded-2xl w-full text-left space-y-3 mb-8">
            <p v-if="!isNavigatorOnline" class="text-xs text-slate-400 font-bold leading-relaxed flex items-center gap-2">
              <span class="w-1.5 h-1.5 rounded-full bg-destructive shrink-0"></span>
              Votre connexion réseau est coupée ou indisponible.
            </p>
            <p v-else class="text-xs text-slate-400 font-bold leading-relaxed flex items-center gap-2">
              <span class="w-1.5 h-1.5 rounded-full bg-destructive shrink-0"></span>
              Le serveur de données local ou distant ne répond pas.
            </p>
         </div>

         <div class="w-full flex flex-col gap-3">
           <Button 
             @click="retryConnection" 
             :disabled="retrying"
             class="w-full h-14 bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-primary/20 flex items-center justify-center gap-3 active:scale-95 transition-all cursor-pointer"
           >
             <RefreshCcw :class="['w-5 h-5', retrying ? 'animate-spin' : '']" />
             {{ retrying ? 'Tentative de reconnexion...' : 'Réessayer de charger' }}
           </Button>

           <button 
             type="button"
             @click="dismissOffline"
             class="w-full py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors uppercase tracking-wider cursor-pointer"
           >
             Continuer quand même (Ignorer)
           </button>
         </div>
      </div>
    </div>

    <UpdateBanner />
    <Toast position="top-center" />
  </div>
</template>

<style>
.font-outfit {
  font-family: 'Outfit', sans-serif;
}

body {
  margin: 0;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1), transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.fade-enter-from, .fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.rtl {
  direction: rtl;
}

/* Hide scrollbar for Chrome, Safari and Opera */
.no-scrollbar::-webkit-scrollbar {
  display: none;
}

/* Hide scrollbar for IE, Edge and Firefox */
.no-scrollbar {
  -ms-overflow-style: none;  /* IE and Edge */
  scrollbar-width: none;  /* Firefox */
}

/* ── Modern top-center Toast ─────────────────────────── */
.p-toast {
  width: min(24rem, 92vw) !important;
  max-width: 92vw !important;
  z-index: 9999 !important;
}

.p-toast-message {
  border-radius: 1rem !important;
  box-shadow: 0 12px 32px -8px rgb(2 6 23 / 0.14), 0 4px 12px -4px rgb(2 6 23 / 0.08) !important;
}

.p-toast-message-content {
  padding: 0.875rem 1rem !important;
  gap: 0.75rem !important;
  align-items: flex-start !important;
  border-radius: 1rem !important;
  border: 1px solid rgb(226 232 240 / 0.95) !important;
  background: rgb(255 255 255 / 0.97) !important;
  color: #0f172a !important;
  backdrop-filter: blur(12px);
}

.p-toast-message-success .p-toast-message-content { border-left: 4px solid #10b981 !important; }
.p-toast-message-error .p-toast-message-content { border-left: 4px solid #f43f5e !important; }
.p-toast-message-warn .p-toast-message-content { border-left: 4px solid #f59e0b !important; }
.p-toast-message-info .p-toast-message-content { border-left: 4px solid #0ea5e9 !important; }

.p-toast-message-icon {
  flex-shrink: 0 !important;
  width: 2rem !important;
  height: 2rem !important;
  margin-top: 0.125rem !important;
  border-radius: 9999px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  font-size: 0.9rem !important;
}
.p-toast-message-success .p-toast-message-icon { background: rgb(16 185 129 / 0.12); color: #059669 !important; }
.p-toast-message-error .p-toast-message-icon { background: rgb(244 63 94 / 0.12); color: #e11d48 !important; }
.p-toast-message-warn .p-toast-message-icon { background: rgb(245 158 11 / 0.14); color: #d97706 !important; }
.p-toast-message-info .p-toast-message-icon { background: rgb(14 165 233 / 0.12); color: #0284c7 !important; }

.p-toast-summary {
  font-weight: 700 !important;
  font-size: 0.875rem !important;
  color: #0f172a !important;
  letter-spacing: -0.01em;
}

.p-toast-detail {
  font-size: 0.8125rem !important;
  line-height: 1.45 !important;
  color: #64748b !important;
  margin-top: 0.125rem !important;
}

.p-toast-close-button {
  align-self: flex-start !important;
  margin-left: 0.25rem !important;
}
.p-toast-close-icon {
  color: rgb(100 116 139 / 0.55) !important;
}

.p-toast-message-enter-active {
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease !important;
}
.p-toast-message-enter-from {
  opacity: 0 !important;
  transform: translateY(-16px) scale(0.96) !important;
}
.p-toast-message-leave-active {
  transition: transform 0.2s ease-in, opacity 0.2s ease-in !important;
}
.p-toast-message-leave-to {
  opacity: 0 !important;
  transform: translateY(-8px) scale(0.98) !important;
}
</style>
