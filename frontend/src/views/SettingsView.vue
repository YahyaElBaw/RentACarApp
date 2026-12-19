<script setup lang="ts">
import { ref, computed, onMounted, reactive } from 'vue'
import { settingApi, carApi, clientApi, userApi, dashboardApi, contratApi, databaseApi } from '@/api/index'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from '@/stores/auth'
import { Car, Users, Calculator, RefreshCw, AlertTriangle, FileText, Wrench, KeyRound, UserCircle2, Eye, EyeOff, Loader2, Gauge, Tags, X, Plus, Route, Trash2, RotateCcw, CheckSquare, Square, Search, BookOpen, Sliders, Database, Server, Activity, CheckCircle2, AlertCircle, ArrowRightLeft, HardDrive, Zap, Copy, Check, ShieldCheck, Power, Sparkles } from 'lucide-vue-next'
import { useToast } from 'primevue/usetoast'
import { getApiBaseUrl } from '@/api/serverConfig'
import ServerConfigModal from '@/components/ServerConfigModal.vue'

const showServerModal = ref(false)
const currentServerUrl = ref(getApiBaseUrl())

if (typeof window !== 'undefined') {
  window.addEventListener('server-url-changed', (e: any) => {
    if (e?.detail?.url) {
      currentServerUrl.value = e.detail.url
    }
  })
}

const authStore = useAuthStore()
const toast = useToast()

const activeTab = ref('voitures')

const loading = ref(false)
const savingSettings = ref(false)
const savingProfile = ref(false)
const savingPassword = ref(false)

const profileForm = reactive({
  firstName: '',
  lastName: '',
  cin: '',
  phone: '',
})

const pwdForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const showPwd = reactive({
  current: false,
  new: false,
  confirm: false,
})

const appSettings = reactive({
  vidangeLimit: 10000,
  assuranceLimit: 12,
  visiteLimit: 6,
  speedAlertLimit: 130,
kmPerDayLimit: 200,
  tvaEnabled: false,
  tvaValue: 20,
  contractTaxEnabled: false,
  contractTaxValue: 0,
  depenseCategories: [] as string[],
  geminiApiKey: '',
})

const newCategoryLabel = ref('')
const showGeminiKey = ref(false)

const addDepenseCategory = () => {
  const label = newCategoryLabel.value.trim()
  if (!label) return
  const exists = appSettings.depenseCategories.some(
    (c) => c.toLowerCase() === label.toLowerCase()
  )
  if (exists) {
    toast.add({ severity: 'warn', summary: 'Doublon', detail: 'Cette categorie existe deja.', life: 3000 })
    return
  }
  appSettings.depenseCategories.push(label)
  newCategoryLabel.value = ''
}

const removeDepenseCategory = (index: number) => {
  if (appSettings.depenseCategories.length <= 1) {
    toast.add({ severity: 'warn', summary: 'Impossible', detail: 'Au moins une categorie est requise.', life: 3000 })
    return
  }
  appSettings.depenseCategories.splice(index, 1)
}

const testingAlert = ref(false)


const disabledCars = ref<any[]>([])
const disabledClients = ref<any[]>([])

const loadData = async () => {
  loading.value = true
  try {
    const [settingsRes, carsRes, clientsRes, profileRes] = await Promise.allSettled([
      settingApi.get(),
      carApi.getAll({ disabled: 'true' }),
      clientApi.getAll({ disabled: 'true' }),
      userApi.profile()
    ])
    
    if (settingsRes.status === 'fulfilled' && settingsRes.value) {
      Object.assign(appSettings, settingsRes.value)
    }

    disabledCars.value = carsRes.status === 'fulfilled' ? (carsRes.value || []) : []
    disabledClients.value = clientsRes.status === 'fulfilled' ? (clientsRes.value || []) : []

    if (profileRes.status === 'fulfilled' && profileRes.value) {
      profileForm.firstName = profileRes.value.firstName || ''
      profileForm.lastName = profileRes.value.lastName || ''
      profileForm.cin = profileRes.value.cin || ''
      profileForm.phone = profileRes.value.phone || ''
    }
  } catch (err) {
    console.error('Failed to load settings data', err)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadData()
})

const onTabChange = (tab: string) => {
  activeTab.value = tab
  if (tab === 'databases') {
    loadDatabaseStatus()
  }
}

