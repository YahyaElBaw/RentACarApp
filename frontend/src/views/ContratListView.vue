<script setup lang="ts">
import { ref, onMounted, onUnmounted, onActivated, reactive, watch, computed, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { contratApi, carApi, clientApi } from '@/api'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { useSocketStore } from '@/stores/socket'
import { useDataCacheStore } from '@/stores/dataCache'
import { 
  Plus, Search, FileText, Eye, Download, ChevronLeft, ChevronRight, Filter, X, Zap, Edit,
  Trash2, RotateCcw, RefreshCw
} from 'lucide-vue-next'
import { 
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell 
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription
} from '@/components/ui/dialog'
import { PasswordConfirmDialog } from '@/components/ui/password-dialog'
import { useToast } from 'primevue/usetoast'
import { handlePasswordError } from '@/composables/usePasswordGuard'

const router = useRouter()
const authStore = useAuthStore()
const socketStore = useSocketStore()
const cacheStore = useDataCacheStore()
const toast = useToast()

const activeTab = ref<'active' | 'trash'>('active')
const contrats = ref<any[]>([])
const cars = ref<any[]>([])
const clients = ref<any[]>([])
const loading = ref(true)
const currentPage = ref(1)
const pageSize = 10
const showFilters = ref(false)
const showSearch = ref(false)
const searchInputRef = ref<HTMLInputElement | null>(null)
const hoverOpenFilter = ref(false)
const hoverOpenNew = ref(false)
const hoverOpenForce = ref(false)
let unsubscribeSocket: Function | null = null

const closeSearch = () => {
  if (!filters.reference) {
    showSearch.value = false
  }
}

watch(showSearch, (val) => {
  if (val) {
    nextTick(() => searchInputRef.value?.focus())
  }
})

const filters = reactive({
  status: '',
  reference: '',
  car: '',
  client: '',
  dateStart: '',
  dateEnd: ''
})

const loadContrats = async () => {
  loading.value = true
  try {
    const data = await contratApi.getAll({ 
      status: filters.status || undefined
    })
    contrats.value = data
  } catch (err) {
    console.error('Failed to load contracts', err)
  } finally {
    loading.value = false
  }
}

let filterDataLoaded = false
const loadFilterData = async () => {
  if (filterDataLoaded) return
  filterDataLoaded = true
  try {
    const [carsData, clientsData] = await Promise.all([
      carApi.getAll(),
      clientApi.getAll()
    ])
    cars.value = carsData.filter((c: any) => !c.disabled)
    clients.value = clientsData.filter((c: any) => !c.disabled)
  } catch (err) {
    filterDataLoaded = false
    console.error('Failed to load filter data', err)
  }
}

watch(showFilters, (open) => {
  if (open) loadFilterData()
})

const handleDataChange = () => {
  loadContrats()
  if (authStore.isSuperAdmin) {
    loadDeletedContrats()
  }
}

onMounted(() => {
  loadContrats()
  if (authStore.isSuperAdmin) {
    loadDeletedContrats()
  }
  unsubscribeSocket = socketStore.onEvent('contract:change', handleDataChange)
  window.addEventListener('contract:change', handleDataChange)
  window.addEventListener('car:change', handleDataChange)
  window.addEventListener('reservation:change', handleDataChange)
  window.addEventListener('focus', handleDataChange)
})

onUnmounted(() => {
  if (unsubscribeSocket) unsubscribeSocket()
  window.removeEventListener('contract:change', handleDataChange)
  window.removeEventListener('car:change', handleDataChange)
  window.removeEventListener('reservation:change', handleDataChange)
  window.removeEventListener('focus', handleDataChange)
})

onActivated(() => {
  handleDataChange()
})

watch(() => filters.status, () => { currentPage.value = 1; loadContrats() })

const filteredContrats = computed(() => {
  let result = contrats.value

  // Text search filter
  if (filters.reference) {
    const search = filters.reference.toLowerCase()
    result = result.filter(c => {
      const refMatch = c.reference?.toLowerCase().includes(search)
      const clientMatch = c.clients?.some((cl: any) => 
        cl.firstName?.toLowerCase().includes(search) || 
        cl.lastName?.toLowerCase().includes(search) || 
        cl.cin?.toLowerCase().includes(search)
      )
      const carMatch = c.car && (
        c.car.brand?.toLowerCase().includes(search) || 
        c.car.model?.toLowerCase().includes(search) || 
        c.car.matricule?.toLowerCase().includes(search)
      )
      return refMatch || clientMatch || carMatch
    })
  }

  // Car filter
  if (filters.car) {
    result = result.filter(c => c.car?._id === filters.car)
  }

  // Client filter
  if (filters.client) {
    result = result.filter(c => 
      c.clients?.some((cl: any) => cl._id === filters.client)
    )
  }

  // Date range filter
  if (filters.dateStart) {
    const start = new Date(filters.dateStart)
    result = result.filter(c => new Date(c.startDate) >= start)
  }
  if (filters.dateEnd) {
    const end = new Date(filters.dateEnd)
    end.setHours(23, 59, 59, 999)
    result = result.filter(c => new Date(c.startDate) <= end)
  }

  return result
})

const totalContratsCount = computed(() => contrats.value.length)
const activeContratsCount = computed(() => contrats.value.filter(c => c.status === 'active').length)
const soonContratsCount = computed(() => contrats.value.filter(c => c.status === 'soon').length)
const closedContratsCount = computed(() => contrats.value.filter(c => c.status === 'terminé' || c.status === 'clôturé').length)

const totalContratPages = computed(() => Math.ceil(filteredContrats.value.length / pageSize))
const paginatedContrats = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredContrats.value.slice(start, start + pageSize)
})

