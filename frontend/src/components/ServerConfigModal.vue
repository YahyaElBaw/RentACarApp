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
  Check,
  Search,
  Zap
} from 'lucide-vue-next';
import { 
  getApiBaseUrl, 
  setApiBaseUrl, 
  resetApiBaseUrl, 
  testServerConnection,
  autoDiscoverServer,
  CANDIDATE_PORTS,
  PRIMARY_LAN_IP 
} from '@/api/serverConfig';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

// Suggested LAN IP from host or current window
const detectedHost = typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
  ? window.location.hostname
  : PRIMARY_LAN_IP;

const defaultLocalhostUrl = 'http://localhost:3000';
const lanHost = ref(detectedHost || PRIMARY_LAN_IP);
const lanPort = ref(3000);

const selectedMode = ref<'localhost' | 'lan' | 'custom'>('localhost');
const customUrl = ref('');
const testing = ref(false);
const testResult = ref<{ ok: boolean; latencyMs: number; version?: string; error?: string } | null>(null);
const copied = ref(false);

const autoDetecting = ref(false);
const autoDetectMessage = ref<{ ok: boolean; text: string } | null>(null);

const activeTargetUrl = computed(() => {
  if (selectedMode.value === 'localhost') return `http://localhost:${lanPort.value || 3000}`;
  if (selectedMode.value === 'lan') {
    const raw = (lanHost.value || PRIMARY_LAN_IP).trim();
    const cleanHost = raw.replace(/^https?:\/\//, '').replace(/:.*$/, '').replace(/\/+$/, '');
    const port = lanPort.value || 3000;
    return `http://${cleanHost || PRIMARY_LAN_IP}:${port}`;
  }
  return customUrl.value.trim();
});

const clientShareUrl = computed(() => {
  const host = (lanHost.value || detectedHost || PRIMARY_LAN_IP).trim().replace(/^https?:\/\//, '').replace(/:.*$/, '');
  return `http://${host}:5173`;
});

const loadCurrent = () => {
  const current = getApiBaseUrl();
  const match = current.match(/https?:\/\/([^:/]+)(?::(\d+))?/);
  if (match) {
    if (match[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1') {
      lanHost.value = match[1];
    }
    if (match[2]) {
      lanPort.value = parseInt(match[2], 10);
    }
  }

  if (current.includes('localhost') || current.includes('127.0.0.1')) {
    selectedMode.value = 'localhost';
    customUrl.value = current;
  } else if (/192\.168\.\d+\.\d+/.test(current) || /10\.\d+\.\d+\.\d+/.test(current) || current.includes(detectedHost)) {
    selectedMode.value = 'lan';
    customUrl.value = current;
  } else {
    selectedMode.value = 'custom';
    customUrl.value = current;
  }
  void testConnection();
};

let debounceTimer: any = null;
const debouncedTestConnection = () => {
  autoDetectMessage.value = null;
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

const handleAutoDetect = async () => {
  autoDetecting.value = true;
  autoDetectMessage.value = null;
  try {
    const res = await autoDiscoverServer({ 
      preferredHost: lanHost.value || PRIMARY_LAN_IP,
      preferredPort: lanPort.value || 3000,
      scanSubnet: true,
      timeoutMs: 1200 
    });
    if (res) {
      const isLocal = res.host === 'localhost' || res.host === '127.0.0.1';
      selectedMode.value = isLocal ? 'localhost' : 'lan';
      if (!isLocal) {
        lanHost.value = res.host;
      }
      lanPort.value = res.port;
      customUrl.value = res.url;
      autoDetectMessage.value = {
        ok: true,
        text: `Serveur trouvé sur ${res.host}:${res.port} (${res.latencyMs} ms)`
      };
      await testConnection();
    } else {
      autoDetectMessage.value = {
        ok: false,
        text: `Aucun serveur trouvé sur le réseau local (ports ${CANDIDATE_PORTS.join(', ')}). Vérifiez que le backend est démarré et que le pare-feu est ouvert.`
      };
    }
  } finally {
    autoDetecting.value = false;
  }
};

const setIpQuick = (ip: string) => {
  lanHost.value = ip;
  testConnection();
};

const setPortQuick = (port: number) => {
  lanPort.value = port;
  testConnection();
};

const handleModeSelect = (mode: 'localhost' | 'lan' | 'custom') => {
  selectedMode.value = mode;
  autoDetectMessage.value = null;
  void testConnection();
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
  <div v-if="modelValue" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14173C]/45 backdrop-blur-xs">
    <div class="relative w-full max-w-[780px] bg-white rounded-[20px] shadow-[var(--ds-shadow-overlay)] overflow-hidden text-[var(--ds-text)]">
      
      <!-- Header -->
      <div class="flex items-center justify-between px-6 py-4 border-b border-[var(--ds-border)]">
        <div class="flex items-center gap-3.5">
          <div class="w-10 h-10 rounded-[12px] bg-[#EEF0FF] flex items-center justify-center text-[#4F46E5] shrink-0">
            <Server class="w-5 h-5 stroke-[1.75]" />
          </div>
          <div>
            <h3 class="font-display text-[17px] font-semibold text-[var(--ds-text)] tracking-tight leading-snug">
              Configuration du serveur &amp; port
            </h3>
            <p class="text-[12px] text-[var(--ds-text-secondary)]">
              Détection automatique et connexion réseau LAN
            </p>
          </div>
        </div>
        <button 
          type="button"
          @click="emit('update:modelValue', false)"
          class="w-9 h-9 rounded-[10px] flex items-center justify-center text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-[#F4F5FB] transition-colors cursor-pointer"
          aria-label="Fermer"
        >
          <X class="w-4 h-4 stroke-[1.75]" />
        </button>
      </div>

      <!-- Body Content (Single-screen 2-column grid, naturally matched height) -->
      <div class="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        
        <!-- LEFT COLUMN: Mode Switcher + Config + Auto-Detect -->
        <div class="md:col-span-7 flex flex-col gap-3">
          <div class="space-y-3">
            <!-- Segmented Mode Selector -->
          <div class="space-y-1.5">
            <label class="text-[12px] font-medium text-[var(--ds-text-secondary)] block">Mode d'accès serveur</label>
            <div class="grid grid-cols-3 gap-1.5 p-1 rounded-[12px] bg-[#F4F5FB] border border-[var(--ds-border)]">
              <button
                type="button"
                @click="handleModeSelect('localhost')"
                :class="[
                  'h-9 px-2.5 rounded-[9px] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  selectedMode === 'localhost' ? 'bg-white text-[#4F46E5] shadow-xs font-semibold' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                ]"
              >
                <Laptop class="w-3.5 h-3.5 shrink-0" />
                <span class="truncate">Localhost</span>
              </button>
              <button
                type="button"
                @click="handleModeSelect('lan')"
                :class="[
                  'h-9 px-2.5 rounded-[9px] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  selectedMode === 'lan' ? 'bg-white text-[#059669] shadow-xs font-semibold' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                ]"
              >
                <Wifi class="w-3.5 h-3.5 shrink-0" />
                <span class="truncate">Réseau LAN</span>
              </button>
              <button
                type="button"
                @click="handleModeSelect('custom')"
                :class="[
                  'h-9 px-2.5 rounded-[9px] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  selectedMode === 'custom' ? 'bg-white text-[#4F46E5] shadow-xs font-semibold' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                ]"
              >
                <Globe class="w-3.5 h-3.5 shrink-0" />
                <span class="truncate">Cloud / URL</span>
              </button>
            </div>
          </div>

          <!-- Active Mode Configuration Panel -->
          <div class="p-4 rounded-[16px] bg-[#F4F5FB] border border-[var(--ds-border)] space-y-3">
            <!-- Localhost Panel -->
            <template v-if="selectedMode === 'localhost'">
              <div class="grid grid-cols-3 gap-2.5">
                <div class="col-span-2 space-y-1">
                  <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Adresse locale</label>
                  <div class="h-10 px-3 rounded-[10px] bg-white border border-[var(--ds-border)] flex items-center justify-between gap-2">
                    <code class="text-[12px] font-mono ds-num font-semibold text-[var(--ds-text)] truncate">http://localhost:{{ lanPort }}</code>
                    <span class="px-2 py-0.5 rounded-full bg-[#EEF0FF] text-[#4F46E5] text-[11px] font-medium shrink-0">Local</span>
                  </div>
                </div>
                <div class="col-span-1 space-y-1">
                  <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Port</label>
                  <input
                    type="number"
                    v-model.number="lanPort"
                    @input="debouncedTestConnection"
                    placeholder="3000"
                    class="w-full h-10 px-3 rounded-[10px] bg-white border border-[var(--ds-border)] text-[12px] font-mono ds-num text-[var(--ds-text)] outline-none focus:border-[var(--ds-primary)] focus:ring-2 focus:ring-[#4F46E5]/15 transition-colors"
                  />
                </div>
              </div>
            </template>

            <!-- LAN Panel -->
            <template v-else-if="selectedMode === 'lan'">
              <div class="grid grid-cols-3 gap-2.5">
                <div class="col-span-2 space-y-1">
                  <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Adresse IP du serveur</label>
                  <div class="flex items-center gap-1.5">
                    <span class="text-[12px] font-mono text-[var(--ds-text-secondary)]">http://</span>
                    <input
                      type="text"
                      v-model="lanHost"
                      @input="debouncedTestConnection"
                      :placeholder="PRIMARY_LAN_IP"
                      class="flex-1 min-w-0 h-10 px-3 rounded-[10px] bg-white border border-[var(--ds-border)] text-[12px] font-mono ds-num text-[var(--ds-text)] outline-none focus:border-[var(--ds-primary)] focus:ring-2 focus:ring-[#4F46E5]/15 transition-colors"
                    />
                  </div>
                </div>
                <div class="col-span-1 space-y-1">
                  <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Port</label>
                  <input
                    type="number"
                    v-model.number="lanPort"
                    @input="debouncedTestConnection"
                    placeholder="3000"
                    class="w-full h-10 px-3 rounded-[10px] bg-white border border-[var(--ds-border)] text-[12px] font-mono ds-num text-[var(--ds-text)] outline-none focus:border-[var(--ds-primary)] focus:ring-2 focus:ring-[#4F46E5]/15 transition-colors"
                  />
                </div>
              </div>
            </template>

            <!-- Cloud / Custom Panel -->
            <template v-else>
              <div class="space-y-1">
                <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">URL du serveur distant</label>
                <input
                  type="text"
                  v-model="customUrl"
                  @input="debouncedTestConnection"
                  placeholder="https://votre-serveur.com ou http://192.168.1.X:3000"
                  class="w-full h-10 px-3 rounded-[10px] bg-white border border-[var(--ds-border)] text-[12px] font-mono text-[var(--ds-text)] outline-none focus:border-[var(--ds-primary)] focus:ring-2 focus:ring-[#4F46E5]/15 transition-colors"
                />
              </div>
            </template>
          </div>
          </div>

          <!-- Auto-detect CTA -->
          <button 
            type="button" 
            :disabled="autoDetecting"
            @click="handleAutoDetect"
            class="w-full h-10 flex items-center justify-center gap-2 px-4 rounded-[12px] ds-brand-gradient text-white font-semibold text-[12px] shadow-[var(--ds-shadow-primary)] transition-opacity disabled:opacity-60 cursor-pointer"
          >
            <Loader2 v-if="autoDetecting" class="w-4 h-4 animate-spin" />
            <Search v-else class="w-4 h-4 stroke-[1.75]" />
            <span>{{ autoDetecting ? 'Scan LAN en cours (3000, 3001, 4000...)...' : 'Détecter automatiquement le port & serveur LAN' }}</span>
          </button>
        </div>

        <!-- RIGHT COLUMN: Live Status + Wi-Fi Access -->
        <div class="md:col-span-5 flex flex-col gap-3">
          <!-- Connection Test Status Card -->
          <div class="p-3.5 rounded-[16px] bg-[#F4F5FB] border border-[var(--ds-border)] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[12px] font-medium text-[var(--ds-text-secondary)]">État de la connexion</span>
              <button 
                type="button" 
                @click="testConnection" 
                :disabled="testing"
                class="h-7 px-2.5 rounded-[8px] bg-white border border-[var(--ds-border)] text-[11px] font-medium text-[var(--ds-text)] hover:bg-[#ECEEF8] flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RotateCw :class="['w-3 h-3', testing ? 'animate-spin' : '']" />
                <span>Tester</span>
              </button>
            </div>

            <div class="flex items-start gap-2.5">
              <Loader2 v-if="testing" class="w-4 h-4 text-[#4F46E5] animate-spin shrink-0 mt-0.5" />
              <CheckCircle2 v-else-if="testResult?.ok" class="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
              <AlertCircle v-else class="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
              <div class="min-w-0">
                <p class="text-[13px] font-semibold leading-snug">
                  <span v-if="testing" class="text-[var(--ds-text)]">Test en cours...</span>
                  <span v-else-if="testResult?.ok" class="text-[#047857]">
                    Connecté ({{ testResult.latencyMs }} ms)
                    <span v-if="testResult.version" class="text-[var(--ds-text-secondary)] text-[11px] font-normal ml-1">v{{ testResult.version }}</span>
                  </span>
                  <span v-else class="text-[#E11D48]">{{ testResult?.error || 'Serveur injoignable' }}</span>
                </p>
                <p class="text-[11px] font-mono text-[var(--ds-text-secondary)] truncate mt-0.5">{{ activeTargetUrl }}</p>
              </div>
            </div>
          </div>

          <!-- LAN Sharing Card (when LAN mode is active) -->
          <div v-if="selectedMode === 'lan'" class="p-3.5 rounded-[16px] bg-[#EEF0FF]/60 border border-[#4F46E5]/15 space-y-2">
            <div>
              <p class="text-[12px] font-semibold text-[#14173C]">Accès autres appareils (Wi-Fi)</p>
              <p class="text-[11px] text-[var(--ds-text-secondary)] mt-0.5">
                Ouvrez sur un autre PC ou smartphone :
              </p>
            </div>
            <div class="flex items-center justify-between gap-2 p-2 rounded-[10px] bg-white border border-[var(--ds-border)] font-mono text-[11px] font-semibold text-[#14173C]">
              <span class="truncate">{{ clientShareUrl }}</span>
              <button 
                type="button" 
                @click="copyShareUrl" 
                class="flex items-center gap-1 px-2 py-1 rounded-[7px] bg-[#4F46E5] text-white text-[11px] font-medium hover:bg-[#4338CA] transition-colors cursor-pointer shrink-0"
              >
                <Check v-if="copied" class="w-3 h-3" />
                <Copy v-else class="w-3 h-3" />
                <span>{{ copied ? 'Copié' : 'Copier' }}</span>
              </button>
            </div>
          </div>

          <!-- Localhost Info Card -->
          <div v-else-if="selectedMode === 'localhost'" class="p-3.5 rounded-[16px] bg-[#EEF0FF]/60 border border-[#4F46E5]/15 space-y-1.5">
            <p class="text-[12px] font-semibold text-[#14173C] flex items-center gap-1.5">
              <Laptop class="w-3.5 h-3.5 text-[#4F46E5]" />
              Exécution locale (ce PC)
            </p>
            <p class="text-[11px] text-[var(--ds-text-secondary)] leading-relaxed">
              Le backend et l'application fonctionnent sur cette même machine. Aucun autre appareil du réseau ne se connecte via cette adresse.
            </p>
          </div>

          <!-- Cloud / Custom Info Card -->
          <div v-else class="p-3.5 rounded-[16px] bg-[#EEF0FF]/60 border border-[#4F46E5]/15 space-y-1.5">
            <p class="text-[12px] font-semibold text-[#14173C] flex items-center gap-1.5">
              <Globe class="w-3.5 h-3.5 text-[#4F46E5]" />
              Connexion distante / Cloud
            </p>
            <p class="text-[11px] text-[var(--ds-text-secondary)] leading-relaxed">
              Idéal pour un serveur hébergé en ligne (HTTPS) ou une IP distante personnalisée.
            </p>
          </div>
        </div>

        <!-- FULL-WIDTH BOTTOM BANNERS (Green auto-detect / Orange troubleshooting) -->
        <div v-if="autoDetectMessage || (!testResult?.ok && !testing)" class="md:col-span-12 space-y-2.5">
          <div v-if="autoDetectMessage" :class="[
            'p-3.5 rounded-[14px] text-[12px] font-medium flex items-center gap-2.5 border',
            autoDetectMessage.ok ? 'bg-[#ECFDF5] text-[#047857] border-emerald-200/80' : 'bg-[#FFFBEB] text-[#B45309] border-amber-200/80'
          ]">
            <CheckCircle2 v-if="autoDetectMessage.ok" class="w-4 h-4 text-[#059669] shrink-0" />
            <AlertCircle v-else class="w-4 h-4 text-[#D97706] shrink-0" />
            <span class="leading-snug">{{ autoDetectMessage.text }}</span>
          </div>

          <div v-if="!testResult?.ok && !testing" class="p-3.5 rounded-[14px] bg-[#FFFBEB] border border-amber-200/80 text-[#92400E] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p class="font-semibold text-[12px] flex items-center gap-1.5 shrink-0">
              <AlertCircle class="w-4 h-4 text-[#D97706] shrink-0" />
              Si le serveur ne répond pas :
            </p>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#B45309]">
              <span>• Utilisez <strong>Détecter automatiquement</strong></span>
              <span>• Cliquez sur <strong>Ouvrir Pare-Feu</strong> (Serveur Manager)</span>
              <span>• Vérifiez le même réseau Wi-Fi</span>
            </div>
          </div>
        </div>

      </div>

      <!-- Footer Actions -->
      <div class="flex items-center justify-between px-6 py-4 border-t border-[var(--ds-border)] bg-[#F4F5FB]/60">
        <button 
          type="button" 
          @click="handleReset" 
          class="text-[12px] font-medium text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] transition-colors cursor-pointer"
        >
          Réinitialiser par défaut
        </button>

        <div class="flex items-center gap-2.5">
          <button 
            type="button" 
            @click="emit('update:modelValue', false)" 
            class="h-10 px-4 rounded-[12px] bg-white border border-[var(--ds-border)] text-[13px] font-medium text-[var(--ds-text)] hover:bg-[#F4F5FB] transition-colors cursor-pointer"
          >
            Annuler
          </button>
          <button 
            type="button" 
            @click="handleApply" 
            class="h-10 px-5 rounded-[12px] ds-brand-gradient text-white text-[13px] font-semibold shadow-[var(--ds-shadow-primary)] transition-opacity cursor-pointer"
          >
            Appliquer et enregistrer
          </button>
        </div>
      </div>

    </div>
  </div>
</template>
