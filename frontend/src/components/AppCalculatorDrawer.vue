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
      class="!w-full sm:!w-[460px] !bg-[var(--ds-bg)] border-l border-[var(--ds-border)] shadow-[var(--ds-shadow-overlay)] flex flex-col"
    >
    <!-- Drawer Header -->
    <template #header>
      <div class="flex items-center justify-between w-full pr-2">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
            <Calculator class="w-5 h-5 stroke-[1.75]" />
          </div>
          <div>
            <h3 class="text-[18px] font-semibold text-[var(--ds-text)]">
              Calculatrice
            </h3>
            <p class="text-[12px] text-[var(--ds-text-secondary)]">
              Calcul rapide de location
            </p>
          </div>
        </div>
      </div>
    </template>

    <!-- Main Container -->
    <div class="flex flex-col h-full overflow-hidden space-y-4">
      <!-- CALCULATRICE -->
      <div class="flex-1 flex flex-col space-y-4 overflow-y-auto">
        
        <!-- Digital Display Screen -->
        <div class="p-5 rounded-[20px] bg-[#12132B] text-white shadow-[var(--ds-shadow-card)] flex flex-col justify-between shrink-0 min-h-[128px]">
          <!-- Formula / Expression line -->
          <div class="flex items-center justify-between text-[#B4B7D6] font-mono text-[12px] min-h-[20px]">
            <span>{{ formulaHistory }}</span>
            <button
              v-if="currentInput !== '0'"
              @click="copyCalcResult"
              class="flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-white/10 hover:bg-white/20 text-white text-[11px] font-sans font-medium transition-colors cursor-pointer"
              title="Copier le résultat"
            >
              <component :is="copiedCalc ? Check : Copy" class="w-3.5 h-3.5 text-[#34D399]" />
              <span>{{ copiedCalc ? 'Copié' : 'Copier' }}</span>
            </button>
          </div>

          <!-- Main Value -->
          <div class="text-right mt-2">
            <span class="text-4xl font-bold tracking-tight ds-num text-white select-all break-all font-['Plus_Jakarta_Sans',sans-serif]">
              {{ currentInput }}
            </span>
            <span class="text-[13px] font-medium text-[#B4B7D6] ml-2">TND</span>
          </div>
        </div>

        <!-- Rental Quick Operations Bar -->
        <div class="space-y-1.5 shrink-0">
          <p class="text-[12px] font-medium text-[var(--ds-text-secondary)] px-1 flex items-center gap-1.5">
            <Sparkles class="w-3.5 h-3.5 text-[var(--ds-primary)]" /> Raccourcis location
          </p>
          <div class="grid grid-cols-4 gap-2">
            <button
              type="button"
              @click="applyTax19"
              class="py-2 px-1 rounded-[12px] bg-[#EEF0FF] hover:bg-[#E0E7FF] text-[#4F46E5] font-medium text-[12px] transition-colors text-center cursor-pointer"
            >
              + TVA 19%
            </button>
            <button
              type="button"
              @click="applyDiscount10"
              class="py-2 px-1 rounded-[12px] bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] font-medium text-[12px] transition-colors text-center cursor-pointer"
            >
              − 10%
            </button>
            <button
              type="button"
              @click="multiplyDays(3)"
              class="py-2 px-1 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] border border-[var(--ds-border)] font-medium text-[12px] transition-colors text-center cursor-pointer"
            >
              × 3 jours
            </button>
            <button
              type="button"
              @click="multiplyDays(7)"
              class="py-2 px-1 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] border border-[var(--ds-border)] font-medium text-[12px] transition-colors text-center cursor-pointer"
            >
              × 7 jours
            </button>
          </div>
        </div>

        <!-- Keypad Grid -->
        <div class="grid grid-cols-4 gap-2.5 flex-1">
          <!-- Row 1 -->
          <button type="button" @click="clearCalc" class="h-12 rounded-[12px] bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#E11D48] font-semibold text-[15px] transition-colors cursor-pointer">
            C
          </button>
          <button type="button" @click="backspace" class="h-12 rounded-[12px] bg-[#E8EAF2] hover:bg-[#DCE0EC] text-[var(--ds-text)] font-medium text-[15px] transition-colors flex items-center justify-center cursor-pointer">
            <Delete class="w-5 h-5 stroke-[1.5]" />
          </button>
          <button type="button" @click="applyPercent" class="h-12 rounded-[12px] bg-[#E8EAF2] hover:bg-[#DCE0EC] text-[var(--ds-text)] font-semibold text-[15px] transition-colors cursor-pointer">
            %
          </button>
          <button type="button" @click="setOperation('÷')" :class="['h-12 rounded-[12px] font-semibold text-lg transition-colors cursor-pointer', operation === '÷' ? 'ds-brand-gradient text-white' : 'bg-[#EEF0FF] hover:bg-[#E0E7FF] text-[#4F46E5]']">
            ÷
          </button>

          <!-- Row 2 -->
          <button type="button" @click="appendDigit('7')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">7</button>
          <button type="button" @click="appendDigit('8')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">8</button>
          <button type="button" @click="appendDigit('9')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">9</button>
          <button type="button" @click="setOperation('×')" :class="['h-12 rounded-[12px] font-semibold text-lg transition-colors cursor-pointer', operation === '×' ? 'ds-brand-gradient text-white' : 'bg-[#EEF0FF] hover:bg-[#E0E7FF] text-[#4F46E5]']">
            ×
          </button>

          <!-- Row 3 -->
          <button type="button" @click="appendDigit('4')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">4</button>
          <button type="button" @click="appendDigit('5')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">5</button>
          <button type="button" @click="appendDigit('6')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">6</button>
          <button type="button" @click="setOperation('−')" :class="['h-12 rounded-[12px] font-semibold text-lg transition-colors cursor-pointer', operation === '−' ? 'ds-brand-gradient text-white' : 'bg-[#EEF0FF] hover:bg-[#E0E7FF] text-[#4F46E5]']">
            −
          </button>

          <!-- Row 4 -->
          <button type="button" @click="appendDigit('1')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">1</button>
          <button type="button" @click="appendDigit('2')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">2</button>
          <button type="button" @click="appendDigit('3')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">3</button>
          <button type="button" @click="setOperation('+')" :class="['h-12 rounded-[12px] font-semibold text-lg transition-colors cursor-pointer', operation === '+' ? 'ds-brand-gradient text-white' : 'bg-[#EEF0FF] hover:bg-[#E0E7FF] text-[#4F46E5]']">
            +
          </button>

          <!-- Row 5 -->
          <button type="button" @click="toggleSign" class="h-12 rounded-[12px] bg-[#E8EAF2] hover:bg-[#DCE0EC] text-[var(--ds-text)] font-semibold text-base transition-colors cursor-pointer">±</button>
          <button type="button" @click="appendDigit('0')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer ds-num">0</button>
          <button type="button" @click="appendDigit('.')" class="h-12 rounded-[12px] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] text-[var(--ds-text)] font-semibold text-lg shadow-xs transition-colors cursor-pointer">.</button>
          <button type="button" @click="calculate" class="h-12 rounded-[12px] ds-brand-gradient text-white font-semibold text-xl shadow-[var(--ds-shadow-primary)] hover:opacity-95 transition-opacity cursor-pointer">
            =
          </button>
        </div>
      </div>
    </div>
  </Drawer>
  </div>
</template>