const saveProfile = async () => {
  savingProfile.value = true
  try {
    const updated = await userApi.updateProfile({
      firstName: profileForm.firstName,
      lastName: profileForm.lastName,
      phone: profileForm.phone,
    })
    profileForm.cin = updated?.cin || profileForm.cin
    toast.add({
      severity: 'success',
      summary: 'Profil Mis a Jour',
      detail: 'Vos informations personnelles ont ete enregistrees.',
      life: 3000
    })
  } catch (err: any) {
    const msg = err?.response?.data?.message || "Erreur lors de la mise a jour du profil."
    toast.add({ severity: 'error', summary: 'Erreur', detail: msg, life: 4000 })
  } finally {
    savingProfile.value = false
  }
}

const savePassword = async () => {
  if (!pwdForm.currentPassword || !pwdForm.newPassword) {
    toast.add({ severity: 'warn', summary: 'Champs Requis', detail: 'Saisissez votre mot de passe actuel et le nouveau.', life: 3000 })
    return
  }
  if (pwdForm.newPassword !== pwdForm.confirmPassword) {
    toast.add({ severity: 'warn', summary: 'Confirmation', detail: 'Le nouveau mot de passe et sa confirmation ne correspondent pas.', life: 3000 })
    return
  }
  savingPassword.value = true
  try {
    await userApi.changePassword({
      currentPassword: pwdForm.currentPassword,
      newPassword: pwdForm.newPassword,
    })
    pwdForm.currentPassword = ''
    pwdForm.newPassword = ''
    pwdForm.confirmPassword = ''
    toast.add({
      severity: 'success',
      summary: 'Mot de passe Modifie',
      detail: 'Votre mot de passe a ete change avec succes.',
      life: 3000
    })
  } catch (err: any) {
    const msg = err?.response?.data?.message || "Erreur lors du changement de mot de passe."
    toast.add({ severity: 'error', summary: 'Erreur', detail: msg, life: 4000 })
  } finally {
    savingPassword.value = false
  }
}

const saveSettings = async () => {
  try {
    savingSettings.value = true
    await settingApi.update(appSettings)
    toast.add({
      severity: 'success',
      summary: 'Configuration Mise a Jour',
      detail: 'Les parametres ont ete enregistres avec succes.',
      life: 3000
    })
  } catch (err) {
    console.error('Failed to save settings', err)
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Echec de l\'enregistrement des parametres.',
      life: 3000
    })
  } finally {
    savingSettings.value = false
  }
}

const restoreCar = async (id: string) => {
  const password = prompt("Veuillez saisir votre mot de passe administrateur pour restaurer ce vehicule :")
  if (!password) return
  
  try {
    await carApi.update(id, { disabled: false, password })
    await loadData()
    toast.add({ severity: 'success', summary: 'Vehicule Restaure', detail: 'Le vehicule est a nouveau disponible.', life: 3000 })
  } catch (err: any) {
    alert(err.response?.status === 401 ? "Mot de passe incorrect." : "Erreur lors de la restauration.")
  }
}

const restoreClient = async (id: string) => {
  try {
    await clientApi.update(id, { disabled: false, status: 'WHITE_LIST' })
    await loadData()
    toast.add({ severity: 'success', summary: 'Client Restaure', detail: 'Le client est a nouveau actif.', life: 3000 })
  } catch (err) {
    alert("Erreur lors de la restauration.")
  }
}


// ----------------------------------------------------
// MULTI-DATABASE & HIGH-AVAILABILITY (SUPER ADMIN)
// ----------------------------------------------------
const dbLoading = ref(false)
const dbStatus = ref<any>(null)
const dbResolving = ref(false)
const dbAdding = ref(false)
const dbSyncing = ref<Record<string, boolean>>({})
const dbFailingOver = ref<Record<string, boolean>>({})
const dbDeleting = ref<Record<string, boolean>>({})
const savingDbSettings = ref(false)
const copiedClusterId = ref('')
const resolveError = ref('')
const resolvedInfo = ref<any>(null)

const newDbForm = reactive({
  name: '',
  uri: '',
  autoClone: true,
})

const loadDatabaseStatus = async () => {
  dbLoading.value = true
  try {
    const res = await databaseApi.getStatus()
    dbStatus.value = res
  } catch (err: any) {
    console.error('Failed to load database status', err)
    toast.add({
      severity: 'error',
      summary: 'Erreur Multi-DB',
      detail: err?.response?.data?.message || "Impossible de récupérer l'état des bases de données.",
      life: 4000,
    })
  } finally {
    dbLoading.value = false
  }
}