const viewContrat = (id: string) => {
  router.push(`/contrats/${id}`)
}

const editContrat = (id: string) => {
  router.push(`/contrats/${id}?edit=true`)
}

const downloadPdf = async (contrat: any) => {
  try {
     const blob = await contratApi.getPdf(contrat._id)
     const url = window.URL.createObjectURL(blob)
     const link = document.createElement('a')
     link.href = url
     link.setAttribute('download', `contrat-${contrat.reference}.pdf`)
     document.body.appendChild(link)
     link.click()
     link.remove()
  } catch (err) {
     console.error('Failed to download PDF', err)
  }
}

const activeFilterCount = computed(() => {
  let count = 0
  if (filters.status) count++
  if (filters.car) count++
  if (filters.client) count++
  if (filters.dateStart) count++
  if (filters.dateEnd) count++
  return count
})

const clearFilters = () => {
  filters.status = ''
  filters.car = ''
  filters.client = ''
  filters.dateStart = ''
  filters.dateEnd = ''
  currentPage.value = 1
}

const needsReturnMileage = (contrat: any) => {
  return (contrat.status === 'terminé' || contrat.status === 'clôturé') && !contrat.returnMileage
}

const getStatusBadge = (contrat: any) => {
  const status = contrat.status.toLowerCase()
  
  switch (status) {
    case 'soon':
      return { label: 'À VENIR', class: 'bg-blue-50  text-blue-600  border-blue-200/50 ' }
    case 'active': 
      return { label: 'ACTIF', class: 'bg-emerald-50  text-emerald-600  border-emerald-200/50 ' }
    case 'terminé': 
      return { label: 'TERMINÉ', class: 'bg-slate-50  text-slate-500  border-slate-200/50 ' }
    case 'clôturé': 
      return { label: 'CLÔTURÉ', class: 'bg-amber-50  text-amber-600  border-amber-200/50 ' }
    case 'cancelled': 
      return { label: 'ANNULÉ', class: 'bg-rose-50  text-rose-600  border-rose-200/50 ' }
    default: 
      return { label: status.toUpperCase(), class: 'bg-amber-50  text-amber-600  border-amber-200/50 ' }
  }
}

// --- CORBEILLE & SOFT-DELETE MANAGEMENT ---
// Soft delete state (Admin & Super Admin)
const showSoftDeleteDialog = ref(false)
const contratToSoftDelete = ref<any>(null)
const softDeleting = ref(false)

const askSoftDelete = (contrat: any) => {
  contratToSoftDelete.value = contrat
  showSoftDeleteDialog.value = true
}

const confirmSoftDelete = async () => {
  if (!contratToSoftDelete.value?._id) return
  softDeleting.value = true
  try {
    await contratApi.remove(contratToSoftDelete.value._id)
    showSoftDeleteDialog.value = false
    cacheStore.invalidateContrats()
    cacheStore.invalidateCars()
    cacheStore.invalidateReservations()
    cacheStore.invalidateDashboard()
    socketStore.notifyDataChange('contract:change', { action: 'removed' })
    socketStore.notifyDataChange('car:change', { action: 'updated' })
    toast.add({
      severity: 'success',
      summary: 'Corbeille',
      detail: `Le contrat #${contratToSoftDelete.value.reference} a été déplacé dans la corbeille.`,
      life: 3000
    })
    loadContrats()
    if (authStore.isSuperAdmin) {
      loadDeletedContrats()
    }
  } catch (err: any) {
    console.error('Erreur lors de la mise en corbeille:', err)
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err.response?.data?.message || 'Erreur lors du déplacement dans la corbeille',
      life: 4000
    })
  } finally {
    softDeleting.value = false
  }
}

// Corbeille list state (Super Admin only)
const deletedContrats = ref<any[]>([])
const loadingDeleted = ref(false)
const deletedSearch = ref('')
const deletedCurrentPage = ref(1)
const deletedPageSize = 10

const loadDeletedContrats = async () => {
  if (!authStore.isSuperAdmin) return
  loadingDeleted.value = true
  try {
    const data = await contratApi.getDeleted()
    deletedContrats.value = data || []
  } catch (err) {
    console.error('Failed to load deleted contracts', err)
  } finally {
    loadingDeleted.value = false
  }
}

// Restore action
const restoringId = ref<string | null>(null)
const restoreContrat = async (contrat: any) => {
  restoringId.value = contrat._id
  try {
    await contratApi.restore(contrat._id)
    cacheStore.invalidateContrats()
    cacheStore.invalidateCars()
    cacheStore.invalidateReservations()
    cacheStore.invalidateDashboard()
    socketStore.notifyDataChange('contract:change', { action: 'restored' })
    socketStore.notifyDataChange('car:change', { action: 'updated' })
    toast.add({
      severity: 'success',
      summary: 'Contrat restauré',
      detail: `Le contrat #${contrat.reference} a été restauré avec succès.`,
      life: 3000
    })
    await Promise.all([loadDeletedContrats(), loadContrats()])
  } catch (err: any) {
    console.error('Erreur lors de la restauration:', err)
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err.response?.data?.message || 'Impossible de restaurer le contrat',
      life: 4000
    })
  } finally {
    restoringId.value = null
  }
}

