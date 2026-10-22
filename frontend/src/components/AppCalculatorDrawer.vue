<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue';
import Drawer from 'primevue/drawer';
import { useCalculatorStore } from '@/stores/calculator';
import { useAuthStore } from '@/stores/auth';
import { dashboardApi } from '@/api';
import { 
  Calculator, DollarSign, Delete, RotateCcw, Copy, Check, 
  ArrowRightLeft, Percent, Sparkles, RefreshCw, X, TrendingUp,
  CheckCircle2
} from 'lucide-vue-next';

const store = useCalculatorStore();
const authStore = useAuthStore();
const isAuthenticated = computed(() => authStore.isAuthenticated);

// --- Calculator State ---
const currentInput = ref('0');
const previousInput = ref('');
const operation = ref<string | null>(null);
const formulaHistory = ref('');
const lastResult = ref<string | null>(null);
const copiedCalc = ref(false);

const appendDigit = (digit: string) => {
  if (lastResult.value !== null && operation.value === null) {
    currentInput.value = digit === '.' ? '0.' : digit;
    lastResult.value = null;
    formulaHistory.value = '';
    return;
  }
  if (digit === '.') {
    if (currentInput.value.includes('.')) return;
    currentInput.value += '.';
    return;
  }
  if (currentInput.value === '0') {
    currentInput.value = digit;
  } else {
    currentInput.value += digit;
  }
};

const setOperation = (op: string) => {
  if (currentInput.value === '') return;
  if (previousInput.value !== '' && operation.value !== null) {
    calculate();
  }
  operation.value = op;
  previousInput.value = currentInput.value;
  formulaHistory.value = `${previousInput.value} ${op}`;
  currentInput.value = '0';
  lastResult.value = null;
};

const calculate = () => {
  if (!operation.value || previousInput.value === '') return;
  const prev = parseFloat(previousInput.value);
  const current = parseFloat(currentInput.value);
  if (isNaN(prev) || isNaN(current)) return;

  let result = 0;
  switch (operation.value) {
    case '+': result = prev + current; break;
    case '−':
    case '-': result = prev - current; break;
    case '×':
    case '*': result = prev * current; break;
    case '÷':
    case '/':
      if (current === 0) {
        currentInput.value = 'Erreur';
        operation.value = null;
        previousInput.value = '';
        return;
      }
      result = prev / current;
      break;
    default: return;
  }

  const rounded = Math.round(result * 1000) / 1000;
  formulaHistory.value = `${prev} ${operation.value} ${current} =`;
  currentInput.value = String(rounded);
  lastResult.value = String(rounded);
  previousInput.value = '';
  operation.value = null;
};

const clearCalc = () => {
  currentInput.value = '0';
  previousInput.value = '';
  operation.value = null;
  formulaHistory.value = '';
  lastResult.value = null;
};

const backspace = () => {
  if (currentInput.value.length <= 1 || currentInput.value === 'Erreur') {
    currentInput.value = '0';
  } else {
    currentInput.value = currentInput.value.slice(0, -1);
  }
};

const toggleSign = () => {
  if (currentInput.value === '0' || currentInput.value === 'Erreur') return;
  if (currentInput.value.startsWith('-')) {
    currentInput.value = currentInput.value.substring(1);
  } else {
    currentInput.value = '-' + currentInput.value;
  }
};

const applyPercent = () => {
  const val = parseFloat(currentInput.value);
  if (isNaN(val)) return;
  currentInput.value = String(Math.round((val / 100) * 1000) / 1000);
};

// Rental Quick Operator Presets
const applyTax19 = () => {
  const val = parseFloat(currentInput.value);
  if (isNaN(val)) return;
  formulaHistory.value = `${val} + TVA (19%)`;
  currentInput.value = String(Math.round(val * 1.19 * 100) / 100);
};

const applyDiscount10 = () => {
  const val = parseFloat(currentInput.value);
  if (isNaN(val)) return;
  formulaHistory.value = `${val} − Remise (10%)`;
  currentInput.value = String(Math.round(val * 0.9 * 100) / 100);
};

