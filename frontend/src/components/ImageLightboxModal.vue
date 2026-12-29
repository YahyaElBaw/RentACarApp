<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Eye,
  X,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Download,
  ChevronLeft,
  ChevronRight,
  Pencil,
  RefreshCw,
} from 'lucide-vue-next'

export interface LightboxImage {
  url: string
  title?: string
  subtitle?: string
  [key: string]: any
}

const props = withDefaults(
  defineProps<{
    open: boolean
    images?: LightboxImage[]
    imageUrl?: string
    title?: string
    subtitle?: string
    initialIndex?: number
    showEdit?: boolean
  }>(),
  {
    open: false,
    images: () => [],
    imageUrl: '',
    title: 'Document',
    subtitle: 'Aperçu Haute Définition',
    initialIndex: 0,
    showEdit: false,
  }
)

const emit = defineEmits<{
  (e: 'update:open', val: boolean): void
  (e: 'edit'): void
}>()

const activeIndex = ref(props.initialIndex || 0)
const zoom = ref(1)
const rotation = ref(0)
const pan = ref({ x: 0, y: 0 })
const isDragging = ref(false)
const dragStart = ref({ x: 0, y: 0 })

watch(
  () => props.initialIndex,
  (val) => {
    activeIndex.value = val || 0
  }
)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      resetTransform()
      activeIndex.value = props.initialIndex || 0
    }
  }
)

const currentList = computed<LightboxImage[]>(() => {
  if (props.images && props.images.length > 0) {
    return props.images.filter((i) => !!i.url)
  }
  if (props.imageUrl) {
    return [{ url: props.imageUrl, title: props.title, subtitle: props.subtitle }]
  }
  return []
})

const currentImage = computed<LightboxImage | null>(() => {
  if (currentList.value.length === 0) return null
  const idx = Math.min(Math.max(0, activeIndex.value), currentList.value.length - 1)
  return currentList.value[idx] || null
})

const currentTitle = computed(() => {
  return currentImage.value?.title || props.title || 'Document'
})

const currentSubtitle = computed(() => {
  return currentImage.value?.subtitle || props.subtitle || 'Aperçu Haute Définition'
})

const resetTransform = () => {
  zoom.value = 1
  rotation.value = 0
  pan.value = { x: 0, y: 0 }
}

const zoomIn = () => {
  if (zoom.value < 4) {
    zoom.value = Math.round((zoom.value + 0.25) * 100) / 100
  }
}

const zoomOut = () => {
  if (zoom.value > 0.5) {
    zoom.value = Math.round((zoom.value - 0.25) * 100) / 100
    if (zoom.value <= 1) {
      pan.value = { x: 0, y: 0 }
    }
  }
}

const rotateLeft = () => {
  rotation.value = (rotation.value - 90) % 360
}

const rotateRight = () => {
  rotation.value = (rotation.value + 90) % 360
}

const next = () => {
  if (currentList.value.length <= 1) return
  activeIndex.value = (activeIndex.value + 1) % currentList.value.length
  resetTransform()
}

const prev = () => {
  if (currentList.value.length <= 1) return
  activeIndex.value = (activeIndex.value - 1 + currentList.value.length) % currentList.value.length
  resetTransform()
}

const close = () => {
  emit('update:open', false)
}

