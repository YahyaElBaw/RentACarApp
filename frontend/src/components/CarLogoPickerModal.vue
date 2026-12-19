<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { carApi, carLogoApi } from '@/api'
import { useDataCacheStore } from '@/stores/dataCache'
import { useToast } from 'primevue/usetoast'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Upload, Images, Type, X, Loader2, Check, Search } from 'lucide-vue-next'
import { LOCAL_CAR_LOGOS } from '@/lib/carColors'

const props = defineProps<{
  open: boolean
  car: any | null
  brandLogos: Record<string, string>
}>()

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'updated', payload: { carId: string; logoMode: string; logoUrl: string; uploadedBrand?: string; uploadedUrl?: string }): void
}>()

const toast = useToast()
const cacheStore = useDataCacheStore()

const activeMode = ref<'library' | 'upload'>('library')
const searchQuery = ref('')
const saving = ref(false)
const uploadBrand = ref('')
const uploadFile = ref<File | null>(null)
const uploadPreview = ref('')

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen && props.car) {
      uploadBrand.value = props.car.brand || ''
      uploadFile.value = null
      uploadPreview.value = ''
      searchQuery.value = ''
      activeMode.value = 'library'
    }
  }
)

const libraryEntries = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const merged: Record<string, string> = { ...LOCAL_CAR_LOGOS }
  for (const [key, url] of Object.entries(props.brandLogos || {})) {
    if (url && !url.includes('res.cloudinary.com/dxaojcqal/')) {
      merged[key] = url
    }
  }
  return Object.entries(merged)
    .filter(([brand]) => !q || brand.toLowerCase().includes(q))
    .sort(([a], [b]) => a.localeCompare(b))
})

const close = () => {
  emit('update:open', false)
}

const selectFromLibrary = async (brandKey: string, url: string) => {
  if (!props.car?._id || saving.value) return
  saving.value = true
  try {
    await carApi.update(props.car._id, { logoMode: 'custom', logoUrl: url })
    cacheStore.invalidateCars()
    emit('updated', { carId: props.car._id, logoMode: 'custom', logoUrl: url })
    toast.add({
      severity: 'success',
      summary: 'Logo appliqué',
      detail: `Logo "${brandKey}" appliqué au véhicule.`,
      life: 2500,
    })
    close()
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || 'Impossible de modifier le logo',
      life: 3000,
    })
  } finally {
    saving.value = false
  }
}

const setNameOnly = async () => {
  if (!props.car?._id || saving.value) return
  saving.value = true
  try {
    await carApi.update(props.car._id, { logoMode: 'name', logoUrl: '' })
    cacheStore.invalidateCars()
    emit('updated', { carId: props.car._id, logoMode: 'name', logoUrl: '' })
    toast.add({
      severity: 'success',
      summary: 'Nom uniquement',
      detail: `Seul le nom "${props.car.brand}" sera affiché.`,
      life: 2500,
    })
    close()
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || 'Impossible de modifier le mode du logo',
      life: 3000,
    })
  } finally {
    saving.value = false
  }
}

const onFileChange = (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  uploadFile.value = file
  uploadPreview.value = URL.createObjectURL(file)
}

