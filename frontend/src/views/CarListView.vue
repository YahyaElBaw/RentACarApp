<script setup lang="ts">
import { ref, onMounted, onUnmounted, onActivated, reactive, watch, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { carApi, agenceApi, uploadApi, carLogoApi, getImageUrl } from '@/api'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { useDataCacheStore } from '@/stores/dataCache'
import { useSocketStore } from '@/stores/socket'
import { usePasswordGuard, handlePasswordError } from '@/composables/usePasswordGuard'
import { useToast } from 'primevue/usetoast'
import { 
  Plus, Search, Trash, LayoutGrid, List, Palette, ImagePlus,
  Car as CarIcon, Eye, EyeOff, ChevronLeft, ChevronRight, Lock, X, ChevronDown, Wallet, CalendarClock, Upload, FileText, Trash2, ArrowLeft, ArrowRight, RotateCw, RotateCcw, Check, Loader2, Pencil
} from 'lucide-vue-next'
import CarBrandLogo from '@/components/CarBrandLogo.vue'
import CarLogoPickerModal from '@/components/CarLogoPickerModal.vue'
import { DEFAULT_CLOUDINARY_LOGOS, formatCarColorName, normalizeCarColorToHex } from '@/lib/carColors'
import { 
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell 
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter 
} from '@/components/ui/dialog'
import { PasswordConfirmDialog } from '@/components/ui/password-dialog'
import { Label } from '@/components/ui/label'
import { Cropper } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const socketStore = useSocketStore()
const toast = useToast()
const guard = usePasswordGuard()
const allCars = ref<any[]>([])
const agences = ref<any[]>([])
const loading = ref(true)
const showForm = ref(false)
const adminPassword = ref('')
const showPassword = ref(false)
const showSecurityModal = ref(false)
const carToDelete = ref<any>(null)
const submitting = ref(false)
let unsubscribeSocket: Function | null = null

const viewMode = ref<'grid' | 'lines'>(
  (typeof window !== 'undefined' && (localStorage.getItem('cars_view_mode') as 'grid' | 'lines')) || 'lines'
)
const setViewMode = (mode: 'grid' | 'lines') => {
  viewMode.value = mode
  if (typeof window !== 'undefined') {
    localStorage.setItem('cars_view_mode', mode)
  }
}

const CAR_COLOR_PRESETS = [
  { label: 'Blanc', hex: '#f8fafc' },
  { label: 'Noir', hex: '#0f172a' },
  { label: 'Gris', hex: '#64748b' },
  { label: 'Argent', hex: '#cbd5e1' },
  { label: 'Bleu', hex: '#2563eb' },
  { label: 'Bleu Nuit', hex: '#1e3a8a' },
  { label: 'Rouge', hex: '#dc2626' },
  { label: 'Bordeaux', hex: '#7f1d1d' },
  { label: 'Vert', hex: '#16a34a' },
  { label: 'Beige', hex: '#e7dcc8' },
  { label: 'Marron', hex: '#78350f' },
  { label: 'Orange', hex: '#ea580c' },
  { label: 'Jaune', hex: '#eab308' },
]

const resolveCarColorHex = (raw?: string): string => {
  const c = (raw || '').trim()
  if (!c) return '#e2e8f0'
  if (/^#[0-9a-f]{3,6}$/i.test(c)) return c
  const lower = c.toLowerCase()
  if (lower.includes('blanc') || lower.includes('white')) return '#f8fafc'
  if (lower.includes('noir') || lower.includes('black')) return '#0f172a'
  if (lower.includes('argent') || lower.includes('silver')) return '#cbd5e1'
  if (lower.includes('gris fonc') || lower.includes('dark gr')) return '#334155'
  if (lower.includes('gris') || lower.includes('gray') || lower.includes('grey')) return '#64748b'
  if (lower.includes('bleu nuit') || lower.includes('navy')) return '#1e3a8a'
  if (lower.includes('bleu') || lower.includes('blue')) return '#2563eb'
  if (lower.includes('bordeaux')) return '#7f1d1d'
  if (lower.includes('rouge') || lower.includes('red')) return '#dc2626'
  if (lower.includes('vert') || lower.includes('green')) return '#16a34a'
  if (lower.includes('beige') || lower.includes('champagne') || lower.includes('sable')) return '#e7dcc8'
  if (lower.includes('marron') || lower.includes('brown')) return '#78350f'
  if (lower.includes('orange')) return '#ea580c'
  if (lower.includes('jaune') || lower.includes('yellow')) return '#eab308'
  if (lower.includes('violet') || lower.includes('purple')) return '#7c3aed'
  return '#6366f1'
}

const isLightHex = (hex: string): boolean => {
  let clean = hex.replace('#', '')
  if (clean.length === 3) clean = clean.split('').map(ch => ch + ch).join('')
  if (clean.length !== 6) return false
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62
}

const activeColorPickerCarId = ref<string | null>(null)
const updatingColorId = ref<string | null>(null)

const toggleCarColorPicker = (carId: string) => {
  activeColorPickerCarId.value = activeColorPickerCarId.value === carId ? null : carId
}

const updateCarColor = async (car: any, newColor: string) => {
  if (!authStore.isSuperAdmin || !car?._id || updatingColorId.value) return
  updatingColorId.value = car._id
  try {
    await carApi.update(car._id, { color: newColor })
    car.color = newColor
    useDataCacheStore().invalidateCars()
    activeColorPickerCarId.value = null
    toast.add({
      severity: 'success',
      summary: 'Couleur mise à jour',
      detail: `${car.brand} ${car.model} → ${newColor}`,
      life: 2000,
    })
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || 'Impossible de modifier la couleur',
      life: 3000,
    })
  } finally {
    updatingColorId.value = null
  }
}

const currentPage = ref(1)
const pageSize = 10

const filters = reactive({
  brand: '',
  availableOnly: null as boolean | null
})

const availableCarsCount = computed(() => allCars.value.filter(c => c.isAvailable).length)
const rentedCarsCount = computed(() => allCars.value.filter(c => !c.isAvailable).length)
const totalCarsCount = computed(() => allCars.value.length)

const filteredCars = computed(() => {
  if (filters.availableOnly === true) {
    return allCars.value.filter(c => c.isAvailable)
  }
  if (filters.availableOnly === false) {
    return allCars.value.filter(c => !c.isAvailable)
  }
  return allCars.value
})

const cars = computed(() => filteredCars.value)

const sortedCars = computed(() => {
  return [...filteredCars.value];
});

const totalCarPages = computed(() => Math.ceil(sortedCars.value.length / pageSize))
const paginatedCars = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return sortedCars.value.slice(start, start + pageSize)
})

const searchOpen = ref(false)
const addOpen = ref(false)

