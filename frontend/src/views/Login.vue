<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { Car, IdCard, Loader2, ArrowRight, ShieldCheck, Lock, Eye, EyeOff, X, Clock, Server, AlertTriangle } from 'lucide-vue-next'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { 
  getApiBaseUrl, 
  setApiBaseUrl, 
  testServerConnection, 
  autoDiscoverServer, 
  PRIMARY_LAN_IP 
} from '@/api/serverConfig'
import ServerConfigModal from '@/components/ServerConfigModal.vue'

const showServerModal = ref(false)
const currentServerUrl = ref(getApiBaseUrl())
const serverOnline = ref<boolean | null>(null)
const serverLatency = ref(0)
const isAutoScanning = ref(false)
const autoFoundMessage = ref('')

const currentPort = computed(() => {
  const m = currentServerUrl.value.match(/:(\d+)/)
  return m ? m[1] : '3000'
})

const currentServerModeLabel = computed(() => {
  const url = currentServerUrl.value.toLowerCase()
  if (url.includes('localhost') || url.includes('127.0.0.1')) return `Localhost (:${currentPort.value})`
  if (/192\.168\./.test(url) || /10\./.test(url)) return `LAN (:${currentPort.value})`
  return `Cloud (:${currentPort.value})`
})

const runAutoDiscovery = async (targetHost?: string) => {
  isAutoScanning.value = true
  autoFoundMessage.value = ''
  try {
    const discovered = await autoDiscoverServer({ 
      preferredHost: targetHost || PRIMARY_LAN_IP,
      scanSubnet: true, 
      timeoutMs: 1500 
    })
    if (discovered) {
      setApiBaseUrl(discovered.url)
      currentServerUrl.value = discovered.url
      serverOnline.value = true
      serverLatency.value = discovered.latencyMs
      autoFoundMessage.value = `Serveur connecté sur ${discovered.host}:${discovered.port} !`
      setTimeout(() => { autoFoundMessage.value = '' }, 4000)
    } else {
      serverOnline.value = false
    }
  } catch {
    serverOnline.value = false
  } finally {
    isAutoScanning.value = false
  }
}

const connectDirect = async (ip: string) => {
  const url = `http://${ip}:${currentPort.value || 3000}`
  setApiBaseUrl(url)
  currentServerUrl.value = url
  await checkServer()
}

const checkServer = async () => {
  try {
    const res = await testServerConnection(currentServerUrl.value, 1500)
    serverOnline.value = res.ok
    serverLatency.value = res.latencyMs
    if (!res.ok) {
      // If current configured URL fails, run auto-discovery prioritizing PRIMARY_LAN_IP (192.168.1.172)
      await runAutoDiscovery(PRIMARY_LAN_IP)
    }
  } catch {
    await runAutoDiscovery(PRIMARY_LAN_IP)
  }
}

onMounted(() => {
  void checkServer()
})

if (typeof window !== 'undefined') {
  window.addEventListener('server-url-changed', (e: any) => {
    if (e?.detail?.url) {
      currentServerUrl.value = e.detail.url
      void checkServer()
    }
  })
}

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const isElectron = computed(() => !!(window as any).electronAPI)
const closeApp = () => {
  (window as any).electronAPI?.windowClose()
}

const credentials = reactive({
  cin: '',
  phone: '',
})

const loading = ref(false)
const error = ref('')
const showPassword = ref(false)

