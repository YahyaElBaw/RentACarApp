<script setup lang="ts">
import { ref, onMounted, onUnmounted, onActivated, reactive, watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useDataCacheStore } from '@/stores/dataCache'
import { useSocketStore } from '@/stores/socket'
import { usePasswordGuard, handlePasswordError } from '@/composables/usePasswordGuard'
import { useToast } from 'primevue/usetoast'
import api, { uploadApi, getImageUrl } from '@/api'
import { 
  UserPlus, Search, Pencil, 
  Phone, Mail, MapPin, User, Users,
  CreditCard, Shield, Upload,
  ArrowRight, ArrowLeft, Check, X,
  Trash2, Eye, EyeOff, ChevronLeft, ChevronRight, ChevronDown, Lock, RotateCw, RotateCcw, Loader2,
  CloudUpload, Files, CheckCircle2, FileUp, Sparkles, ArrowRightLeft, GripVertical, ZoomIn, ZoomOut, Download
} from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { 
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell 
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { 
  Avatar, AvatarFallback 
} from '@/components/ui/avatar'
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription 
} from '@/components/ui/dialog'
import { PasswordConfirmDialog } from '@/components/ui/password-dialog'
import { Label } from '@/components/ui/label'
import CountryCodeSelect from '@/components/CountryCodeSelect.vue'
import ImageLightboxModal from '@/components/ImageLightboxModal.vue'
import { Cropper } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'

const router = useRouter()
const authStore = useAuthStore()
const cacheStore = useDataCacheStore()
const socketStore = useSocketStore()
let unsubscribeSocket: Function | null = null
const toast = useToast()
const guard = usePasswordGuard()
const clients = ref<any[]>([])
const loading = ref(true)
const showForm = ref(false)
const editingClient = ref<any>(null)

const filters = reactive({
  query: ''
})
const searchOpen = ref(false)
const addOpen = ref(false)

const currentPage = ref(1)
const pageSize = 10

const currentStep = ref(1)
const isUploading = ref<Record<string, boolean>>({})
const showSecurityModal = ref(false)
const adminPassword = ref('')
const showPassword = ref(false)
const clientToDelete = ref<string | null>(null)
const pendingEdit = ref(false)
const submitting = ref(false)

interface ClientForm {
  firstName: string;
  lastName: string;
  birthday: string;
  lieuNaissance: string;
  cin: string;
  phone: string;
  phoneCountryCode: string;
  email: string;
  address: string;
  drivingLicense: string;
  lieuPermis: string;
  nationality: string;
  cinDate: string;
  licenseDate: string;
  status: string;
  description: string;
  cinFront: string;
  cinBack: string;
  licenseFront: string;
  licenseBack: string;
  idCardType: string;
}

const clientForm = reactive<ClientForm>({
  firstName: '',
  lastName: '',
  birthday: '',
  lieuNaissance: '',
  cin: '',
  phone: '',
  phoneCountryCode: '',
  email: '',
  address: '',
  drivingLicense: '',
  lieuPermis: '',
  nationality: '',
  cinDate: '',
  licenseDate: '',
  status: 'WHITE_LIST',
  description: '',
  cinFront: '',
  cinBack: '',
  licenseFront: '',
  licenseBack: '',
  idCardType: 'cin'
})

const loadClients = async () => {
  loading.value = true
  try {
    const res = await api.get('/clients', { params: { search: filters.query } })
    clients.value = res.data
  } catch (err) {
    console.error('Failed to load clients', err)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadClients()
  unsubscribeSocket = socketStore.onEvent('client:change', loadClients)
  window.addEventListener('client:change', loadClients)
  window.addEventListener('focus', loadClients)
})

onUnmounted(() => {
  if (unsubscribeSocket) unsubscribeSocket()
  window.removeEventListener('client:change', loadClients)
  window.removeEventListener('focus', loadClients)
})

onActivated(() => {
  loadClients()
})
watch(() => filters.query, () => { currentPage.value = 1; loadClients() })

const openAddModal = () => {
  editingClient.value = null
  currentStep.value = 1
  Object.assign(clientForm, {
    firstName: '',
    lastName: '',
    birthday: '',
    lieuNaissance: '',
    cin: '',
    phone: '',
    phoneCountryCode: '',
    email: '',
    address: '',
    drivingLicense: '',
    lieuPermis: '',
    nationality: '',
    cinDate: '',
    licenseDate: '',
    status: 'WHITE_LIST',
    description: '',
    cinFront: '',
    cinBack: '',
    licenseFront: '',
    licenseBack: '',
    idCardType: 'cin'
  })
  showForm.value = true
}

const toSafeIsoDate = (val: any): string => {
  if (!val) return ''
  try {
    const d = new Date(val)
    return isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0]
  } catch {
    return ''
  }
}

const editClient = (client: any) => {
  editingClient.value = client
  currentStep.value = 1
  const clientData = { ...client }
  if (clientData.cinDate) clientData.cinDate = toSafeIsoDate(clientData.cinDate)
  if (clientData.licenseDate) clientData.licenseDate = toSafeIsoDate(clientData.licenseDate)
  if (clientData.birthday) clientData.birthday = toSafeIsoDate(clientData.birthday)
  clientData.idCardType = client.idCardType || 'cin'
  Object.assign(clientForm, clientData)
  showForm.value = true
}

const saveClient = async () => {
  if (editingClient.value) {
    pendingEdit.value = true
    adminPassword.value = ''
    showSecurityModal.value = true
    return
  }
  submitting.value = true
  try {
    if (!authStore.isSuperAdmin) {
      const hasCinDocs = clientForm.idCardType === 'passport'
        ? !!clientForm.cinFront
        : !!(clientForm.cinFront && clientForm.cinBack);
      const hasLicenseDocs = !!(clientForm.licenseFront && clientForm.licenseBack);

      if (!clientForm.cin?.trim() || !clientForm.drivingLicense?.trim() || !hasCinDocs || !hasLicenseDocs) {
        toast.add({
          severity: 'warn',
          summary: 'Documents Requis',
          detail: 'Veuillez renseigner le CIN, le permis et charger les scans de documents requis.',
          life: 4000
        });
        return;
      }
    }

    const payload: any = { ...clientForm }
    if (isPhoneEmptyShortcut.value) {
      payload.phone = ''
      payload.phoneCountryCode = ''
    }
    if (!payload.cinDate) delete payload.cinDate
    if (!payload.licenseDate) delete payload.licenseDate
    if (!payload.birthday) delete payload.birthday
    if (!payload.cin?.trim()) delete payload.cin
    if (!payload.drivingLicense?.trim()) delete payload.drivingLicense
    if (!payload.cinFront?.trim()) delete payload.cinFront
    if (!payload.cinBack?.trim()) delete payload.cinBack
    if (!payload.licenseFront?.trim()) delete payload.licenseFront
    if (!payload.licenseBack?.trim()) delete payload.licenseBack

    await api.post('/clients', payload)
    cacheStore.invalidateClients()
    socketStore.notifyDataChange('client:change', { action: 'created' })
    showForm.value = false
    loadClients()
    toast.add({
      severity: 'success',
      summary: 'Succès',
      detail: authStore.isSuperAdmin && (!payload.cinFront && !payload.licenseFront)
        ? 'Client enregistré (sans documents).'
        : 'Client enregistré avec succès.',
      life: 3000
    })
  } catch (err: any) {
    console.error(err)
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err.response?.data?.message || 'Erreur lors de l\'enregistrement du client.',
      life: 4000
    })
  } finally {
    submitting.value = false
  }
}

const nextStep = () => {
  if (currentStep.value < 3) currentStep.value++
}

const prevStep = () => {
  if (currentStep.value > 1) currentStep.value--
}

const handleGlobalEnter = (event?: KeyboardEvent) => {
  if (submitting.value) return
  if (event && event.target instanceof HTMLButtonElement) {
    const text = (event.target.textContent || '').toLowerCase()
    if (text.includes('précédent')) { prevStep(); return }
    if (text.includes('annuler')) { showForm.value = false; return }
  }
  if (currentStep.value < 3) nextStep()
  else saveClient()
}

const addSteps = computed(() => [
  { icon: User, label: 'Identité' },
  { icon: CreditCard, label: "Pièces d'Identité" },
  { icon: Upload, label: 'Documents' }
])

const activeSideTab = ref<'info' | 'docs'>('info')
const isMasterDragging = ref(false)
const dragStates = reactive<Record<string, boolean>>({
  cinFront: false,
  cinBack: false,
  licenseFront: false,
  licenseBack: false,
})

const uploadedDocsCount = computed(() => {
  let count = 0
  if (clientForm.cinFront) count++
  if (clientForm.idCardType !== 'passport' && clientForm.cinBack) count++
  if (clientForm.licenseFront) count++
  if (clientForm.licenseBack) count++
  return count
})

const totalRequiredDocs = computed(() => {
  return clientForm.idCardType === 'passport' ? 3 : 4
})

const uploadFile = async (file: File, field: keyof ClientForm) => {
  if (!file) return
  if (!file.type.startsWith('image/')) {
    toast.add({
      severity: 'warn',
      summary: 'Format non supporté',
      detail: 'Veuillez téléverser un fichier image (JPG, PNG, WEBP).',
      life: 3000
    })
    return
  }

  const formData = new FormData()
  formData.append('file', file)

  isUploading.value[field] = true
  try {
    const res = await api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    clientForm[field] = res.data.url
    toast.add({
      severity: 'success',
      summary: 'Document Reçu',
      detail: `${field.includes('cin') ? "Pièce d'identité" : 'Permis de conduire'} téléversé avec succès.`,
      life: 2000
    })
  } catch (err) {
    console.error('Upload failed', err)
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Échec du téléversement du fichier.',
      life: 3000
    })
  } finally {
    isUploading.value[field] = false
  }
}

const handleFileUpload = async (event: Event, field: keyof ClientForm) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  await uploadFile(file, field)
  target.value = ''
}

// --- Document Slot Drag & Drop (Reordering & Swapping) ---
const draggedSourceField = ref<keyof ClientForm | null>(null)
const slotDragHover = ref<keyof ClientForm | null>(null)

const formatSlotName = (field: string) => {
  switch (field) {
    case 'cinFront': return 'CIN Recto'
    case 'cinBack': return 'CIN Verso'
    case 'licenseFront': return 'Permis Recto'
    case 'licenseBack': return 'Permis Verso'
    default: return field
  }
}