const download = () => {
  if (!currentImage.value?.url) return
  const a = document.createElement('a')
  a.href = currentImage.value.url
  const cleanTitle = (currentTitle.value || 'document').replace(/[^a-zA-Z0-9_-]/g, '_')
  a.download = `${cleanTitle}.jpg`
  a.target = '_blank'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

// Mouse wheel zoom
const onWheel = (e: WheelEvent) => {
  if (e.deltaY < 0) {
    zoomIn()
  } else {
    zoomOut()
  }
}

// Pan & Drag handlers
const onMouseDown = (e: MouseEvent) => {
  if (zoom.value <= 1) return
  isDragging.value = true
  dragStart.value = { x: e.clientX - pan.value.x, y: e.clientY - pan.value.y }
}

const onMouseMove = (e: MouseEvent) => {
  if (!isDragging.value) return
  pan.value = {
    x: e.clientX - dragStart.value.x,
    y: e.clientY - dragStart.value.y,
  }
}

const onMouseUp = () => {
  isDragging.value = false
}

// Keyboard shortcuts
const onKeyDown = (e: KeyboardEvent) => {
  if (!props.open) return
  if (e.key === 'Escape') close()
  else if (e.key === 'ArrowRight') next()
  else if (e.key === 'ArrowLeft') prev()
  else if (e.key === '+' || e.key === '=') zoomIn()
  else if (e.key === '-' || e.key === '_') zoomOut()
  else if (e.key === 'r' || e.key === 'R') rotateRight()
  else if (e.key === 'l' || e.key === 'L') rotateLeft()
  else if (e.key === '0') resetTransform()
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent
      hideClose
      class="w-[96vw] md:max-w-4xl lg:max-w-6xl h-[92vh] flex flex-col bg-slate-950 text-white border border-white/10 shadow-3xl rounded-[2.5rem] p-0 overflow-hidden select-none"
    >
      <!-- Lightbox Header Toolbar -->
      <div
        class="px-6 py-4 bg-slate-900/95 backdrop-blur-md border-b border-white/10 flex flex-wrap items-center justify-between gap-3 z-30 shrink-0"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-10 h-10 rounded-2xl bg-indigo-600/30 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shrink-0 shadow-sm"
          >
            <Eye class="w-5 h-5" />
          </div>
          <div class="min-w-0">
            <DialogTitle class="text-sm sm:text-base font-black uppercase tracking-tight text-white leading-tight truncate">
              {{ currentTitle }}
            </DialogTitle>
            <p class="text-[9.5px] text-white/50 font-bold uppercase tracking-widest mt-0.5 truncate">
              {{ currentSubtitle }}
              <span v-if="currentList.length > 1" class="ml-2 px-1.5 py-0.5 rounded-md bg-white/10 text-white/80">
                {{ activeIndex + 1 }} / {{ currentList.length }}
              </span>
            </p>
          </div>
        </div>

        <!-- Toolbar Buttons: Prev/Next, Zoom -, Reset, Zoom +, Rotate Left, Rotate Right, Edit, Download, Close -->
        <div class="flex items-center gap-1 sm:gap-1.5 flex-wrap">
          <!-- Gallery Navigation -->
          <template v-if="currentList.length > 1">
            <Button
              variant="outline"
              size="sm"
              @click="prev"
              class="h-9 w-9 p-0 rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/15 active:scale-95 transition"
              title="Précédent (←)"
            >
              <ChevronLeft class="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              @click="next"
              class="h-9 w-9 p-0 rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/15 active:scale-95 transition"
              title="Suivant (→)"
            >
              <ChevronRight class="w-4 h-4" />
            </Button>
            <div class="h-5 w-px bg-white/20 mx-1"></div>
          </template>

          <!-- Zoom Controls -->
          <Button
            variant="outline"
            size="sm"
            @click="zoomOut"
            class="h-9 w-9 p-0 rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/15 active:scale-95 transition"
            title="Zoom arrière (-)"
          >
            <ZoomOut class="w-4 h-4" />
          </Button>
          <button
            type="button"
            @click="resetTransform"
            class="h-9 px-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-[10px] font-mono font-bold text-white/80 border border-white/10 transition select-none flex items-center gap-1.5"
            title="Réinitialiser zoom et rotation (0)"
          >
            <span>{{ Math.round(zoom * 100) }}%</span>
            <RefreshCw class="w-2.5 h-2.5 text-white/40" />
          </button>
          <Button
            variant="outline"
            size="sm"
            @click="zoomIn"
            class="h-9 w-9 p-0 rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/15 active:scale-95 transition"
            title="Zoom avant (+)"
          >
            <ZoomIn class="w-4 h-4" />
          </Button>

          <div class="h-5 w-px bg-white/20 mx-1"></div>

          <!-- 2-SIDE ROTATION CONTROLS (Left & Right) -->
          <Button
            variant="outline"
            size="sm"
            @click="rotateLeft"
            class="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/15 active:scale-95 transition flex items-center gap-1"
            title="Pivoter à Gauche (-90° / Touche L)"
          >
            <RotateCcw class="w-4 h-4 text-indigo-300" />
            <span class="text-[9px] font-black uppercase hidden sm:inline">-90°</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            @click="rotateRight"
            class="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/15 active:scale-95 transition flex items-center gap-1"
            title="Pivoter à Droite (+90° / Touche R)"
          >
            <RotateCw class="w-4 h-4 text-indigo-300" />
            <span class="text-[9px] font-black uppercase hidden sm:inline">+90°</span>
          </Button>

          <div class="h-5 w-px bg-white/20 mx-1"></div>

          <!-- Optional Edit Button -->
          <Button
            v-if="showEdit"
            variant="outline"
            size="sm"
            @click="emit('edit')"
            class="h-9 w-9 p-0 rounded-xl bg-indigo-600/40 hover:bg-indigo-600 border-indigo-400/30 text-white active:scale-95 transition"
            title="Modifier / Recadrer"
          >
            <Pencil class="w-4 h-4" />
          </Button>

          <!-- Download Button -->
          <Button
            variant="outline"
            size="sm"
            @click="download"
            class="h-9 w-9 p-0 rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/15 active:scale-95 transition"
            title="Télécharger l'image"
          >
            <Download class="w-4 h-4" />
          </Button>

          <!-- Close Button -->
          <Button
            variant="outline"
            size="sm"
            @click="close"
            class="h-9 w-9 p-0 rounded-xl bg-rose-600/30 hover:bg-rose-600 border-rose-500/30 text-white ml-1.5 active:scale-95 transition"
            title="Fermer (Échap)"
          >
            <X class="w-4 h-4" />
          </Button>
        </div>
      </div>

      <!-- Lightbox Main Viewport -->
      <div
        class="flex-1 relative flex items-center justify-center p-4 sm:p-8 overflow-hidden bg-slate-950 select-none"
        @wheel.prevent="onWheel"
        @mousedown="onMouseDown"
        @mousemove="onMouseMove"
        @mouseup="onMouseUp"
        @mouseleave="onMouseUp"
        :class="zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'"
      >
        <div
          v-if="currentImage && currentImage.url"
          class="relative max-w-full max-h-full flex items-center justify-center transition-transform duration-75"
          :style="{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
            transformOrigin: 'center center',
          }"
        >
          <img
            :src="currentImage.url"
            :alt="currentTitle"
            class="max-w-full max-h-[75vh] object-contain rounded-2xl shadow-2xl pointer-events-none select-none"
            draggable="false"
          />
        </div>

        <div v-else class="text-white/40 text-xs uppercase font-bold tracking-widest flex flex-col items-center gap-2">
          <Eye class="w-8 h-8 opacity-40" />
          <span>Aucune image disponible</span>
        </div>

        <!-- Floating Gallery Next / Prev Chevrons on Canvas for fast navigation -->
        <template v-if="currentList.length > 1">
          <button
            type="button"
            @click.stop="prev"
            class="absolute left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/25 text-white backdrop-blur-md border border-white/15 flex items-center justify-center shadow-2xl active:scale-90 transition z-20"
            title="Précédent"
          >
            <ChevronLeft class="w-6 h-6" />
          </button>
          <button
            type="button"
            @click.stop="next"
            class="absolute right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/25 text-white backdrop-blur-md border border-white/15 flex items-center justify-center shadow-2xl active:scale-90 transition z-20"
            title="Suivant"
          >
            <ChevronRight class="w-6 h-6" />
          </button>
        </template>

        <!-- Bottom Helper Badge -->
        <div
          class="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/50 text-[10px] font-bold tracking-wider uppercase pointer-events-none backdrop-blur-md flex items-center gap-2"
        >
          <span>Molette: Zoom</span>
          <span>•</span>
          <span>Glisser: Déplacer</span>
          <span>•</span>
          <span>L / R: Pivoter</span>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>