const handleLogin = async () => {
  loading.value = true
  error.value = ''
  try {
    const success = await authStore.login(credentials)
    if (success) {
      router.push('/')
    }
  } catch (err: any) {
    if (!err.response || err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
      serverOnline.value = false
      error.value = `Impossible de contacter le serveur (${currentServerUrl.value}). Assurez-vous que le serveur tourne et que le script ACTIVER_RESEAU_LAN.bat a été lancé sur le PC hôte.`
    } else {
      error.value = err.response?.data?.message || 'Identifiants invalides. Veuillez vérifier votre CIN et Téléphone.'
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="relative min-h-screen w-full flex items-center justify-center bg-background overflow-hidden font-outfit transition-colors duration-700">
    <!-- Electron Top-Right Exit Button -->
    <button 
      v-if="isElectron" 
      @click="closeApp" 
      type="button"
      title="Fermer l'application"
      class="fixed top-12 right-6 z-50 flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/90 hover:bg-rose-500 hover:text-white border border-slate-200/80 text-slate-600 shadow-sm transition-all text-xs font-bold cursor-pointer group backdrop-blur-md"
      style="-webkit-app-region: no-drag"
    >
      <X class="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
      <span>Quitter</span>
    </button>

    <!-- Dynamic background elements -->
    <div class="absolute inset-0 pointer-events-none">
      <div class="absolute -top-48 -left-48 w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[120px] animate-pulse"></div>
      <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px]"></div>
      <div class="absolute -bottom-48 -right-48 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[100px] animate-bounce-slow"></div>
    </div>

    <!-- Login Container -->
    <transition appear>
      <div class="relative z-10 w-full max-w-md px-6 animate-in fade-in zoom-in-95 duration-1000">
        
        <!-- Branding -->
        <div class="text-center mb-8 space-y-2">
            <div class="mx-auto w-20 h-20 bg-primary rounded-[2.5rem] flex items-center justify-center shadow-2xl shadow-primary/20 rotate-3 transition-transform hover:rotate-0 duration-500">
                <Car class="w-10 h-10 text-white stroke-[2.5]" />
            </div>
            <h1 class="text-4xl font-black tracking-tighter text-slate-900 uppercase italic">
                Rent<span class="text-primary italic">A</span>Car
            </h1>
            <p class="text-[10px] font-black text-slate-500 uppercase tracking-[0.4em]">Fleet Management Ecosystem</p>
        </div>

        <!-- Session Expired Notification (Auto logout after 3h) -->
        <div 
          v-if="route.query.expired === '3h'" 
          class="mb-6 p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 text-amber-900 text-xs font-bold flex items-center gap-3 shadow-md animate-in fade-in slide-in-from-top-4 duration-300"
        >
          <div class="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
            <Clock class="w-4 h-4 text-amber-700" />
          </div>
          <div class="min-w-0">
            <p class="font-black uppercase tracking-wider text-[10px] text-amber-800">Session expirée (3h)</p>
            <p class="text-amber-700 font-semibold text-[11px] leading-tight mt-0.5">
              Déconnexion automatique après 3 heures. Veuillez vous reconnecter.
            </p>
          </div>
        </div>

        <!-- Auto-Found Server Success Notification -->
        <div 
          v-if="autoFoundMessage" 
          class="mb-6 p-4 rounded-2xl bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-950 text-xs font-bold flex items-center justify-between gap-3 shadow-md animate-in fade-in slide-in-from-top-4 duration-300"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
              <ShieldCheck class="w-4 h-4 text-emerald-700" />
            </div>
            <div class="min-w-0">
              <p class="font-black uppercase tracking-wider text-[10px] text-emerald-800">Serveur Détecté !</p>
              <p class="text-emerald-900 font-bold text-[11px] leading-tight mt-0.5 truncate">
                {{ autoFoundMessage }} ({{ currentServerUrl }})
              </p>
            </div>
          </div>
          <span class="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider shrink-0 shadow-sm">
            Connecté
          </span>
        </div>

        <!-- Server Offline Warning Notification with 1-click Auto-Detect -->
        <div 
          v-if="serverOnline === false && !autoFoundMessage" 
          class="mb-6 p-4 rounded-2xl bg-rose-500/10 border-2 border-rose-500/30 text-rose-900 text-xs font-bold flex items-center justify-between gap-3 shadow-md transition-all animate-in fade-in slide-in-from-top-4 duration-300"
        >
          <div class="flex items-center gap-3 min-w-0 cursor-pointer" @click="showServerModal = true">
            <div class="w-8 h-8 rounded-xl bg-rose-500/20 flex items-center justify-center shrink-0">
              <Loader2 v-if="isAutoScanning" class="w-4 h-4 text-rose-600 animate-spin" />
              <AlertTriangle v-else class="w-4 h-4 text-rose-600" />
            </div>
            <div class="min-w-0">
              <p class="font-black uppercase tracking-wider text-[10px] text-rose-800">
                {{ isAutoScanning ? 'Recherche LAN en cours...' : 'Serveur Inaccessible' }}
              </p>
              <p class="text-rose-700 font-semibold text-[11px] leading-tight mt-0.5 truncate">
                {{ isAutoScanning ? 'Scan de 192.168.1.172 & ports...' : currentServerUrl }}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button 
              type="button" 
              @click.stop="runAutoDiscovery(PRIMARY_LAN_IP)" 
              :disabled="isAutoScanning"
              class="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase tracking-wider shadow-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              {{ isAutoScanning ? 'Scan...' : 'Auto-Détecter' }}
            </button>
            <button 
              type="button" 
              @click.stop="connectDirect(PRIMARY_LAN_IP)" 
              class="px-2 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
              title="Connexion directe à 192.168.1.172"
            >
              192.168.1.172
            </button>
            <button 
              type="button" 
              @click.stop="showServerModal = true" 
              class="px-2.5 py-1.5 rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-[10px] font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
            >
              Régler
            </button>
          </div>
        </div>

        <Card class="bg-white/70 backdrop-blur-3xl border-slate-200/60 shadow-3xl rounded-[3rem] overflow-hidden">
          <CardHeader class="p-10 pb-0 text-center">
            <CardTitle class="text-xl font-black text-slate-900 uppercase tracking-tight italic">Authentification</CardTitle>
          </CardHeader>

          <CardContent class="p-10 space-y-8">
            <form @submit.prevent="handleLogin" class="space-y-6">
              <div class="space-y-3">
                <Label for="cin" class="text-[10px] font-black text-slate-600 uppercase tracking-widest ml-2">Identifiant CIN</Label>
                <div class="relative group">
                  <IdCard class="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-indigo-600/50 group-focus-within:text-indigo-600 transition-colors" />
                  <input 
                    id="cin" 
                    v-model="credentials.cin" 
                    placeholder="CIN de l'opérateur" 
                    class="w-full h-14 pl-12 pr-4 bg-white/50 border border-slate-200 rounded-2xl font-black text-slate-900 placeholder:text-slate-400 outline-none focus:ring-4 focus:ring-indigo-600/5 transition-all uppercase tracking-widest text-sm"
                    required 
                  />
                </div>
              </div>

              <div class="space-y-3">
                <Label for="phone" class="text-[10px] font-black text-slate-600 uppercase tracking-widest ml-2">Mot de Passe Sécurisé</Label>
                  <div class="relative group">
                    <Lock class="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-indigo-600/50 group-focus-within:text-indigo-600 transition-colors" />
                    <input 
                      id="phone" 
                      :type="showPassword ? 'text' : 'password'"
                      v-model="credentials.phone" 
                      placeholder="••••••••" 
                      class="w-full h-14 pl-12 pr-12 bg-white/50 border border-slate-200 rounded-2xl font-black text-slate-900 placeholder:text-slate-400 outline-none focus:ring-4 focus:ring-indigo-600/5 transition-all tracking-[0.5em]"
                      required 
                    />
                    <button type="button" @click="showPassword = !showPassword" class="absolute right-4 top-1/2 -translate-y-1/2 text-indigo-600/50 hover:text-indigo-600 transition-colors outline-none">
                      <Eye v-if="!showPassword" class="w-5 h-5" />
                      <EyeOff v-else class="w-5 h-5" />
                    </button>
                  </div>
              </div>

              <Button 
                type="submit" 
                class="w-full h-16 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl transition-all duration-300 shadow-2xl shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-4 uppercase tracking-[0.2em] text-[11px]"
                :disabled="loading"
              >
                <Loader2 v-if="loading" class="w-5 h-5 animate-spin" />
                <span v-else>Autoriser l'Accès</span>
                <ArrowRight v-if="!loading" class="w-5 h-5 stroke-[3]" />
              </Button>

              <transition name="fade">
                <div v-if="error" class="bg-rose-500/10 border-2 border-rose-500/20 text-rose-600 text-[10px] font-black uppercase tracking-widest py-4 px-5 rounded-2xl flex items-center gap-3">
                  <ShieldCheck class="w-4 h-4 shrink-0" />
                  {{ error }}
                </div>
              </transition>
            </form>
          </CardContent>

          <CardFooter class="bg-slate-50/50 p-6 flex flex-col items-center gap-3 border-t border-slate-100">
            <!-- Server Connection Picker Button -->
            <button 
              type="button" 
              @click="showServerModal = true"
              class="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-black tracking-wider uppercase transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <div v-if="serverOnline === true" class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
              <div v-else-if="serverOnline === false" class="w-2 h-2 rounded-full bg-rose-500 animate-ping"></div>
              <Loader2 v-else class="w-3 h-3 text-slate-400 animate-spin" />
              <Server class="w-3.5 h-3.5 text-indigo-600" />
              <span>
                Serveur : <strong class="text-indigo-600">{{ currentServerModeLabel }}</strong>
                <span v-if="serverOnline === true" class="text-emerald-700 ml-1 font-mono font-bold">({{ serverLatency }}ms)</span>
                <span v-else-if="serverOnline === false" class="text-rose-600 ml-1 font-bold">Inaccessible</span>
              </span>
            </button>

            <p class="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] text-center leading-relaxed italic">
              Environnement Sécurisé • Accès Restreint<br/>
              © 2026 Fleet Authority System
            </p>
          </CardFooter>
        </Card>

        <!-- Server Configuration Modal -->
        <ServerConfigModal v-model="showServerModal" />
      </div>
    </transition>
  </div>
</template>

<style scoped>
.font-outfit {
  font-family: 'Outfit', sans-serif;
}

.animate-bounce-slow {
  animation: bounce-float 8s infinite ease-in-out;
}

@keyframes bounce-float {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-30px) scale(1.05); }
}

.fade-enter-active, .fade-leave-active {
  transition: opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>