const resolveNewDbUri = async () => {
  if (!newDbForm.uri.trim()) {
    toast.add({ severity: 'warn', summary: 'Lien requis', detail: 'Veuillez saisir un lien MongoDB.', life: 3000 })
    return
  }
  dbResolving.value = true
  resolveError.value = ''
  resolvedInfo.value = null
  try {
    const res = await databaseApi.resolveUri(newDbForm.uri.trim())
    resolvedInfo.value = res
    toast.add({
      severity: 'success',
      summary: 'Lien Vérifié avec Succès',
      detail: `Connecté en ${res.latencyMs} ms (${res.hosts?.length || 1} nœuds détectés).`,
      life: 4000,
    })
  } catch (err: any) {
    const msg = err?.response?.data?.message || err?.message || 'Échec de la résolution du lien MongoDB.'
    resolveError.value = msg
    toast.add({ severity: 'error', summary: 'Erreur Connexion', detail: msg, life: 5000 })
  } finally {
    dbResolving.value = false
  }
}

const addNewDatabase = async () => {
  if (!newDbForm.name.trim() || !newDbForm.uri.trim()) {
    toast.add({ severity: 'warn', summary: 'Champs incomplets', detail: 'Le nom et le lien MongoDB sont obligatoires.', life: 3000 })
    return
  }
  dbAdding.value = true
  try {
    const res = await databaseApi.addDatabase({
      name: newDbForm.name.trim(),
      uri: newDbForm.uri.trim(),
      autoClone: newDbForm.autoClone,
    })
    toast.add({
      severity: 'success',
      summary: 'Base Ajoutée au Pool',
      detail: res?.cloneResult
        ? `Base ajoutée et ${res.cloneResult.totalCloned} documents synchronisés immédiatement.`
        : 'Base ajoutée au pool avec succès.',
      life: 5000,
    })
    newDbForm.name = ''
    newDbForm.uri = ''
    resolvedInfo.value = null
    await loadDatabaseStatus()
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur Ajout Base',
      detail: err?.response?.data?.message || "Impossible d'ajouter la base de données.",
      life: 4000,
    })
  } finally {
    dbAdding.value = false
  }
}

const triggerSyncDatabase = async (id: string, name: string) => {
  dbSyncing.value[id] = true
  try {
    const res = await databaseApi.syncDatabase(id)
    toast.add({
      severity: 'success',
      summary: 'Synchronisation Terminée',
      detail: `${res.totalCloned} documents copiés vers "${name}" en ${(res.durationMs / 1000).toFixed(1)}s.`,
      life: 5000,
    })
    await loadDatabaseStatus()
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Échec de synchronisation',
      detail: err?.response?.data?.message || 'Erreur lors de la synchronisation.',
      life: 4000,
    })
  } finally {
    dbSyncing.value[id] = false
  }
}

const triggerFailover = async (id: string, name: string) => {
  if (!confirm(`Confirmer la bascule vers "${name}" en tant que base PRINCIPALE active ? Toutes les opérations de lecture et écriture y seront immédiatement dirigées.`)) {
    return
  }
  dbFailingOver.value[id] = true
  try {
    const res = await databaseApi.failoverDatabase(id)
    toast.add({
      severity: 'warn',
      summary: 'Bascule Effectuée (Failover)',
      detail: res.message || `La base "${name}" est désormais la base principale.`,
      life: 5000,
    })
    await loadDatabaseStatus()
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur lors du Failover',
      detail: err?.response?.data?.message || 'Échec de la bascule.',
      life: 4000,
    })
  } finally {
    dbFailingOver.value[id] = false
  }
}

const triggerDeleteDatabase = async (id: string, name: string) => {
  if (!confirm(`Supprimer la base de données "${name}" du pool de réplication ? Les données sur le cluster distant ne seront pas effacées.`)) {
    return
  }
  dbDeleting.value[id] = true
  try {
    await databaseApi.deleteDatabase(id)
    toast.add({
      severity: 'success',
      summary: 'Base Retirée',
      detail: `La base "${name}" a été retirée du pool de réplication.`,
      life: 3000,
    })
    await loadDatabaseStatus()
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || 'Échec de la suppression.',
      life: 4000,
    })
  } finally {
    dbDeleting.value[id] = false
  }
}

const toggleAutoFailover = async () => {
  if (!dbStatus.value) return
  const nextVal = !dbStatus.value.autoFailover
  savingDbSettings.value = true
  try {
    await databaseApi.updateSettings({ autoFailover: nextVal })
    dbStatus.value.autoFailover = nextVal
    toast.add({
      severity: 'info',
      summary: 'Paramètre Enregistré',
      detail: nextVal ? 'Bascule automatique en cas de panne activée.' : 'Bascule automatique désactivée.',
      life: 3000,
    })
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Impossible de mettre à jour le paramètre.', life: 3000 })
  } finally {
    savingDbSettings.value = false
  }
}