const carForm = reactive({
  matricule: '',
  brand: '',
  model: '',
  dailyRate: 300,
  mileage: 0,
  color: '',
  carburant: 'Essance',
  agence: '',
  departureDate: '',
  nextTechnicalVisitDate: '',
  nextOilChangeMileage: 0,
  insuranceDate: ''
})

const cacheStore = useDataCacheStore()

const loadCars = async (force = false) => {
  if (filters.brand) {
    loading.value = true
    try {
      const data = await carApi.getAll({ brand: filters.brand })
      allCars.value = data || []
    } finally {
      loading.value = false
    }
    return
  }

  // If cars are already in cache, populate immediately
  if (cacheStore.cars.length > 0 && !force) {
    allCars.value = cacheStore.cars
    loading.value = false
    cacheStore.silentRevalidateCars().then(() => {
      allCars.value = cacheStore.cars
    })
    return
  }

  loading.value = allCars.value.length === 0
  try {
    const data = await cacheStore.getCars(force)
    allCars.value = data || []
  } catch (err) {
    console.error('Failed to load cars', err)
  } finally {
    loading.value = false
  }
}

const loadAgences = async () => {
  try {
    agences.value = await cacheStore.getAgences()
  } catch (err) {
    console.error('Failed to load agences', err)
  }
}

const handleDataUpdate = () => {
  loadCars(true)
}

const brandLogos = ref<Record<string, string>>({ ...DEFAULT_CLOUDINARY_LOGOS })
const showLogoModal = ref(false)
const logoTargetCar = ref<any>(null)