const onSlotDragStart = (e: DragEvent, field: keyof ClientForm) => {
  if (!clientForm[field]) return
  draggedSourceField.value = field
  if (e.dataTransfer) {
    e.dataTransfer.setData('application/x-rentacar-slot', field as string)
    e.dataTransfer.effectAllowed = 'move'
  }
}

const onSlotDragEnd = () => {
  draggedSourceField.value = null
  slotDragHover.value = null
}

const onSlotDragOver = (e: DragEvent, field: keyof ClientForm) => {
  e.preventDefault()
  e.stopPropagation()
  if (draggedSourceField.value) {
    if (draggedSourceField.value !== field) {
      slotDragHover.value = field
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
    }
  } else {
    dragStates[field as string] = true
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
  }
}

const onSlotDragLeave = (e: DragEvent, field: keyof ClientForm) => {
  e.preventDefault()
  e.stopPropagation()
  dragStates[field as string] = false
  if (slotDragHover.value === field) {
    slotDragHover.value = null
  }
}

const onSlotDrop = async (e: DragEvent, targetField: keyof ClientForm) => {
  e.preventDefault()
  e.stopPropagation()
  dragStates[targetField as string] = false
  slotDragHover.value = null

  // 1. Internal Slot Swap / Move between document slots
  const sourceField = (draggedSourceField.value || e.dataTransfer?.getData('application/x-rentacar-slot')) as keyof ClientForm | null
  if (sourceField) {
    if (sourceField !== targetField) {
      const sourceVal = clientForm[sourceField]
      const targetVal = clientForm[targetField]

      // Instant swap
      clientForm[targetField] = sourceVal
      clientForm[sourceField] = targetVal

      toast.add({
        severity: 'success',
        summary: 'Documents Intervertis 🔄',
        detail: `${formatSlotName(sourceField as string)} ↔ ${formatSlotName(targetField as string)}`,
        life: 2500
      })
    }
    draggedSourceField.value = null
    return
  }

  // 2. External desktop file drop
  const file = e.dataTransfer?.files?.[0]
  if (file) {
    await uploadFile(file, targetField)
  }
}

// --- High-Resolution Document Viewer Modal (Lightbox) ---
const showDocViewer = ref(false)
const viewingDocField = ref<keyof ClientForm | null>(null)

const clientUploadedGallery = computed(() => {
  const fields: Array<{ field: keyof ClientForm; label: string; sub: string }> = [
    {
      field: 'cinFront',
      label: clientForm.idCardType === 'passport' ? 'Passeport (Page principale)' : "Carte d'Identité (CIN Recto)",
      sub: clientForm.idCardType === 'passport' ? 'Page principale' : 'Photo & Identité'
    },
    {
      field: 'cinBack',
      label: "Carte d'Identité (CIN Verso)",
      sub: 'Adresse & Date de délivrance'
    },
    {
      field: 'licenseFront',
      label: 'Permis de Conduire (Recto)',
      sub: 'Catégories & Date'
    },
    {
      field: 'licenseBack',
      label: 'Permis de Conduire (Verso)',
      sub: 'Tableau des catégories'
    }
  ]
  return fields
    .filter(item => !!clientForm[item.field])
    .map(item => ({
      url: getImageUrl(clientForm[item.field]),
      title: item.label,
      subtitle: item.sub,
      field: item.field
    }))
})

const activeLightboxIndex = computed(() => {
  const idx = clientUploadedGallery.value.findIndex(item => item.field === viewingDocField.value)
  return idx >= 0 ? idx : 0
})

const openDocViewer = (field: keyof ClientForm) => {
  if (!clientForm[field]) return
  viewingDocField.value = field
  showDocViewer.value = true
}

const editViewingDoc = () => {
  if (!viewingDocField.value) return
  const field = viewingDocField.value
  showDocViewer.value = false
  openCropper(field)
}

// Quick Gemini Key Dialog
const showGeminiKeyModal = ref(false)
const quickGeminiApiKey = ref('')
const showKeyText = ref(false)
const isSavingKey = ref(false)

const isKeyFormatValid = computed(() => {
  const k = quickGeminiApiKey.value.trim()
  return (k.startsWith('AIza') || k.startsWith('AQ.') || k.length >= 25) && !k.includes(' ')
})

const openGeminiKeyModal = () => {
  quickGeminiApiKey.value = ''
  showGeminiKeyModal.value = true
}

const saveQuickGeminiKeyAndRun = async () => {
  if (!quickGeminiApiKey.value.trim()) return
  isSavingKey.value = true
  try {
    await api.patch('/settings', { geminiApiKey: quickGeminiApiKey.value.trim() })
    showGeminiKeyModal.value = false
    toast.add({
      severity: 'success',
      summary: 'Clé Enregistrée ✨',
      detail: 'Analyse IA des documents en cours...',
      life: 2500
    })
    await analyzeCurrentDocsWithAi()
  } catch (err: any) {
    console.error('Save key error:', err)
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err.response?.data?.message || 'Impossible de sauvegarder la clé API.',
      life: 4000
    })
  } finally {
    isSavingKey.value = false
  }
}

const onMasterDragOver = (e: DragEvent) => {
  e.preventDefault()
  isMasterDragging.value = true
}

const onMasterDragLeave = (e: DragEvent) => {
  e.preventDefault()
  isMasterDragging.value = false
}

const isAiAnalyzing = ref(false)
const aiStatusMessage = ref('')

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

const runAiExtractionOnFiles = async (files: File[]) => {
  if (!files || files.length === 0) return
  isAiAnalyzing.value = true
  aiStatusMessage.value = "Téléversement des documents..."

  try {
    // 1. Concurrent upload to get URLs & base64
    const uploadPromises = files.map(async (file) => {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      const base64 = await fileToBase64(file)
      return { url: res.data.url, base64, mimeType: file.type }
    })

    const uploadedItems = await Promise.all(uploadPromises)

    // 2. Call AI extraction endpoint
    aiStatusMessage.value = "IA Gemini : Détection des pièces & extraction des données..."
    const aiRes = await api.post('/ai/extract-client-docs', {
      images: uploadedItems.map(item => ({
        url: item.url,
        base64: item.base64,
        mimeType: item.mimeType
      }))
    })

    const { classifications, clientData } = aiRes.data || {}

    // 3. Classify and assign document URLs into slots
    let assignedCount = 0
    if (Array.isArray(classifications)) {
      classifications.forEach((cls: any) => {
        const item = uploadedItems[cls.index]
        if (item && cls.type && cls.type !== 'unknown') {
          if (cls.type === 'passport') {
            clientForm.idCardType = 'passport'
            clientForm.cinFront = item.url
            assignedCount++
          } else if (cls.type in clientForm) {
            (clientForm as any)[cls.type] = item.url
            assignedCount++
          }
        }
      })
    }

    // Fallback if some files weren't recognized by classifier
    if (assignedCount < uploadedItems.length) {
      const order: (keyof ClientForm)[] = clientForm.idCardType === 'passport'
        ? ['cinFront', 'licenseFront', 'licenseBack']
        : ['cinFront', 'cinBack', 'licenseFront', 'licenseBack']
      for (const field of order) {
        if (!clientForm[field]) {
          const unassigned = uploadedItems.find(it => 
            it.url !== clientForm.cinFront && 
            it.url !== clientForm.cinBack && 
            it.url !== clientForm.licenseFront && 
            it.url !== clientForm.licenseBack
          )
          if (unassigned) {
            (clientForm as any)[field] = unassigned.url
          }
        }
      }
    }

    // 4. Fill in client form fields with extracted data
    let fieldsFilled = 0
    if (clientData) {
      if (clientData.idCardType) clientForm.idCardType = clientData.idCardType
      if (clientData.firstName?.trim()) { clientForm.firstName = clientData.firstName.trim(); fieldsFilled++ }
      if (clientData.lastName?.trim()) { clientForm.lastName = clientData.lastName.trim(); fieldsFilled++ }
      if (clientData.birthday?.trim()) { clientForm.birthday = clientData.birthday.trim(); fieldsFilled++ }
      if (clientData.lieuNaissance?.trim()) { clientForm.lieuNaissance = clientData.lieuNaissance.trim(); fieldsFilled++ }
      if (clientData.nationality?.trim()) { clientForm.nationality = clientData.nationality.trim(); fieldsFilled++ }
      if (clientData.cin?.trim()) { clientForm.cin = clientData.cin.trim(); fieldsFilled++ }
      if (clientData.cinDate?.trim()) { clientForm.cinDate = clientData.cinDate.trim(); fieldsFilled++ }
      if (clientData.drivingLicense?.trim()) { clientForm.drivingLicense = clientData.drivingLicense.trim(); fieldsFilled++ }
      if (clientData.licenseDate?.trim()) { clientForm.licenseDate = clientData.licenseDate.trim(); fieldsFilled++ }
      if (clientData.lieuPermis?.trim()) { clientForm.lieuPermis = clientData.lieuPermis.trim(); fieldsFilled++ }
      if (clientData.address?.trim()) { clientForm.address = clientData.address.trim(); fieldsFilled++ }
    }

    toast.add({
      severity: 'success',
      summary: 'IA : Données Détectées ✨',
      detail: `${uploadedItems.length} document(s) classé(s) et ${fieldsFilled} champ(s) rempli(s) automatiquement.`,
      life: 5000
    })

  } catch (err: any) {
    console.error('AI extraction error:', err)
    const errorMsg = err.response?.data?.message || err.message || ''
    if (errorMsg.includes('Clé API') || err.response?.status === 400) {
      toast.add({
        severity: 'info',
        summary: 'Clé Requise ✨',
        detail: 'Configurez votre clé Google Gemini pour activer la détection automatique.',
        life: 4000
      })
      openGeminiKeyModal()
    } else {
      toast.add({
        severity: 'warn',
        summary: 'Attribution manuelle',
        detail: `${errorMsg} Les documents ont été assignés séquentiellement.`,
        life: 5000
      })
    }

    // Sequential fallback
    const fieldsOrder: (keyof ClientForm)[] = clientForm.idCardType === 'passport'
      ? ['cinFront', 'licenseFront', 'licenseBack']
      : ['cinFront', 'cinBack', 'licenseFront', 'licenseBack']
    let fIdx = 0
    for (const field of fieldsOrder) {
      if (fIdx >= files.length) break
      await uploadFile(files[fIdx], field)
      fIdx++
    }
  } finally {
    isAiAnalyzing.value = false
    aiStatusMessage.value = ''
  }
}

const onMasterDrop = async (e: DragEvent) => {
  e.preventDefault()
  isMasterDragging.value = false
  const files = Array.from(e.dataTransfer?.files || []).filter(f => f.type.startsWith('image/'))
  if (files.length === 0) return
  await runAiExtractionOnFiles(files)
}