const toggleRealtimeSync = async () => {
  if (!dbStatus.value) return
  const nextVal = !dbStatus.value.realtimeSync
  savingDbSettings.value = true
  try {
    await databaseApi.updateSettings({ realtimeSync: nextVal })
    dbStatus.value.realtimeSync = nextVal
    toast.add({
      severity: 'info',
      summary: 'Paramètre Enregistré',
      detail: nextVal ? 'Réplication double écriture en continu activée.' : 'Réplication suspendue.',
      life: 3000,
    })
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Impossible de mettre à jour le paramètre.', life: 3000 })
  } finally {
    savingDbSettings.value = false
  }
}

const updateMaxLatency = async (ms: number) => {
  if (!dbStatus.value || ms < 100) return
  savingDbSettings.value = true
  try {
    await databaseApi.updateSettings({ maxLatencyMs: ms })
    dbStatus.value.maxLatencyMs = ms
    toast.add({
      severity: 'info',
      summary: 'Seuil de Latence Mis à Jour',
      detail: `Failover automatique si latence > ${ms} ms.`,
      life: 3000,
    })
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Échec de la mise à jour.', life: 3000 })
  } finally {
    savingDbSettings.value = false
  }
}

const copyUriToClipboard = async (text: string, id: string) => {
  try {
    await navigator.clipboard.writeText(text)
    copiedClusterId.value = id
    setTimeout(() => { copiedClusterId.value = '' }, 2500)
    toast.add({ severity: 'info', summary: 'Copié', detail: 'Lien direct copié dans le presse-papier.', life: 2000 })
  } catch {}
}

const maskUri = (uri: string) => {
  if (!uri) return ''
  return uri.replace(/:([^:@]+)@/, ':••••••@')
}

const getClusterDomain = (cluster: any) => {
  if (cluster.originalUri) {
    const srvMatch = cluster.originalUri.match(/@([^/?:]+)/)
    if (srvMatch && srvMatch[1]) return srvMatch[1]
  }
  if (cluster.uri) {
    const shardMatch = cluster.uri.match(/@ac-[^.]+\.([^.]+)\.mongodb\.net/)
    if (shardMatch && shardMatch[1]) {
      return `cluster0.${shardMatch[1]}.mongodb.net`
    }
    const standardMatch = cluster.uri.match(/@([^/?:]+)/)
    if (standardMatch && standardMatch[1]) {
      return standardMatch[1].split(',')[0].split(':')[0]
    }
  }
  if (cluster.hosts && cluster.hosts.length > 0) {
    return cluster.hosts[0].split(':')[0]
  }
  return cluster.replicaSet || cluster.id
}