// Permanent delete modal state (Super Admin only)
const showPermanentDeleteModal = ref(false)
const contratToPermanentDelete = ref<any>(null)
const permanentDeletePassword = ref('')
const permanentDeleteError = ref('')
const permanentDeleting = ref(false)

const askPermanentDelete = (contrat: any) => {
  contratToPermanentDelete.value = contrat
  permanentDeletePassword.value = ''
  permanentDeleteError.value = ''
  showPermanentDeleteModal.value = true
}

const confirmPermanentDelete = async () => {
  if (!contratToPermanentDelete.value?._id || !permanentDeletePassword.value) return
  permanentDeleting.value = true
  permanentDeleteError.value = ''
  try {
    await contratApi.permanentDelete(contratToPermanentDelete.value._id, permanentDeletePassword.value)
    cacheStore.invalidateContrats()
    cacheStore.invalidateCars()
    cacheStore.invalidateReservations()
    cacheStore.invalidateDashboard()
    socketStore.notifyDataChange('contract:change', { action: 'permanent_deleted' })
    showPermanentDeleteModal.value = false
    permanentDeletePassword.value = ''
    toast.add({
      severity: 'success',
      summary: 'Suppression définitive',
      detail: `Le contrat #${contratToPermanentDelete.value.reference} a été définitivement supprimé.`,
      life: 3000
    })
    await loadDeletedContrats()
  } catch (err: any) {
    console.error('Erreur lors de la suppression définitive:', err)
    if (handlePasswordError(err, toast)) {
      permanentDeleting.value = false
      return
    }
    permanentDeleteError.value = err.response?.data?.message || 'Mot de passe incorrect ou erreur serveur.'
  } finally {
    permanentDeleting.value = false
  }
}

const filteredDeletedContrats = computed(() => {
  let list = deletedContrats.value
  if (!deletedSearch.value) return list
  const q = deletedSearch.value.toLowerCase().trim()
  return list.filter((c: any) => {
    const refMatch = c.reference?.toLowerCase().includes(q)
    const clientMatch = c.clients?.some((cl: any) => 
      cl.firstName?.toLowerCase().includes(q) || 
      cl.lastName?.toLowerCase().includes(q) || 
      cl.cin?.toLowerCase().includes(q) ||
      cl.phone?.toLowerCase().includes(q)
    )
    const carMatch = c.car && (
      c.car.brand?.toLowerCase().includes(q) || 
      c.car.model?.toLowerCase().includes(q) || 
      c.car.matricule?.toLowerCase().includes(q)
    )
    return refMatch || clientMatch || carMatch
  })
})

const paginatedDeletedContrats = computed(() => {
  const start = (deletedCurrentPage.value - 1) * deletedPageSize
  return filteredDeletedContrats.value.slice(start, start + deletedPageSize)
})

const totalDeletedPages = computed(() => Math.ceil(filteredDeletedContrats.value.length / deletedPageSize))
</script>