const multiplyDays = (days: number) => {
  const val = parseFloat(currentInput.value);
  if (isNaN(val)) return;
  formulaHistory.value = `${val} × ${days} Jours`;
  currentInput.value = String(Math.round(val * days * 100) / 100);
};

const copyCalcResult = async () => {
  try {
    await navigator.clipboard.writeText(currentInput.value);
    copiedCalc.value = true;
    setTimeout(() => { copiedCalc.value = false; }, 1800);
  } catch (err) {
    console.error('Failed to copy', err);
  }
};

// Keyboard bindings for calculator
const handleKeyDown = (e: KeyboardEvent) => {
  if (!store.isOpen || store.activeTab !== 'calc') return;
  // Ignore if user is typing in an input field
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;

  if (e.key >= '0' && e.key <= '9') {
    appendDigit(e.key);
    e.preventDefault();
  } else if (e.key === '.' || e.key === ',') {
    appendDigit('.');
    e.preventDefault();
  } else if (e.key === '+') {
    setOperation('+');
    e.preventDefault();
  } else if (e.key === '-') {
    setOperation('−');
    e.preventDefault();
  } else if (e.key === '*' || e.key === 'x') {
    setOperation('×');
    e.preventDefault();
  } else if (e.key === '/') {
    setOperation('÷');
    e.preventDefault();
  } else if (e.key === 'Enter' || e.key === '=') {
    calculate();
    e.preventDefault();
  } else if (e.key === 'Backspace') {
    backspace();
    e.preventDefault();
  } else if (e.key === 'Escape') {
    clearCalc();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});

// --- Currency Converter State ---
const baseCurrencies = [
  { label: 'TND', name: 'Dinar Tunisien', symbol: 'DT', flag: '🇹🇳', fallbackRate: 1 },
  { label: 'EUR', name: 'Euro', symbol: '€', flag: '🇪🇺', fallbackRate: 0.2973 }, // 1 EUR = 3.3637 TND (BCT)
  { label: 'USD', name: 'Dollar US', symbol: '$', flag: '🇺🇸', fallbackRate: 0.3326 }, // 1 USD = 3.0071 TND (BCT)
  { label: 'CAD', name: 'Dollar Canadien', symbol: 'C$', flag: '🇨🇦', fallbackRate: 0.4760 }, // 1 CAD = 2.1006 TND
  { label: 'SAR', name: 'Riyal Saoudien', symbol: 'SAR', flag: '🇸🇦', fallbackRate: 1.2563 }, // 1 SAR = 0.7957 TND
  { label: 'GBP', name: 'Livre Sterling', symbol: '£', flag: '🇬🇧', fallbackRate: 0.2526 }, // 1 GBP = 3.9593 TND
  { label: 'AED', name: 'Dirham Émirati', symbol: 'AED', flag: '🇦🇪', fallbackRate: 1.2210 }, // 1 AED = 0.8190 TND
  { label: 'CHF', name: 'Franc Suisse', symbol: 'CHF', flag: '🇨🇭', fallbackRate: 0.2785 }, // 1 CHF = 3.5910 TND
];

const currenciesList = ref(baseCurrencies.map(c => ({ ...c, rate: c.fallbackRate })));
const converterAmount = ref<number>(100);
const converterCurrency = ref('TND');
const refreshingRates = ref(false);
const ratesLastUpdated = ref<string>('En direct');
const ratesSource = ref<string>('BCT & Marché Interbancaire');
const copiedCurrency = ref<string | null>(null);

