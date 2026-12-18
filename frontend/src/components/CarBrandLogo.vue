<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  brand?: string
  logoUrl?: string
  nameOnly?: boolean
  colorClass?: string
}>()

const normalized = computed(() => (props.brand || '').trim().toLowerCase())

const brandKey = computed(() => {
  const b = normalized.value
  if (b.includes('renault')) return 'renault'
  if (b.includes('peugeot')) return 'peugeot'
  if (b.includes('dacia')) return 'dacia'
  if (b.includes('volkswagen') || b === 'vw') return 'vw'
  if (b.includes('toyota')) return 'toyota'
  if (b.includes('hyundai')) return 'hyundai'
  if (b.includes('kia')) return 'kia'
  if (b.includes('citroen') || b.includes('citroën')) return 'citroen'
  if (b.includes('fiat')) return 'fiat'
  if (b.includes('mercedes')) return 'mercedes'
  if (b.includes('bmw')) return 'bmw'
  if (b.includes('audi')) return 'audi'
  if (b.includes('ford')) return 'ford'
  if (b.includes('opel')) return 'opel'
  if (b.includes('nissan')) return 'nissan'
  if (b.includes('suzuki')) return 'suzuki'
  if (b.includes('seat')) return 'seat'
  if (b.includes('skoda') || b.includes('škoda')) return 'skoda'
  if (b.includes('mg')) return 'mg'
  if (b.includes('chery')) return 'chery'
  if (b.includes('byd')) return 'byd'
  if (b.includes('geely')) return 'geely'
  if (b.includes('haval')) return 'haval'
  if (b.includes('mahindra')) return 'mahindra'
  if (b.includes('isuzu')) return 'isuzu'
  if (b.includes('mitsubishi')) return 'mitsubishi'
  if (b.includes('chevrolet') || b.includes('chevy')) return 'chevrolet'
  return 'generic'
})

const initials = computed(() => {
  const raw = (props.brand || 'CAR').trim().toUpperCase()
  const parts = raw.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return parts[0][0] + parts[1][0]
  return raw.slice(0, 2)
})
</script>