<template>
  <div class="contrat-list-container space-y-8 p-6 sm:p-8 lg:p-10 max-w-7xl mx-auto">
    <!-- 1. Header Section -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-5">
      <div class="space-y-1">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
            <FileText class="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <h1 class="text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-900">
              Registre <span class="text-indigo-600">des Contrats</span>
            </h1>
            <p class="text-[10px] uppercase tracking-widest font-bold text-slate-400">
              Gestion des locations, éditions de contrats & états des lieux
            </p>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2.5 flex-wrap">
        <Button 
          v-if="authStore.isSuperAdmin" 
          @click="router.push('/contrats/new?force=1')" 
          variant="outline"
          class="h-11 px-4 rounded-xl border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100 font-black uppercase text-[10px] tracking-wider flex items-center gap-2"
          title="Création forcée — ignore les alertes de chevauchement"
        >
          <Zap class="w-4 h-4 stroke-[2.5]" /> Forcer
        </Button>
        <Button 
          @click="router.push('/contrats/new')" 
          class="h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase text-[10px] tracking-widest shadow-lg shadow-indigo-600/20 flex items-center gap-2 active:scale-95 transition-all"
        >
          <Plus class="w-4 h-4 stroke-[3]" /> Nouveau Contrat
        </Button>
      </div>
    </div>

    <!-- Tab Switcher (Visible ONLY for Super Admin) -->
    <div v-if="authStore.isSuperAdmin" class="flex items-center gap-2 bg-slate-100/90 p-1.5 rounded-2xl w-fit border border-slate-200">
      <button 
        @click="activeTab = 'active'"
        :class="[
          'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200',
          activeTab === 'active' 
            ? 'bg-white text-indigo-600 shadow-md shadow-slate-200/50' 
            : 'text-slate-500 hover:text-slate-800'
        ]"
      >
        <FileText class="w-4 h-4 stroke-[2.2]" />
        <span>Contrats Actifs</span>
        <span class="ml-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-50 text-indigo-600 border border-indigo-100">
          {{ totalContratsCount }}
        </span>
      </button>

      <button 
        @click="activeTab = 'trash'; loadDeletedContrats()"
        :class="[
          'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200',
          activeTab === 'trash' 
            ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20' 
            : 'text-slate-500 hover:text-rose-600'
        ]"
      >
        <Trash2 class="w-4 h-4 stroke-[2.2]" />
        <span>Corbeille</span>
        <span 
          :class="[
            'ml-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border',
            activeTab === 'trash' 
              ? 'bg-white/20 text-white border-white/30' 
              : 'bg-rose-50 text-rose-600 border-rose-100'
          ]"
        >
          {{ deletedContrats.length }}
        </span>
      </button>
    </div>

    <!-- Active Contracts View -->
    <div v-if="activeTab === 'active'" class="space-y-8">
      <!-- 2. KPI Summary Bar (Clickable Filter Tabs) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div 
        @click="filters.status = ''"
        :class="[
          'p-5 rounded-3xl bg-white border shadow-xs space-y-1.5 cursor-pointer transition-all',
          !filters.status ? 'border-indigo-500 ring-2 ring-indigo-500/10' : 'border-slate-200/80 hover:border-slate-300'
        ]"
      >
        <div class="flex items-center justify-between text-slate-400">
          <span class="text-[10px] font-black uppercase tracking-wider text-slate-500">Tous les Contrats</span>
          <div class="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center font-bold">
            <FileText class="w-4 h-4" />
          </div>
        </div>
        <div class="text-2xl font-black text-slate-900 font-mono">
          {{ totalContratsCount }}
        </div>
        <div class="text-[10px] font-bold text-slate-400">
          Volume total enregistré
        </div>
      </div>

      <div 
        @click="filters.status = 'active'"
        :class="[
          'p-5 rounded-3xl bg-white border shadow-xs space-y-1.5 cursor-pointer transition-all',
          filters.status === 'active' ? 'border-emerald-500 ring-2 ring-emerald-500/10' : 'border-slate-200/80 hover:border-slate-300'
        ]"
      >
        <div class="flex items-center justify-between text-slate-400">
          <span class="text-[10px] font-black uppercase tracking-wider text-slate-500">En Cours (Actifs)</span>
          <div class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          </div>
        </div>
        <div class="text-2xl font-black text-emerald-600 font-mono">
          {{ activeContratsCount }}
        </div>
        <div class="text-[10px] font-bold text-emerald-600">
          Véhicules actuellement loués
        </div>
      </div>

      <div 
        @click="filters.status = 'soon'"
        :class="[
          'p-5 rounded-3xl bg-white border shadow-xs space-y-1.5 cursor-pointer transition-all',
          filters.status === 'soon' ? 'border-blue-500 ring-2 ring-blue-500/10' : 'border-slate-200/80 hover:border-slate-300'
        ]"
      >
        <div class="flex items-center justify-between text-slate-400">
          <span class="text-[10px] font-black uppercase tracking-wider text-slate-500">À Venir</span>
          <div class="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <span class="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
          </div>
        </div>
        <div class="text-2xl font-black text-blue-600 font-mono">
          {{ soonContratsCount }}
        </div>
        <div class="text-[10px] font-bold text-blue-600">
          Départs programmés
        </div>
      </div>

      <div 
        @click="filters.status = 'clôturé'"
        :class="[
          'p-5 rounded-3xl bg-white border shadow-xs space-y-1.5 cursor-pointer transition-all',
          filters.status === 'clôturé' ? 'border-slate-500 ring-2 ring-slate-500/10' : 'border-slate-200/80 hover:border-slate-300'
        ]"
      >
        <div class="flex items-center justify-between text-slate-400">
          <span class="text-[10px] font-black uppercase tracking-wider text-slate-500">Clôturés / Terminés</span>
          <div class="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <span class="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
          </div>
        </div>
        <div class="text-2xl font-black text-slate-700 font-mono">
          {{ closedContratsCount }}
        </div>
        <div class="text-[10px] font-bold text-slate-500">
          Restitutions effectuées
        </div>
      </div>
    </div>

    <!-- 3. Dedicated Filters Toolbar -->
    <div class="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <!-- Search Input -->
      <div class="relative flex-1 max-w-md">
        <Search class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input 
          v-model="filters.reference" 
          placeholder="Rechercher par référence, client, véhicule..." 
          class="w-full h-11 pl-10 pr-9 bg-slate-50 hover:bg-slate-100/60 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none border border-slate-200 focus:border-indigo-600 transition-all placeholder:text-slate-400"
        />
        <button 
          v-if="filters.reference" 
          @click="filters.reference = ''" 
          class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- Action & Advanced Filters Toggle -->
      <div class="flex items-center gap-2">
        <Button 
          @click="showFilters = !showFilters" 
          variant="outline"
          class="h-11 px-4 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 font-black uppercase text-[10px] tracking-wider flex items-center gap-2"
        >
          <Filter class="w-4 h-4 text-slate-500" />
          <span>Filtres avancés</span>
          <span v-if="activeFilterCount > 0" class="w-5 h-5 bg-indigo-600 text-white rounded-full text-[9px] flex items-center justify-center">{{ activeFilterCount }}</span>
        </Button>
      </div>
    </div>

    <!-- Filters Panel -->
    <transition
      enter-active-class="transition-all duration-300 ease-out"
      leave-active-class="transition-all duration-200 ease-in"
      enter-from-class="opacity-0 -translate-y-2 max-h-0"
      enter-to-class="opacity-100 translate-y-0 max-h-96"
      leave-from-class="opacity-100 translate-y-0 max-h-96"
      leave-to-class="opacity-0 -translate-y-2 max-h-0"
    >
      <div v-if="showFilters" class="overflow-hidden">
        <Card class="border border-slate-200/50 bg-white/70 backdrop-blur-3xl rounded-[2rem] shadow-lg">
          <CardContent class="p-6">
            <div class="flex flex-col lg:flex-row lg:items-end gap-5">
              <!-- Status -->
              <div class="flex-1 min-w-0 space-y-2">
                <label class="block text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 pl-1">Statut</label>
                <select v-model="filters.status" class="w-full h-11 px-4 rounded-xl bg-slate-50/80 border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none font-bold text-xs text-slate-700 transition-all">
                  <option value="">Tous les statuts</option>
                  <option value="soon">À venir</option>
                  <option value="active">Actif</option>
                  <option value="terminé">Terminé</option>
                  <option value="clôturé">Clôturé</option>
                  <option value="cancelled">Annulé</option>
                </select>
              </div>

              <!-- Car -->
              <div class="flex-1 min-w-0 space-y-2">
                <label class="block text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 pl-1">Véhicule</label>
                <select v-model="filters.car" class="w-full h-11 px-4 rounded-xl bg-slate-50/80 border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none font-bold text-xs text-slate-700 transition-all truncate">
                  <option value="">Tous les véhicules</option>
                  <option v-for="car in cars" :key="car._id" :value="car._id">{{ car.brand }} {{ car.model }} ({{ car.matricule }})</option>
                </select>
              </div>

              <!-- Client -->
              <div class="flex-1 min-w-0 space-y-2">
                <label class="block text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 pl-1">Client</label>
                <select v-model="filters.client" class="w-full h-11 px-4 rounded-xl bg-slate-50/80 border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none font-bold text-xs text-slate-700 transition-all truncate">
                  <option value="">Tous les clients</option>
                  <option v-for="cl in clients" :key="cl._id" :value="cl._id">{{ cl.firstName }} {{ cl.lastName }}</option>
                </select>
              </div>

              <!-- Date Start -->
              <div class="flex-1 min-w-0 space-y-2">
                <label class="block text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 pl-1">Date début</label>
                <input type="date" v-model="filters.dateStart" class="w-full h-11 px-4 rounded-xl bg-slate-50/80 border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none font-bold text-xs text-slate-700 transition-all" />
              </div>

              <!-- Date End -->
              <div class="flex-1 min-w-0 space-y-2">
                <label class="block text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 pl-1">Date fin</label>
                <input type="date" v-model="filters.dateEnd" class="w-full h-11 px-4 rounded-xl bg-slate-50/80 border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none font-bold text-xs text-slate-700 transition-all" />
              </div>
            </div>

            <div class="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
              <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <template v-if="activeFilterCount > 0">{{ activeFilterCount }} filtre(s) actif(s)</template>
                <template v-else>Aucun filtre actif</template>
              </p>
              <Button 
                @click="clearFilters" 
                :class="'h-8 px-4 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 ' + (activeFilterCount > 0 ? 'text-red-500 hover:bg-red-50 bg-red-50/50' : 'text-slate-400 hover:bg-slate-100')"
              >
                <X class="w-3 h-3" /> Effacer les filtres
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </transition>

    <!-- Main Table Card (Glass Design) -->
    <Card class="border border-slate-200/50 shadow-[0_20px_60px_rgba(15,23,42,0.08)] [0_20px_60px_rgba(0,0,0,0.3)] bg-white/70 backdrop-blur-3xl overflow-hidden rounded-[2.5rem]">
      <CardContent class="p-0">
        <div class="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow class="bg-slate-50/50 border-b border-slate-100">
                <TableHead class="pl-10 py-6 text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">Réf / Statut</TableHead>
                <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">Locataire & Dossier</TableHead>
                <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">VÉHICULE & MATRICULE</TableHead>
                <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase text-center">PÉRIODE DE LOCATION</TableHead>
                <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase text-center">NET À PAYER</TableHead>
                <TableHead v-if="authStore.isAdmin" class="pr-10 text-right text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">OPTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow 
                v-for="contrat in paginatedContrats" 
                :key="contrat._id"
                @click="viewContrat(contrat._id)"
                :class="[
                  'group border-slate-100 transition-all duration-500 cursor-pointer hover:shadow-2xl relative active:scale-[0.998]',
                  needsReturnMileage(contrat) ? 'bg-red-50 hover:bg-red-100/80 border-l-4 border-l-red-500' : 'hover:bg-white'
                ]"
              >
                <TableCell class="pl-10 py-7">
                  <div class="flex flex-col gap-2">
                    <span class="font-black text-slate-900 group-hover:text-indigo-600 :text-indigo-400 transition-colors tracking-tight text-base italic uppercase tabular-nums">{{ contrat.reference }}</span>
                    <div class="flex items-center gap-2">
                      <Badge 
                        :class="['text-[8px] font-black tracking-widest px-3 py-1 rounded-full border shadow-sm flex items-center gap-1 w-fit', getStatusBadge(contrat).class]"
                      >
                        {{ getStatusBadge(contrat).label }}
                      </Badge>
                      <span v-if="needsReturnMileage(contrat)" class="text-[8px] font-black tracking-widest px-2 py-0.5 rounded-full bg-red-500 text-white border border-red-600 shadow-sm flex items-center gap-1">
                        KM RETOUR MANQUANT
                      </span>
                    </div>
                  </div>
                </TableCell>
                
                <TableCell>
                  <div class="flex flex-col" v-if="contrat.clients?.length">
                    <div class="flex items-center gap-2">
                      <span class="font-black text-slate-900 group-hover:underline decoration-indigo-600/30 underline-offset-4 uppercase italic">
                        {{ contrat.clients[0]?.firstName }} {{ contrat.clients[0]?.lastName }}
                      </span>
                      <Badge v-if="contrat.clients.length > 1" class="bg-indigo-600/10 text-indigo-600 border-indigo-200 text-[8px] font-black px-1.5 py-0 h-4 rounded-md">
                        +{{ contrat.clients.length - 1 }}
                      </Badge>
                    </div>
                    <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5 tabular-nums">Dossier: {{ contrat.clients[0]?.cin || 'N/A' }}</span>
                  </div>
                  <span v-else class="text-[10px] font-bold text-slate-300 italic uppercase">Inconnu</span>
                </TableCell>

                <TableCell>
                   <div class="flex flex-col" v-if="contrat.car">
                    <span class="font-black text-slate-900 uppercase italic">{{ contrat.car?.brand }} {{ contrat.car?.model }}</span>
                    <div class="flex items-center gap-1.5 mt-1">
                       <div :class="['w-1.5 h-1.5 rounded-full bg-emerald-500', contrat.status !== 'active' && 'bg-slate-300 opacity-50']"></div>
                       <span class="text-[10px] font-mono font-black text-indigo-400/80 uppercase tracking-tight tabular-nums">{{ contrat.car?.matricule }}</span>
                    </div>
                  </div>
                  <span v-else class="text-[10px] font-bold text-slate-300 italic uppercase">Indisponible</span>
                </TableCell>

                <TableCell class="text-center">
                  <div class="inline-flex items-center gap-3 bg-slate-50/50 border border-slate-100 rounded-2xl px-5 py-2 group-hover:bg-indigo-50/50 :bg-indigo-900/20 transition-all">
                    <span class="text-[11px] font-black text-slate-700 tabular-nums">{{ formatDate(contrat.startDate) }}</span>
                    <span class="text-[8px] text-slate-300 uppercase font-black tracking-tighter">⎯</span>
                    <span class="text-[11px] font-black text-slate-700 tabular-nums">{{ formatDate(contrat.endDate) }}</span>
                  </div>
                </TableCell>

                <TableCell class="text-center font-black text-lg tracking-tighter tabular-nums italic">
                  <span :class="['inline-flex items-baseline', (contrat.status === 'cancelled' || contrat.status === 'annulé') ? 'text-slate-300 line-through' : 'text-slate-900']">
                    {{ contrat.totalAmount }} <span class="text-[10px] uppercase font-bold ml-0.5 tracking-widest" :class="(contrat.status === 'cancelled' || contrat.status === 'annulé') ? 'text-slate-300' : 'text-slate-400'">TND</span>
                  </span>
                </TableCell>

                <TableCell v-if="authStore.isAdmin" class="pr-10 text-right">
                  <div class="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all translate-x-4 group-hover:translate-x-0 duration-500">
                    <Button 
                      variant="secondary" 
                      size="icon" 
                      @click.stop="viewContrat(contrat._id)"
                      title="Voir le contrat"
                      class="h-11 w-11 bg-white shadow-lg text-slate-400 hover:text-indigo-600 :text-indigo-400 hover:bg-slate-50 :bg-slate-700 rounded-xl transition-all"
                    >
                      <Eye class="w-4 h-4 stroke-[2.5]" />
                    </Button>
                    <Button 
                      variant="secondary" 
                      size="icon" 
                      @click.stop="editContrat(contrat._id)"
                      title="Modifier le contrat"
                      class="h-11 w-11 bg-white shadow-lg text-slate-400 hover:text-indigo-600 :text-indigo-400 hover:bg-slate-50 :bg-slate-700 rounded-xl transition-all"
                    >
                      <Edit class="w-4 h-4 stroke-[2.5]" />
                    </Button>
                    <Button 
                      variant="secondary" 
                      size="icon" 
                      @click.stop="downloadPdf(contrat)"
                      title="Télécharger le PDF"
                      class="h-11 w-11 bg-white shadow-lg text-slate-400 hover:text-emerald-600 :text-emerald-400 hover:bg-slate-50 :bg-slate-700 rounded-xl transition-all"
                    >
                      <Download class="w-4 h-4 stroke-[2.5]" />
                    </Button>
                    <Button 
                      variant="secondary" 
                      size="icon" 
                      @click.stop="askSoftDelete(contrat)"
                      title="Mettre à la corbeille"
                      class="h-11 w-11 bg-white shadow-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                    >
                      <Trash2 class="w-4 h-4 stroke-[2.5]" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
              
              <!-- Skeleton Loading Rows -->
              <template v-if="loading">
                <TableRow v-for="i in 5" :key="'contrat-skel-' + i" class="animate-pulse border-slate-100">
                  <TableCell class="pl-10 py-7">
                    <div class="space-y-2">
                      <div class="h-4 bg-slate-200/80 rounded w-28"></div>
                      <div class="h-3 bg-slate-100 rounded w-16"></div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div class="space-y-2">
                      <div class="h-4 bg-slate-200/80 rounded w-36"></div>
                      <div class="h-3 bg-slate-100 rounded w-24"></div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div class="space-y-2">
                      <div class="h-4 bg-slate-200/80 rounded w-32"></div>
                      <div class="h-3 bg-slate-100 rounded w-20"></div>
                    </div>
                  </TableCell>
                  <TableCell class="text-center">
                    <div class="h-8 bg-slate-100 rounded-2xl w-40 mx-auto"></div>
                  </TableCell>
                  <TableCell class="text-center">
                    <div class="h-5 bg-slate-200/80 rounded w-20 mx-auto"></div>
                  </TableCell>
                  <TableCell v-if="authStore.isAdmin" class="pr-10 text-right">
                    <div class="h-9 w-9 bg-slate-100 rounded-xl ml-auto"></div>
                  </TableCell>
                </TableRow>
              </template>

              <!-- Empty State -->
              <TableRow v-else-if="filteredContrats.length === 0">
                <TableCell :colspan="authStore.isAdmin ? 6 : 5" class="h-60 text-center">
                  <div class="flex flex-col items-center gap-4 opacity-30">
                    <FileText class="w-16 h-16 stroke-[1]" />
                    <p class="font-black uppercase tracking-[0.3em] text-xs text-slate-500">Aucun contrat trouvé</p>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <div v-if="filteredContrats.length > pageSize" class="flex items-center justify-between px-10 py-5 border-t border-slate-100 bg-slate-50/50">
          <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            Page {{ currentPage }} / {{ totalContratPages }} — {{ filteredContrats.length }} résultats
          </p>
          <div class="flex items-center gap-2">
            <Button variant="outline" size="sm" :disabled="currentPage <= 1" @click="currentPage--" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 disabled:opacity-30">
              <ChevronLeft class="w-4 h-4 mr-1" /> Précédent
            </Button>
            <Button variant="outline" size="sm" :disabled="currentPage >= totalContratPages" @click="currentPage++" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 disabled:opacity-30">
              Suivant <ChevronRight class="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
    </div> <!-- end activeTab === 'active' -->

    <!-- Corbeille Section (Super Admin ONLY) -->
    <div v-if="activeTab === 'trash'" class="space-y-6">
      <!-- Corbeille Search and Status bar -->
      <div class="p-4 sm:p-5 rounded-3xl bg-white border border-rose-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="relative flex-1 max-w-md">
          <Search class="w-4 h-4 text-rose-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input 
            v-model="deletedSearch" 
            placeholder="Rechercher dans la corbeille (référence, client, matricule)..." 
            class="w-full h-11 pl-10 pr-9 bg-rose-50/30 hover:bg-rose-50/60 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none border border-rose-200 focus:border-rose-500 transition-all placeholder:text-slate-400"
          />
          <button 
            v-if="deletedSearch" 
            @click="deletedSearch = ''" 
            class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <div class="flex items-center gap-3">
          <Badge class="bg-rose-50 text-rose-700 border-rose-200 px-3 py-1.5 text-xs font-black uppercase">
            {{ filteredDeletedContrats.length }} contrat(s) supprimé(s)
          </Badge>
          <Button 
            variant="outline" 
            size="sm" 
            @click="loadDeletedContrats"
            :disabled="loadingDeleted"
            class="h-11 px-4 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 font-black uppercase text-[10px] tracking-wider flex items-center gap-2"
          >
            <RefreshCw :class="['w-4 h-4', loadingDeleted && 'animate-spin']" />
            <span>Actualiser</span>
          </Button>
        </div>
      </div>

      <!-- Corbeille Table Card -->
      <Card class="border border-rose-200/60 shadow-[0_20px_60px_rgba(244,63,94,0.06)] bg-white/80 backdrop-blur-3xl overflow-hidden rounded-[2.5rem]">
        <CardContent class="p-0">
          <div class="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow class="bg-rose-50/40 border-b border-rose-100">
                  <TableHead class="pl-10 py-6 text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">Réf / Statut initial</TableHead>
                  <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">Locataire & Dossier</TableHead>
                  <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">Véhicule & Matricule</TableHead>
                  <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase text-center">Période Location</TableHead>
                  <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase text-center">Supprimé le / Par</TableHead>
                  <TableHead class="pr-10 text-right text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow 
                  v-for="contrat in paginatedDeletedContrats" 
                  :key="contrat._id"
                  class="group border-slate-100 hover:bg-rose-50/20 transition-all"
                >
                  <TableCell class="pl-10 py-6">
                    <div class="flex flex-col gap-1.5">
                      <span class="font-black text-slate-800 tracking-tight text-base italic uppercase tabular-nums">{{ contrat.reference }}</span>
                      <div class="flex items-center gap-2">
                        <Badge :class="['text-[8px] font-black tracking-widest px-2.5 py-0.5 rounded-full border shadow-2xs', getStatusBadge(contrat).class]">
                          {{ getStatusBadge(contrat).label }}
                        </Badge>
                        <Badge class="bg-rose-100 text-rose-700 border-rose-200 text-[8px] font-black px-2 py-0.5 rounded-full">
                          En corbeille
                        </Badge>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div class="flex flex-col" v-if="contrat.clients?.length">
                      <span class="font-black text-slate-900 uppercase italic">
                        {{ contrat.clients[0]?.firstName }} {{ contrat.clients[0]?.lastName }}
                      </span>
                      <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5 tabular-nums">
                        CIN: {{ contrat.clients[0]?.cin || 'N/A' }} &bull; {{ contrat.clients[0]?.phone || '' }}
                      </span>
                    </div>
                    <span v-else class="text-[10px] font-bold text-slate-300 italic uppercase">Inconnu</span>
                  </TableCell>

                  <TableCell>
                    <div class="flex flex-col" v-if="contrat.car">
                      <span class="font-black text-slate-900 uppercase italic">{{ contrat.car?.brand }} {{ contrat.car?.model }}</span>
                      <span class="text-[10px] font-mono font-black text-indigo-500 uppercase tracking-tight tabular-nums mt-0.5">{{ contrat.car?.matricule }}</span>
                    </div>
                    <span v-else class="text-[10px] font-bold text-slate-300 italic uppercase">Indisponible</span>
                  </TableCell>

                  <TableCell class="text-center">
                    <div class="inline-flex items-center gap-2 bg-slate-50 border border-slate-200/60 rounded-xl px-3 py-1.5">
                      <span class="text-[10px] font-black text-slate-700 tabular-nums">{{ formatDate(contrat.startDate) }}</span>
                      <span class="text-[8px] text-slate-300">⎯</span>
                      <span class="text-[10px] font-black text-slate-700 tabular-nums">{{ formatDate(contrat.endDate) }}</span>
                    </div>
                  </TableCell>

                  <TableCell class="text-center">
                    <div class="flex flex-col items-center">
                      <span class="text-[10px] font-black text-rose-600 tabular-nums">
                        {{ contrat.deletedAt ? formatDate(contrat.deletedAt) : 'N/A' }}
                      </span>
                      <span class="text-[9px] font-bold text-slate-400 uppercase">
                        {{ contrat.deletedBy ? `${contrat.deletedBy.firstName} ${contrat.deletedBy.lastName}` : 'Admin' }}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell class="pr-10 text-right">
                    <div class="flex justify-end items-center gap-2">
                      <Button 
                        size="sm"
                        variant="outline"
                        @click="restoreContrat(contrat)"
                        :disabled="restoringId === contrat._id"
                        class="h-9 px-3 rounded-xl border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 font-black uppercase text-[10px] tracking-wider flex items-center gap-1.5 active:scale-95 transition-all shadow-2xs"
                        title="Restaurer le contrat"
                      >
                        <RotateCcw :class="['w-3.5 h-3.5', restoringId === contrat._id && 'animate-spin']" />
                        <span>Restaurer</span>
                      </Button>

                      <Button 
                        size="sm"
                        variant="outline"
                        @click="askPermanentDelete(contrat)"
                        class="h-9 px-3 rounded-xl border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 font-black uppercase text-[10px] tracking-wider flex items-center gap-1.5 active:scale-95 transition-all shadow-2xs"
                        title="Supprimer définitivement (mot de passe requis)"
                      >
                        <Trash2 class="w-3.5 h-3.5" />
                        <span>Supprimer</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>

                <!-- Loading state -->
                <template v-if="loadingDeleted">
                  <TableRow v-for="i in 3" :key="'contrat-del-skel-' + i" class="animate-pulse border-slate-100">
                    <TableCell colspan="6" class="py-6 px-10">
                      <div class="h-4 bg-slate-100 rounded w-full"></div>
                    </TableCell>
                  </TableRow>
                </template>

                <!-- Empty state -->
                <TableRow v-else-if="filteredDeletedContrats.length === 0">
                  <TableCell colspan="6" class="h-60 text-center">
                    <div class="flex flex-col items-center gap-3 opacity-40">
                      <Trash2 class="w-14 h-14 stroke-[1] text-slate-400" />
                      <p class="font-black uppercase tracking-[0.2em] text-xs text-slate-500">
                        La corbeille des contrats est vide
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          <div v-if="filteredDeletedContrats.length > deletedPageSize" class="flex items-center justify-between px-10 py-5 border-t border-slate-100 bg-slate-50/50">
            <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              Page {{ deletedCurrentPage }} / {{ totalDeletedPages }} — {{ filteredDeletedContrats.length }} résultats
            </p>
            <div class="flex items-center gap-2">
              <Button variant="outline" size="sm" :disabled="deletedCurrentPage <= 1" @click="deletedCurrentPage--" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 disabled:opacity-30">
                <ChevronLeft class="w-4 h-4 mr-1" /> Précédent
              </Button>
              <Button variant="outline" size="sm" :disabled="deletedCurrentPage >= totalDeletedPages" @click="deletedCurrentPage++" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 disabled:opacity-30">
                Suivant <ChevronRight class="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>

    <!-- Soft Delete Confirmation Dialog (No password required for Admin/Super Admin) -->
    <Dialog v-model:open="showSoftDeleteDialog">
      <DialogContent class="max-w-md bg-white rounded-3xl p-6 text-foreground border border-slate-200 shadow-2xl">
        <DialogHeader class="space-y-2">
          <div class="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-2">
            <Trash2 class="w-6 h-6 stroke-[2.2]" />
          </div>
          <DialogTitle class="text-xl font-black uppercase text-slate-900">Déplacer vers la corbeille</DialogTitle>
          <DialogDescription class="text-xs text-slate-500 font-bold">
            Voulez-vous déplacer le contrat #{{ contratToSoftDelete?.reference }} vers la corbeille ? Il pourra être restauré ou définitivement supprimé par le super administrateur.
          </DialogDescription>
        </DialogHeader>
        <div class="flex justify-end gap-3 mt-6">
          <Button variant="outline" @click="showSoftDeleteDialog = false" class="rounded-xl font-black text-xs uppercase">Annuler</Button>
          <Button @click="confirmSoftDelete" :loading="softDeleting" class="bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-xs uppercase">
            Déplacer dans la corbeille
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    <!-- Super Admin Permanent Delete Password Confirmation Dialog -->
    <PasswordConfirmDialog
      v-model:open="showPermanentDeleteModal"
      v-model:password="permanentDeletePassword"
      title="Suppression"
      subtitle="Définitive"
      :description="`Saisissez votre mot de passe pour supprimer DÉFINITIVEMENT le contrat #${contratToPermanentDelete?.reference}. Cette action est irréversible.`"
      placeholder="••••••••"
      confirm-label="Supprimer Définitivement"
      loading-label="Suppression..."
      :loading="permanentDeleting"
      :error="permanentDeleteError"
      @confirm="confirmPermanentDelete"
    />
  </div>
</template>