const uploadNewLogo = async () => {
  if (!props.car?._id || !uploadBrand.value.trim() || !uploadFile.value || saving.value) return
  saving.value = true
  try {
    const res = await carLogoApi.upload(uploadBrand.value.trim(), uploadFile.value)
    await carApi.update(props.car._id, { logoMode: 'custom', logoUrl: res.url })
    cacheStore.invalidateCars()
    emit('updated', {
      carId: props.car._id,
      logoMode: 'custom',
      logoUrl: res.url,
      uploadedBrand: res.brand,
      uploadedUrl: res.url,
    })
    toast.add({
      severity: 'success',
      summary: 'Nouveau logo enregistré',
      detail: `Sauvegardé dans Cloudinary (${res.publicId}) et appliqué.`,
      life: 3000,
    })
    close()
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || 'Échec du téléversement du logo',
      life: 3500,
    })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="(v) => emit('update:open', v)">
    <DialogContent class="max-w-lg rounded-3xl p-6 bg-white">
      <DialogHeader>
        <DialogTitle class="text-lg font-black uppercase tracking-tight text-slate-900">
          Logo du véhicule : {{ car?.brand }} {{ car?.model }}
        </DialogTitle>
      </DialogHeader>

      <!-- Action Option Tabs -->
      <div class="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl border border-slate-200/70">
        <button
          type="button"
          @click="activeMode = 'library'"
          :class="[
            'py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer',
            activeMode === 'library' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'
          ]"
        >
          <Images class="w-4 h-4" />
          Bibliothèque locale
        </button>
        <button
          type="button"
          @click="activeMode = 'upload'"
          :class="[
            'py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer',
            activeMode === 'upload' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'
          ]"
        >
          <Upload class="w-4 h-4" />
          Téléverser nouveau
        </button>
      </div>

      <!-- Mode 1: Select from Cloudinary Library -->
      <div v-if="activeMode === 'library'" class="space-y-3">
        <div class="relative">
          <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            v-model="searchQuery"
            placeholder="Rechercher une marque (Peugeot, Renault, Kia...)"
            class="w-full h-10 pl-9 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-indigo-600"
          />
        </div>

        <div v-if="libraryEntries.length === 0" class="py-8 text-center text-xs font-bold text-slate-400">
          Aucun logo trouvé pour cette recherche.
        </div>

        <div v-else class="grid grid-cols-4 gap-2.5 max-h-60 overflow-y-auto p-1 custom-scrollbar">
          <button
            v-for="[brandKey, url] in libraryEntries"
            :key="brandKey"
            type="button"
            :disabled="saving"
            @click="selectFromLibrary(brandKey, url)"
            :class="[
              'p-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer hover:border-indigo-500 hover:bg-indigo-50/40 relative',
              car?.logoUrl === url ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/20' : 'border-slate-200 bg-white'
            ]"
          >
            <img :src="url" :alt="brandKey" class="w-10 h-10 object-contain" />
            <span class="text-[9px] font-black uppercase tracking-wider text-slate-600 truncate w-full text-center">
              {{ brandKey }}
            </span>
            <Check v-if="car?.logoUrl === url" class="w-3.5 h-3.5 text-indigo-600 absolute top-1.5 right-1.5" />
          </button>
        </div>
      </div>

      <!-- Mode 2: Upload New Logo to Cloudinary -->
      <div v-else class="space-y-4 py-1">
        <div class="space-y-1.5">
          <Label class="text-[10px] font-black uppercase tracking-wider text-slate-500">Nom de la marque</Label>
          <Input v-model="uploadBrand" placeholder="Ex: Peugeot, Renault..." class="h-11 rounded-xl font-bold" />
        </div>

        <div class="p-4 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center gap-3 text-center">
          <img v-if="uploadPreview" :src="uploadPreview" alt="Aperçu" class="w-20 h-16 object-contain" />
          <Upload v-else class="w-8 h-8 text-slate-300" />
          <label class="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-500 text-xs font-black uppercase tracking-wider text-slate-700 cursor-pointer shadow-xs transition-all">
            Choisir une image (PNG / SVG)
            <input type="file" accept="image/*" class="hidden" @change="onFileChange" />
          </label>
        </div>

        <Button
          type="button"
          @click="uploadNewLogo"
          :disabled="!uploadBrand.trim() || !uploadFile || saving"
          class="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase text-xs tracking-wider"
        >
          <Loader2 v-if="saving" class="w-4 h-4 mr-1.5 animate-spin" />
          {{ saving ? 'Enregistrement...' : 'Enregistrer sur Cloudinary & Appliquer' }}
        </Button>
      </div>

      <!-- Bottom Quick Actions: Name Only / Do Nothing -->
      <DialogFooter class="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          :disabled="saving"
          @click="setNameOnly"
          class="flex-1 rounded-xl font-black uppercase text-[10px] tracking-wider border-amber-200 text-amber-700 hover:bg-amber-50 gap-1.5"
        >
          <Type class="w-3.5 h-3.5" />
          Nom uniquement
        </Button>
        <Button
          type="button"
          variant="ghost"
          :disabled="saving"
          @click="close"
          class="flex-1 rounded-xl font-black uppercase text-[10px] tracking-wider text-slate-500 hover:bg-slate-100 gap-1.5"
        >
          <X class="w-3.5 h-3.5" />
          Ne rien faire
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
