<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { 
  Server, 
  Wifi, 
  Globe, 
  Laptop, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  X, 
  RotateCw, 
  Copy, 
  Check 
} from 'lucide-vue-next';
import { getApiBaseUrl, setApiBaseUrl, resetApiBaseUrl, testServerConnection } from '@/api/serverConfig';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

// Suggested LAN IP from host or current window
const detectedHost = typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
  ? window.location.hostname
  : '192.168.1.128';

const defaultLocalhostUrl = 'http://localhost:3000';
const lanHost = ref(detectedHost || '192.168.1.128');

const selectedMode = ref<'localhost' | 'lan' | 'custom'>('localhost');
const customUrl = ref('');
const testing = ref(false);
const testResult = ref<{ ok: boolean; latencyMs: number; version?: string; error?: string } | null>(null);
const copied = ref(false);

const activeTargetUrl = computed(() => {
  if (selectedMode.value === 'localhost') return defaultLocalhostUrl;
  if (selectedMode.value === 'lan') {
    const raw = (lanHost.value || '192.168.1.128').trim();
    const clean = raw.replace(/^https?:\/\//, '').replace(/:3000.*$/, '').replace(/\/+$/, '');
    return `http://${clean || '192.168.1.128'}:3000`;
  }
  return customUrl.value.trim();
});

const clientShareUrl = computed(() => {
  const host = (lanHost.value || detectedHost || '192.168.1.128').trim().replace(/^https?:\/\//, '').replace(/:.*$/, '');
  return `http://${host}:5173`;
});

const loadCurrent = () => {
  const current = getApiBaseUrl();
  if (current.includes('localhost') || current.includes('127.0.0.1')) {
    selectedMode.value = 'localhost';
    customUrl.value = current;
  } else if (/192\.168\.\d+\.\d+/.test(current) || /10\.\d+\.\d+\.\d+/.test(current) || current.includes(detectedHost)) {
    selectedMode.value = 'lan';
    const match = current.match(/https?:\/\/([^:/]+)/);
    if (match && match[1]) {
      lanHost.value = match[1];
    }
    customUrl.value = current;
  } else {
    selectedMode.value = 'custom';
    customUrl.value = current;
  }
  void testConnection();
};

let debounceTimer: any = null;
const debouncedTestConnection = () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void testConnection();
  }, 400);
};

const testConnection = async () => {
  if (!activeTargetUrl.value) return;
  testing.value = true;
  testResult.value = null;
  try {
    const res = await testServerConnection(activeTargetUrl.value);
    testResult.value = res;
  } finally {
    testing.value = false;
  }
};

const handleApply = () => {
  setApiBaseUrl(activeTargetUrl.value);
  emit('update:modelValue', false);
};

const handleReset = () => {
  resetApiBaseUrl();
  loadCurrent();
};

const copyShareUrl = async () => {
  try {
    await navigator.clipboard.writeText(clientShareUrl.value);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2000);
  } catch {}
};

onMounted(() => {
  loadCurrent();
});
</script>