const normalizeBrandKey = (brand?: string): string => {
  return (brand || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const getBrandLogoUrl = (brand?: string): string => {
  const key = normalizeBrandKey(brand)
  return key ? brandLogos.value[key] || '' : ''
}

const loadBrandLogos = async () => {
  try {
    const res = await carLogoApi.getAll()
    if (res?.logos) {
      brandLogos.value = { ...DEFAULT_CLOUDINARY_LOGOS, ...res.logos }
    }
  } catch {}
}

const openLogoModal = (car: any) => {
  logoTargetCar.value = car
  showLogoModal.value = true
}

const onLogoUpdated = (payload: { carId: string; logoMode: string; logoUrl: string; uploadedBrand?: string; uploadedUrl?: string }) => {
  const target = allCars.value.find((c) => c._id === payload.carId)
  if (target) {
    target.logoMode = payload.logoMode
    target.logoUrl = payload.logoUrl
  }
  if (payload.uploadedBrand && payload.uploadedUrl) {
    brandLogos.value = {
      ...brandLogos.value,
      [payload.uploadedBrand]: payload.uploadedUrl,
    }
  }
}

onMounted(() => {
  void loadBrandLogos()
  // If cache is ready, display instantly (0ms)
  if (cacheStore.cars.length > 0) {
    allCars.value = cacheStore.cars
    loading.value = false
    loadCars(true) // background update
    loadAgences()
  } else {
    Promise.all([loadCars(), loadAgences()])
  }

  if (route.query.add === 'true') {
    openAddModal()
  }
  unsubscribeSocket = socketStore.onEvent('car:change', handleDataUpdate)
  window.addEventListener('car:change', handleDataUpdate)
  window.addEventListener('contract:change', handleDataUpdate)
  window.addEventListener('reservation:change', handleDataUpdate)
  window.addEventListener('focus', handleDataUpdate)
  ;(() => {
    loadCars(true)
  })
})

let brandFilterTimeout: any = null

onUnmounted(() => {
  if (unsubscribeSocket) unsubscribeSocket()
  window.removeEventListener('car:change', handleDataUpdate)
  window.removeEventListener('contract:change', handleDataUpdate)
  window.removeEventListener('reservation:change', handleDataUpdate)
  window.removeEventListener('focus', handleDataUpdate)
  if (brandFilterTimeout) clearTimeout(brandFilterTimeout)
})

onActivated(() => {
  loadCars(true)
  loadAgences()
})

;(() => {
  if (brandFilterTimeout) clearTimeout(brandFilterTimeout)
})

watch(() => filters.brand, () => {
  currentPage.value = 1
  if (brandFilterTimeout) clearTimeout(brandFilterTimeout)
  brandFilterTimeout = setTimeout(() => {
    loadCars()
  }, 300)
})
watch(() => filters.availableOnly, () => { currentPage.value = 1 })

const saveCar = async () => {
  submitting.value = true
  try {
    const documents = Object.values(pendingDocs).filter((d: any) => d.url).map((d: any) => ({
      type: d.type,
      url: d.url,
      originalName: d.originalName
    }))
    const payload = { ...carForm, agence: carForm.agence || null, documents }
    await carApi.create(payload)
    cacheStore.invalidateCars()
    cacheStore.invalidateDashboard()
    socketStore.notifyDataChange('car:change', { action: 'created' })
    showForm.value = false
    loadCars()
  } catch (err: any) {
    console.error(err)
    alert("Une erreur est survenue.")
  } finally {
    submitting.value = false
  }
}

const documentTypes = [
  { key: 'carteGriseRecto', label: 'Carte Grise (Recto)' },
  { key: 'carteGriseVerso', label: 'Carte Grise (Verso)' },
  { key: 'laisserPasser', label: 'Laisser Passer' },
  { key: 'assurance', label: 'Assurance' },
  { key: 'vignette', label: 'Vignette (A4)' },
]

const carStep = ref(0)
const addSteps = [
  { label: 'Identité', icon: CarIcon },
  { label: 'Tarifs & États', icon: Wallet },
  { label: 'Dates & Entretien', icon: CalendarClock },
  { label: 'Documents', icon: Upload },
]

const goNextStep = () => {
  if (carStep.value === 0 && (!carForm.matricule || !carForm.brand || !carForm.model)) {
    alert('Veuillez remplir la matricule, la marque et le modèle du véhicule.')
    return
  }
  if (carStep.value < addSteps.length - 1) carStep.value++
}

const goPrevStep = () => {
  if (carStep.value > 0) carStep.value--
}

const handleGlobalEnter = (event?: KeyboardEvent) => {
  if (submitting.value) return
  const target = event?.target as HTMLElement | null
  const btn = target && target.closest('button')
  if (btn) {
    const text = (btn.textContent || '').toLowerCase()
    if (text.includes('précédent')) { goPrevStep(); return }
    if (text.includes('annuler')) { showForm.value = false; return }
  }
  if (carStep.value < addSteps.length - 1) {
    goNextStep()
  } else {
    saveCar()
  }
}

const pendingDocs = reactive<Record<string, any>>({})
const uploadingType = ref<string | null>(null)

const isPdf = (url: string) => url?.split('?')[0].toLowerCase().endsWith('.pdf')

const getDocPreviewUrl = (doc: any) => {
  if (!doc) return ''
  if (doc.preview) return doc.preview
  return getImageUrl(doc.url)
}

const handleDocSelect = async (type: string, event: any) => {
  const file = event.target.files?.[0]
  if (!file) return
  const existing = pendingDocs[type]
  const preview = URL.createObjectURL(file)
  pendingDocs[type] = {
    type,
    preview,
    url: existing?.url || '',
    originalName: file.name
  }
  uploadingType.value = type
  try {
    const res = await uploadApi.upload(file)
    pendingDocs[type] = { ...pendingDocs[type], url: res.url, preview }
  } catch (err) {
    console.error('Document upload failed', err)
    alert("Erreur lors du téléversement du document.")
  } finally {
    uploadingType.value = null
    event.target.value = ''
  }
}

const removePendingDoc = (type: string) => {
  if (pendingDocs[type]?.preview) URL.revokeObjectURL(pendingDocs[type].preview)
  delete pendingDocs[type]
}

const showCropper = ref(false)
const croppingType = ref<string | null>(null)
const cropperRef = ref<any>(null)

const croppingImage = computed(() => {
  if (!croppingType.value) return ''
  return pendingDocs[croppingType.value]?.preview || ''
})

const openCropper = (type: string) => {
  const doc = pendingDocs[type]
  if (!doc || isPdf(doc.url || doc.originalName)) return
  croppingType.value = type
  showCropper.value = true
}

const rotate = (angle = 90) => {
  if (cropperRef.value) {
    cropperRef.value.rotate(angle)
  }
}

const applyCroppedDocument = async () => {
  if (!cropperRef.value || !croppingType.value) return
  const type = croppingType.value
  const { canvas } = cropperRef.value.getResult()
  if (!canvas) return
  uploadingType.value = type
  try {
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    const file = new File([blob], `document-${type}.jpg`, { type: 'image/jpeg' })
    const res = await uploadApi.upload(file)
    if (pendingDocs[type]?.preview) URL.revokeObjectURL(pendingDocs[type].preview)
    pendingDocs[type] = {
      ...pendingDocs[type],
      preview: res.url,
      url: res.url,
      originalName: `document-${type}.jpg`
    }
    showCropper.value = false
  } catch (err) {
    console.error('Failed to crop/upload document', err)
    alert("Erreur lors du traitement de l'image.")
  } finally {
    uploadingType.value = null
  }
}

const openAddModal = () => {
  adminPassword.value = ''
  Object.assign(carForm, {
    matricule: '',
    brand: '',
    model: '',
    dailyRate: 300,
    mileage: 0,
    color: '',
  carburant: 'Essance',
    agence: '',
    departureDate: '',
    nextTechnicalVisitDate: '',
    nextOilChangeMileage: 0,
    insuranceDate: ''
  })
  Object.keys(pendingDocs).forEach((k) => {
    if (pendingDocs[k]?.preview) URL.revokeObjectURL(pendingDocs[k].preview)
    delete pendingDocs[k]
  })
  uploadingType.value = null
  carStep.value = 0
  showForm.value = true
}


const deleteCar = (car: any) => {
  carToDelete.value = car
  adminPassword.value = ''
  showSecurityModal.value = true
}

const executeDelete = async () => {
  if (!adminPassword.value) return
  submitting.value = true
  try {
    await carApi.delete(carToDelete.value._id, adminPassword.value)
    cacheStore.invalidateCars()
    cacheStore.invalidateDashboard()
    socketStore.notifyDataChange('car:change', { action: 'removed' })
    guard.reset()
    showSecurityModal.value = false
    loadCars()
  } catch (err: any) {
    console.error(err)
    if (handlePasswordError(err, toast)) return
    alert("Erreur lors de la suppression.")
  } finally {
    submitting.value = false
  }
}

const getStatusBadge = (car: any) => {
  return car.isAvailable
    ? { label: 'Disponible', variant: 'green' as const }
    : { label: 'Loué', variant: 'red' as const }
}
</script>

<template>
  <div class="space-y-6">
    <!-- 1. Header Section -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ds-card-enter" style="--stagger: 0">
      <div class="flex items-center gap-3.5">
        <div class="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
          <CarIcon class="w-5 h-5 stroke-[1.75]" />
        </div>
        <div>
          <h1 class="ds-page-title">Parc véhicules</h1>
          <p class="text-[13px] text-[var(--ds-text-secondary)] mt-0.5">
            Inventaire technique, disponibilité et tarification
          </p>
        </div>
      </div>

      <Button v-if="authStore.isAdmin" @click="openAddModal" class="w-full sm:w-auto">
        <Plus class="w-[18px] h-[18px] stroke-[1.75]" /> Nouveau véhicule
      </Button>
    </div>

    <!-- 2. KPI Summary Bar (Clickable Filter Cards) -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 ds-card-enter" style="--stagger: 1">
      <Card
        @click="filters.availableOnly = null"
        :class="[
          'p-5 cursor-pointer ds-card-interactive',
          filters.availableOnly === null ? 'ring-2 ring-[var(--ds-primary)]' : ''
        ]"
      >
        <div class="flex items-center justify-between">
          <span class="text-[13px] font-medium text-[var(--ds-text-secondary)]">Total flotte</span>
          <div class="w-10 h-10 rounded-[12px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center">
            <CarIcon class="w-5 h-5 stroke-[1.75]" />
          </div>
        </div>
        <div class="ds-kpi mt-3">
          {{ totalCarsCount }} <span class="text-[14px] font-medium text-[var(--ds-text-secondary)]">véhicules</span>
        </div>
      </Card>

      <Card
        @click="filters.availableOnly = true"
        :class="[
          'p-5 cursor-pointer ds-card-interactive',
          filters.availableOnly === true ? 'ring-2 ring-[#059669]' : ''
        ]"
      >
        <div class="flex items-center justify-between">
          <span class="text-[13px] font-medium text-[var(--ds-text-secondary)]">Disponibles</span>
          <div class="w-10 h-10 rounded-[12px] bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
            <span class="w-2.5 h-2.5 rounded-full bg-[#059669]"></span>
          </div>
        </div>
        <div class="ds-kpi text-[#059669] mt-3">
          {{ availableCarsCount }} <span class="text-[14px] font-medium text-[var(--ds-text-secondary)]">véhicules</span>
        </div>
      </Card>

      <Card
        @click="filters.availableOnly = false"
        :class="[
          'p-5 cursor-pointer ds-card-interactive',
          filters.availableOnly === false ? 'ring-2 ring-[#E11D48]' : ''
        ]"
      >
        <div class="flex items-center justify-between">
          <span class="text-[13px] font-medium text-[var(--ds-text-secondary)]">Loués</span>
          <div class="w-10 h-10 rounded-[12px] bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center">
            <span class="w-2.5 h-2.5 rounded-full bg-[#E11D48]"></span>
          </div>
        </div>
        <div class="ds-kpi text-[#E11D48] mt-3">
          {{ rentedCarsCount }} <span class="text-[14px] font-medium text-[var(--ds-text-secondary)]">véhicules</span>
        </div>
      </Card>
    </div>

    <!-- 3. Filters Toolbar -->
    <Card class="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ds-card-enter" style="--stagger: 2">
      <div class="relative flex-1 max-w-md">
        <Search class="w-4 h-4 text-[var(--ds-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <Input
          v-model="filters.brand"
          placeholder="Rechercher par marque, modèle ou matricule..."
          class="pl-10 pr-9"
        />
        <button
          v-if="filters.brand"
          @click="filters.brand = ''"
          class="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <div class="inline-flex items-center gap-1 p-1 bg-[#F4F5FB] rounded-[12px]">
          <button
            @click="filters.availableOnly = null"
            :class="[
              'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer',
              filters.availableOnly === null ? 'bg-[var(--ds-surface)] text-[var(--ds-text)] shadow-xs' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
            ]"
          >
            <span>Tous</span>
            <span class="px-1.5 py-0.5 rounded-full text-[11px] ds-num bg-[#E8EAF2] text-[var(--ds-text)]">{{ totalCarsCount }}</span>
          </button>
          <button
            @click="filters.availableOnly = true"
            :class="[
              'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer',
              filters.availableOnly === true ? 'bg-[var(--ds-surface)] text-[#059669] shadow-xs' : 'text-[var(--ds-text-secondary)] hover:text-[#059669]'
            ]"
          >
            <span>Disponibles</span>
            <span class="px-1.5 py-0.5 rounded-full text-[11px] ds-num bg-[#ECFDF5] text-[#059669]">{{ availableCarsCount }}</span>
          </button>
          <button
            @click="filters.availableOnly = false"
            :class="[
              'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer',
              filters.availableOnly === false ? 'bg-[var(--ds-surface)] text-[#E11D48] shadow-xs' : 'text-[var(--ds-text-secondary)] hover:text-[#E11D48]'
            ]"
          >
            <span>Loués</span>
            <span class="px-1.5 py-0.5 rounded-full text-[11px] ds-num bg-[#FFF1F2] text-[#E11D48]">{{ rentedCarsCount }}</span>
          </button>
        </div>

        <div class="inline-flex items-center gap-1 p-1 bg-[#F4F5FB] rounded-[12px] shrink-0">
          <button
            type="button"
            @click="setViewMode('grid')"
            :class="[
              'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer',
              viewMode === 'grid' ? 'bg-[var(--ds-surface)] text-[var(--ds-primary)] shadow-xs' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
            ]"
            title="Affichage en grille"
          >
            <LayoutGrid class="w-4 h-4 stroke-[1.5]" />
            <span class="hidden sm:inline">Grille</span>
          </button>
          <button
            type="button"
            @click="setViewMode('lines')"
            :class="[
              'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer',
              viewMode === 'lines' ? 'bg-[var(--ds-surface)] text-[var(--ds-primary)] shadow-xs' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
            ]"
            title="Affichage en lignes"
          >
            <List class="w-4 h-4 stroke-[1.5]" />
            <span class="hidden sm:inline">Lignes</span>
          </button>
        </div>
      </div>
    </Card>

    <!-- Main Grid View -->
    <div v-if="viewMode === 'grid'" class="space-y-4">
      <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <div v-for="i in 8" :key="'car-grid-skel-' + i" class="h-64 rounded-[20px] bg-[var(--ds-surface)] shadow-[var(--ds-shadow-card)] p-5 animate-pulse space-y-4">
          <div class="h-28 bg-[#F4F5FB] rounded-[14px]"></div>
          <div class="h-4 bg-[#E8EAF2] rounded w-2/3"></div>
          <div class="h-3 bg-[#F4F5FB] rounded w-1/2"></div>
        </div>
      </div>

      <Card v-else-if="cars.length === 0" class="p-12 text-center">
        <div class="flex flex-col items-center gap-3 text-[var(--ds-text-secondary)]">
          <CarIcon class="w-10 h-10 stroke-[1.5]" />
          <p class="text-[14px] font-medium text-[var(--ds-text)]">Aucun véhicule trouvé</p>
        </div>
      </Card>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <div
          v-for="car in paginatedCars"
          :key="'grid-' + car._id"
          @click="router.push(`/cars/${car._id}`)"
          class="group rounded-[20px] bg-[var(--ds-surface)] shadow-[var(--ds-shadow-card)] ds-card-interactive overflow-hidden cursor-pointer flex flex-col"
        >
          <!-- Brand Logo & Car Color Background -->
          <div
            class="relative h-36 overflow-visible flex items-center justify-center border-b border-[var(--ds-border)]"
            :style="{
              backgroundColor: resolveCarColorHex(car.color),
              backgroundImage: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.22), transparent 65%)'
            }"
          >
            <CarBrandLogo
              :brand="car.brand"
              :logoUrl="car.logoMode === 'name' ? '' : (car.logoUrl || getBrandLogoUrl(car.brand))"
              :nameOnly="car.logoMode === 'name'"
              :colorClass="isLightHex(resolveCarColorHex(car.color)) ? 'text-slate-900' : 'text-white'"
              class="drop-shadow-sm"
            />

            <div class="absolute top-3 left-3">
              <Badge :variant="getStatusBadge(car).variant">
                {{ getStatusBadge(car).label }}
              </Badge>
            </div>

            <div class="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                v-if="authStore.isSuperAdmin"
                type="button"
                @click.stop="openLogoModal(car)"
                class="w-8 h-8 rounded-[10px] bg-white/90 hover:bg-[#059669] text-[var(--ds-text)] hover:text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                title="Modifier le logo"
              >
                <ImagePlus class="w-4 h-4 stroke-[1.5]" />
              </button>

              <button
                v-if="authStore.isSuperAdmin"
                type="button"
                @click.stop="toggleCarColorPicker(car._id)"
                class="w-8 h-8 rounded-[10px] bg-white/90 hover:bg-[var(--ds-primary)] text-[var(--ds-text)] hover:text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                title="Changer la couleur"
              >
                <Loader2 v-if="updatingColorId === car._id" class="w-4 h-4 animate-spin" />
                <Palette v-else class="w-4 h-4 stroke-[1.5]" />
              </button>

              <button
                v-if="authStore.isAdmin"
                type="button"
                @click.stop="deleteCar(car)"
                class="w-8 h-8 rounded-[10px] bg-white/90 hover:bg-[var(--ds-rose)] text-[var(--ds-text-secondary)] hover:text-white flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                title="Supprimer"
              >
                <Trash class="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <!-- Super Admin Color Picker Popover -->
            <div
              v-if="authStore.isSuperAdmin && activeColorPickerCarId === car._id"
              @click.stop
              class="absolute top-12 right-3 z-30 w-52 p-3 rounded-[16px] bg-[var(--ds-surface)] shadow-[var(--ds-shadow-overlay)] border border-[var(--ds-border)] space-y-2.5"
            >
              <div class="flex items-center justify-between">
                <span class="text-[12px] font-semibold text-[var(--ds-text)]">Couleur véhicule</span>
                <button type="button" @click="activeColorPickerCarId = null" class="text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] cursor-pointer">
                  <X class="w-4 h-4" />
                </button>
              </div>
              <div class="grid grid-cols-7 gap-1.5">
                <button
                  v-for="preset in CAR_COLOR_PRESETS"
                  :key="preset.label"
                  type="button"
                  @click="updateCarColor(car, preset.hex)"
                  :title="preset.label"
                  :style="{ backgroundColor: preset.hex }"
                  :class="[
                    'w-5 h-5 rounded-full border transition-transform hover:scale-110 cursor-pointer',
                    resolveCarColorHex(car.color).toLowerCase() === preset.hex.toLowerCase() ? 'ring-2 ring-[var(--ds-primary)] ring-offset-1 border-white' : 'border-slate-300'
                  ]"
                />
              </div>
              <label class="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--ds-border)] text-[12px] text-[var(--ds-text-secondary)] cursor-pointer">
                <span>Personnalisée :</span>
                <input
                  type="color"
                  :value="resolveCarColorHex(car.color)"
                  @change="updateCarColor(car, ($event.target as HTMLInputElement).value)"
                  class="w-7 h-5 rounded cursor-pointer border border-[var(--ds-border)] bg-transparent p-0"
                />
              </label>
            </div>
          </div>

          <!-- Card Body -->
          <div class="p-4 flex-1 flex flex-col justify-between gap-3">
            <div>
              <h3 class="font-semibold text-[var(--ds-text)] group-hover:text-[var(--ds-primary)] transition-colors text-[15px] leading-snug truncate">
                {{ car.brand }} {{ car.model }}
              </h3>
              <div class="flex items-center gap-2 mt-1.5 flex-wrap">
                <span class="text-[12px] font-medium text-[var(--ds-text)] bg-[#F4F5FB] px-2 py-0.5 rounded-[6px] ds-num">
                  {{ car.matricule || 'Non renseigné' }}
                </span>
                <span class="text-[12px] text-[var(--ds-text-secondary)]">
                  {{ (car.carburant || 'Essence').replace(/essance/i, 'Essence') }}
                </span>
              </div>
            </div>

            <div class="pt-3 border-t border-[var(--ds-border)] flex items-center justify-between">
              <div>
                <span class="text-[11px] text-[var(--ds-text-secondary)] block">Kilométrage</span>
                <span class="text-[13px] font-semibold text-[var(--ds-text)] ds-num">{{ car.mileage }} km</span>
              </div>
              <div class="text-right">
                <span class="text-[11px] text-[var(--ds-text-secondary)] block">Tarif / jour</span>
                <span class="text-[15px] font-bold text-[var(--ds-primary)] ds-num font-['Plus_Jakarta_Sans',sans-serif]">{{ car.dailyRate }} <span class="text-[11px] font-medium text-[var(--ds-text-secondary)]">TND</span></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Main Table Card (Lines Design) -->
    <Card v-else class="overflow-hidden ds-card-enter" style="--stagger: 3">
      <CardContent class="p-0">
        <div class="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow class="hover:bg-transparent">
                <TableHead class="pl-5">Véhicule</TableHead>
                <TableHead>Matricule &amp; Couleur</TableHead>
                <TableHead>Agence</TableHead>
                <TableHead class="text-center">Kilométrage</TableHead>
                <TableHead class="text-center">Tarif / jour</TableHead>
                <TableHead class="text-center">Statut</TableHead>
                <TableHead v-if="authStore.isAdmin" class="pr-5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow
                v-for="car in paginatedCars"
                :key="car._id"
                @click="router.push(`/cars/${car._id}`)"
                class="cursor-pointer"
              >
                <TableCell class="pl-5">
                  <div class="min-w-0">
                    <p class="font-semibold text-[var(--ds-text)] text-[14px]">{{ car.brand }} {{ car.model }}</p>
                    <p class="text-[12px] text-[var(--ds-text-secondary)] ds-num">Dernière maintenance : {{ formatDate(car.departureDate) }}</p>
                  </div>
                </TableCell>

                <TableCell>
                  <div class="space-y-1">
                    <span class="text-[12px] font-medium text-[var(--ds-text)] bg-[#F4F5FB] px-2 py-0.5 rounded-[6px] inline-block ds-num">{{ car.matricule || 'Non renseigné' }}</span>
                    <div class="flex items-center gap-1.5 text-[12px] text-[var(--ds-text-secondary)]">
                      <span class="w-2.5 h-2.5 rounded-full border border-[var(--ds-border)] shrink-0" :style="{ backgroundColor: resolveCarColorHex(car.color) }"></span>
                      <span>{{ formatCarColorName(car.color) || 'Non renseigné' }} · {{ (car.carburant || 'Essence').replace(/essance/i, 'Essence') }}</span>
                    </div>
                  </div>
                </TableCell>

                <TableCell>
                  <span class="text-[13px] text-[var(--ds-text-secondary)]">{{ car.agence?.name || 'Non renseigné' }}</span>
                </TableCell>

                <TableCell class="text-center">
                  <span class="text-[13px] font-semibold text-[var(--ds-text)] ds-num">{{ car.mileage }} km</span>
                  <p v-if="car.nextTechnicalVisitDate" class="text-[11px] text-[var(--ds-amber)] ds-num mt-0.5">
                    Visite : {{ formatDate(car.nextTechnicalVisitDate) }}
                  </p>
                </TableCell>

                <TableCell class="text-center font-semibold text-[var(--ds-text)] ds-num">
                  {{ car.dailyRate }} <span class="text-[12px] font-normal text-[var(--ds-text-secondary)]">TND</span>
                </TableCell>

                <TableCell class="text-center">
                  <Badge :variant="getStatusBadge(car).variant">
                    {{ getStatusBadge(car).label }}
                  </Badge>
                </TableCell>

                <TableCell v-if="authStore.isAdmin" class="pr-5 text-right">
                  <div class="flex justify-end gap-1.5">
                    <Button
                      variant="secondary"
                      size="icon" 
                      @click.stop="deleteCar(car)"
                      class="h-10 w-10 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors border border-transparent hover:border-rose-100"
                    >
                      <Trash class="w-4 h-4 stroke-[2.5]" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
              
              <!-- Skeleton Loading Rows -->
              <template v-if="loading">
                <TableRow v-for="i in 5" :key="'car-skel-' + i" class="animate-pulse border-b border-slate-100/80">
                  <TableCell class="pl-10 py-7">
                    <div class="space-y-2">
                      <div class="h-4 bg-slate-200/80 rounded w-36"></div>
                      <div class="h-3 bg-slate-100 rounded w-28"></div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div class="space-y-2">
                      <div class="h-4 bg-slate-200/80 rounded w-20"></div>
                      <div class="h-3 bg-slate-100 rounded w-14"></div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div class="h-4 bg-slate-200/80 rounded w-20"></div>
                  </TableCell>
                  <TableCell class="text-center">
                    <div class="h-4 bg-slate-200/80 rounded w-16 mx-auto"></div>
                  </TableCell>
                  <TableCell class="text-center">
                    <div class="h-5 bg-slate-200/80 rounded w-14 mx-auto"></div>
                  </TableCell>
                  <TableCell class="text-center">
                    <div class="h-6 bg-slate-100 rounded-full w-24 mx-auto"></div>
                  </TableCell>
                  <TableCell v-if="authStore.isAdmin" class="pr-10 text-right">
                    <div class="h-10 w-10 bg-slate-100 rounded-xl ml-auto"></div>
                  </TableCell>
                </TableRow>
              </template>
              <TableRow v-else-if="cars.length === 0">
                <TableCell :colspan="authStore.isAdmin ? 7 : 6" class="h-60 text-center">
                  <div class="flex flex-col items-center gap-4 opacity-30">
                    <CarIcon class="w-16 h-16 stroke-[1]" />
                    <p class="font-black uppercase tracking-[0.3em] text-xs">Aucun véhicule disponible</p>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <div v-if="sortedCars.length > pageSize" class="flex items-center justify-between px-10 py-5 border-t border-slate-100/80 bg-slate-50/60 backdrop-blur-sm">
          <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            Page {{ currentPage }} / {{ totalCarPages }} — {{ sortedCars.length }} résultats
          </p>
          <div class="flex items-center gap-2">
            <Button variant="outline" size="sm" :disabled="currentPage <= 1" @click="currentPage--" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 hover:bg-white hover:text-indigo-600 transition-all disabled:opacity-30">
              <ChevronLeft class="w-4 h-4 mr-1" /> Précédent
            </Button>
            <Button variant="outline" size="sm" :disabled="currentPage >= totalCarPages" @click="currentPage++" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 hover:bg-white hover:text-indigo-600 transition-all disabled:opacity-30">
              Suivant <ChevronRight class="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>

    <!-- Add/Edit Modal -->
    <Dialog v-model:open="showForm">
      <DialogContent hideClose @keydown.enter.prevent @keyup.enter="handleGlobalEnter" class="sm:max-w-3xl bg-white border-border shadow-3xl rounded-[2.5rem] p-0 overflow-hidden text-foreground max-h-[92vh] flex flex-col">
        <DialogHeader class="px-10 py-8 bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white relative overflow-hidden shrink-0">
          <div class="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
          <div class="absolute bottom-0 left-32 w-28 h-28 bg-white/5 rounded-full blur-2xl pointer-events-none"></div>
          <button type="button" @click="showForm = false" class="absolute top-5 right-5 z-20 w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center transition-all duration-300 hover:rotate-90 active:scale-90">
            <X class="w-5 h-5" />
          </button>
          <div class="flex items-center gap-5 relative z-10">
            <div class="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center shadow-lg shadow-indigo-900/20">
              <CarIcon class="w-7 h-7" />
            </div>
            <div>
              <p class="text-[9px] font-black uppercase tracking-[0.35em] text-indigo-200">Création</p>
              <DialogTitle class="text-2xl font-black uppercase tracking-tighter leading-tight">Ajouter un Véhicule</DialogTitle>
              <p class="text-white/70 font-bold uppercase tracking-widest text-[9px] mt-1.5">Spécifications techniques</p>
            </div>
          </div>
        </DialogHeader>

        <!-- Stepper -->
        <div class="px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between shrink-0">
          <template v-for="(step, index) in addSteps" :key="index">
            <div class="flex items-center gap-2 cursor-pointer shrink-0 transition-all" @click="carStep > index ? carStep = index : null">
              <div :class="['w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 border-2', carStep === index ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/20 scale-110 rotate-3' : carStep > index ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-white border-slate-200 text-slate-400']">
                <component :is="step.icon" class="w-4 h-4 stroke-[2.5]" />
              </div>
              <div class="hidden md:block">
                <div :class="['text-[8px] font-black uppercase tracking-[0.2em] leading-none whitespace-nowrap', carStep >= index ? 'text-slate-900' : 'text-slate-400']">
                  <span class="font-mono text-[8px] opacity-60 mr-1">0{{ index + 1 }}</span>{{ step.label }}
                </div>
              </div>
            </div>
            <div v-if="index < addSteps.length - 1" class="hidden md:block flex-1 h-px bg-slate-200 mx-2"></div>
          </template>
        </div>

        <!-- Step Content -->
        <div class="p-10 overflow-y-auto flex-1 custom-scrollbar">
          <!-- STEP 1: Identité du Véhicule -->
          <div v-if="carStep === 0" class="space-y-9 animate-in slide-in-from-right-4 duration-500">
            <div class="flex items-center gap-3 mb-6">
              <div class="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 flex items-center justify-center shrink-0"><CarIcon class="w-4 h-4" /></div>
              <h4 class="text-[10px] font-black uppercase tracking-[0.25em] text-slate-800">Identité du Véhicule</h4>
              <div class="h-px flex-1 bg-gradient-to-r from-slate-200 to-transparent"></div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div class="space-y-2 md:col-span-2">
                <Label class="form-label">Matricule (Identifiant Unique)</Label>
                <Input v-model="carForm.matricule" class="form-field tabular-nums" />
              </div>
              <div class="space-y-2">
                <Label class="form-label">Marque</Label>
                <Input v-model="carForm.brand" class="form-field" />
              </div>
              <div class="space-y-2">
                <Label class="form-label">Modèle</Label>
                <Input v-model="carForm.model" class="form-field" />
              </div>
            </div>
          </div>

          <!-- STEP 2: Tarifs & États -->
          <div v-else-if="carStep === 1" class="animate-in slide-in-from-right-4 duration-500">
            <div class="flex items-center gap-3 mb-6">
              <div class="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 flex items-center justify-center shrink-0"><Wallet class="w-4 h-4" /></div>
              <h4 class="text-[10px] font-black uppercase tracking-[0.25em] text-slate-800">Tarifs & États</h4>
              <div class="h-px flex-1 bg-gradient-to-r from-slate-200 to-transparent"></div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div class="space-y-2">
                <Label class="form-label">Tarif (TND/Jour)</Label>
                <Input type="number" v-model="carForm.dailyRate" class="form-field tabular-nums" />
              </div>
              <div class="space-y-2">
                <Label class="form-label">Kilométrage</Label>
                <Input type="number" v-model="carForm.mileage" class="form-field tabular-nums" />
              </div>
              <div class="space-y-2 sm:col-span-2">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="space-y-1.5">
                    <Label class="form-label">Code couleur</Label>
                    <div class="flex items-center gap-2">
                      <Input
                        v-model="carForm.color"
                        @blur="carForm.color = normalizeCarColorToHex(carForm.color)"
                        placeholder="#ffffff"
                        class="form-field font-mono"
                        @click.stop
                      />
                      <input
                        type="color"
                        :value="resolveCarColorHex(carForm.color)"
                        @input="carForm.color = ($event.target as HTMLInputElement).value"
                        class="w-11 h-10 rounded-xl cursor-pointer border border-slate-200 bg-white p-1 shrink-0"
                        title="Choisir une couleur"
                        @click.stop
                      />
                    </div>
                  </div>
                  <div class="space-y-1.5">
                    <Label class="form-label">Nom de la couleur</Label>
                    <Input
                      :value="formatCarColorName(carForm.color)"
                      @change="carForm.color = normalizeCarColorToHex(($event.target as HTMLInputElement).value)"
                      placeholder="Ex: Blanc, Noir, Gris..."
                      class="form-field"
                      @click.stop
                    />
                  </div>
                </div>
                <div class="flex items-center gap-2 flex-wrap pt-1">
                  <button
                    v-for="preset in CAR_COLOR_PRESETS"
                    :key="preset.label"
                    type="button"
                    @click.stop="carForm.color = preset.hex"
                    :title="`${preset.label} (${preset.hex})`"
                    :style="{ backgroundColor: preset.hex }"
                    :class="[
                      'w-5 h-5 rounded-full border transition-transform hover:scale-110 cursor-pointer',
                      resolveCarColorHex(carForm.color).toLowerCase() === preset.hex.toLowerCase() ? 'ring-2 ring-indigo-600 ring-offset-1 border-white' : 'border-slate-300'
                    ]"
                  />
                </div>
              </div>
              <div class="space-y-2">
                <Label class="form-label">Carburant</Label>
                <div class="relative">
                  <select v-model="carForm.carburant" class="form-field form-field-select">
                    <option value="Essance">Essance</option>
                    <option value="Diesel">Diesel</option>
                    <option value="Hybride">Hybride</option>
                    <option value="Electrique">Electrique</option>
                  </select>
                  <ChevronDown class="w-4 h-4 text-slate-400 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                </div>
              </div>
              <div class="space-y-2">
                <Label class="form-label">Agence</Label>
                <div class="relative">
                  <select v-model="carForm.agence" class="form-field form-field-select">
                    <option value="" disabled>Choisir une agence...</option>
                    <option v-for="agence in agences" :key="agence._id" :value="agence._id">{{ agence.name }}</option>
                  </select>
                  <ChevronDown class="w-4 h-4 text-slate-400 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>
          </div>

          <!-- STEP 3: Dates & Entretien -->
          <div v-else-if="carStep === 2" class="animate-in slide-in-from-right-4 duration-500">
            <div class="flex items-center gap-3 mb-6">
              <div class="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 flex items-center justify-center shrink-0"><CalendarClock class="w-4 h-4" /></div>
              <h4 class="text-[10px] font-black uppercase tracking-[0.25em] text-slate-800">Dates & Entretien</h4>
              <div class="h-px flex-1 bg-gradient-to-r from-slate-200 to-transparent"></div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div class="space-y-2">
                <Label class="form-label">Date Départ</Label>
                <Input type="date" v-model="carForm.departureDate" class="form-field" @click.stop />
              </div>
              <div class="space-y-2">
                <Label class="form-label">Prochaine Visite</Label>
                <Input type="date" v-model="carForm.nextTechnicalVisitDate" class="form-field" @click.stop />
              </div>
              <div class="space-y-2">
                <Label class="form-label">Vidange (KM)</Label>
                <Input type="number" v-model="carForm.nextOilChangeMileage" class="form-field tabular-nums" @click.stop />
              </div>
              <div class="space-y-2">
                <Label class="form-label">Prochaine Assurance (Date)</Label>
                <Input type="date" v-model="carForm.insuranceDate" class="form-field" @click.stop />
              </div>
            </div>
          </div>

          <!-- STEP 4: Documents -->
          <div v-else class="animate-in slide-in-from-right-4 duration-500">
            <div class="flex items-center gap-3 mb-6">
              <div class="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 flex items-center justify-center shrink-0"><Upload class="w-4 h-4" /></div>
              <h4 class="text-[10px] font-black uppercase tracking-[0.25em] text-slate-800">Documents du Véhicule</h4>
              <div class="h-px flex-1 bg-gradient-to-r from-slate-200 to-transparent"></div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <div v-for="docType in documentTypes" :key="docType.key">
                <input
                  type="file"
                  :id="'add-doc-input-' + docType.key"
                  class="hidden"
                  accept="image/*,application/pdf"
                  @change="(e) => handleDocSelect(docType.key, e)"
                />

                <div v-if="pendingDocs[docType.key]" class="border border-slate-200/50 rounded-[1.75rem] overflow-hidden bg-white/60 shadow-lg shadow-slate-100/50 group">
                  <div class="aspect-[4/3] bg-slate-100 relative">
                    <img
                      v-if="!isPdf(pendingDocs[docType.key].url || pendingDocs[docType.key].originalName)"
                      :src="getDocPreviewUrl(pendingDocs[docType.key])"
                      class="absolute inset-0 w-full h-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
                      :alt="docType.label"
                    />
                    <div v-else class="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-300">
                      <FileText class="w-12 h-12 stroke-[1.5]" />
                      <span class="text-[9px] font-black uppercase tracking-widest">Fichier PDF</span>
                    </div>
                    <span class="absolute top-3 left-3 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest text-slate-500 shadow-sm">{{ docType.label }}</span>
                    <span :class="['absolute bottom-3 right-3 px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest', pendingDocs[docType.key].url ? 'bg-emerald-500/90 text-white' : 'bg-amber-500/90 text-white']">{{ pendingDocs[docType.key].url ? 'Chargé' : 'En attente' }}</span>
                  </div>
                  <div class="p-4 flex items-center justify-between gap-3">
                    <div class="min-w-0 flex-1">
                      <p class="text-[9px] font-black text-slate-900 uppercase tracking-widest truncate">{{ pendingDocs[docType.key].originalName || docType.label }}</p>
                      <p class="text-[8px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Aperçu avant enregistrement</p>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <label :for="'add-doc-input-' + docType.key" class="h-9 w-9 rounded-xl flex items-center justify-center bg-slate-100 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 transition-all cursor-pointer" title="Remplacer">
                        <Upload class="w-4 h-4" />
                      </label>
                      <Button v-if="!isPdf(pendingDocs[docType.key].url || pendingDocs[docType.key].originalName)" @click="openCropper(docType.key)" variant="ghost" size="icon" class="h-9 w-9 rounded-xl text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all" title="Recadrer / Pivoter">
                        <Pencil class="w-4 h-4" />
                      </Button>
                      <Button @click="removePendingDoc(docType.key)" variant="ghost" size="icon" class="h-9 w-9 rounded-xl text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition-all" title="Retirer">
                        <Trash2 class="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                <label v-else :for="'add-doc-input-' + docType.key" class="aspect-[4/3] border-2 border-dashed border-slate-200 rounded-[1.75rem] flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all">
                  <div :class="['w-12 h-12 rounded-2xl flex items-center justify-center transition-all', uploadingType === docType.key ? 'bg-indigo-100 text-indigo-500' : 'bg-slate-100 text-slate-400']">
                    <Upload v-if="uploadingType !== docType.key" class="w-5 h-5" />
                    <div v-else class="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                  <div class="text-center px-4">
                    <p class="text-[10px] font-black text-slate-700 uppercase tracking-widest">{{ docType.label }}</p>
                    <p class="text-[8px] font-bold text-slate-400 uppercase tracking-widest mt-1">{{ uploadingType === docType.key ? 'Téléversement...' : 'Cliquer pour téléverser' }}</p>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter class="px-10 py-6 bg-slate-50/80 border-t border-slate-100 flex gap-4 shrink-0">
          <Button variant="ghost" @click="showForm = false" class="flex-1 h-12 rounded-xl font-black uppercase text-[10px] text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors">Annuler</Button>
          <Button v-if="carStep > 0" @click="goPrevStep" variant="outline" class="flex-1 h-12 rounded-xl font-black uppercase text-[10px] border-slate-200 text-slate-500 hover:bg-white hover:text-slate-900 transition-all flex items-center justify-center gap-2">
            <ArrowLeft class="w-4 h-4" /> Précédent
          </Button>
          <Button v-if="carStep < addSteps.length - 1" @click="goNextStep" class="flex-[2] h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-lg shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 gap-2">
            Suivant <ArrowRight class="w-4 h-4" />
          </Button>
          <Button v-else @click="saveCar" :disabled="submitting" class="flex-[2] h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-lg shadow-emerald-600/20 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 gap-2">
            <CarIcon class="w-4 h-4" /> {{ submitting ? 'Enregistrement...' : 'Enregistrer' }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- CROPPER DIALOG -->
    <Dialog v-model:open="showCropper">
      <DialogContent class="max-w-[95vw] md:max-w-4xl h-[90vh] flex flex-col bg-white border-none shadow-2xl rounded-[2.5rem] p-6 md:p-10 overflow-hidden">
        <div class="space-y-6 flex flex-col h-full">
          <div class="flex items-center justify-between border-b border-slate-100 pb-4">
            <div class="flex items-center gap-4">
              <div class="p-3 bg-indigo-50 rounded-2xl">
                <Upload class="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <DialogTitle class="text-2xl font-black text-slate-900 uppercase tracking-tight">Ajuster le <span class="text-indigo-600 italic">Document</span></DialogTitle>
                <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Recadrer ou pivoter l'image</p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <Button @click="rotate(-90)" variant="secondary" class="rounded-2xl h-12 w-12 p-0 hover:bg-indigo-100 transition-all active:scale-90" title="Pivoter à gauche (-90°)">
                <RotateCcw class="w-5 h-5 text-indigo-600" />
              </Button>
              <Button @click="rotate(90)" variant="secondary" class="rounded-2xl h-12 w-12 p-0 hover:bg-indigo-100 transition-all active:scale-90" title="Pivoter à droite (+90°)">
                <RotateCw class="w-5 h-5 text-indigo-600" />
              </Button>
            </div>
          </div>

          <div class="flex-1 min-h-0 rounded-3xl overflow-hidden border-2 border-slate-100 bg-slate-50">
            <Cropper
              ref="cropperRef"
              :src="croppingImage"
              class="h-full w-full"
            />
          </div>

          <div class="flex flex-col gap-3 pt-4">
             <Button @click="applyCroppedDocument" :disabled="uploadingType !== null" class="h-14 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[10px] rounded-2xl shadow-xl shadow-indigo-100 transition-all gap-2">
                <Check v-if="uploadingType === null" class="w-4 h-4" />
                <Loader2 v-else class="w-4 h-4 animate-spin" />
                Appliquer les Modifications
             </Button>
             <Button variant="ghost" @click="showCropper = false" class="text-slate-400 font-black uppercase text-[9px] tracking-widest">Annuler</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <!-- DELETE SECURITY DIALOG -->
    <PasswordConfirmDialog
      v-model:open="showSecurityModal"
      v-model:password="adminPassword"
      title="Confirmation"
      subtitle="Suppression"
      description="Autorisation de suppression définitive du véhicule."
      placeholder="Mot de passe admin..."
      confirm-label="Supprimer le véhicule"
      loading-label="Suppression..."
      variant="danger"
      :loading="submitting"
      @confirm="executeDelete"
    />
    <!-- Super Admin: Cloudinary Car Brand Logo Picker Modal -->
    <CarLogoPickerModal
      v-model:open="showLogoModal"
      :car="logoTargetCar"
      :brandLogos="brandLogos"
      @updated="onLogoUpdated"
    />
  </div>
</template>

<style scoped>
.form-label {
  display: block;
  font-size: 9px;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.18em;
  color: #64748b;
  margin-bottom: 0.5rem;
  padding-left: 0.25rem;
}

.form-field {
  width: 100%;
  height: 3rem;
  padding-left: 1rem;
  padding-right: 1rem;
  border-radius: 0.75rem;
  background-color: rgb(248 250 252 / 0.8);
  border: 1px solid #e2e8f0;
  outline: none;
  font-weight: 600;
  font-size: 0.875rem;
  color: #1e293b;
  transition: border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.form-field:hover {
  border-color: #cbd5e1;
}

.form-field:focus {
  border-color: #6366f1;
  background-color: #ffffff;
  box-shadow: 0 0 0 4px rgb(99 102 241 / 0.12);
}

.form-field::placeholder {
  color: #94a3b8;
}

.form-field-select {
  padding-right: 2.5rem;
  appearance: none;
  cursor: pointer;
}

.custom-scrollbar::-webkit-scrollbar {
  width: 5px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.1);
  border-radius: 10px;
}
</style>


