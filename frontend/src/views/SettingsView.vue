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

const activeTab = ref('compte')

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
  <div class="settings-view p-8 lg:p-12 max-w-7xl mx-auto space-y-12">
    <div class="flex items-center gap-4">
      <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white shrink-0">
        <Sliders class="w-7 h-7" />
      </div>
      <div>
        <h1 class="text-3xl font-black uppercase tracking-tight text-slate-900">
          Paramètres <span class="text-indigo-600">Globaux</span>
        </h1>
        <p class="text-[11px] uppercase tracking-widest font-bold text-slate-400 mt-0.5">
          Configuration du Système, Véhicules, Clients &amp; Comptabilité
        </p>
      </div>
    </div>

    <!-- TABS -->
    <div class="flex gap-3 border-b border-slate-200/60 pb-5 flex-wrap">
      <button 
        @click="onTabChange('compte')"
        :class="['px-6 py-3.5 rounded-2xl font-extrabold text-sm uppercase tracking-wide transition-all flex items-center gap-3', activeTab === 'compte' ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/25 scale-[1.02]' : 'bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80']"
      >
        <KeyRound class="w-5 h-5" /> Mon Compte
      </button>
      <template v-if="authStore.isAdmin">
        <button 
          @click="onTabChange('voitures')"
          :class="['px-6 py-3.5 rounded-2xl font-extrabold text-sm uppercase tracking-wide transition-all flex items-center gap-3', activeTab === 'voitures' ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/25 scale-[1.02]' : 'bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80']"
        >
          <Car class="w-5 h-5" /> Flotte &amp; Véhicules
        </button>
        <button 
          @click="onTabChange('clients')"
          :class="['px-6 py-3.5 rounded-2xl font-extrabold text-sm uppercase tracking-wide transition-all flex items-center gap-3', activeTab === 'clients' ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/25 scale-[1.02]' : 'bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80']"
        >
          <Users class="w-5 h-5" /> Base Clients
        </button>
        <button 
          @click="onTabChange('comptabilite')"
          :class="['px-6 py-3.5 rounded-2xl font-extrabold text-sm uppercase tracking-wide transition-all flex items-center gap-3', activeTab === 'comptabilite' ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/25 scale-[1.02]' : 'bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80']"
        >
          <Calculator class="w-5 h-5" /> Comptabilité
        </button>
      </template>
      <template v-if="authStore.isSuperAdmin">
        <button 
          @click="onTabChange('databases')"
          :class="['px-6 py-3.5 rounded-2xl font-extrabold text-sm uppercase tracking-wide transition-all flex items-center gap-3', activeTab === 'databases' ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xl shadow-emerald-600/25 scale-[1.02]' : 'bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80']"
        >
          <Database class="w-5 h-5" /> Bases de Données (Secours)
        </button>
      </template>
    </div>

    <div v-if="loading" class="flex justify-center py-20">
      <div class="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
    </div>

    <div v-else class="space-y-8">
      
      <!-- COMPTE TAB (all users) -->
      <div v-if="activeTab === 'compte'" class="space-y-8 animate-in slide-in-from-right-4 duration-500">
        <Card class="border-slate-100 shadow-2xl shadow-slate-200/50 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-indigo-50/50 p-8">
            <CardTitle class="text-xl font-black text-indigo-900 uppercase flex items-center gap-3">
              <UserCircle2 class="w-5 h-5 text-indigo-600" /> Mon Profil
            </CardTitle>
            <CardDescription class="text-[10px] font-black uppercase tracking-widest text-indigo-600/60 mt-2">Vos informations personnelles et votre identifiant de connexion.</CardDescription>
          </CardHeader>
          <CardContent class="p-8">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Prénom</Label>
                <Input v-model="profileForm.firstName" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-black text-slate-900" />
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nom</Label>
                <Input v-model="profileForm.lastName" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-black text-slate-900" />
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">UID / CIN (Identifiant)</Label>
                <Input v-model="profileForm.cin" disabled class="h-14 bg-slate-50 border-slate-100 rounded-2xl font-black font-mono tracking-widest text-slate-400 uppercase opacity-70 cursor-not-allowed" />
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Téléphone</Label>
                <Input v-model="profileForm.phone" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-black text-slate-900" />
              </div>
            </div>
            <div class="mt-8 flex justify-end">
              <Button @click="saveProfile" :disabled="savingProfile" class="h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-indigo-600/20">
                <span v-if="savingProfile" class="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Enregistrer le Profil
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card class="border border-slate-100 shadow-2xl shadow-amber-200/30 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-amber-50/50 p-8">
            <CardTitle class="text-xl font-black text-amber-900 uppercase flex items-center gap-3">
              <KeyRound class="w-5 h-5 text-amber-500" /> Changer le Mot de Passe
            </CardTitle>
            <CardDescription class="text-[10px] font-black uppercase tracking-widest text-amber-600/60 mt-2">Mettez a jour votre mot de passe de connexion.</CardDescription>
          </CardHeader>
          <CardContent class="p-8">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Mot de passe actuel</Label>
                <div class="relative">
                  <Input :type="showPwd.current ? 'text' : 'password'" v-model="pwdForm.currentPassword" placeholder="••••••••" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-amber-500/5 rounded-2xl font-black pr-12" />
                  <button type="button" @click="showPwd.current = !showPwd.current" class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-600 transition-colors">
                    <EyeOff v-if="showPwd.current" class="w-5 h-5" />
                    <Eye v-else class="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nouveau mot de passe</Label>
                <div class="relative">
                  <Input :type="showPwd.new ? 'text' : 'password'" v-model="pwdForm.newPassword" placeholder="••••••••" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-amber-500/5 rounded-2xl font-black pr-12" />
                  <button type="button" @click="showPwd.new = !showPwd.new" class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-600 transition-colors">
                    <EyeOff v-if="showPwd.new" class="w-5 h-5" />
                    <Eye v-else class="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div class="space-y-3">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Confirmer le nouveau</Label>
                <div class="relative">
                  <Input :type="showPwd.confirm ? 'text' : 'password'" v-model="pwdForm.confirmPassword" placeholder="••••••••" class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-amber-500/5 rounded-2xl font-black pr-12" />
                  <button type="button" @click="showPwd.confirm = !showPwd.confirm" class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-600 transition-colors">
                    <EyeOff v-if="showPwd.confirm" class="w-5 h-5" />
                    <Eye v-else class="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
            <div class="mt-8 flex justify-end">
              <Button @click="savePassword" :disabled="savingPassword" class="h-12 px-8 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-amber-500/20">
                <Loader2 v-if="savingPassword" class="w-4 h-4 animate-spin mr-2" />
                Modifier le Mot de Passe
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <!-- VOITURES TAB -->
      <div v-if="authStore.isAdmin && activeTab === 'voitures'" class="space-y-8 animate-in slide-in-from-right-4 duration-500">
        <Card class="border-slate-100 shadow-2xl shadow-slate-200/50 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-indigo-50/50 p-8">
            <CardTitle class="text-xl font-black text-indigo-900 uppercase flex items-center gap-3">
              <Wrench class="w-5 h-5 text-indigo-600" /> Seuils d'Alertes Maintenance
            </CardTitle>
            <CardDescription class="text-[10px] font-black uppercase tracking-widest text-indigo-600/60 mt-2">Definir les valeurs par defaut pour les alertes de vidange, assurance et visite technique.</CardDescription>
          </CardHeader>
          <CardContent class="p-8">
            <div class="grid grid-cols-1 md:grid-cols-4 gap-8">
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
            <div class="mt-8 flex justify-end">
              <Button @click="saveSettings" :disabled="savingSettings" class="h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-indigo-600/20">
                <span v-if="savingSettings" class="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Sauvegarder les Seuils
              </Button>
            </div>


          </CardContent>
        </Card>

        <Card class="border border-slate-100 shadow-2xl shadow-rose-200/30 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="p-8 pb-4">
            <CardTitle class="text-xl font-black text-slate-900 uppercase flex items-center gap-3">
              <AlertTriangle class="w-5 h-5 text-rose-500" /> Vehicules Desactives
            </CardTitle>
          </CardHeader>
          <CardContent class="p-0">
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

        <!-- IA & RECONNAISSANCE DOCUMENTAIRE CARD -->
        <Card class="border border-purple-100 shadow-2xl shadow-purple-900/5 bg-gradient-to-br from-white via-white to-purple-50/20 rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-950 text-white p-8">
            <div class="flex items-center justify-between">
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
              <Badge class="bg-white/20 text-white border-white/20 text-[9px] font-black uppercase px-3 py-1 rounded-full">
                {{ appSettings.geminiApiKey ? 'Configuré' : 'En attente de clé' }}
              </Badge>
            </div>
          </CardHeader>
          <CardContent class="p-8 space-y-6">
            <div class="space-y-3">
              <div class="flex items-center justify-between">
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
                  placeholder="AIzaSy..."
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

            <div class="flex justify-end border-t border-slate-100 pt-6">
              <Button @click="saveSettings" :disabled="savingSettings" class="h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-indigo-600/20">
                <span v-if="savingSettings" class="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Enregistrer la Clé IA
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>





      <!-- BASES DE DONNÉES / MULTI-DB TAB (Super Admin only) -->
      <div v-if="activeTab === 'databases' && authStore.isSuperAdmin" class="space-y-8 animate-in slide-in-from-right-4 duration-500">
        
        <!-- Backend Server & LAN Configuration Card -->
        <Card class="border-indigo-100 shadow-xl shadow-indigo-900/5 bg-gradient-to-br from-white to-indigo-50/20 rounded-[2.5rem] overflow-hidden">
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
          <CardContent class="p-6">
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

        <!-- Header & Pool Controls Card -->
        <Card class="border-emerald-100 shadow-2xl shadow-emerald-900/5 bg-gradient-to-br from-white via-white to-emerald-50/30 rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white p-8">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div class="space-y-2">
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[10px] font-black uppercase tracking-widest text-emerald-100">
                  <Activity class="w-3.5 h-3.5 animate-pulse text-emerald-300" />
                  Haute Disponibilité &amp; Tolérance de Panne
                </div>
                <CardTitle class="text-2xl font-black uppercase tracking-tight flex items-center gap-3 text-white">
                  <Database class="w-7 h-7 text-emerald-300" />
                  Architecture Multi-Bases &amp; Failover Direct
                </CardTitle>
                <CardDescription class="text-xs font-semibold text-emerald-100 max-w-2xl leading-relaxed">
                  L'application réplique en temps réel (double écriture) toutes les actions sur les 2 bases de données. En cas de lenteur critique ou d'arrêt d'un cluster, le système bascule directement sur l'autre sans interruption de service.
                </CardDescription>
              </div>

              <div class="flex items-center gap-3">
                <Button 
                  @click="loadDatabaseStatus" 
                  :disabled="dbLoading"
                  variant="outline"
                  class="bg-white/10 hover:bg-white/20 text-white border-white/20 h-11 px-5 rounded-xl font-black text-xs uppercase tracking-wider backdrop-blur-md transition-all flex items-center gap-2"
                >
                  <RefreshCw :class="['w-4 h-4', dbLoading ? 'animate-spin' : '']" />
                  Actualiser le Pool
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent class="p-8 space-y-8">
            <!-- Global Metrics Row -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div class="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Base Active Actuelle</span>
                  <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
                </div>
                <p class="text-lg font-black text-slate-900 truncate">
                  {{ dbStatus?.databases?.find((d: any) => d.id === dbStatus?.activePrimaryId)?.name || 'Cluster Principal' }}
                </p>
                <p class="text-xs text-slate-500 font-mono">
                  ID: {{ dbStatus?.activePrimaryId || 'primary' }}
                </p>
              </div>

              <div class="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Failover Automatique</span>
                  <span :class="['px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider', dbStatus?.autoFailover ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600']">
                    {{ dbStatus?.autoFailover ? 'Actif' : 'Manuel' }}
                  </span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-600">Bascule si panne/lenteur</span>
                  <button 
                    @click="toggleAutoFailover" 
                    :disabled="savingDbSettings"
                    :class="['w-12 h-6 rounded-full transition-colors relative p-1', dbStatus?.autoFailover ? 'bg-emerald-500' : 'bg-slate-300']"
                  >
                    <div :class="['w-4 h-4 rounded-full bg-white transition-transform shadow-md', dbStatus?.autoFailover ? 'translate-x-6' : 'translate-x-0']"></div>
                  </button>
                </div>
              </div>

              <div class="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Double Écriture (Sync)</span>
                  <span :class="['px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider', dbStatus?.realtimeSync ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700']">
                    {{ dbStatus?.realtimeSync ? 'Temps Réel' : 'Suspendue' }}
                  </span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-600">Réplication ChangeStreams</span>
                  <button 
                    @click="toggleRealtimeSync" 
                    :disabled="savingDbSettings"
                    :class="['w-12 h-6 rounded-full transition-colors relative p-1', dbStatus?.realtimeSync ? 'bg-emerald-500' : 'bg-slate-300']"
                  >
                    <div :class="['w-4 h-4 rounded-full bg-white transition-transform shadow-md', dbStatus?.realtimeSync ? 'translate-x-6' : 'translate-x-0']"></div>
                  </button>
                </div>
              </div>
            </div>

            <!-- Latency Threshold Config -->
            <div class="p-6 rounded-2xl bg-emerald-50/50 border border-emerald-100/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div class="space-y-1">
                <p class="text-sm font-black text-emerald-950 uppercase tracking-wide flex items-center gap-2">
                  <Zap class="w-4 h-4 text-emerald-600" />
                  Seuil de Latence pour Bascule Automatique
                </p>
                <p class="text-xs text-emerald-700 font-medium">
                  Si le temps de réponse de la base principale dépasse ce seuil lors de 2 vérifications consécutives, la bascule vers le secours s'effectue immédiatement.
                </p>
              </div>
              <div class="flex items-center gap-3">
                <div class="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-emerald-200 shadow-sm">
                  <input 
                    type="number" 
                    :value="dbStatus?.maxLatencyMs || 1500" 
                    @change="(e: any) => updateMaxLatency(Number(e.target.value))"
                    min="200" 
                    max="10000" 
                    step="100"
                    class="w-20 font-black text-sm text-slate-900 outline-none"
                  />
                  <span class="text-xs font-bold text-slate-400">ms</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <!-- Database Clusters List -->
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-black uppercase tracking-tight text-slate-900 flex items-center gap-2">
              <Server class="w-5 h-5 text-indigo-600" />
              Clusters &amp; Bases Connectées ({{ dbStatus?.databases?.length || 0 }})
            </h2>
            <span class="text-xs font-bold text-slate-400">
              Supervision de santé active
            </span>
          </div>

          <div v-if="dbLoading" class="flex justify-center py-12">
            <Loader2 class="w-8 h-8 text-emerald-600 animate-spin" />
          </div>

          <div v-else class="grid grid-cols-1 gap-6">
            <div 
              v-for="cluster in dbStatus?.databases || []" 
              :key="cluster.id"
              :class="[
                'p-8 rounded-[2rem] transition-all relative overflow-hidden',
                cluster.id === dbStatus?.activePrimaryId 
                  ? 'bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/50 border-2 border-emerald-500 shadow-2xl shadow-emerald-500/10' 
                  : 'bg-white border border-slate-200/80 shadow-xl shadow-slate-100'
              ]"
            >
              <!-- Primary Ribbon / Badge -->
              <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div class="flex items-center gap-3 flex-wrap">
                  <span 
                    v-if="cluster.id === dbStatus?.activePrimaryId"
                    class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase tracking-widest shadow-md shadow-emerald-600/20"
                  >
                    <CheckCircle2 class="w-3.5 h-3.5" />
                    Base Principale Active (Lecture &amp; Écriture)
                  </span>
                  <span 
                    v-else
                    class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase tracking-widest"
                  >
                    <ShieldCheck class="w-3.5 h-3.5 text-indigo-600" />
                    Base de Secours (Répliquée en continu)
                  </span>

                  <!-- Health status badge -->
                  <span 
                    :class="[
                      'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider',
                      cluster.status === 'healthy' ? 'bg-emerald-100 text-emerald-700' : 
                      cluster.status === 'degraded' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                    ]"
                  >
                    <span :class="['w-2 h-2 rounded-full', cluster.status === 'healthy' ? 'bg-emerald-500' : cluster.status === 'degraded' ? 'bg-amber-500' : 'bg-rose-500']"></span>
                    {{ cluster.status === 'healthy' ? 'En Ligne & Opérationnel' : cluster.status === 'degraded' ? 'Latence Élevée' : 'Hors Ligne / Erreur' }}
                  </span>

                  <!-- Latency badge -->
                  <span class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[10px] font-black font-mono">
                    <Activity class="w-3 h-3 text-slate-400" />
                    {{ cluster.latencyMs !== null && cluster.latencyMs !== undefined ? `${cluster.latencyMs} ms` : 'N/A' }}
                  </span>
                </div>

                <!-- Actions -->
                <div class="flex items-center gap-2 flex-wrap">
                  <!-- Failover button (for backups) -->
                  <Button 
                    v-if="cluster.id !== dbStatus?.activePrimaryId"
                    @click="triggerFailover(cluster.id, cluster.name)"
                    :disabled="dbFailingOver[cluster.id] || cluster.status === 'offline'"
                    class="h-10 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/20 flex items-center gap-2"
                  >
                    <ArrowRightLeft :class="['w-3.5 h-3.5', dbFailingOver[cluster.id] ? 'animate-spin' : '']" />
                    Basculer en Principal (Failover)
                  </Button>

                  <!-- Sync button -->
                  <Button 
                    v-if="cluster.id !== dbStatus?.activePrimaryId"
                    @click="triggerSyncDatabase(cluster.id, cluster.name)"
                    :disabled="dbSyncing[cluster.id]"
                    variant="outline"
                    class="h-10 px-4 border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2"
                  >
                    <RefreshCw :class="['w-3.5 h-3.5', dbSyncing[cluster.id] ? 'animate-spin' : '']" />
                    Cloner / Synchroniser
                  </Button>

                  <!-- Delete button (only if not primary and more than 1 db) -->
                  <Button 
                    v-if="cluster.id !== dbStatus?.activePrimaryId && dbStatus?.databases?.length > 1"
                    @click="triggerDeleteDatabase(cluster.id, cluster.name)"
                    :disabled="dbDeleting[cluster.id]"
                    variant="ghost"
                    class="h-10 px-3 text-rose-500 hover:bg-rose-50 rounded-xl font-black text-xs uppercase tracking-wider"
                    title="Retirer du pool"
                  >
                    <Trash2 class="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <!-- Cluster Info Body -->
              <div class="pt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nom du Cluster</p>
                  <p class="text-base font-black text-slate-900 mt-1">{{ cluster.name }}</p>
                  <p class="text-[11px] font-mono text-slate-400 mt-0.5">ID: {{ cluster.id }}</p>
                </div>

                <div>
                  <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cluster Réel (Hôte Cloud)</p>
                  <p class="text-sm font-black text-indigo-700 mt-1 font-mono truncate" :title="getClusterDomain(cluster)">
                    {{ getClusterDomain(cluster) }}
                  </p>
                  <p class="text-[11px] font-bold text-slate-500 mt-0.5">
                    Base: <span class="font-mono text-slate-700">{{ cluster.dbName || 'rentacar' }}</span>
                  </p>
                </div>

                <div>
                  <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">État de Synchronisation</p>
                  <div class="mt-1">
                    <span 
                      v-if="cluster.id === dbStatus?.activePrimaryId"
                      class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1"
                    >
                      <CheckCircle2 class="w-3 h-3 text-emerald-600" />
                      Source Active (Miroir Oplog)
                    </span>
                    <span 
                      v-else-if="isClusterInSync(cluster)"
                      class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1"
                    >
                      <CheckCircle2 class="w-3 h-3 text-emerald-600" />
                      Synchronisé (100% à jour)
                    </span>
                    <span 
                      v-else-if="cluster.syncStatus === 'syncing'"
                      class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-800 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1"
                    >
                      <RefreshCw class="w-3 h-3 text-sky-600 animate-spin" />
                      Clonage en cours...
                    </span>
                    <span 
                      v-else
                      class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1"
                    >
                      <AlertCircle class="w-3 h-3 text-amber-600" />
                      En attente de copie
                    </span>
                  </div>
                  <p v-if="cluster.lastSyncedAt" class="text-[10px] text-slate-400 mt-0.5">
                    Dernière sync: {{ new Date(cluster.lastSyncedAt).toLocaleTimeString('fr-FR') }}
                  </p>
                </div>

                <div class="lg:col-span-2">
                  <div class="flex items-center justify-between">
                    <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Lien Direct Normalisé (ReplicaSet)</p>
                    <button 
                      @click="copyUriToClipboard(cluster.uri, cluster.id)"
                      class="text-[10px] font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-wider flex items-center gap-1"
                    >
                      <component :is="copiedClusterId === cluster.id ? Check : Copy" class="w-3 h-3" />
                      {{ copiedClusterId === cluster.id ? 'Copié !' : 'Copier le lien' }}
                    </button>
                  </div>
                  <p class="text-xs font-mono text-slate-600 mt-1 truncate bg-slate-50 p-2 rounded-lg border border-slate-100 select-all">
                    {{ maskUri(cluster.uri) }}
                  </p>
                  <p v-if="cluster.replicaSet" class="text-[10px] text-slate-400 font-mono mt-1">
                    ReplicaSet: {{ cluster.replicaSet }} | Nœuds: {{ cluster.hosts?.length || 1 }}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Add New Database Card -->
        <Card class="border-indigo-100 shadow-2xl shadow-indigo-900/5 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader class="bg-indigo-50/50 p-8 border-b border-indigo-100/50">
            <CardTitle class="text-xl font-black text-indigo-950 uppercase flex items-center gap-3">
              <Plus class="w-6 h-6 text-indigo-600" />
              Ajouter une Nouvelle Base de Données au Pool
            </CardTitle>
            <CardDescription class="text-xs font-semibold text-indigo-600/70 mt-1">
              Collez n'importe quel lien MongoDB (ex: <code class="bg-indigo-100/60 px-1 py-0.5 rounded text-indigo-900 font-mono">mongodb+srv://...</code>). L'outil résoudra automatiquement les enregistrements SRV/TXT pour générer le lien de connexion direct, testera le ping et clonera les collections.
            </CardDescription>
          </CardHeader>

          <CardContent class="p-8 space-y-6">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div class="space-y-2">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Nom du Cluster / Emplacement
                </Label>
                <Input 
                  v-model="newDbForm.name" 
                  placeholder="ex: Cluster Secours Atlas 2, Serveur Backup..." 
                  class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-bold text-slate-900"
                />
              </div>

              <div class="space-y-2">
                <Label class="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Lien MongoDB (Atlas mongodb+srv:// ou Standard)
                </Label>
                <div class="flex gap-2">
                  <Input 
                    v-model="newDbForm.uri" 
                    placeholder="mongodb+srv://user:password@cluster.mongodb.net/rentacar" 
                    class="h-14 bg-slate-50 border-slate-100 focus:ring-4 focus:ring-indigo-600/5 rounded-2xl font-mono text-xs text-slate-900 flex-1"
                  />
                  <Button 
                    @click="resolveNewDbUri" 
                    :disabled="dbResolving || !newDbForm.uri"
                    type="button"
                    class="h-14 px-5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-black text-[10px] uppercase tracking-wider shrink-0 flex items-center gap-2"
                  >
                    <RefreshCw :class="['w-4 h-4', dbResolving ? 'animate-spin' : '']" />
                    Auto-Générer &amp; Tester
                  </Button>
                </div>
              </div>
            </div>

            <!-- Auto-Generated & Resolved Preview Card -->
            <div v-if="resolvedInfo" class="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-4 animate-in fade-in duration-300">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2 text-emerald-800 font-black text-xs uppercase tracking-wide">
                  <CheckCircle2 class="w-4 h-4 text-emerald-600" />
                  Lien Robuste Auto-Généré avec Succès
                </div>
                <span class="px-3 py-1 rounded-full bg-emerald-200 text-emerald-900 text-[10px] font-black font-mono">
                  Ping: {{ resolvedInfo.latencyMs }} ms
                </span>
              </div>

              <div class="space-y-1">
                <p class="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Lien Direct Résolu (ReplicaSet)</p>
                <p class="text-xs font-mono text-emerald-900 bg-white/80 p-3 rounded-xl border border-emerald-200 select-all break-all">
                  {{ maskUri(resolvedInfo.normalizedUri) }}
                </p>
              </div>

              <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-medium text-emerald-800 pt-2 border-t border-emerald-200/60">
                <div>
                  <span class="text-[9px] font-black text-emerald-600 uppercase block">Base</span>
                  <span class="font-bold">{{ resolvedInfo.dbName }}</span>
                </div>
                <div>
                  <span class="text-[9px] font-black text-emerald-600 uppercase block">ReplicaSet</span>
                  <span class="font-bold">{{ resolvedInfo.replicaSet || 'N/A' }}</span>
                </div>
                <div class="col-span-2">
                  <span class="text-[9px] font-black text-emerald-600 uppercase block">Nœuds Shards Détectés</span>
                  <span class="font-mono text-[11px]">{{ resolvedInfo.hosts?.join(', ') || 'Direct' }}</span>
                </div>
              </div>
            </div>

            <div v-if="resolveError" class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle class="w-4 h-4 text-rose-500 shrink-0" />
              {{ resolveError }}
            </div>

            <!-- Auto-clone Checkbox & Submit Button -->
            <div class="pt-4 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <label class="flex items-center gap-3 cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  v-model="newDbForm.autoClone" 
                  class="w-5 h-5 rounded-lg text-emerald-600 focus:ring-emerald-500 border-slate-300 rounded cursor-pointer"
                />
                <span class="text-xs font-black uppercase tracking-wider text-slate-700">
                  Cloner immédiatement toutes les collections vers cette base à l'ajout (Recommandé)
                </span>
              </label>

              <Button 
                @click="addNewDatabase" 
                :disabled="dbAdding || !newDbForm.name || !newDbForm.uri"
                class="h-14 px-8 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-600/20 flex items-center gap-3"
              >
                <Loader2 v-if="dbAdding" class="w-4 h-4 animate-spin" />
                <Plus v-else class="w-4 h-4" />
                {{ dbAdding ? 'Clonage & Ajout en cours...' : 'Ajouter au Pool & Activer la Double Écriture' }}
              </Button>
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