<template>
  <div :class="['flex flex-col items-center justify-center select-none', colorClass || 'text-current']">
    <!-- Name only mode -->
    <div v-if="nameOnly" class="px-3 py-1.5 rounded-xl border border-current/25 bg-current/5">
      <span class="text-sm font-black uppercase tracking-[0.2em]">
        {{ brand || 'Véhicule' }}
      </span>
    </div>

    <!-- Real Cloudinary Brand Logo when uploaded -->
    <img
      v-else-if="logoUrl"
      :src="logoUrl"
      :alt="brand || 'Logo marque'"
      class="w-16 h-14 object-contain drop-shadow-md"
    />

    <!-- Renault Diamond -->
    <svg v-else-if="brandKey === 'renault'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round">
      <polygon points="32,6 54,32 32,58 10,32" />
      <polygon points="32,16 44,32 32,48 20,32" stroke-width="2.5" />
    </svg>

    <!-- Volkswagen -->
    <svg v-else-if="brandKey === 'vw'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="32" cy="32" r="24" />
      <polyline points="19,17 28,36 32,27 36,36 45,17" />
      <polyline points="17,25 27,47 32,37 37,47 47,25" />
    </svg>

    <!-- Citroen Chevrons -->
    <svg v-else-if="brandKey === 'citroen'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="14,34 32,16 50,34" />
      <polyline points="14,48 32,30 50,48" />
    </svg>

    <!-- Toyota -->
    <svg v-else-if="brandKey === 'toyota'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="2.8">
      <ellipse cx="32" cy="32" rx="25" ry="17" />
      <ellipse cx="32" cy="26" rx="15" ry="9" />
      <ellipse cx="32" cy="32" rx="7" ry="16" />
    </svg>

    <!-- Hyundai -->
    <svg v-else-if="brandKey === 'hyundai'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round">
      <ellipse cx="32" cy="32" rx="25" ry="15" />
      <path d="M20,41 L27,23 M44,23 L37,41 M23,33 C29,29 35,35 41,31" />
    </svg>

    <!-- Dacia DC Link -->
    <svg v-else-if="brandKey === 'dacia'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="10,22 26,22 32,32 26,42 10,42" />
      <polyline points="54,22 38,22 32,32 38,42 54,42" />
    </svg>

    <!-- Kia -->
    <svg v-else-if="brandKey === 'kia'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="32" cy="32" rx="25" ry="14" stroke-width="2.5" />
      <path d="M16,25 L16,39 M16,32 L24,25 M19,30 L25,39 M31,25 L31,39 M37,39 L43,25 L49,39" stroke-width="2.8" />
    </svg>

    <!-- Peugeot Shield / Emblem -->
    <svg v-else-if="brandKey === 'peugeot'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">
      <path d="M14,12 H50 V34 C50,46 32,56 32,56 C32,56 14,46 14,34 Z" />
      <path d="M25,22 L32,17 L39,22 L37,35 L32,42 L27,35 Z" stroke-width="2.4" />
    </svg>

    <!-- Mercedes -->
    <svg v-else-if="brandKey === 'mercedes'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
      <circle cx="32" cy="32" r="24" />
      <line x1="32" y1="8" x2="32" y2="32" />
      <line x1="32" y1="32" x2="12" y2="44" />
      <line x1="32" y1="32" x2="52" y2="44" />
    </svg>

    <!-- BMW -->
    <svg v-else-if="brandKey === 'bmw'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="2.8">
      <circle cx="32" cy="32" r="24" />
      <circle cx="32" cy="32" r="15" />
      <line x1="32" y1="17" x2="32" y2="47" />
      <line x1="17" y1="32" x2="47" y2="32" />
      <path d="M32,17 A15,15 0 0,1 47,32 L32,32 Z" fill="currentColor" opacity="0.28" />
      <path d="M17,32 A15,15 0 0,0 32,47 L32,32 Z" fill="currentColor" opacity="0.28" />
    </svg>

    <!-- Audi Rings -->
    <svg v-else-if="brandKey === 'audi'" viewBox="0 0 64 64" class="w-14 h-12" fill="none" stroke="currentColor" stroke-width="2.6">
      <circle cx="14" cy="32" r="8" />
      <circle cx="26" cy="32" r="8" />
      <circle cx="38" cy="32" r="8" />
      <circle cx="50" cy="32" r="8" />
    </svg>

    <!-- Opel -->
    <svg v-else-if="brandKey === 'opel'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="32" cy="32" r="18" />
      <polyline points="8,35 30,29 34,35 56,29" />
    </svg>

    <!-- Ford -->
    <svg v-else-if="brandKey === 'ford'" viewBox="0 0 64 64" class="w-14 h-12" fill="none" stroke="currentColor" stroke-width="2.8">
      <ellipse cx="32" cy="32" rx="26" ry="13" />
      <text x="32" y="37" text-anchor="middle" fill="currentColor" stroke="none" font-size="14" font-style="italic" font-weight="900" font-family="serif">Ford</text>
    </svg>

    <!-- Fiat -->
    <svg v-else-if="brandKey === 'fiat'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3">
      <rect x="12" y="14" width="40" height="36" rx="8" />
      <text x="32" y="38" text-anchor="middle" fill="currentColor" stroke="none" font-size="14" font-weight="900" letter-spacing="1">FIAT</text>
    </svg>

    <!-- Suzuki -->
    <svg v-else-if="brandKey === 'suzuki'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round">
      <polygon points="32,8 50,20 36,30 48,38 32,56 14,44 28,34 16,26" />
    </svg>

    <!-- Seat -->
    <svg v-else-if="brandKey === 'seat'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round">
      <path d="M16,18 H46 L42,26 H20" />
      <path d="M18,32 H46" />
      <path d="M44,38 H18 L22,46 H48" />
    </svg>

    <!-- Mitsubishi -->
    <svg v-else-if="brandKey === 'mitsubishi'" viewBox="0 0 64 64" class="w-12 h-12" fill="currentColor">
      <polygon points="32,10 40,24 32,34 24,24" />
      <polygon points="32,34 46,34 52,48 38,48" />
      <polygon points="32,34 18,34 12,48 26,48" />
    </svg>

    <!-- Nissan -->
    <svg v-else-if="brandKey === 'nissan'" viewBox="0 0 64 64" class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="2.8">
      <circle cx="32" cy="32" r="20" />
      <rect x="8" y="25" width="48" height="14" rx="2" fill="currentColor" fill-opacity="0.15" />
      <text x="32" y="35" text-anchor="middle" fill="currentColor" stroke="none" font-size="9" font-weight="900" letter-spacing="1">NISSAN</text>
    </svg>

    <!-- Generic Brand Crest Fallback -->
    <div v-else class="w-12 h-12 rounded-2xl border-2 border-current/40 bg-current/10 flex items-center justify-center">
      <span class="text-base font-black tracking-tighter uppercase">{{ initials }}</span>
    </div>

    <span v-if="!nameOnly" class="mt-1 text-[9px] font-black uppercase tracking-[0.22em] opacity-85">
      {{ brand || 'Véhicule' }}
    </span>
  </div>
</template>