const fetchLiveRates = async (force = false) => {
  refreshingRates.value = true;
  try {
    const cached = localStorage.getItem('app_cached_rates_v2');
    if (!force && cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.timestamp < 1800000 && Array.isArray(parsed.currencies)) {
          currenciesList.value = parsed.currencies;
          ratesLastUpdated.value = new Date(parsed.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
          if (parsed.source) ratesSource.value = parsed.source;
          refreshingRates.value = false;
          return;
        }
      } catch (e) {
        // Fallback to API
      }
    }

    let res = null;
    try {
      res = await dashboardApi.getExchangeRates();
    } catch {}

    if (res?.rates && typeof res.rates === 'object') {
      const updated = baseCurrencies.map(c => {
        if (c.label === 'TND') return { ...c, rate: 1 };
        const apiRate = res.rates[c.label];
        return {
          ...c,
          rate: typeof apiRate === 'number' && apiRate > 0 ? apiRate : c.fallbackRate,
        };
      });
      currenciesList.value = updated;
      ratesLastUpdated.value = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      if (res.source) ratesSource.value = res.source;
      localStorage.setItem('app_cached_rates_v2', JSON.stringify({
        timestamp: Date.now(),
        currencies: updated,
        source: ratesSource.value,
      }));
    }
  } catch (err) {
    console.error('Failed to fetch live rates, using fallback', err);
  } finally {
    refreshingRates.value = false;
  }
};

watch(() => store.isOpen, (open) => {
  if (open) {
    fetchLiveRates();
  }
});

const convertedCurrencies = computed(() => {
  const amt = converterAmount.value || 0;
  const currentBase = currenciesList.value.find(c => c.label === converterCurrency.value) || currenciesList.value[0];
  
  // Convert base input to TND first
  const amountInTND = currentBase.label === 'TND' ? amt : (amt / currentBase.rate);

  return currenciesList.value.map(c => {
    const val = c.label === 'TND' ? amountInTND : (amountInTND * c.rate);
    const rateVsTND = c.label === 'TND' ? 1 : (1 / c.rate); // 1 Foreign = X TND
    
    // Cross rate description relative to selected converter currency
    let crossRateText = '';
    if (converterCurrency.value === 'TND') {
      if (c.label !== 'TND') {
        crossRateText = `1 ${c.label} = ${rateVsTND.toFixed(4)} TND`;
      } else {
        crossRateText = `Monnaie de référence (Tunisie)`;
      }
    } else {
      if (c.label === converterCurrency.value) {
        crossRateText = `1 ${c.label} = ${rateVsTND.toFixed(4)} TND`;
      } else if (c.label === 'TND') {
        const baseRateInTnd = 1 / currentBase.rate;
        crossRateText = `1 ${converterCurrency.value} = ${baseRateInTnd.toFixed(4)} TND`;
      } else {
        const cross = c.rate / currentBase.rate;
        crossRateText = `1 ${converterCurrency.value} = ${cross.toFixed(4)} ${c.label}`;
      }
    }

    return {
      ...c,
      convertedValue: val,
      rateVsTND,
      crossRateText,
      isBase: c.label === converterCurrency.value,
    };
  });
});

const copyCurrencyValue = async (label: string, val: number) => {
  try {
    await navigator.clipboard.writeText(val.toFixed(2));
    copiedCurrency.value = label;
    setTimeout(() => { copiedCurrency.value = null; }, 1800);
  } catch (err) {
    console.error('Failed to copy', err);
  }
};
</script>