const isClusterInSync = (cluster: any) => {
  const s = cluster.syncStatus
  return s === 'in_sync' || s === 'synced'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3.5 ds-card-enter" style="--stagger: 0">
      <div class="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
        <Sliders class="w-5 h-5 stroke-[1.75]" />
      </div>
      <div>
        <h1 class="ds-page-title">Paramètres</h1>
        <p class="text-[13px] text-[var(--ds-text-secondary)] mt-0.5">
          Configuration du système, véhicules, clients et comptabilité
        </p>
      </div>
    </div>

    <!-- TABS -->
    <div class="flex gap-2 border-b border-[var(--ds-border)] pb-4 flex-wrap">
      <template v-if="authStore.isAdmin">
        <button
          @click="onTabChange('voitures')"
          :class="['px-4 py-2.5 rounded-[12px] font-medium text-[13px] transition-colors flex items-center gap-2 cursor-pointer', activeTab === 'voitures' ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]' : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] shadow-xs']"
        >
          <Car class="w-4 h-4 stroke-[1.5]" /> Flotte &amp; Véhicules
        </button>
        <button
          @click="onTabChange('clients')"
          :class="['px-4 py-2.5 rounded-[12px] font-medium text-[13px] transition-colors flex items-center gap-2 cursor-pointer', activeTab === 'clients' ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]' : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] shadow-xs']"
        >
          <Users class="w-4 h-4 stroke-[1.5]" /> Base clients
        </button>
        <button
          @click="onTabChange('comptabilite')"
          :class="['px-4 py-2.5 rounded-[12px] font-medium text-[13px] transition-colors flex items-center gap-2 cursor-pointer', activeTab === 'comptabilite' ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]' : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] shadow-xs']"
        >
          <Calculator class="w-4 h-4 stroke-[1.5]" /> Comptabilité
        </button>
      </template>
      <template v-if="authStore.isSuperAdmin">
        <button
          @click="onTabChange('databases')"
          :class="['px-4 py-2.5 rounded-[12px] font-medium text-[13px] transition-colors flex items-center gap-2 cursor-pointer', activeTab === 'databases' ? 'bg-[#059669] text-white shadow-sm' : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] shadow-xs']"
        >
          <Database class="w-4 h-4 stroke-[1.5]" /> Configuration &amp; Outils
        </button>
      </template>
    </div>

    <div v-if="loading" class="flex justify-center py-20">
      <div class="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
    </div>

    <div v-else class="space-y-8">
      <!-- VOITURES TAB -->
      <div v-if="authStore.isAdmin && activeTab === 'voitures'" class="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in slide-in-from-right-4 duration-500">
        <Card class="h-full flex flex-col border-slate-100 shadow-2xl shadow-slate-200/50 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-indigo-50/50 p-8">
            <CardTitle class="text-xl font-black text-indigo-900 uppercase flex items-center gap-3">
              <Wrench class="w-5 h-5 text-indigo-600" /> Seuils d'Alertes Maintenance
            </CardTitle>
            <CardDescription class="text-[10px] font-black uppercase tracking-widest text-indigo-600/60 mt-2">Definir les valeurs par defaut pour les alertes de vidange, assurance et visite technique.</CardDescription>
          </CardHeader>
          <CardContent class="p-8 flex-1 flex flex-col">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Vidange (+ KM)</Label>
                <div class="relative">
                  <Input type="number" v-model="appSettings.vidangeLimit" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-black text-slate-900 pr-12" />
                  <span class="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 uppercase tracking-widest">KM</span>
                </div>
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Assurance (+ Mois)</Label>
                <div class="relative">
                  <Input type="number" v-model="appSettings.assuranceLimit" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-black text-slate-900 pr-16" />
                  <span class="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 uppercase tracking-widest">MOIS</span>
                </div>
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Visite Technique (+ Mois)</Label>
                <div class="relative">
                  <Input type="number" v-model="appSettings.visiteLimit" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-black text-slate-900 pr-16" />
                  <span class="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 uppercase tracking-widest">MOIS</span>
                </div>
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Gauge class="w-3.5 h-3.5" /> Limite de Vitesse
                </Label>
                <div class="relative">
                  <Input type="number" step="any" min="1" v-model.number="appSettings.speedAlertLimit" class="h-14 bg-rose-50/40 border-rose-100 focus:ring-4 focus:ring-rose-500/5 rounded-2xl font-black text-slate-900 pr-14" />
                  <span class="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-rose-400 uppercase tracking-widest">KM/H</span>
                </div>
                <p class="text-[9px] font-bold text-slate-400 italic">Alerte GPS dès que ce seuil est dépassé.</p>
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-indigo-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Route class="w-3.5 h-3.5" /> Kilometrage Max / Jour
                </Label>
                <div class="relative">
                  <Input type="number" step="any" min="1" v-model.number="appSettings.kmPerDayLimit" class="h-14 bg-indigo-50/40 border-indigo-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-black text-slate-900 pr-12" />
                  <span class="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-indigo-400 uppercase tracking-widest">KM</span>
                </div>
                <p class="text-[9px] font-bold text-slate-400 italic">Alerte GPS si une voiture louee depasse ce kilometrage en une journee.</p>
              </div>
            </div>
            <div class="mt-auto pt-8 flex justify-end">
              <Button @click="saveSettings" :disabled="savingSettings" class="h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-indigo-600/20">
                <span v-if="savingSettings" class="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Sauvegarder les Seuils
              </Button>
            </div>


          </CardContent>
        </Card>

        <Card class="h-full flex flex-col border border-slate-100 shadow-2xl shadow-rose-200/30 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="p-8 pb-4">
            <CardTitle class="text-xl font-black text-slate-900 uppercase flex items-center gap-3">
              <AlertTriangle class="w-5 h-5 text-rose-500" /> Vehicules Desactives
            </CardTitle>
          </CardHeader>
          <CardContent class="p-0 flex-1 flex flex-col">
            <Table v-if="disabledCars.length > 0">
              <TableHeader>
                <TableRow class="bg-slate-50/50">
                  <TableHead class="pl-8 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Vehicule</TableHead>
                  <TableHead class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Matricule</TableHead>
                  <TableHead class="text-right pr-8 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="car in disabledCars" :key="car._id">
                  <TableCell class="pl-8 font-black uppercase text-sm">{{ car.brand }} {{ car.model }}</TableCell>
                  <TableCell class="font-bold text-slate-500">{{ car.registrationNumber }}</TableCell>
                  <TableCell class="pr-8 text-right">
                    <Button @click="restoreCar(car._id)" variant="outline" class="h-8 px-4 rounded-xl text-emerald-600 border-emerald-200 hover:bg-emerald-50 text-[10px] font-black uppercase tracking-widest">
                      <RefreshCw class="w-3 h-3 mr-2" /> Restaurer
                    </Button>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <div v-else class="p-12 text-center text-slate-400 font-black uppercase tracking-widest text-xs">Aucun vehicule desactive.</div>
          </CardContent>
        </Card>
      </div>

      <!-- CLIENTS TAB -->
      <div v-if="authStore.isAdmin && activeTab === 'clients'" class="space-y-8 animate-in slide-in-from-right-4 duration-500">
        <Card class="border border-slate-100 shadow-2xl shadow-rose-200/30 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="p-8 pb-4">
            <CardTitle class="text-xl font-black text-slate-900 uppercase flex items-center gap-3">
              <Users class="w-5 h-5 text-rose-500" /> Clients Desactives
            </CardTitle>
          </CardHeader>
          <CardContent class="p-0">
            <Table v-if="disabledClients.length > 0">
              <TableHeader>
                <TableRow class="bg-slate-50/50">
                  <TableHead class="pl-8 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Client</TableHead>
                  <TableHead class="text-[9px] font-black text-slate-400 uppercase tracking-widest">CIN</TableHead>
                  <TableHead class="text-right pr-8 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="client in disabledClients" :key="client._id">
                  <TableCell class="pl-8 font-black uppercase text-sm">{{ client.firstName }} {{ client.lastName }}</TableCell>
                  <TableCell class="font-bold text-slate-500">{{ client.cin }}</TableCell>
                  <TableCell class="pr-8 text-right">
                    <Button @click="restoreClient(client._id)" variant="outline" class="h-8 px-4 rounded-xl text-emerald-600 border-emerald-200 hover:bg-emerald-50 text-[10px] font-black uppercase tracking-widest">
                      <RefreshCw class="w-3 h-3 mr-2" /> Restaurer
                    </Button>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <div v-else class="p-12 text-center text-slate-400 font-black uppercase tracking-widest text-xs">Aucun client desactive.</div>
          </CardContent>
        </Card>
      </div>

      <!-- COMPTABILITE TAB -->
      <div v-if="authStore.isAdmin && activeTab === 'comptabilite'" class="space-y-8 animate-in slide-in-from-right-4 duration-500">
        <Card class="border border-slate-100 shadow-2xl shadow-slate-200/50 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-slate-50/50 p-8">
            <CardTitle class="text-xl font-black text-slate-900 uppercase flex items-center gap-3">
              <FileText class="w-5 h-5 text-indigo-600" /> Taxes & Frais Additionnels
            </CardTitle>
          </CardHeader>
          <CardContent class="p-8">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-12">
              <div class="space-y-6">
                <div class="flex items-center justify-between">
                  <div class="space-y-1">
                    <Label class="text-xs font-black uppercase tracking-widest text-slate-900">Activer la TVA</Label>
                    <p class="text-[10px] text-slate-500 font-bold">Appliquer la TVA sur les factures et contrats.</p>
                  </div>
                  <button 
                    @click="appSettings.tvaEnabled = !appSettings.tvaEnabled"
                    :class="['w-14 h-8 rounded-full transition-colors relative flex items-center', appSettings.tvaEnabled ? 'bg-indigo-600' : 'bg-slate-200']"
                  >
                    <div :class="['w-6 h-6 bg-white rounded-full transition-transform absolute shadow-sm', appSettings.tvaEnabled ? 'translate-x-7' : 'translate-x-1']"></div>
                  </button>
                </div>
                <div v-if="appSettings.tvaEnabled" class="space-y-3 animate-in fade-in duration-300">
                  <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Valeur TVA (%)</Label>
                  <Input type="number" v-model="appSettings.tvaValue" class="h-14 bg-slate-50 border-slate-100 rounded-2xl font-black text-slate-900" />
                </div>
              </div>
              
              <div class="space-y-6">
                <div class="flex items-center justify-between">
                  <div class="space-y-1">
                    <Label class="text-xs font-black uppercase tracking-widest text-slate-900">Frais de Contrat (Timbre)</Label>
                    <p class="text-[10px] text-slate-500 font-bold">Dépense de timbre fiscal calculée par jour de location et créée automatiquement à la clôture du carnet.</p>
                  </div>
                  <button 
                    @click="appSettings.contractTaxEnabled = !appSettings.contractTaxEnabled"
                    :class="['w-14 h-8 rounded-full transition-colors relative flex items-center', appSettings.contractTaxEnabled ? 'bg-indigo-600' : 'bg-slate-200']"
                  >
                    <div :class="['w-6 h-6 bg-white rounded-full transition-transform absolute shadow-sm', appSettings.contractTaxEnabled ? 'translate-x-7' : 'translate-x-1']"></div>
                  </button>
                </div>
                <div v-if="appSettings.contractTaxEnabled" class="space-y-3 animate-in fade-in duration-300">
                  <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Montant par jour de location (TND)</Label>
                  <Input type="number" v-model="appSettings.contractTaxValue" class="h-14 bg-slate-50 border-slate-100 rounded-2xl font-black text-slate-900" />
                </div>
              </div>
            </div>
            
            <div class="mt-12 flex justify-end border-t border-slate-100 pt-8">
              <Button @click="saveSettings" :disabled="savingSettings" class="h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-indigo-600/20">
                <span v-if="savingSettings" class="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Enregistrer la Comptabilite
              </Button>
            </div>
          </CardContent>
        </Card>

        <!-- DEPENSE CATEGORIES -->
        <Card class="border border-slate-100 shadow-2xl shadow-rose-200/30 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-slate-50/50 p-8">
            <CardTitle class="text-xl font-black text-slate-900 uppercase flex items-center gap-3">
              <Tags class="w-5 h-5 text-rose-500" /> Categories de Depense
            </CardTitle>
          </CardHeader>
          <CardContent class="p-8 space-y-6">
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Utilisees dans le formulaire et les filtres des depenses.</p>
            <div class="flex flex-wrap gap-3">
              <div v-for="(cat, index) in appSettings.depenseCategories" :key="cat" class="group flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl pl-4 pr-2 py-2">
                <span class="text-xs font-black text-slate-700 uppercase tracking-wide">{{ cat }}</span>
                <button v-if="authStore.isSuperAdmin" @click="removeDepenseCategory(index)" class="w-6 h-6 rounded-lg flex items-center justify-center text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-all" title="Supprimer">
                  <X class="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </div>
              <span v-if="appSettings.depenseCategories.length === 0" class="text-[10px] font-black text-slate-300 uppercase tracking-widest py-2">Aucune categorie</span>
            </div>
            <div class="flex gap-3 max-w-lg">
              <Input
                v-model="newCategoryLabel"
                placeholder="Nouvelle categorie..."
                class="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"
                @keyup.enter="addDepenseCategory"
              />
              <Button @click="addDepenseCategory" variant="outline" class="h-12 px-5 rounded-xl border-slate-200 hover:border-rose-300 hover:text-rose-600 font-black uppercase tracking-widest text-[10px] whitespace-nowrap">
                <Plus class="w-4 h-4 mr-1" /> Ajouter
              </Button>
            </div>
            <div class="flex justify-end border-t border-slate-100 pt-6">
              <Button @click="saveSettings" :disabled="savingSettings" class="h-12 px-8 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-rose-600/20">
                <span v-if="savingSettings" class="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Enregistrer les Categories
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <!-- CONFIGURATION & OUTILS TAB (Super Admin only) -->
      <div v-if="activeTab === 'databases' && authStore.isSuperAdmin" class="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in slide-in-from-right-4 duration-500">

        <!-- IA & RECONNAISSANCE DOCUMENTAIRE CARD -->
        <Card class="h-full flex flex-col border border-purple-100 shadow-2xl shadow-purple-900/5 bg-gradient-to-br from-white via-white to-purple-50/20 rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-950 text-white p-8">
            <div class="flex items-center justify-between gap-4">
              <div class="space-y-1.5">
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-[9px] font-black uppercase tracking-widest text-purple-200">
                  <Sparkles class="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                  Vision Multimodale Google Gemini
                </div>
                <CardTitle class="text-xl font-black uppercase tracking-tight text-white flex items-center gap-3">
                  Intelligence Artificielle &amp; OCR Documents
                </CardTitle>
                <CardDescription class="text-xs text-purple-200/80 max-w-xl font-medium">
                  Analyse et détection automatique des CIN tunisiennes, Permis de conduire et Passeports avec extraction instantanée dans le dossier client.
                </CardDescription>
              </div>
              <Badge class="bg-white/20 text-white border-white/20 text-[9px] font-black uppercase px-3 py-1 rounded-full shrink-0">
                {{ appSettings.geminiApiKey ? 'Configuré' : 'En attente de clé' }}
              </Badge>
            </div>
          </CardHeader>
          <CardContent class="p-8 space-y-6 flex-1 flex flex-col">
            <div class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <Label class="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Clé d'API Google Gemini (API Key)
                </Label>
                <a 
                  href="https://aistudio.google.com/app/apikey" 
                  target="_blank" 
                  class="text-[9px] font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-wider flex items-center gap-1"
                >
                  Obtenir une clé gratuite sur Google AI Studio &rarr;
                </a>
              </div>
              <div class="relative">
                <Input
                  :type="showGeminiKey ? 'text' : 'password'"
                  v-model="appSettings.geminiApiKey"
                  autocomplete="new-password"
                  placeholder="AIzaSy... ou AQ...."
                  class="h-14 bg-slate-50 border-slate-100 rounded-2xl font-mono text-sm pr-12 text-slate-900"
                />
                <button
                  type="button"
                  @click="showGeminiKey = !showGeminiKey"
                  class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                >
                  <Eye v-if="!showGeminiKey" class="w-4 h-4" />
                  <EyeOff v-else class="w-4 h-4" />
                </button>
              </div>
              <p class="text-[10px] text-slate-400 font-medium">
                Si laissé vide, le système utilisera la variable d'environnement <code>GEMINI_API_KEY</code> configurée dans le fichier <code>backend/.env</code>.
              </p>
            </div>

            <div class="mt-auto flex justify-end border-t border-slate-100 pt-6">
              <Button @click="saveSettings" :disabled="savingSettings" class="h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-indigo-600/20">
                <span v-if="savingSettings" class="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Enregistrer la Clé IA
              </Button>
            </div>
          </CardContent>
        </Card>
        
        <!-- Backend Server & LAN Configuration Card -->
        <Card class="h-full flex flex-col border-indigo-100 shadow-xl shadow-indigo-900/5 bg-gradient-to-br from-white to-indigo-50/20 rounded-[2.5rem] overflow-hidden">
          <CardHeader class="p-6 pb-4 border-b border-indigo-50">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-2xl bg-indigo-600/10 flex items-center justify-center text-indigo-600">
                  <Server class="w-6 h-6" />
                </div>
                <div>
                  <CardTitle class="text-lg font-black uppercase text-slate-900 tracking-tight">
                    Hébergement &amp; Connexion Backend
                  </CardTitle>
                  <CardDescription class="text-xs font-semibold text-slate-500">
                    Mode actif : <strong class="text-indigo-600 font-mono">{{ currentServerUrl }}</strong>
                  </CardDescription>
                </div>
              </div>

              <Button 
                @click="showServerModal = true"
                class="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-10 px-5 text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md shadow-indigo-600/20 cursor-pointer"
              >
                <Sliders class="w-4 h-4" />
                Changer de Serveur (LAN / Localhost / Cloud)
              </Button>
            </div>
          </CardHeader>
          <CardContent class="p-6 flex-1 flex flex-col justify-between">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-3">
                <Wifi class="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div class="space-y-1">
                  <p class="text-xs font-black text-slate-900 uppercase">Partage Réseau Local (Wi-Fi / LAN)</p>
                  <p class="text-[11px] text-slate-500 leading-relaxed font-medium">
                    Pour accéder depuis les autres PC ou téléphones de l'agence, ouvrez leur navigateur sur :
                  </p>
                  <code class="inline-block px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-mono text-xs font-bold">
                    http://192.168.1.128:5173
                  </code>
                </div>
              </div>

              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-3">
                <ShieldCheck class="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div class="space-y-1">
                  <p class="text-xs font-black text-slate-900 uppercase">Protection &amp; Indépendance</p>
                  <p class="text-[11px] text-slate-500 leading-relaxed font-medium">
                    En hébergeant le backend sur ce PC en LAN ou en local, vous ne dépendez plus des limites de Vercel. Les données restent sauvegardées et sécurisées sur MongoDB Atlas.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>

    </div>

    <!-- Server & Network Modal -->
    <ServerConfigModal v-model="showServerModal" />
  </div>
</template>
<style scoped>
.settings-view {
  font-family: 'Inter', sans-serif;
}
</style>