const onMasterFileChange = async (e: Event) => {
  const target = e.target as HTMLInputElement
  const files = Array.from(target.files || []).filter(f => f.type.startsWith('image/'))
  if (files.length === 0) return
  await runAiExtractionOnFiles(files)
  target.value = ''
}

const analyzeCurrentDocsWithAi = async () => {
  const currentSlots: { field: keyof ClientForm; url: string }[] = []
  if (clientForm.cinFront) currentSlots.push({ field: 'cinFront', url: clientForm.cinFront })
  if (clientForm.cinBack) currentSlots.push({ field: 'cinBack', url: clientForm.cinBack })
  if (clientForm.licenseFront) currentSlots.push({ field: 'licenseFront', url: clientForm.licenseFront })
  if (clientForm.licenseBack) currentSlots.push({ field: 'licenseBack', url: clientForm.licenseBack })

  if (currentSlots.length === 0) {
    toast.add({
      severity: 'info',
      summary: 'Aucun document',
      detail: 'Veuillez déposer ou téléverser au moins un document d\'abord.',
      life: 3000
    })
    return
  }

  isAiAnalyzing.value = true
  aiStatusMessage.value = "Analyse des documents par l'IA Gemini..."
  try {
    const aiRes = await api.post('/ai/extract-client-docs', {
      images: currentSlots.map(s => ({ url: s.url }))
    })

    const { clientData } = aiRes.data || {}
    let fieldsFilled = 0
    if (clientData) {
      if (clientData.idCardType) clientForm.idCardType = clientData.idCardType
      if (clientData.firstName?.trim()) { clientForm.firstName = clientData.firstName.trim(); fieldsFilled++ }
      if (clientData.lastName?.trim()) { clientForm.lastName = clientData.lastName.trim(); fieldsFilled++ }
      if (clientData.birthday?.trim()) { clientForm.birthday = clientData.birthday.trim(); fieldsFilled++ }
      if (clientData.lieuNaissance?.trim()) { clientForm.lieuNaissance = clientData.lieuNaissance.trim(); fieldsFilled++ }
      if (clientData.nationality?.trim()) { clientForm.nationality = clientData.nationality.trim(); fieldsFilled++ }
      if (clientData.cin?.trim()) { clientForm.cin = clientData.cin.trim(); fieldsFilled++ }
      if (clientData.cinDate?.trim()) { clientForm.cinDate = clientData.cinDate.trim(); fieldsFilled++ }
      if (clientData.drivingLicense?.trim()) { clientForm.drivingLicense = clientData.drivingLicense.trim(); fieldsFilled++ }
      if (clientData.licenseDate?.trim()) { clientForm.licenseDate = clientData.licenseDate.trim(); fieldsFilled++ }
      if (clientData.lieuPermis?.trim()) { clientForm.lieuPermis = clientData.lieuPermis.trim(); fieldsFilled++ }
      if (clientData.address?.trim()) { clientForm.address = clientData.address.trim(); fieldsFilled++ }
    }

    toast.add({
      severity: 'success',
      summary: 'Extraction Réussie ✨',
      detail: `${fieldsFilled} champ(s) extrait(s) et rempli(s) avec succès.`,
      life: 4000
    })
  } catch (err: any) {
    const msg = err.response?.data?.message || err.message || ''
    if (msg.includes('Clé API') || err.response?.status === 400) {
      openGeminiKeyModal()
      return
    }
    toast.add({
      severity: 'error',
      summary: 'Erreur IA',
      detail: msg || 'Échec de l\'analyse par l\'IA.',
      life: 5000
    })
  } finally {
    isAiAnalyzing.value = false
    aiStatusMessage.value = ''
  }
}

const removeFile = (field: keyof ClientForm) => {
  clientForm[field] = ''
}

const showCropper = ref(false)
const croppingField = ref<keyof ClientForm | null>(null)
const cropperRef = ref<any>(null)

const croppingImage = computed(() => {
  if (!croppingField.value) return ''
  return getImageUrl(clientForm[croppingField.value])
})

const croppingUploading = computed(() => {
  return croppingField.value ? !!isUploading.value[croppingField.value] : false
})

const openCropper = (field: keyof ClientForm) => {
  if (!clientForm[field]) return
  croppingField.value = field
  showCropper.value = true
}

const rotate = (angle = 90) => {
  if (cropperRef.value) {
    cropperRef.value.rotate(angle)
  }
}

const applyCroppedDocument = async () => {
  if (!cropperRef.value || !croppingField.value) return
  const field = croppingField.value
  const { canvas } = cropperRef.value.getResult()
  if (!canvas) return
  isUploading.value[field] = true
  try {
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    const file = new File([blob], `${field}.jpg`, { type: 'image/jpeg' })
    const res = await uploadApi.upload(file)
    clientForm[field] = res.url
    croppingField.value = null
    showCropper.value = false
  } catch (err) {
    console.error('Failed to crop/upload image', err)
    alert("Erreur lors du traitement de l'image.")
  } finally {
    isUploading.value[field] = false
  }
}

const viewDetail = (id: string) => {
   router.push(`/clients/${id}`)
}

const deleteClient = (id: string) => {
  clientToDelete.value = id
  adminPassword.value = ''
  showSecurityModal.value = true
}

const executeDelete = async () => {
  if (!adminPassword.value) return
  submitting.value = true
  try {
    if (pendingEdit.value) {
      const payload: any = { ...clientForm, password: adminPassword.value }
      if (isPhoneEmptyShortcut.value) {
        payload.phone = ''
        payload.phoneCountryCode = ''
      }
      if (!payload.cinDate) delete payload.cinDate
      if (!payload.licenseDate) delete payload.licenseDate
      if (!payload.birthday) delete payload.birthday
      await api.patch(`/clients/${editingClient.value._id}`, payload)
      cacheStore.invalidateClients()
      socketStore.notifyDataChange('client:change', { action: 'updated' })
      pendingEdit.value = false
    } else {
      await api.delete(`/clients/${clientToDelete.value}`, {
        data: { password: adminPassword.value }
      })
    }
    cacheStore.invalidateClients()
    socketStore.notifyDataChange('client:change')
    showSecurityModal.value = false
    showForm.value = false
    guard.reset()
    loadClients()
  } catch (err: any) {
    console.error(err)
    if (handlePasswordError(err, toast)) return
    alert("Erreur lors de l'opération.")
  } finally {
    submitting.value = false
  }
}

const getInitials = (firstName: string, lastName: string) => {
  return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase()
}

const clientStatusFilter = ref<string>('all')
const totalClientsCount = computed(() => clients.value.length)
const whitelistClientsCount = computed(() => clients.value.filter(c => c.status === 'WHITE_LIST').length)
const warningClientsCount = computed(() => clients.value.filter(c => c.status === 'WARNING').length)
const blacklistClientsCount = computed(() => clients.value.filter(c => c.status === 'BLACK_LIST').length)

const filteredByStatusClients = computed(() => {
  if (clientStatusFilter.value === 'all') return clients.value
  return clients.value.filter(c => c.status === clientStatusFilter.value)
})

const sortedClients = computed(() => {
  return [...filteredByStatusClients.value];
});

const totalClientPages = computed(() => Math.ceil(sortedClients.value.length / pageSize))
const paginatedClients = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return sortedClients.value.slice(start, start + pageSize)
})

const isPhoneDisabled = computed(() => {
  const isAllowed = authStore.isAdmin || authStore.isSuperAdmin;
  if (!isAllowed) return false;
  const c = (clientForm.phoneCountryCode || '').trim();
  return c === '000' || c === '+000';
});

const isPhoneEmptyShortcut = computed(() => {
  const isAllowed = authStore.isAdmin || authStore.isSuperAdmin;
  if (!isAllowed) return false;
  const p = (clientForm.phone || '').trim();
  const c = (clientForm.phoneCountryCode || '').trim();
  return (
    c === '000' ||
    c === '+000' ||
    p === '00000000' ||
    (authStore.isSuperAdmin && !p && !c)
  );
});

// Automatically clear phone input when 000 is selected
watch(() => clientForm.phoneCountryCode, (newCode) => {
  if (isPhoneDisabled.value) {
    clientForm.phone = '';
  }
});

const isBaseInfoValid = computed(() => {
  const hasNames = !!(clientForm.firstName?.trim() && clientForm.lastName?.trim());
  const hasPhone = !!clientForm.phone?.trim();
  return hasNames && (hasPhone || isPhoneEmptyShortcut.value);
});

const isFormValid = computed(() => {
  if (authStore.isSuperAdmin) {
    return isBaseInfoValid.value;
  }
  const hasNames = !!(clientForm.firstName?.trim() && clientForm.lastName?.trim());
  const phoneValid = !!clientForm.phone?.trim() || isPhoneEmptyShortcut.value;
  const hasIds = !!(clientForm.cin?.trim() && clientForm.drivingLicense?.trim());
  const hasCinDocs = clientForm.idCardType === 'passport'
    ? !!clientForm.cinFront
    : !!(clientForm.cinFront && clientForm.cinBack);
  const hasLicenseDocs = !!(clientForm.licenseFront && clientForm.licenseBack);
  return hasNames && phoneValid && hasIds && hasCinDocs && hasLicenseDocs;
});

const isStepValid = computed(() => {
  return isFormValid.value;
});
</script>