<template>
  <div v-if="modelValue" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200">
    <div class="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden font-outfit animate-in zoom-in-95 duration-200">
      
      <!-- Header -->
      <div class="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-slate-50/70">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-2xl bg-indigo-600/10 flex items-center justify-center text-indigo-600">
            <Server class="w-5 h-5" />
          </div>
          <div>
            <h3 class="text-base font-black text-slate-900 tracking-tight">Configuration Serveur & Réseau</h3>
            <p class="text-xs text-slate-500 font-medium">Choisissez où l'application doit se connecter</p>
          </div>
        </div>
        <button 
          @click="emit('update:modelValue', false)" 
          type="button" 
          class="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 transition-colors"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Body -->
      <div class="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
        
        <!-- Options List -->
        <div class="space-y-3">
          
          <!-- Mode 1: Localhost -->
          <div 
            :class="[
              'flex items-start gap-3.5 p-4 rounded-2xl border-2 transition-all cursor-pointer',
              selectedMode === 'localhost' ? 'border-indigo-600 bg-indigo-50/40 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
            ]"
            @click="selectedMode = 'localhost'; testConnection()"
          >
            <input 
              type="radio" 
              name="serverMode" 
              value="localhost" 
              v-model="selectedMode" 
              @change="testConnection" 
              class="mt-1 text-indigo-600 focus:ring-indigo-600"
            />
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <Laptop class="w-4 h-4 text-slate-700" />
                <span class="text-xs font-black text-slate-900 uppercase tracking-wider">Localhost (Ce PC uniquement)</span>
              </div>
              <p class="text-[11px] text-slate-500 mt-0.5">Pour utiliser l'application localement sur cet ordinateur.</p>
              <code class="inline-block mt-1.5 px-2 py-0.5 rounded-lg bg-slate-100 text-[11px] font-mono font-bold text-slate-700">
                {{ defaultLocalhostUrl }}
              </code>
            </div>
          </div>

          <!-- Mode 2: LAN Host -->
          <div 
            :class="[
              'p-4 rounded-2xl border-2 transition-all cursor-pointer space-y-3',
              selectedMode === 'lan' ? 'border-indigo-600 bg-indigo-50/40 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
            ]"
            @click="selectedMode = 'lan'; testConnection()"
          >
            <div class="flex items-start gap-3.5">
              <input 
                type="radio" 
                name="serverMode" 
                value="lan" 
                v-model="selectedMode" 
                @change="testConnection" 
                class="mt-1 text-indigo-600 focus:ring-indigo-600"
              />
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <Wifi class="w-4 h-4 text-emerald-600" />
                  <span class="text-xs font-black text-slate-900 uppercase tracking-wider">Réseau Local (LAN / Wi-Fi)</span>
                  <span class="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase">Partagé</span>
                </div>
                <p class="text-[11px] text-slate-500 mt-0.5">Permet aux collègues et autres appareils du même réseau de se connecter.</p>
              </div>
            </div>

            <div v-if="selectedMode === 'lan'" class="pl-7 space-y-2" @click.stop>
              <label class="text-[10px] font-black uppercase tracking-wider text-slate-500">Adresse IP du PC Serveur :</label>
              <div class="flex items-center gap-2">
                <span class="text-xs font-mono font-bold text-slate-500">http://</span>
                <input 
                  type="text" 
                  v-model="lanHost" 
                  @input="debouncedTestConnection"
                  placeholder="192.168.1.128" 
                  class="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/10 transition-all"
                />
                <span class="text-xs font-mono font-bold text-slate-500">:3000</span>
              </div>
              <div class="flex items-center gap-2 pt-1">
                <button 
                  type="button" 
                  @click="lanHost = '192.168.1.128'; testConnection()"
                  class="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-bold transition-colors cursor-pointer"
                >
                  PC Hôte actuel : 192.168.1.128
                </button>
              </div>
            </div>
          </div>

          <!-- Mode 3: Custom / Cloud Deployment -->
          <div 
            :class="[
              'p-4 rounded-2xl border-2 transition-all cursor-pointer space-y-3',
              selectedMode === 'custom' ? 'border-indigo-600 bg-indigo-50/40 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
            ]"
            @click="selectedMode = 'custom'; testConnection()"
          >
            <div class="flex items-start gap-3.5">
              <input 
                type="radio" 
                name="serverMode" 
                value="custom" 
                v-model="selectedMode" 
                @change="testConnection" 
                class="mt-1 text-indigo-600 focus:ring-indigo-600"
              />
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <Globe class="w-4 h-4 text-blue-600" />
                  <span class="text-xs font-black text-slate-900 uppercase tracking-wider">Serveur Cloud / Déploiement</span>
                </div>
                <p class="text-[11px] text-slate-500 mt-0.5">Entrez l'adresse de votre serveur en ligne (VPS, Render, etc.).</p>
              </div>
            </div>

            <div v-if="selectedMode === 'custom'" class="pl-7" @click.stop>
              <input 
                type="text" 
                v-model="customUrl" 
                @input="debouncedTestConnection"
                placeholder="https://votre-serveur.com ou http://192.168.1.X:3000" 
                class="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/10 transition-all"
              />
            </div>
          </div>
        </div>

        <!-- Connection Test Status Box -->
        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <Loader2 v-if="testing" class="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
            <CheckCircle2 v-else-if="testResult?.ok" class="w-4 h-4 text-emerald-600 shrink-0" />
            <AlertCircle v-else class="w-4 h-4 text-rose-500 shrink-0" />
            
            <div class="min-w-0">
              <p class="text-xs font-bold text-slate-900 truncate">
                <span v-if="testing">Test de connexion en cours...</span>
                <span v-else-if="testResult?.ok" class="text-emerald-700">
                  Connecté ({{ testResult.latencyMs }} ms)
                  <span v-if="testResult.version" class="text-slate-500 text-[10px] font-normal ml-1">v{{ testResult.version }}</span>
                </span>
                <span v-else class="text-rose-600">
                  {{ testResult?.error || 'Serveur injoignable' }}
                </span>
              </p>
              <p class="text-[10px] font-mono text-slate-500 truncate">{{ activeTargetUrl }}</p>
            </div>
          </div>

          <button 
            type="button" 
            @click="testConnection" 
            :disabled="testing"
            class="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RotateCw :class="['w-3 h-3', testing ? 'animate-spin' : '']" />
            <span>Tester</span>
          </button>
        </div>

        <!-- Failure Troubleshooting Tips -->
        <div v-if="!testResult?.ok && !testing" class="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-amber-900 space-y-1.5 text-xs">
          <p class="font-black text-[11px] uppercase tracking-wide flex items-center gap-1.5 text-amber-800">
            <AlertCircle class="w-4 h-4 text-amber-600 shrink-0" />
            Pourquoi le serveur ne répond pas ?
          </p>
          <ul class="list-disc list-inside space-y-1 text-[11px] text-amber-800 font-medium">
            <li>Sur le PC Serveur, lancez le script <strong>ACTIVER_RESEAU_LAN.bat</strong> (autorise le pare-feu).</li>
            <li>Assurez-vous que le serveur est bien démarré (<code>npm run start</code>).</li>
            <li>Vérifiez que vos deux appareils sont bien sur le <strong>même réseau Wi-Fi</strong>.</li>
          </ul>
        </div>

        <!-- LAN Sharing Instructions Banner -->
        <div v-if="selectedMode === 'lan'" class="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200/70 space-y-2">
          <p class="text-xs font-black text-indigo-900 uppercase tracking-wide">📲 Pour connecter d'autres appareils :</p>
          <p class="text-[11px] text-indigo-800 leading-relaxed font-medium">
            Depuis n'importe quel autre PC, smartphone ou tablette connecté au même réseau Wi-Fi, ouvrez votre navigateur et tapez :
          </p>
          <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-indigo-200 font-mono text-xs font-black text-indigo-950">
            <span>{{ clientShareUrl }}</span>
            <button 
              type="button" 
              @click="copyShareUrl" 
              class="flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Check v-if="copied" class="w-3 h-3" />
              <Copy v-else class="w-3 h-3" />
              <span>{{ copied ? 'Copié !' : 'Copier' }}</span>
            </button>
          </div>
        </div>

      </div>

      <!-- Footer Actions -->
      <div class="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/70">
        <button 
          type="button" 
          @click="handleReset" 
          class="text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
        >
          Réinitialiser par défaut
        </button>

        <div class="flex items-center gap-2.5">
          <button 
            type="button" 
            @click="emit('update:modelValue', false)" 
            class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Annuler
          </button>
          <button 
            type="button" 
            @click="handleApply" 
            class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black tracking-wide shadow-md shadow-indigo-600/20 transition-all active:scale-95 cursor-pointer"
          >
            Appliquer & Enregistrer
          </button>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
.font-outfit {
  font-family: 'Outfit', sans-serif;
}
</style>