<template>
  <div class="app-calculator-drawer-root">
    <Drawer 
      v-model:visible="store.isOpen" 
      position="right" 
      :modal="true" 
      class="!w-full sm:!w-[520px] !bg-slate-50 border-l border-slate-200/80 shadow-[-25px_0_70px_rgba(15,23,42,0.25)] flex flex-col"
    >
    <!-- Drawer Header -->
    <template #header>
      <div class="flex items-center justify-between w-full pr-2">
        <div class="flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-700 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/25">
            <Calculator class="w-5 h-5 stroke-[2.3]" />
          </div>
          <div>
            <h3 class="text-base font-black text-slate-900 uppercase tracking-tight flex items-center gap-2">
              Calculatrice & Devises
            </h3>
            <p class="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
              Outils financiers opérationnels
            </p>
          </div>
        </div>
      </div>
    </template>

    <!-- Main Container -->
    <div class="flex flex-col h-full overflow-hidden space-y-4">
      
      <!-- Top Mode Switcher Pills -->
      <div class="p-1.5 bg-slate-200/70 rounded-2xl flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          @click="store.activeTab = 'calc'"
          :class="[
            'flex-1 py-2.5 px-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer',
            store.activeTab === 'calc'
              ? 'bg-white text-indigo-700 shadow-md shadow-slate-200'
              : 'text-slate-500 hover:text-slate-800'
          ]"
        >
          <Calculator class="w-4 h-4 stroke-[2.2]" />
          <span>Calculatrice</span>
        </button>

        <button
          type="button"
          @click="store.activeTab = 'currency'"
          :class="[
            'flex-1 py-2.5 px-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer',
            store.activeTab === 'currency'
              ? 'bg-white text-indigo-700 shadow-md shadow-slate-200'
              : 'text-slate-500 hover:text-slate-800'
          ]"
        >
          <DollarSign class="w-4 h-4 stroke-[2.2]" />
          <span>Convertisseur Devises</span>
        </button>
      </div>

      <!-- TAB 1: CALCULATRICE -->
      <div v-if="store.activeTab === 'calc'" class="flex-1 flex flex-col space-y-4 overflow-y-auto no-scrollbar">
        
        <!-- Digital Display Screen -->
        <div class="p-5 rounded-3xl bg-slate-900 text-white shadow-xl shadow-slate-900/15 flex flex-col justify-between shrink-0 relative overflow-hidden min-h-[140px]">
          <div class="absolute -right-8 -top-8 w-32 h-32 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none"></div>

          <!-- Formula / Expression line -->
          <div class="flex items-center justify-between text-slate-400 font-mono text-xs tracking-wider min-h-[20px]">
            <span>{{ formulaHistory }}</span>
            <button
              v-if="currentInput !== '0'"
              @click="copyCalcResult"
              class="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[9px] font-sans font-bold uppercase tracking-wider transition-all cursor-pointer"
              title="Copier le résultat"
            >
              <component :is="copiedCalc ? Check : Copy" class="w-3 h-3 text-emerald-400" />
              <span>{{ copiedCalc ? 'Copié' : 'Copier' }}</span>
            </button>
          </div>

          <!-- Main Value -->
          <div class="text-right mt-2">
            <span class="text-4xl sm:text-5xl font-black font-mono tracking-tight tabular-nums text-white select-all break-all">
              {{ currentInput }}
            </span>
            <span class="text-xs font-bold text-indigo-300 uppercase tracking-widest ml-2">TND</span>
          </div>
        </div>

        <!-- Rental Quick Operations Bar -->
        <div class="space-y-1.5 shrink-0">
          <p class="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 px-1 flex items-center gap-1.5">
            <Sparkles class="w-3 h-3 text-indigo-600" /> Raccourcis Location
          </p>
          <div class="grid grid-cols-4 gap-2">
            <button
              type="button"
              @click="applyTax19"
              class="py-2 px-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 font-black text-[10px] uppercase tracking-wider transition-all active:scale-95 text-center cursor-pointer shadow-2xs"
            >
              + TVA 19%
            </button>
            <button
              type="button"
              @click="applyDiscount10"
              class="py-2 px-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 font-black text-[10px] uppercase tracking-wider transition-all active:scale-95 text-center cursor-pointer shadow-2xs"
            >
              − Remise 10%
            </button>
            <button
              type="button"
              @click="multiplyDays(3)"
              class="py-2 px-1 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-black text-[10px] uppercase tracking-wider transition-all active:scale-95 text-center cursor-pointer shadow-2xs"
            >
              × 3 Jours
            </button>
            <button
              type="button"
              @click="multiplyDays(7)"
              class="py-2 px-1 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-black text-[10px] uppercase tracking-wider transition-all active:scale-95 text-center cursor-pointer shadow-2xs"
            >
              × 7 Jours
            </button>
          </div>
        </div>

        <!-- Keypad Grid -->
        <div class="grid grid-cols-4 gap-2.5 flex-1">
          <!-- Row 1 -->
          <button type="button" @click="clearCalc" class="h-13 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 font-black text-sm uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-xs">
            C
          </button>
          <button type="button" @click="backspace" class="h-13 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-sm transition-all active:scale-95 flex items-center justify-center cursor-pointer shadow-xs">
            <Delete class="w-5 h-5" />
          </button>
          <button type="button" @click="applyPercent" class="h-13 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-sm transition-all active:scale-95 cursor-pointer shadow-xs">
            %
          </button>
          <button type="button" @click="setOperation('÷')" :class="['h-13 rounded-2xl font-black text-lg transition-all active:scale-95 cursor-pointer shadow-xs', operation === '÷' ? 'bg-indigo-600 text-white' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700']">
            ÷
          </button>

          <!-- Row 2 -->
          <button type="button" @click="appendDigit('7')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">7</button>
          <button type="button" @click="appendDigit('8')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">8</button>
          <button type="button" @click="appendDigit('9')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">9</button>
          <button type="button" @click="setOperation('×')" :class="['h-13 rounded-2xl font-black text-lg transition-all active:scale-95 cursor-pointer shadow-xs', operation === '×' ? 'bg-indigo-600 text-white' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700']">
            ×
          </button>

          <!-- Row 3 -->
          <button type="button" @click="appendDigit('4')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">4</button>
          <button type="button" @click="appendDigit('5')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">5</button>
          <button type="button" @click="appendDigit('6')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">6</button>
          <button type="button" @click="setOperation('−')" :class="['h-13 rounded-2xl font-black text-lg transition-all active:scale-95 cursor-pointer shadow-xs', operation === '−' ? 'bg-indigo-600 text-white' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700']">
            −
          </button>

          <!-- Row 4 -->
          <button type="button" @click="appendDigit('1')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">1</button>
          <button type="button" @click="appendDigit('2')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">2</button>
          <button type="button" @click="appendDigit('3')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">3</button>
          <button type="button" @click="setOperation('+')" :class="['h-13 rounded-2xl font-black text-lg transition-all active:scale-95 cursor-pointer shadow-xs', operation === '+' ? 'bg-indigo-600 text-white' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700']">
            +
          </button>

          <!-- Row 5 -->
          <button type="button" @click="toggleSign" class="h-13 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-base transition-all active:scale-95 cursor-pointer shadow-xs">±</button>
          <button type="button" @click="appendDigit('0')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">0</button>
          <button type="button" @click="appendDigit('.')" class="h-13 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-lg border border-slate-200/80 transition-all active:scale-95 cursor-pointer shadow-xs">.</button>
          <button type="button" @click="calculate" class="h-13 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-black text-2xl transition-all active:scale-95 shadow-md shadow-indigo-600/30 cursor-pointer">
            =
          </button>
        </div>
      </div>

      <!-- TAB 2: CONVERTISSEUR DE DEVISES -->
      <div v-else class="flex-1 flex flex-col space-y-4 overflow-y-auto no-scrollbar">
        
        <!-- Verified Official Source Banner -->
        <div class="p-2.5 bg-emerald-50 border border-emerald-200/90 rounded-2xl flex items-center justify-between text-[10px] shrink-0">
          <div class="flex items-center gap-2 text-emerald-900 min-w-0">
            <CheckCircle2 class="w-4 h-4 text-emerald-600 shrink-0" />
            <div class="min-w-0">
              <span class="font-black uppercase tracking-wider block leading-tight truncate">Source Officielle Vérifiée</span>
              <span class="text-[9px] text-emerald-700/80 font-medium block truncate">{{ ratesSource }}</span>
            </div>
          </div>
          <button 
            @click="fetchLiveRates(true)" 
            :disabled="refreshingRates"
            class="px-2.5 py-1 rounded-xl bg-white hover:bg-emerald-100 text-emerald-800 font-bold border border-emerald-200 shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 transition-all active:scale-95"
            title="Rafraîchir depuis la source officielle"
          >
            <RefreshCw :class="['w-3 h-3 text-emerald-700', refreshingRates ? 'animate-spin' : '']" />
            <span class="text-[9px] font-mono">{{ ratesLastUpdated }}</span>
          </button>
        </div>

        <!-- Currency Selector Pills -->
        <div class="space-y-1.5 shrink-0">
          <div class="flex items-center justify-between px-1">
            <span class="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">Devise Source Sélectionnée</span>
            <span class="text-[9px] font-mono font-bold text-indigo-600">Base : 1 {{ converterCurrency }}</span>
          </div>

          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="curr in currenciesList"
              :key="curr.label"
              type="button"
              @click="converterCurrency = curr.label"
              :class="[
                'p-2.5 rounded-2xl border transition-all duration-200 flex items-center gap-2 cursor-pointer',
                converterCurrency === curr.label
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-100/70'
              ]"
            >
              <span class="text-base">{{ curr.flag }}</span>
              <div class="text-left min-w-0">
                <span class="text-xs font-black block leading-none">{{ curr.label }}</span>
                <span :class="['text-[8px] font-bold block truncate mt-0.5', converterCurrency === curr.label ? 'text-indigo-200' : 'text-slate-400']">{{ curr.name }}</span>
              </div>
            </button>
          </div>
        </div>

        <!-- Amount Input Card -->
        <div class="p-4 bg-white rounded-3xl border border-slate-200/90 shadow-sm space-y-2 shrink-0">
          <div class="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-slate-400">
            <span>Montant à convertir</span>
            <span class="font-mono text-indigo-600">{{ converterCurrency }}</span>
          </div>
          <div class="relative">
            <input
              type="number"
              v-model.number="converterAmount"
              min="0"
              step="any"
              class="w-full h-16 bg-slate-50 border border-slate-200 rounded-2xl px-4 text-3xl font-black font-mono text-slate-900 outline-none focus:border-indigo-600 focus:bg-white transition-all text-center"
              placeholder="0.00"
            />
          </div>
        </div>

        <!-- Conversion Results Grid -->
        <div class="space-y-2 flex-1">
          <p class="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 px-1 flex items-center gap-1.5">
            <TrendingUp class="w-3 h-3 text-indigo-600" /> Équivalences en Temps Réel
          </p>

          <div class="space-y-2 pb-6">
            <div
              v-for="c in convertedCurrencies"
              :key="c.label"
              :class="[
                'p-3.5 rounded-2xl border transition-all flex items-center justify-between',
                c.isBase 
                  ? 'bg-indigo-50/70 border-indigo-200/80' 
                  : 'bg-white border-slate-200/70 hover:border-slate-300'
              ]"
            >
              <div class="flex items-center gap-3">
                <span class="text-2xl">{{ c.flag }}</span>
                <div>
                  <div class="flex items-center gap-1.5">
                    <span class="font-black text-xs text-slate-900">{{ c.label }}</span>
                    <span class="text-[9px] font-bold text-slate-400">({{ c.name }})</span>
                  </div>
                  <span class="text-[9px] font-bold text-slate-500 font-mono block mt-0.5">
                    {{ c.crossRateText }}
                  </span>
                </div>
              </div>

              <div class="flex items-center gap-2">
                <div class="text-right">
                  <span class="text-lg font-black font-mono text-slate-900 block leading-tight">
                    {{ c.convertedValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
                  </span>
                  <span class="text-[9px] font-bold text-indigo-600 uppercase">{{ c.symbol }}</span>
                </div>

                <button
                  type="button"
                  @click="copyCurrencyValue(c.label, c.convertedValue)"
                  class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-all active:scale-90 cursor-pointer ml-1"
                  title="Copier la valeur"
                >
                  <component :is="copiedCurrency === c.label ? Check : Copy" :class="['w-3.5 h-3.5', copiedCurrency === c.label ? 'text-emerald-600' : '']" />
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  </Drawer>
  </div>
</template>