<template>
  <div class="client-list-container space-y-8 p-6 sm:p-8 lg:p-10 max-w-7xl mx-auto">
    <!-- 1. Header Section -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-5">
      <div class="space-y-1">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
            <Users class="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <h1 class="text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-900">
              Portefeuille <span class="text-indigo-600">Clients</span>
            </h1>
            <p class="text-[10px] uppercase tracking-widest font-bold text-slate-400">
              Base de données locataires, pièces d'identité & statut de fiabilité
            </p>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <Button 
          v-if="authStore.isAdmin"
          @click="openAddModal" 
          class="h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase text-[10px] tracking-widest shadow-lg shadow-indigo-600/20 flex items-center gap-2 active:scale-95 transition-all"
        >
          <UserPlus class="w-4 h-4 stroke-[3]" /> Nouveau Client
        </Button>
      </div>
    </div>

    <!-- 2. KPI Summary Bar (Clickable Filter Tabs) -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div 
        @click="clientStatusFilter = 'all'"
        :class="[
          'p-5 rounded-3xl bg-white border shadow-xs space-y-1.5 cursor-pointer transition-all',
          clientStatusFilter === 'all' ? 'border-indigo-500 ring-2 ring-indigo-500/10' : 'border-slate-200/80 hover:border-slate-300'
        ]"
      >
        <div class="flex items-center justify-between text-slate-400">
          <span class="text-[10px] font-black uppercase tracking-wider text-slate-500">Tous les Clients</span>
          <div class="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center font-bold">
            <Users class="w-4 h-4" />
          </div>
        </div>
        <div class="text-2xl font-black text-slate-900 font-mono">
          {{ totalClientsCount }}
        </div>
        <div class="text-[10px] font-bold text-slate-400">
          Totalité des dossiers
        </div>
      </div>

      <div 
        @click="clientStatusFilter = 'WHITE_LIST'"
        :class="[
          'p-5 rounded-3xl bg-white border shadow-xs space-y-1.5 cursor-pointer transition-all',
          clientStatusFilter === 'WHITE_LIST' ? 'border-emerald-500 ring-2 ring-emerald-500/10' : 'border-slate-200/80 hover:border-slate-300'
        ]"
      >
        <div class="flex items-center justify-between text-slate-400">
          <span class="text-[10px] font-black uppercase tracking-wider text-slate-500">Fiables (White List)</span>
          <div class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
          </div>
        </div>
        <div class="text-2xl font-black text-emerald-600 font-mono">
          {{ whitelistClientsCount }}
        </div>
        <div class="text-[10px] font-bold text-emerald-600">
          Clients validés sans incident
        </div>
      </div>

      <div 
        @click="clientStatusFilter = 'WARNING'"
        :class="[
          'p-5 rounded-3xl bg-white border shadow-xs space-y-1.5 cursor-pointer transition-all',
          clientStatusFilter === 'WARNING' ? 'border-amber-500 ring-2 ring-amber-500/10' : 'border-slate-200/80 hover:border-slate-300'
        ]"
      >
        <div class="flex items-center justify-between text-slate-400">
          <span class="text-[10px] font-black uppercase tracking-wider text-slate-500">Surveillance (Warning)</span>
          <div class="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
          </div>
        </div>
        <div class="text-2xl font-black text-amber-600 font-mono">
          {{ warningClientsCount }}
        </div>
        <div class="text-[10px] font-bold text-amber-600">
          Vérification recommandée
        </div>
      </div>

      <div 
        @click="clientStatusFilter = 'BLACK_LIST'"
        :class="[
          'p-5 rounded-3xl bg-white border shadow-xs space-y-1.5 cursor-pointer transition-all',
          clientStatusFilter === 'BLACK_LIST' ? 'border-rose-500 ring-2 ring-rose-500/10' : 'border-slate-200/80 hover:border-slate-300'
        ]"
      >
        <div class="flex items-center justify-between text-slate-400">
          <span class="text-[10px] font-black uppercase tracking-wider text-slate-500">Liste Noire (Interdits)</span>
          <div class="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
          </div>
        </div>
        <div class="text-2xl font-black text-rose-600 font-mono">
          {{ blacklistClientsCount }}
        </div>
        <div class="text-[10px] font-bold text-rose-600">
          Location bloquée
        </div>
      </div>
    </div>

    <!-- 3. Dedicated Filters Toolbar -->
    <div class="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <!-- Search Input -->
      <div class="relative flex-1 max-w-md">
        <Search class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          v-model="filters.query"
          placeholder="Rechercher par nom, CIN, passeport ou téléphone..."
          class="w-full h-11 pl-10 pr-9 bg-slate-50 hover:bg-slate-100/60 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none border border-slate-200 focus:border-indigo-600 transition-all placeholder:text-slate-400"
        />
        <button 
          v-if="filters.query" 
          @click="filters.query = ''" 
          class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- Status Tabs -->
      <div class="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200/60">
        <button
          @click="clientStatusFilter = 'all'"
          :class="[
            'px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer',
            clientStatusFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
          ]"
        >
          <span>Tous</span>
          <span class="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-slate-200 text-slate-700">{{ totalClientsCount }}</span>
        </button>
        <button
          @click="clientStatusFilter = 'WHITE_LIST'"
          :class="[
            'px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer',
            clientStatusFilter === 'WHITE_LIST' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-emerald-700'
          ]"
        >
          <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>Fiables</span>
        </button>
        <button
          @click="clientStatusFilter = 'WARNING'"
          :class="[
            'px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer',
            clientStatusFilter === 'WARNING' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-500 hover:text-amber-700'
          ]"
        >
          <span class="w-2 h-2 rounded-full bg-amber-500"></span>
          <span>Surveillance</span>
        </button>
        <button
          @click="clientStatusFilter = 'BLACK_LIST'"
          :class="[
            'px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer',
            clientStatusFilter === 'BLACK_LIST' ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-500 hover:text-rose-700'
          ]"
        >
          <span class="w-2 h-2 rounded-full bg-rose-500"></span>
          <span>Bloqués</span>
        </button>
      </div>
    </div>

    <!-- Main Table Card (Glass Design) -->
    <Card class="border border-slate-200/50 shadow-[0_20px_60px_rgba(15,23,42,0.08)] [0_20px_60px_rgba(0,0,0,0.3)] bg-white/70 backdrop-blur-3xl overflow-hidden rounded-[2.5rem]">
      <CardContent class="p-0">
        <div class="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow class="bg-slate-50/50 border-b border-slate-100">
                <TableHead class="pl-10 py-6 text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">LOCATAIRE</TableHead>
                <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">IDENTITÉ / CIN</TableHead>
                <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">CONTACT & CANAUX</TableHead>
                <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">ADRESSE</TableHead>
                <TableHead v-if="authStore.isAdmin" class="pr-10 text-right text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow 
                v-for="client in paginatedClients" 
                :key="client._id"
                @click="viewDetail(client._id)"
                :class="[
                  'group border-slate-100 transition-all duration-500 cursor-pointer hover:bg-indigo-50/40 relative active:scale-[0.998]'
                ]"
              >
                <TableCell class="pl-10 py-7">
                  <div class="flex items-center gap-4">
                    <div class="relative">
                      <Avatar class="w-12 h-12 border-2 border-white shadow-xl group-hover:border-indigo-200 :border-indigo-400 transition-all duration-500">
                        <AvatarFallback class="bg-indigo-50 text-indigo-600 font-black text-[10px] uppercase">
                          {{ getInitials(client.firstName, client.lastName) }}
                        </AvatarFallback>
                      </Avatar>
                      <div 
                        v-if="!client.disabled"
                        :class="[ 'absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-white shadow-sm', client.status === 'WHITE_LIST' ? 'bg-emerald-500' : client.status === 'BLACK_LIST' ? 'bg-amber-500' : 'bg-rose-500' ]"
                      ></div>
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="font-black text-slate-900 group-hover:text-indigo-600 :text-indigo-400 transition-colors tracking-tight text-base uppercase">{{ client.lastName }} {{ client.firstName }}</span>
                      <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest pl-0.5">Client #{{ client._id.slice(-6).toUpperCase() }}</span>
                    </div>
                  </div>
                </TableCell>
                
                <TableCell>
                  <div class="flex flex-col gap-1.5">
                    <div class="flex items-center gap-2">
                       <CreditCard class="w-3.5 h-3.5 text-slate-300" />
                       <span class="text-[11px] font-mono font-black text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums tracking-widest">{{ client.cin }}</span>
                    </div>
                    <div class="flex items-center gap-2 pl-0.5">
                       <Shield class="w-3 h-3 text-indigo-400/50" />
                       <span class="text-[9px] font-black text-slate-400 uppercase tracking-tighter tabular-nums">PERMIS: {{ client.drivingLicense || 'N/A' }}</span>
                    </div>
                  </div>
                </TableCell>

                <TableCell>
                   <div class="flex flex-col gap-1.5">
                      <div class="flex items-center gap-2">
                        <Phone class="w-3.5 h-3.5 text-indigo-400" />
                        <span class="text-sm font-black text-slate-900 tabular-nums">
                          {{ (client.phone && client.phone !== '00000000') ? ((client.phoneCountryCode ? client.phoneCountryCode + ' ' : '') + client.phone) : '—' }}
                        </span>
                      </div>
                      <div v-if="client.email" class="flex items-center gap-2 pl-0.5">
                        <Mail class="w-3 h-3 text-slate-300" />
                        <span class="text-[10px] font-bold text-slate-400 italic lowercase">{{ client.email }}</span>
                      </div>
                   </div>
                </TableCell>

                <TableCell>
                  <div class="flex items-center gap-2 max-w-[180px]">
                    <MapPin class="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    <span class="text-[11px] font-bold text-slate-500 leading-tight">{{ client.address || 'Non spécifiée' }}</span>
                  </div>
                </TableCell>



                <TableCell v-if="authStore.isAdmin" class="pr-10 text-right">
                  <div class="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all translate-x-4 group-hover:translate-x-0 duration-500">
                    <Button 
                      variant="secondary" 
                      size="icon" 
                      @click.stop="editClient(client)"
                      class="h-11 w-11 text-slate-400 hover:text-indigo-600 :text-indigo-400 hover:bg-indigo-50 :bg-indigo-900/40 rounded-xl"
                    >
                      <Pencil class="w-4 h-4 stroke-[2.5]" />
                    </Button>
                    <Button 
                      variant="secondary" 
                      size="icon" 
                      @click.stop="deleteClient(client._id)"
                      class="h-11 w-11 text-slate-400 hover:text-rose-500 :text-rose-400 hover:bg-rose-500/10 :bg-rose-900/40 rounded-xl"
                    >
                      <Trash2 class="w-4 h-4 stroke-[2.5]" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
              
              <!-- Skeleton Loading Rows -->
              <template v-if="loading">
                <TableRow v-for="i in 5" :key="'client-skel-' + i" class="animate-pulse border-slate-100">
                  <TableCell class="pl-10 py-7">
                    <div class="flex items-center gap-4">
                      <div class="w-12 h-12 rounded-full bg-slate-200/80"></div>
                      <div class="space-y-2">
                        <div class="h-4 bg-slate-200/80 rounded w-32"></div>
                        <div class="h-3 bg-slate-100 rounded w-20"></div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div class="space-y-2">
                      <div class="h-4 bg-slate-200/80 rounded w-24"></div>
                      <div class="h-3 bg-slate-100 rounded w-28"></div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div class="space-y-2">
                      <div class="h-4 bg-slate-200/80 rounded w-28"></div>
                      <div class="h-3 bg-slate-100 rounded w-36"></div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div class="h-4 bg-slate-200/80 rounded w-32"></div>
                  </TableCell>
                  <TableCell v-if="authStore.isAdmin" class="pr-10 text-right">
                    <div class="h-9 w-16 bg-slate-100 rounded-xl ml-auto"></div>
                  </TableCell>
                </TableRow>
              </template>

              <!-- Empty State -->
              <TableRow v-else-if="clients.length === 0">
                <TableCell :colspan="authStore.isAdmin ? 6 : 5" class="h-60 text-center">
                  <div class="flex flex-col items-center gap-4 opacity-30">
                    <User class="w-16 h-16 stroke-[1]" />
                    <p class="font-black uppercase tracking-[0.3em] text-xs">Aucun client répertorié</p>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <div v-if="sortedClients.length > pageSize" class="flex items-center justify-between px-10 py-5 border-t border-slate-100 bg-slate-50/50">
          <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            Page {{ currentPage }} / {{ totalClientPages }} — {{ sortedClients.length }} résultats
          </p>
          <div class="flex items-center gap-2">
            <Button variant="outline" size="sm" :disabled="currentPage <= 1" @click="currentPage--" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 disabled:opacity-30">
              <ChevronLeft class="w-4 h-4 mr-1" /> Précédent
            </Button>
            <Button variant="outline" size="sm" :disabled="currentPage >= totalClientPages" @click="currentPage++" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 disabled:opacity-30">
              Suivant <ChevronRight class="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>

    <!-- Add/Edit Modal with Dedicated Documents Upload Side (Drag & Drop) -->
    <Dialog v-model:open="showForm">
      <DialogContent
        hideClose
        :class="editingClient ? 'sm:max-w-4xl md:max-w-4xl w-[96vw] bg-white border-border shadow-3xl rounded-[2.5rem] p-0 overflow-hidden text-foreground max-h-[92vh] flex flex-col' : 'sm:max-w-5xl md:max-w-6xl w-[96vw] bg-white border-border shadow-3xl rounded-[2.5rem] p-0 overflow-hidden text-foreground max-h-[92vh] flex flex-col'"
      >
        <DialogDescription class="sr-only">Formulaire de gestion de client</DialogDescription>
        <!-- Header -->
        <DialogHeader class="px-8 sm:px-10 py-6 bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white relative overflow-hidden shrink-0">
          <div class="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
          <div class="absolute bottom-0 left-32 w-28 h-28 bg-white/5 rounded-full blur-2xl pointer-events-none"></div>
          <button type="button" @click="showForm = false" class="absolute top-5 right-5 z-20 w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center transition-all duration-300 hover:rotate-90 active:scale-90">
            <X class="w-5 h-5" />
          </button>
          <div class="flex items-center justify-between relative z-10 pr-12">
            <div class="flex items-center gap-4">
              <div class="w-13 h-13 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center shadow-lg shadow-indigo-900/20 shrink-0">
                <Pencil v-if="editingClient" class="w-6 h-6 text-white" />
                <UserPlus v-else class="w-6 h-6 text-white" />
              </div>
              <div class="min-w-0">
                <p class="text-[9px] font-black uppercase tracking-[0.35em] text-indigo-200">{{ editingClient ? 'Dossier Client' : 'Nouveau Dossier' }}</p>
                <DialogTitle class="text-xl sm:text-2xl font-black uppercase tracking-tighter leading-tight truncate">
                  {{ editingClient ? 'Modifier le Client' : 'Ajouter un Nouveau Client' }}
                </DialogTitle>
                <p class="text-white/80 font-bold uppercase tracking-widest text-[9.5px] mt-1 flex items-center gap-1.5">
                  <template v-if="editingClient">
                    <span>{{ editingClient.firstName }} {{ editingClient.lastName }}</span>
                    <span class="opacity-50">•</span>
                    <span class="font-mono">#{{ editingClient._id?.slice(-6).toUpperCase() }}</span>
                  </template>
                  <template v-else>
                    <span>Dossier identité &amp; téléversement drag &amp; drop</span>
                    <span class="inline-flex items-center gap-1 bg-white/20 text-white px-2 py-0.5 rounded-md text-[8px] font-black">
                      <Sparkles class="w-2.5 h-2.5 text-amber-300" /> IA Ready
                    </span>
                  </template>
                </p>
              </div>
            </div>

            <!-- Header Status Badges -->
            <div class="hidden sm:flex items-center gap-2">
              <Badge v-if="editingClient" :class="['text-[9px] font-black uppercase tracking-wider px-3 py-1 rounded-full border shadow-xs', clientForm.status === 'WHITE_LIST' ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' : (clientForm.status === 'BLACK_LIST' ? 'bg-amber-500/20 text-amber-200 border-amber-400/30' : 'bg-rose-500/20 text-rose-200 border-rose-400/30')]">
                <div :class="['w-1.5 h-1.5 rounded-full mr-1.5 inline-block', clientForm.status === 'WHITE_LIST' ? 'bg-emerald-400' : (clientForm.status === 'BLACK_LIST' ? 'bg-amber-400' : 'bg-rose-400')]"></div>
                <span>{{ clientForm.status === 'WHITE_LIST' ? 'Conforme' : (clientForm.status === 'BLACK_LIST' ? 'Surveillance' : 'Restreint') }}</span>
              </Badge>
              <Badge v-if="!editingClient" :class="['text-[9px] font-black uppercase tracking-wider px-3 py-1 rounded-full border shadow-xs', uploadedDocsCount === totalRequiredDocs ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' : 'bg-white/15 text-white border-white/20']">
                <CheckCircle2 v-if="uploadedDocsCount === totalRequiredDocs" class="w-3 h-3 mr-1 inline" />
                <span>{{ uploadedDocsCount }} / {{ totalRequiredDocs }} Docs</span>
              </Badge>
              <Badge v-if="authStore.isSuperAdmin" class="bg-amber-500/20 text-amber-200 border-amber-400/30 text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full">
                ⚡ Super Admin
              </Badge>
            </div>
          </div>
        </DialogHeader>

        <!-- Mobile Tab Switcher (Visible only on < lg screens) -->
        <div v-if="!editingClient" class="lg:hidden px-4 py-2 bg-slate-50 border-b border-slate-100 flex gap-2 shrink-0">
          <button
            type="button"
            @click="activeSideTab = 'info'"
            :class="[
              'flex-1 py-2 px-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all',
              activeSideTab === 'info' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
            ]"
          >
            <User class="w-3.5 h-3.5" />
            <span>1. Informations</span>
          </button>
          <button
            type="button"
            @click="activeSideTab = 'docs'"
            :class="[
              'flex-1 py-2 px-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all',
              activeSideTab === 'docs' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
            ]"
          >
            <Files class="w-3.5 h-3.5" />
            <span>2. Documents ({{ uploadedDocsCount }}/{{ totalRequiredDocs }})</span>
          </button>
        </div>

        <!-- WORKSPACE: Full width when editing, Split 2-columns when creating new client -->
        <div :class="['flex-1 overflow-hidden min-h-0', editingClient ? 'flex flex-col' : 'grid grid-cols-1 lg:grid-cols-12']">
          
          <!-- FORM SIDE (Full width on edit, col-span-7 on create) -->
          <div
            :class="[
              editingClient 
                ? 'w-full overflow-y-auto custom-scrollbar p-6 sm:p-8 space-y-7' 
                : 'lg:col-span-7 overflow-y-auto custom-scrollbar p-6 sm:p-8 space-y-7 lg:border-r border-slate-100',
              !editingClient && activeSideTab !== 'info' ? 'hidden lg:block' : 'block'
            ]"
          >
            <!-- 1. Informations Personnelles -->
            <div class="space-y-4">
              <div class="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div class="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <User class="w-4 h-4" />
                </div>
                <h4 class="text-[10px] font-black uppercase tracking-[0.2em] text-slate-800">1. Coordonnées & État Civil</h4>
              </div>

              <!-- Security / Vigilance (for edit) -->
              <div v-if="editingClient" class="mb-3">
                <Label class="form-label">Sécurité & Vigilance</Label>
                <div class="flex gap-2.5 mt-1.5">
                  <button
                    v-for="s in [
                      { id: 'WHITE_LIST', label: 'White List', color: 'bg-emerald-500' },
                      { id: 'BLACK_LIST', label: 'Black List', color: 'bg-amber-500' },
                      { id: 'BLOCK_LIST', label: 'Block List', color: 'bg-rose-500' }
                    ]"
                    :key="s.id"
                    type="button"
                    @click="clientForm.status = s.id"
                    :class="[ 'flex-1 py-2 px-3 rounded-xl border-2 transition-all duration-300 flex items-center justify-center gap-2 font-black text-[9px] uppercase tracking-[0.15em]', clientForm.status === s.id ? 'border-indigo-600 bg-indigo-600/5 text-indigo-600 shadow-sm' : 'border-slate-100 bg-slate-50 text-slate-400 opacity-60 hover:opacity-100' ]"
                  >
                    <div :class="['w-1.5 h-1.5 rounded-full', s.color]"></div>
                    {{ s.label }}
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="space-y-1.5">
                  <Label class="form-label">Prénom <span class="text-rose-500 font-bold">*</span></Label>
                  <Input v-model="clientForm.firstName" placeholder="Prénom" class="form-field" />
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">Nom de Famille <span class="text-rose-500 font-bold">*</span></Label>
                  <Input v-model="clientForm.lastName" placeholder="Nom de famille" class="form-field" />
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">Date de Naissance</Label>
                  <Input type="date" v-model="clientForm.birthday" class="form-field" @click.stop />
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">Email</Label>
                  <div class="relative">
                    <Mail class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                    <Input v-model="clientForm.email" placeholder="client@exemple.com" class="form-field pl-10 lowercase font-bold text-xs" />
                  </div>
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label flex items-center justify-between">
                    <span>
                      Numéro de Téléphone
                      <span v-if="!isPhoneDisabled && !authStore.isAdmin" class="text-rose-500 font-bold">*</span>
                    </span>
                    <span v-if="isPhoneDisabled" class="text-[9px] font-black text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wider">
                      Désactivé (000)
                    </span>
                  </Label>
                  <div class="flex gap-2">
                    <CountryCodeSelect v-model="clientForm.phoneCountryCode" placeholder="Indicatif" />
                    <Input
                      v-model="clientForm.phone"
                      :disabled="isPhoneDisabled"
                      class="form-field flex-1 tabular-nums font-black transition-all"
                      :class="isPhoneDisabled ? 'bg-slate-100! text-slate-400! border-dashed cursor-not-allowed italic font-normal text-xs' : 'text-indigo-600'"
                      :placeholder="isPhoneDisabled ? 'Sans téléphone (Non requis)' : '20 000 000'"
                    />
                  </div>
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">Nationalité</Label>
                  <Input v-model="clientForm.nationality" placeholder="Ex: Tunisienne" class="form-field" />
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">Lieu de Naissance</Label>
                  <Input v-model="clientForm.lieuNaissance" placeholder="Ex: Djerba" class="form-field" />
                </div>
                <div class="space-y-1.5 sm:col-span-2">
                  <Label class="form-label">Adresse de Résidence</Label>
                  <Input v-model="clientForm.address" placeholder="Ex: Rue 123, Tunis..." class="form-field" />
                </div>
                <div class="space-y-1.5 sm:col-span-2">
                  <Label class="form-label">Notes Internes / Description</Label>
                  <textarea v-model="clientForm.description" placeholder="Détails supplémentaires sur le client..." class="form-field min-h-[4.5rem] resize-none py-2 text-xs"></textarea>
                </div>
              </div>
            </div>

            <!-- 2. Pièces Officielles & Permis -->
            <div class="space-y-4 pt-2 border-t border-slate-100">
              <div class="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div class="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <CreditCard class="w-4 h-4" />
                </div>
                <h4 class="text-[10px] font-black uppercase tracking-[0.2em] text-slate-800">2. Pièces d'Identité & Permis</h4>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="space-y-1.5 sm:col-span-2">
                  <Label class="form-label">Type de Pièce d'Identité</Label>
                  <div class="relative">
                    <select v-model="clientForm.idCardType" class="form-field form-field-select">
                      <option value="cin">Carte d'Identité Nationale (CIN)</option>
                      <option value="passport">Passeport</option>
                      <option value="carte_sejour">Carte de Séjour</option>
                    </select>
                    <ChevronDown class="w-4 h-4 text-slate-400 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">
                    {{ clientForm.idCardType === 'passport' ? 'Numéro de Passeport' : (clientForm.idCardType === 'carte_sejour' ? 'Numéro Carte de Séjour' : 'Identifiant National (CIN)') }}
                    <span v-if="!authStore.isSuperAdmin" class="text-rose-500 font-bold">*</span>
                  </Label>
                  <div class="relative">
                    <CreditCard class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-600/30" />
                    <Input v-model="clientForm.cin" class="form-field form-field-icon tabular-nums tracking-widest" :placeholder="clientForm.idCardType === 'passport' ? 'Passeport' : '00000000'" />
                  </div>
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">{{ clientForm.idCardType === 'passport' ? 'Date de Délivrance' : 'Date d\'Émission CIN' }}</Label>
                  <Input type="date" v-model="clientForm.cinDate" class="form-field" @click.stop />
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">
                    Numéro Permis de Conduire
                    <span v-if="!authStore.isSuperAdmin" class="text-rose-500 font-bold">*</span>
                  </Label>
                  <div class="relative">
                    <Shield class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-600/30" />
                    <Input v-model="clientForm.drivingLicense" class="form-field form-field-icon tabular-nums tracking-widest" placeholder="00/000000" />
                  </div>
                </div>
                <div class="space-y-1.5">
                  <Label class="form-label">Date d'Exportation Permis</Label>
                  <Input type="date" v-model="clientForm.licenseDate" class="form-field" @click.stop />
                </div>
                <div class="space-y-1.5 sm:col-span-2">
                  <Label class="form-label">Lieu de Délivrance Permis</Label>
                  <Input v-model="clientForm.lieuPermis" placeholder="Ex: Djerba" class="form-field" />
                </div>
              </div>
            </div>
          </div>

          <!-- RIGHT SIDE: Dedicated Document Upload Side with Drag & Drop (Only for New Client Creation) -->
          <div
            v-if="!editingClient"
            :class="[
              'lg:col-span-5 bg-slate-50/70 overflow-y-auto custom-scrollbar p-6 sm:p-7 space-y-5 flex flex-col',
              activeSideTab !== 'docs' ? 'hidden lg:flex' : 'flex'
            ]"
          >
            <!-- Right Header -->
            <div class="flex items-center justify-between pb-1 border-b border-slate-200/60">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-700 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 shrink-0">
                  <CloudUpload class="w-5 h-5" />
                </div>
                <div>
                  <h4 class="text-xs font-black uppercase tracking-wider text-slate-900 leading-tight">Documents &amp; Scans</h4>
                  <p class="text-[9.5px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Drag &amp; Drop + IA Gemini</p>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  @click="analyzeCurrentDocsWithAi"
                  :disabled="isAiAnalyzing || uploadedDocsCount === 0"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[9.5px] font-black uppercase tracking-wider bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-700 hover:to-pink-700 text-white shadow-md shadow-indigo-600/20 hover:scale-105 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Analyser les documents existants par l'IA"
                >
                  <Sparkles class="w-3.5 h-3.5 text-amber-300 animate-spin" v-if="isAiAnalyzing" />
                  <Sparkles class="w-3.5 h-3.5 text-amber-300" v-else />
                  <span>{{ isAiAnalyzing ? 'Analyse...' : 'Détection IA ✨' }}</span>
                </button>
                <Badge :class="['text-[9.5px] font-black uppercase px-2.5 py-1 rounded-xl border', uploadedDocsCount === totalRequiredDocs ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-200 text-slate-600 border-slate-300']">
                  {{ uploadedDocsCount }} / {{ totalRequiredDocs }} Reçus
                </Badge>
              </div>
            </div>

            <!-- Sleek Master Dropzone (Horizontal Clean Banner - Never clips) -->
            <label
              for="master-doc-upload-input"
              @dragover="onMasterDragOver"
              @dragleave="onMasterDragLeave"
              @drop="onMasterDrop"
              :class="[
                'relative p-3.5 rounded-2xl border-2 border-dashed transition-all duration-300 select-none group cursor-pointer block',
                isAiAnalyzing 
                  ? 'border-purple-500 bg-purple-50/60 ring-4 ring-purple-500/20' 
                  : isMasterDragging 
                    ? 'border-indigo-600 bg-indigo-50/90 ring-4 ring-indigo-500/20 scale-[1.01]' 
                    : 'border-indigo-200 bg-white hover:border-indigo-500 hover:bg-indigo-50/20 shadow-xs'
              ]"
            >
              <input
                type="file"
                id="master-doc-upload-input"
                multiple
                accept="image/*"
                class="hidden"
                :disabled="isAiAnalyzing"
                @change="onMasterFileChange"
              />

              <!-- Active AI Analyzing Overlay -->
              <div v-if="isAiAnalyzing" class="flex items-center gap-3 py-1">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center animate-spin shrink-0">
                  <Sparkles class="w-5 h-5 text-amber-300" />
                </div>
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-black uppercase tracking-wider bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent truncate">
                    {{ aiStatusMessage || 'IA Gemini en cours d\'analyse...' }}
                  </p>
                  <p class="text-[9.5px] text-slate-400 font-medium mt-0.5">
                    Détection des documents &amp; remplissage automatique en cours...
                  </p>
                </div>
              </div>

              <!-- Idle State -->
              <div v-else class="flex items-center gap-3.5">
                <div :class="['w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all shadow-xs', isMasterDragging ? 'bg-indigo-600 text-white animate-bounce' : 'bg-gradient-to-tr from-indigo-50 to-purple-50 text-indigo-600 group-hover:scale-105 group-hover:bg-indigo-600 group-hover:text-white border border-indigo-100']">
                  <CloudUpload class="w-5 h-5" />
                </div>
                <div class="min-w-0 flex-1 text-left">
                  <p class="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <span>{{ isMasterDragging ? 'Déposez tous vos documents ici !' : 'Déposez tous vos documents ici' }}</span>
                    <Sparkles class="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  </p>
                  <p class="text-[9.5px] text-slate-500 font-medium truncate mt-0.5">
                    Glissez 1 à 4 photos ou cliquez pour importer • Détection IA
                  </p>
                </div>
                <div class="shrink-0 hidden sm:block">
                  <span class="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                    Importer
                  </span>
                </div>
              </div>
            </label>

            <!-- Section 1: Scans Identité (CIN / Passeport) -->
            <div class="space-y-2.5">
              <div class="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-600">
                <span class="flex items-center gap-1.5">
                  <CreditCard class="w-3.5 h-3.5 text-indigo-600" />
                  <span>{{ clientForm.idCardType === 'passport' ? 'Passeport' : (clientForm.idCardType === 'carte_sejour' ? 'Carte de Séjour' : 'CIN') }}</span>
                </span>
                <span v-if="!authStore.isSuperAdmin" class="text-[8px] text-rose-500 lowercase">(requis)</span>
              </div>

              <div class="grid gap-3" :class="clientForm.idCardType === 'passport' ? 'grid-cols-1' : 'grid-cols-2'">
                <div
                  v-for="field in (clientForm.idCardType === 'passport' ? ['cinFront'] : ['cinFront', 'cinBack'])"
                  :key="field"
                  class="space-y-1"
                >
                  <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider block truncate">
                    {{ clientForm.idCardType === 'passport' ? 'Page principale' : (field === 'cinFront' ? 'Recto' : 'Verso') }}
                  </span>

                  <!-- Drop Target Slot with Drag & Drop Swapping -->
                  <div
                    :draggable="!!clientForm[field as keyof ClientForm]"
                    @dragstart="onSlotDragStart($event, field as keyof ClientForm)"
                    @dragend="onSlotDragEnd"
                    @dragover="onSlotDragOver($event, field as keyof ClientForm)"
                    @dragleave="onSlotDragLeave($event, field as keyof ClientForm)"
                    @drop="onSlotDrop($event, field as keyof ClientForm)"
                    :class="[
                      'aspect-[16/10] border-2 border-dashed rounded-2xl overflow-hidden relative transition-all duration-300 group select-none',
                      draggedSourceField === field
                        ? 'opacity-40 scale-95 border-indigo-400 bg-indigo-50/50'
                        : slotDragHover === field
                          ? 'border-indigo-600 bg-indigo-100 ring-4 ring-indigo-500/30 scale-[1.03] shadow-lg shadow-indigo-600/20'
                          : dragStates[field]
                            ? 'border-indigo-600 bg-indigo-50 ring-4 ring-indigo-500/20 scale-[1.02]'
                            : clientForm[field as keyof ClientForm]
                              ? 'border-emerald-300 bg-slate-900 shadow-xs cursor-grab active:cursor-grabbing hover:border-indigo-400'
                              : 'border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/20 shadow-xs'
                    ]"
                  >
                    <!-- Swap Hover Overlay -->
                    <div
                      v-if="slotDragHover === field && draggedSourceField && draggedSourceField !== field"
                      class="absolute inset-0 z-30 bg-indigo-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-2 text-white animate-in fade-in duration-150 pointer-events-none"
                    >
                      <div class="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center animate-bounce mb-1">
                        <ArrowRightLeft class="w-4 h-4 text-white" />
                      </div>
                      <span class="text-[9px] font-black uppercase tracking-wider text-center">
                        {{ clientForm[field as keyof ClientForm] ? 'Intervertir avec cette case' : 'Déplacer ici' }}
                      </span>
                      <span class="text-[7.5px] text-indigo-200 font-semibold mt-0.5">
                        Relâchez pour permuter
                      </span>
                    </div>

                    <input
                      type="file"
                      :id="'client-doc-' + field"
                      class="hidden"
                      accept="image/*"
                      @change="handleFileUpload($event, field as keyof ClientForm)"
                    />

                    <!-- Uploaded State -->
                    <template v-if="clientForm[field as keyof ClientForm]">
                      <!-- Clickable image for instant Lightbox viewer -->
                      <div 
                        @click="openDocViewer(field as keyof ClientForm)"
                        class="absolute inset-0 cursor-pointer overflow-hidden"
                        title="Cliquer pour voir et agrandir le document"
                      >
                        <img
                          :src="getImageUrl(clientForm[field as keyof ClientForm])"
                          class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none"
                        />
                        <div class="absolute inset-0 bg-black/0 hover:bg-black/25 transition-colors flex items-center justify-center">
                          <div class="opacity-0 group-hover:opacity-100 transition-opacity transform scale-90 group-hover:scale-100 px-2.5 py-1 rounded-xl bg-black/75 backdrop-blur-xs text-white flex items-center gap-1.5 text-[8.5px] font-black uppercase tracking-wider shadow-lg">
                            <Eye class="w-3.5 h-3.5 text-indigo-400" /> Agrandir
                          </div>
                        </div>
                      </div>

                      <div class="absolute top-2 left-2 z-10 pointer-events-none">
                        <span class="px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider bg-emerald-600 text-white shadow-xs">
                          {{ field === 'cinFront' ? 'Recto' : 'Verso' }} ✓
                        </span>
                      </div>
                      <div class="absolute top-2 right-2 z-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
                        <span class="px-1.5 py-0.5 rounded-md text-[7.5px] font-black uppercase tracking-wider bg-black/60 backdrop-blur-xs text-white shadow-xs flex items-center gap-1">
                          <GripVertical class="w-2.5 h-2.5" /> Glisser
                        </span>
                      </div>
                      <div class="absolute bottom-0 inset-x-0 p-1.5 bg-slate-950/90 backdrop-blur-sm flex items-center justify-between border-t border-white/10 z-10">
                        <button
                          type="button"
                          @click.stop="openDocViewer(field as keyof ClientForm)"
                          class="flex items-center gap-1 text-[8px] font-black uppercase text-white bg-white/15 hover:bg-white/25 px-2 py-0.5 rounded-md transition"
                          title="Voir en plein écran"
                        >
                          <Eye class="w-3 h-3 text-indigo-300" /> Voir
                        </button>
                        <div class="flex items-center gap-2">
                          <label :for="'client-doc-' + field" class="flex items-center gap-1 text-[8px] font-black uppercase text-indigo-300 hover:text-white cursor-pointer transition">
                            <Upload class="w-3 h-3" /> Remplacer
                          </label>
                          <button type="button" @click.stop="openCropper(field as keyof ClientForm)" class="flex items-center gap-1 text-[8px] font-black uppercase text-slate-300 hover:text-white transition" title="Recadrer">
                            <Pencil class="w-3 h-3" />
                          </button>
                          <button type="button" @click.stop="removeFile(field as keyof ClientForm)" class="flex items-center gap-1 text-[8px] font-black uppercase text-rose-400 hover:text-rose-300 transition" title="Supprimer">
                            <Trash2 class="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </template>

                    <!-- Empty / Dropping State -->
                    <template v-else>
                      <label :for="'client-doc-' + field" class="absolute inset-0 flex flex-col items-center justify-center p-2 text-center cursor-pointer select-none">
                        <div v-if="isUploading[field]" class="flex flex-col items-center gap-1.5">
                          <Loader2 class="w-5 h-5 text-indigo-600 animate-spin" />
                          <span class="text-[8px] font-black uppercase tracking-wider text-indigo-600">Envoi...</span>
                        </div>
                        <div v-else-if="dragStates[field]" class="flex flex-col items-center gap-1 text-indigo-600 animate-pulse">
                          <CloudUpload class="w-6 h-6" />
                          <span class="text-[9px] font-black uppercase tracking-wider">Déposer ici !</span>
                        </div>
                        <div v-else class="flex flex-col items-center gap-1 text-slate-400 group-hover:text-indigo-600 transition-colors">
                          <div class="w-8 h-8 rounded-xl bg-slate-50 group-hover:bg-indigo-50 border border-slate-200 group-hover:border-indigo-300 flex items-center justify-center transition-all">
                            <FileUp class="w-4 h-4" />
                          </div>
                          <span class="text-[9px] font-black uppercase tracking-wider text-slate-700">
                            {{ clientForm.idCardType === 'passport' ? 'Passeport' : (field === 'cinFront' ? 'Recto' : 'Verso') }}
                          </span>
                          <span class="text-[8px] text-slate-400 font-medium">Glisser ou cliquer</span>
                        </div>
                      </label>
                    </template>
                  </div>
                </div>
              </div>
            </div>

            <!-- Section 2: Scans Permis de Conduire -->
            <div class="space-y-2.5 pt-2 border-t border-slate-200/60">
              <div class="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-600">
                <span class="flex items-center gap-1.5">
                  <Shield class="w-3.5 h-3.5 text-indigo-600" />
                  <span>Permis de Conduire</span>
                </span>
                <span v-if="!authStore.isSuperAdmin" class="text-[8px] text-rose-500 lowercase">(requis)</span>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div v-for="field in ['licenseFront', 'licenseBack']" :key="field" class="space-y-1">
                  <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider block truncate">
                    {{ field === 'licenseFront' ? 'Permis Recto' : 'Permis Verso' }}
                  </span>

                  <!-- Drop Target Slot with Drag & Drop Swapping -->
                  <div
                    :draggable="!!clientForm[field as keyof ClientForm]"
                    @dragstart="onSlotDragStart($event, field as keyof ClientForm)"
                    @dragend="onSlotDragEnd"
                    @dragover="onSlotDragOver($event, field as keyof ClientForm)"
                    @dragleave="onSlotDragLeave($event, field as keyof ClientForm)"
                    @drop="onSlotDrop($event, field as keyof ClientForm)"
                    :class="[
                      'aspect-[16/10] border-2 border-dashed rounded-2xl overflow-hidden relative transition-all duration-300 group select-none',
                      draggedSourceField === field
                        ? 'opacity-40 scale-95 border-indigo-400 bg-indigo-50/50'
                        : slotDragHover === field
                          ? 'border-indigo-600 bg-indigo-100 ring-4 ring-indigo-500/30 scale-[1.03] shadow-lg shadow-indigo-600/20'
                          : dragStates[field]
                            ? 'border-indigo-600 bg-indigo-50 ring-4 ring-indigo-500/20 scale-[1.02]'
                            : clientForm[field as keyof ClientForm]
                              ? 'border-emerald-300 bg-slate-900 shadow-xs cursor-grab active:cursor-grabbing hover:border-indigo-400'
                              : 'border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/20 shadow-xs'
                    ]"
                  >
                    <!-- Swap Hover Overlay -->
                    <div
                      v-if="slotDragHover === field && draggedSourceField && draggedSourceField !== field"
                      class="absolute inset-0 z-30 bg-indigo-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-2 text-white animate-in fade-in duration-150 pointer-events-none"
                    >
                      <div class="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center animate-bounce mb-1">
                        <ArrowRightLeft class="w-4 h-4 text-white" />
                      </div>
                      <span class="text-[9px] font-black uppercase tracking-wider text-center">
                        {{ clientForm[field as keyof ClientForm] ? 'Intervertir avec cette case' : 'Déplacer ici' }}
                      </span>
                      <span class="text-[7.5px] text-indigo-200 font-semibold mt-0.5">
                        Relâchez pour permuter
                      </span>
                    </div>

                    <input
                      type="file"
                      :id="'client-doc-' + field"
                      class="hidden"
                      accept="image/*"
                      @change="handleFileUpload($event, field as keyof ClientForm)"
                    />

                    <!-- Uploaded State -->
                    <template v-if="clientForm[field as keyof ClientForm]">
                      <!-- Clickable image for instant Lightbox viewer -->
                      <div 
                        @click="openDocViewer(field as keyof ClientForm)"
                        class="absolute inset-0 cursor-pointer overflow-hidden"
                        title="Cliquer pour voir et agrandir le document"
                      >
                        <img
                          :src="getImageUrl(clientForm[field as keyof ClientForm])"
                          class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none"
                        />
                        <div class="absolute inset-0 bg-black/0 hover:bg-black/25 transition-colors flex items-center justify-center">
                          <div class="opacity-0 group-hover:opacity-100 transition-opacity transform scale-90 group-hover:scale-100 px-2.5 py-1 rounded-xl bg-black/75 backdrop-blur-xs text-white flex items-center gap-1.5 text-[8.5px] font-black uppercase tracking-wider shadow-lg">
                            <Eye class="w-3.5 h-3.5 text-indigo-400" /> Agrandir
                          </div>
                        </div>
                      </div>

                      <div class="absolute top-2 left-2 z-10 pointer-events-none">
                        <span class="px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider bg-emerald-600 text-white shadow-xs">
                          {{ field === 'licenseFront' ? 'Permis Recto' : 'Permis Verso' }} ✓
                        </span>
                      </div>
                      <div class="absolute top-2 right-2 z-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
                        <span class="px-1.5 py-0.5 rounded-md text-[7.5px] font-black uppercase tracking-wider bg-black/60 backdrop-blur-xs text-white shadow-xs flex items-center gap-1">
                          <GripVertical class="w-2.5 h-2.5" /> Glisser
                        </span>
                      </div>
                      <div class="absolute bottom-0 inset-x-0 p-1.5 bg-slate-950/90 backdrop-blur-sm flex items-center justify-between border-t border-white/10 z-10">
                        <button
                          type="button"
                          @click.stop="openDocViewer(field as keyof ClientForm)"
                          class="flex items-center gap-1 text-[8px] font-black uppercase text-white bg-white/15 hover:bg-white/25 px-2 py-0.5 rounded-md transition"
                          title="Voir en plein écran"
                        >
                          <Eye class="w-3 h-3 text-indigo-300" /> Voir
                        </button>
                        <div class="flex items-center gap-2">
                          <label :for="'client-doc-' + field" class="flex items-center gap-1 text-[8px] font-black uppercase text-indigo-300 hover:text-white cursor-pointer transition">
                            <Upload class="w-3 h-3" /> Remplacer
                          </label>
                          <button type="button" @click.stop="openCropper(field as keyof ClientForm)" class="flex items-center gap-1 text-[8px] font-black uppercase text-slate-300 hover:text-white transition" title="Recadrer">
                            <Pencil class="w-3 h-3" />
                          </button>
                          <button type="button" @click.stop="removeFile(field as keyof ClientForm)" class="flex items-center gap-1 text-[8px] font-black uppercase text-rose-400 hover:text-rose-300 transition" title="Supprimer">
                            <Trash2 class="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </template>

                    <!-- Empty / Dropping State -->
                    <template v-else>
                      <label :for="'client-doc-' + field" class="absolute inset-0 flex flex-col items-center justify-center p-2 text-center cursor-pointer select-none">
                        <div v-if="isUploading[field]" class="flex flex-col items-center gap-1.5">
                          <Loader2 class="w-5 h-5 text-indigo-600 animate-spin" />
                          <span class="text-[8px] font-black uppercase tracking-wider text-indigo-600">Envoi...</span>
                        </div>
                        <div v-else-if="dragStates[field]" class="flex flex-col items-center gap-1 text-indigo-600 animate-pulse">
                          <CloudUpload class="w-6 h-6" />
                          <span class="text-[9px] font-black uppercase tracking-wider">Déposer ici !</span>
                        </div>
                        <div v-else class="flex flex-col items-center gap-1 text-slate-400 group-hover:text-indigo-600 transition-colors">
                          <div class="w-8 h-8 rounded-xl bg-slate-50 group-hover:bg-indigo-50 border border-slate-200 group-hover:border-indigo-300 flex items-center justify-center transition-all">
                            <FileUp class="w-4 h-4" />
                          </div>
                          <span class="text-[9px] font-black uppercase tracking-wider text-slate-700">
                            {{ field === 'licenseFront' ? 'Permis Recto' : 'Permis Verso' }}
                          </span>
                          <span class="text-[8px] text-slate-400 font-medium">Glisser ou cliquer</span>
                        </div>
                      </label>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <DialogFooter class="px-8 sm:px-10 py-4 sm:py-5 bg-slate-50/90 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div class="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            <template v-if="editingClient">
              <span class="text-indigo-600 flex items-center gap-1.5 font-bold">
                <CheckCircle2 class="w-3.5 h-3.5 inline" /> Mode modification • Enregistrement immédiat
              </span>
            </template>
            <template v-else>
              <span v-if="uploadedDocsCount < totalRequiredDocs && !authStore.isSuperAdmin" class="text-amber-600">
                ⚠️ {{ totalRequiredDocs - uploadedDocsCount }} document(s) manquant(s)
              </span>
              <span v-else class="text-emerald-600 flex items-center gap-1">
                <CheckCircle2 class="w-3.5 h-3.5 inline" /> Dossier complet &amp; vérifié
              </span>
            </template>
          </div>

          <div class="flex items-center gap-3 w-full sm:w-auto">
            <Button variant="ghost" @click="showForm = false" class="flex-1 sm:flex-none h-11 px-6 rounded-xl font-black uppercase text-[10px] text-slate-500 hover:bg-slate-100 transition-colors">
              Annuler
            </Button>
            
            <template v-if="editingClient">
              <Button
                @click="saveClient"
                :disabled="!isBaseInfoValid || submitting"
                class="flex-1 sm:flex-none h-11 px-8 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-lg shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 disabled:hover:-translate-y-0 cursor-pointer"
              >
                <Check v-if="!submitting" class="w-4 h-4" />
                <Loader2 v-else class="w-4 h-4 animate-spin" />
                <span>Enregistrer les Modifications</span>
              </Button>
            </template>
            
            <template v-else>
              <Button
                v-if="authStore.isSuperAdmin"
                id="save-client-no-docs-btn"
                variant="outline"
                @click="saveClient"
                :disabled="!isBaseInfoValid || submitting"
                class="flex-1 sm:flex-none h-11 px-5 rounded-xl font-black uppercase text-[10px] border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                title="Enregistrer directement sans documents requis"
              >
                <Check class="w-3.5 h-3.5" />
                Sauvegarder (Sans docs)
              </Button>

              <Button
                @click="saveClient"
                :disabled="!isFormValid || submitting"
                class="flex-1 sm:flex-none h-11 px-8 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-lg shadow-emerald-600/20 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 disabled:hover:-translate-y-0 cursor-pointer"
              >
                <Check v-if="!submitting" class="w-4 h-4" />
                <Loader2 v-else class="w-4 h-4 animate-spin" />
                <span>Créer le Client</span>
              </Button>
            </template>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- CROPPER DIALOG -->
    <!-- QUICK GEMINI API KEY MODAL -->
    <Dialog v-model:open="showGeminiKeyModal">
      <DialogContent class="sm:max-w-md bg-white rounded-[2rem] p-6 sm:p-8 shadow-2xl border border-slate-100 text-slate-900">
        <DialogHeader>
          <div class="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center mb-3 shadow-lg shadow-indigo-600/20">
            <Sparkles class="w-6 h-6 text-amber-300 animate-pulse" />
          </div>
          <DialogTitle class="text-xl font-black uppercase tracking-tight text-slate-900">
            Activer l'IA Gemini ✨
          </DialogTitle>
          <DialogDescription class="text-xs text-slate-500 font-medium leading-relaxed mt-1">
            Entrez votre clé d'API Google Gemini pour activer la détection automatique et l'extraction des données depuis les CIN, Permis et Passeports.
          </DialogDescription>
        </DialogHeader>

        <div class="space-y-4 my-4">
          <!-- Important Notice -->
          <div class="p-3.5 bg-amber-50 rounded-2xl border border-amber-200/80 text-amber-900 text-xs space-y-1">
            <p class="font-black flex items-center gap-1.5">
              <span>⚠️</span> Ce n'est <u>pas</u> un mot de passe administrateur !
            </p>
            <p class="text-[11px] text-amber-800 leading-relaxed">
              Il s'agit d'une clé API générée par Google. Elle commence obligatoirement par <strong>AIzaSy...</strong> et contient 39 caractères.
            </p>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <Label class="text-[10px] font-black uppercase tracking-widest text-slate-700">
                Clé Google Gemini (API Key)
              </Label>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                class="text-[10px] font-black text-indigo-600 hover:text-indigo-800 underline flex items-center gap-1"
              >
                Créer une clé gratuite sur Google AI Studio &rarr;
              </a>
            </div>
            <div class="relative">
              <Input
                :type="showKeyText ? 'text' : 'password'"
                v-model="quickGeminiApiKey"
                placeholder="Exemple: AIzaSy... ou AQ...."
                :class="[
                  'h-12 bg-slate-50 border rounded-xl font-mono text-xs pr-10 transition-colors',
                  quickGeminiApiKey.trim() && !isKeyFormatValid ? 'border-rose-300 ring-2 ring-rose-400/20' : 'border-slate-200 focus:ring-2 focus:ring-indigo-500/20'
                ]"
                @keyup.enter="saveQuickGeminiKeyAndRun"
              />
              <button
                type="button"
                @click="showKeyText = !showKeyText"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <Eye v-if="!showKeyText" class="w-4 h-4" />
                <EyeOff v-else class="w-4 h-4" />
              </button>
            </div>
            
            <p v-if="quickGeminiApiKey.trim() && !isKeyFormatValid" class="text-rose-600 text-[10px] font-bold">
              ⚠️ Format incorrect : entrez une clé Google Gemini valide.
            </p>
            <p v-else class="text-[10px] text-slate-400 font-medium">
              Une fois enregistrée, la clé sera active pour tous les utilisateurs du système.
            </p>
          </div>
        </div>

        <DialogFooter class="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
          <Button variant="outline" @click="showGeminiKeyModal = false" class="rounded-xl h-11 text-xs font-bold uppercase tracking-wider border-slate-200 flex-1 sm:flex-none">
            Annuler
          </Button>
          <Button
            @click="saveQuickGeminiKeyAndRun"
            :disabled="!isKeyFormatValid || isSavingKey"
            class="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl h-11 text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-600/20 flex-1 sm:flex-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span v-if="isSavingKey" class="mr-1.5 w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            Valider &amp; Détecter ✨
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- FULLSCREEN / HIGH-RES DOCUMENT VIEWER LIGHTBOX (2-Side Rotation Left & Right) -->
    <ImageLightboxModal
      v-model:open="showDocViewer"
      :images="clientUploadedGallery"
      :initial-index="activeLightboxIndex"
      :show-edit="true"
      @edit="editViewingDoc"
    />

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
                <DialogDescription class="sr-only">Recadrer ou pivoter le document</DialogDescription>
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
             <Button @click="applyCroppedDocument" :disabled="croppingUploading" class="h-14 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[10px] rounded-2xl shadow-xl shadow-indigo-100 transition-all gap-2">
                <Check v-if="!croppingUploading" class="w-4 h-4" />
                <Loader2 v-else class="w-4 h-4 animate-spin" />
                Appliquer les Modifications
             </Button>
             <Button variant="ghost" @click="showCropper = false" class="text-slate-400 font-black uppercase text-[9px] tracking-widest">Annuler</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <!-- Security Modal for Admin Password -->
    <PasswordConfirmDialog
      v-model:open="showSecurityModal"
      v-model:password="adminPassword"
      :title="pendingEdit ? 'Confirmation' : 'Accès'"
      :subtitle="pendingEdit ? 'Admin' : 'Requis'"
      :description="pendingEdit ? 'Cette action va modifier les informations du client.' : 'Cette action va désactiver le client. Action administrative sécurisée.'"
      placeholder="Mot de passe admin..."
      :confirm-label="pendingEdit ? 'Confirmer la Modification' : 'Confirmer la Désactivation'"
      loading-label="Traitement..."
      :loading="submitting"
      @confirm="executeDelete"
    />
  </div>
</template>

<style scoped>
.client-list-container {
  font-family: 'Inter', sans-serif;
}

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

.form-field-icon {
  padding-left: 2.75rem !important;
}

.form-field-code {
  padding-left: 0.5rem !important;
  padding-right: 2rem !important;
}

.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(0,0,0,0.1);
  border-radius: 10px;
}
.dark .custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(255,255,255,0.1);
}

</style>
