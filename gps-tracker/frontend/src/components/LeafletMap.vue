<template>
  <div class="relative w-full h-full flex-1">
    <!-- Map Canvas -->
    <div ref="mapContainer" class="w-full h-full z-10" />

    <!-- Satellite / Street / OSM Layer Selector Pill (Satellite with Place Names by default) -->
    <div
      class="absolute top-4 left-4 z-20 flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-xl p-1 shadow-xl border border-slate-200 dark:border-slate-800 text-xs transition-all"
    >
      <button
        type="button"
        @click="changeLayer('satellite')"
        :class="[
          'flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all duration-200',
          activeLayer === 'satellite'
            ? 'bg-indigo-600 text-white shadow-sm font-semibold'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        ]"
        title="Vue Satellite Haute Résolution avec Villes, Noms des lieux et Routes"
      >
        <Globe class="w-3.5 h-3.5" />
        <span>Satellite (Noms & Lieux)</span>
      </button>

      <button
        type="button"
        @click="changeLayer('streets')"
        :class="[
          'flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all duration-200',
          activeLayer === 'streets'
            ? 'bg-indigo-600 text-white shadow-sm font-semibold'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        ]"
        title="Google Plan: Carte routière claire et détaillée"
      >
        <Layers class="w-3.5 h-3.5" />
        <span>Plan</span>
      </button>

      <button
        type="button"
        @click="changeLayer('osm')"
        :class="[
          'flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all duration-200',
          activeLayer === 'osm'
            ? 'bg-indigo-600 text-white shadow-sm font-semibold'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        ]"
        title="OpenStreetMap Standard"
      >
        <MapIcon class="w-3.5 h-3.5" />
        <span>OSM</span>
      </button>
    </div>

    <!-- Overview of all cars relative to their placement -->
    <div class="absolute top-4 right-14 z-20">
      <button
        type="button"
        @click="carsStore.closeFollow()"
        class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium text-xs shadow-xl border border-slate-200 dark:border-slate-800 backdrop-blur-md transition-all duration-200 hover:scale-105 active:scale-95"
        title="Cadrer tous les véhicules à l'écran (Zoom relatif au placement des voitures)"
      >
        <Maximize2 class="w-3.5 h-3.5" />
        <span class="hidden sm:inline">Vue d'ensemble flotte</span>
      </button>
    </div>

    <!-- Floating Follow / Center Controller Bar -->
    <div
      v-if="carsStore.selectedCar && carsStore.selectedCar.position"
      class="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 pointer-events-auto shadow-2xl"
    >
      <!-- When follow IS actively tracking the car -->
      <div
        v-if="carsStore.followSelectedCar"
        class="flex items-center bg-slate-900/95 dark:bg-slate-900/95 border border-indigo-500/40 rounded-2xl p-1.5 backdrop-blur-md text-xs text-white shadow-2xl"
      >
        <!-- Car info & Pulsing dot -->
        <div class="flex items-center gap-2 px-3 py-1.5 font-medium">
          <span class="relative flex h-2.5 w-2.5">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <span class="font-bold text-white font-mono">{{ carsStore.selectedCar.plate }}</span>
          <span class="text-slate-300 hidden sm:inline">{{ carsStore.selectedCar.brand }} {{ carsStore.selectedCar.model }}</span>
          <span class="text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-semibold uppercase tracking-wider">
            Suivi actif
          </span>
        </div>

        <!-- Button: Fermer le suivi & Vue d'ensemble relative -->
        <button
          type="button"
          @click="carsStore.closeFollow()"
          class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-all duration-200 hover:scale-105 active:scale-95 shadow-md ml-1"
          title="Fermer le suivi et recadrer tous les véhicules à l'écran"
        >
          <X class="w-3.5 h-3.5" />
          <span>Fermer le suivi (Vue d'ensemble)</span>
        </button>
      </div>

      <!-- When follow is paused (e.g. user zoomed or panned away) -->
      <div
        v-else
        class="flex items-center gap-2 bg-slate-900/95 dark:bg-slate-900/95 border border-slate-700/60 rounded-2xl p-1.5 backdrop-blur-md text-xs text-white shadow-2xl"
      >
        <button
          type="button"
          @click="carsStore.toggleFollow(true)"
          class="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-all duration-200 hover:scale-105 active:scale-95"
          title="Recentrer et reprendre le suivi automatique"
        >
          <LocateFixed class="w-3.5 h-3.5 text-white" />
          <span>Reprendre le suivi ({{ carsStore.selectedCar.plate }})</span>
        </button>

        <button
          type="button"
          @click="carsStore.closeFollow()"
          class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-medium transition-all duration-200 hover:scale-105 active:scale-95"
          title="Fermer et recadrer tous les véhicules à l'écran"
        >
          <Maximize2 class="w-3.5 h-3.5 text-slate-300" />
          <span>Vue d'ensemble flotte</span>
        </button>
      </div>
    </div>

    <!-- Active Cars Floating Box (Bottom Left of the Screen) -->
    <div class="absolute bottom-6 left-4 z-20 pointer-events-auto">
      <ActiveCarsBox />
    </div>

    <!-- Empty state banner if no cars visible -->
    <div
      v-if="carsStore.filteredCars.length === 0"
      class="absolute top-6 left-1/2 -translate-x-1/2 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 py-2.5 rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2"
    >
      <AlertCircle class="w-4 h-4 text-amber-500" />
      <span>Aucun véhicule ne correspond aux filtres sélectionnés.</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import * as L from 'leaflet';
import { useCarsStore } from '../stores/cars';
import { CarWithLiveState } from '../types';
import { AlertCircle, Layers, Globe, Map as MapIcon, LocateFixed, Maximize2, X } from 'lucide-vue-next';
import { getCarColor, getCarSvg } from '../utils/car-color';
import ActiveCarsBox from './ActiveCarsBox.vue';

type LayerType = 'satellite' | 'streets' | 'osm';

// Fixed Global Overview of Tunisia & Fleet
const FIXED_TUNISIA_CENTER: [number, number] = [34.5, 9.8];
const FIXED_TUNISIA_ZOOM = 7.5;

// Zoom level when selecting/following a car:
// Level 15.5 provides a comfortable perspective to see surrounding places, streets, and town names
const SELECTED_CAR_ZOOM = 15.5;

const mapContainer = ref<HTMLElement | null>(null);
let map: L.Map | null = null;
const markers = new Map<string, L.Marker>();
let isFlying = false;
let hasInitialFit = false;
let resizeObserver: ResizeObserver | null = null;

// Tile Layer URLs: Satellite has place names, cities, roads and landmarks by default (Google lyrs=y&hl=fr)
const googleSatelliteWithLabelsUrl = import.meta.env.VITE_MAP_GOOGLE_SATELLITE_URL || 'https://mt{s}.google.com/vt/lyrs=y&hl=fr&x={x}&y={y}&z={z}';
const googleStreetsUrl = import.meta.env.VITE_MAP_GOOGLE_STREETS_URL || 'https://mt{s}.google.com/vt/lyrs=m&hl=fr&x={x}&y={y}&z={z}';
const osmUrl = import.meta.env.VITE_MAP_OSM_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

// Default layer is Satellite with full place names
const activeLayer = ref<LayerType>('satellite');
let currentTileLayer: L.TileLayer | null = null;

const carsStore = useCarsStore();

onMounted(() => {
  initMap();

  // ResizeObserver guarantees Leaflet map dynamically resizes when window or side panel changes
  if (mapContainer.value) {
    resizeObserver = new ResizeObserver(() => {
      map?.invalidateSize();
    });
    resizeObserver.observe(mapContainer.value);
  }
});

onUnmounted(() => {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (map) {
    map.remove();
    map = null;
  }
});

function initMap() {
  if (!mapContainer.value) return;

  // Retrieve saved preference or default to satellite (with place names)
  const saved = localStorage.getItem('autotrack_map_layer');
  if (saved === 'streets' || saved === 'osm') {
    activeLayer.value = saved;
  } else {
    activeLayer.value = 'satellite';
  }

  // Initialize Leaflet map with fixed overview and smooth zooming/resizing up to level 22
  map = L.map(mapContainer.value, {
    center: FIXED_TUNISIA_CENTER,
    zoom: FIXED_TUNISIA_ZOOM,
    minZoom: 3,
    maxZoom: 22,
    zoomSnap: 0.5,
    zoomDelta: 0.5,
    zoomControl: false,
    scrollWheelZoom: true,
    doubleClickZoom: true,
    touchZoom: true,
    boxZoom: true,
    keyboard: true,
    dragging: true,
  });

  // Top-right zoom controls (+ / -)
  L.control.zoom({ position: 'topright' }).addTo(map);

  // If user manually drags the map away, pause auto-follow smoothly
  map.on('dragstart', () => {
    if (carsStore.followSelectedCar) {
      carsStore.followSelectedCar = false;
    }
  });

  // Apply active layer
  applyActiveTileLayer(activeLayer.value);

  // Sync initial car markers
  syncMarkers();

  // Invalidate size on next tick to ensure full viewport fill
  nextTick(() => {
    map?.invalidateSize();
  });
}

/**
 * Creates and swaps the active tile layer with maxNativeZoom: 20 and maxZoom: 22.
 * Satellite uses Google Hybrid (lyrs=y&hl=fr) so city names, road labels, and places are crystal clear.
 */
function applyActiveTileLayer(layer: LayerType) {
  if (!map) return;

  if (currentTileLayer && map.hasLayer(currentTileLayer)) {
    map.removeLayer(currentTileLayer);
  }

  if (layer === 'satellite') {
    currentTileLayer = L.tileLayer(googleSatelliteWithLabelsUrl, {
      subdomains: ['0', '1', '2', '3'],
      maxNativeZoom: 20,
      maxZoom: 22,
      attribution: '&copy; Google Maps',
    });
  } else if (layer === 'streets') {
    currentTileLayer = L.tileLayer(googleStreetsUrl, {
      subdomains: ['0', '1', '2', '3'],
      maxNativeZoom: 20,
      maxZoom: 22,
      attribution: '&copy; Google Maps',
    });
  } else if (layer === 'osm') {
    currentTileLayer = L.tileLayer(osmUrl, {
      maxNativeZoom: 19,
      maxZoom: 22,
      attribution: '&copy; OpenStreetMap contributors',
    });
  }

  if (currentTileLayer) {
    currentTileLayer.addTo(map);
  }
}

function changeLayer(layer: LayerType) {
  activeLayer.value = layer;
  localStorage.setItem('autotrack_map_layer', layer);
  applyActiveTileLayer(layer);
}

/**
 * Smoothly fits all vehicles in the fleet on screen with zoom relative to their placement.
 */
function fitAllCarsOverview(animate = true) {
  if (!map) return;

  const validPositions = carsStore.cars
    .filter((c) => c.position && typeof c.position.lat === 'number' && typeof c.position.lng === 'number')
    .map((c) => [c.position!.lat, c.position!.lng] as [number, number]);

  if (validPositions.length === 0) {
    map.flyTo(FIXED_TUNISIA_CENTER, FIXED_TUNISIA_ZOOM, {
      animate,
      duration: 1.2,
      easeLinearity: 0.25,
    });
    return;
  }

  isFlying = true;

  if (validPositions.length === 1) {
    map.flyTo(validPositions[0], 13.5, {
      animate,
      duration: 1.2,
      easeLinearity: 0.25,
    });
  } else {
    const bounds = L.latLngBounds(validPositions);
    map.flyToBounds(bounds, {
      padding: [70, 70],
      maxZoom: 14,
      animate,
      duration: 1.3,
      easeLinearity: 0.25,
    });
  }

  map.once('moveend', () => {
    isFlying = false;
  });

  setTimeout(() => {
    isFlying = false;
  }, 1600);
}

/**
 * Smoothly flies to and zooms into the selected car with a fluid, cinematic transition
 */
function zoomToSelectedCar(targetZoom = SELECTED_CAR_ZOOM) {
  if (!map) return;
  const car = carsStore.selectedCar;
  if (!car?.position) return;

  isFlying = true;

  const currentZoom = map.getZoom();
  const zoomDiff = Math.abs(currentZoom - targetZoom);
  const duration = Math.min(1.4, Math.max(0.8, zoomDiff * 0.1 + 0.6));

  map.flyTo([car.position.lat, car.position.lng], targetZoom, {
    animate: true,
    duration,
    easeLinearity: 0.25,
  });

  map.once('moveend', () => {
    isFlying = false;
  });

  setTimeout(() => {
    isFlying = false;
  }, duration * 1000 + 200);
}

/**
 * Watch zoomTrigger from the store (fires on car click or explicit follow toggle)
 */
watch(
  () => carsStore.zoomTrigger,
  () => {
    zoomToSelectedCar(SELECTED_CAR_ZOOM);
  }
);

/**
 * Watch resetViewTrigger from the store (fires when follow/selection is closed)
 */
watch(
  () => carsStore.resetViewTrigger,
  () => {
    fitAllCarsOverview(true);
  }
);

/**
 * Creates custom SVG icon for car marker styled with vehicle's actual color,
 * heading rotation, and live operational status indicator
 */
function createCarIcon(car: CarWithLiveState, isSelected: boolean) {
  const heading = car.position?.heading ?? 0;
  const status = car.status;
  const carColor = getCarColor(car.color);
  const carSvg = getCarSvg(car.color, { width: 24, height: 36 });

  let statusBorderColor = '#64748b'; // slate for offline
  let statusBadgeColor = '#94a3b8';
  let pulseHtml = '';

  if (status === 'moving') {
    statusBorderColor = '#10b981'; // emerald
    statusBadgeColor = '#10b981';
    pulseHtml = '<div class="absolute -inset-2 rounded-full bg-emerald-500/30 animate-ping pointer-events-none"></div>';
  } else if (status === 'idle') {
    statusBorderColor = '#f59e0b'; // amber
    statusBadgeColor = '#f59e0b';
  }

  // Selected vehicle gets an eye-catching outer ring and glow
  const selectedRing = isSelected
    ? 'ring-4 ring-indigo-500 ring-offset-2 ring-offset-slate-900 scale-110 shadow-2xl z-30'
    : 'shadow-lg hover:scale-105';

  const html = `
    <div class="relative car-marker-container flex items-center justify-center cursor-pointer select-none">
      ${pulseHtml}
      
      <!-- Base Circular Badge with Status Ring & Contrast Background -->
      <div 
        class="relative w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 ${selectedRing}" 
        style="background: #0f172a; border: 2.5px solid ${statusBorderColor};"
      >
        <!-- Directional Pointer Triangle at top edge -->
        <div 
          class="absolute -top-1.5 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[7px]"
          style="border-b-color: ${statusBorderColor}; transform-origin: 50% 25.5px; transform: rotate(${heading}deg);"
        ></div>

        <!-- Top-Down Car Silhouette in Vehicle Color -->
        <div 
          class="car-rotation-wrapper flex items-center justify-center transition-transform duration-500 ease-out"
          style="transform: rotate(${heading}deg);"
        >
          ${carSvg}
        </div>

        <!-- Small Corner Status Dot -->
        <div 
          class="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-900 shadow-sm"
          style="background-color: ${statusBadgeColor};"
        ></div>
      </div>

      <!-- License Plate Tag with Car Color Swatch Dot -->
      <div class="absolute -bottom-5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-900/95 text-white shadow-md border border-white/20 whitespace-nowrap flex items-center gap-1.5 backdrop-blur-sm pointer-events-none">
        <span 
          class="w-2 h-2 rounded-full border border-white/40 flex-shrink-0" 
          style="background-color: ${carColor.body};" 
          title="Couleur: ${carColor.label}"
        ></span>
        <span>${car.plate}</span>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-car-div-icon',
    iconSize: [48, 48],
    iconAnchor: [24, 24],
  });
}

function syncMarkers() {
  if (!map) return;

  const currentVisibleCarIds = new Set<string>();
  const bounds: L.LatLngExpression[] = [];

  for (const car of carsStore.filteredCars) {
    if (!car.position) continue;

    currentVisibleCarIds.add(car.id);
    const latLng: [number, number] = [car.position.lat, car.position.lng];
    bounds.push(latLng);

    const isSelected = car.id === carsStore.selectedCarId;
    const heading = car.position.heading ?? 0;
    // State key prevents destroying and re-creating DOM icons on every tick
    const iconStateKey = `${isSelected ? 1 : 0}_${car.status}_${Math.round(heading / 4) * 4}_${car.color}_${car.plate}`;

    let marker: L.Marker;
    if (markers.has(car.id)) {
      marker = markers.get(car.id)!;
      if ((marker as any)._iconStateKey !== iconStateKey) {
        marker.setIcon(createCarIcon(car, isSelected));
        (marker as any)._iconStateKey = iconStateKey;
      }
      marker.setLatLng(latLng);
    } else {
      const icon = createCarIcon(car, isSelected);
      marker = L.marker(latLng, { icon }).addTo(map);
      (marker as any)._iconStateKey = iconStateKey;

      // When car marker is clicked: select car, start following, and smoothly auto-zoom!
      marker.on('click', (e) => {
        if (e && e.originalEvent) {
          e.originalEvent.stopPropagation();
        }
        carsStore.selectCar(car.id, true, true);
      });
      markers.set(car.id, marker);
    }

    if (isSelected) {
      marker.setZIndexOffset(1000);
    } else {
      marker.setZIndexOffset(0);
    }
  }

  // Remove markers no longer in filtered list
  for (const [id, marker] of markers.entries()) {
    if (!currentVisibleCarIds.has(id)) {
      marker.remove();
      markers.delete(id);
    }
  }

  // On first load with cars, frame all vehicle positions so all cars fit comfortably on screen
  if (bounds.length > 0 && !hasInitialFit) {
    if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [70, 70], maxZoom: 14 });
    } else {
      map.setView(bounds[0], 13.5);
    }
    hasInitialFit = true;
  }

  // Handle live follow car mode (smooth camera tracking as vehicle moves)
  if (carsStore.followSelectedCar && carsStore.selectedCar?.position && !isFlying) {
    map.panTo([carsStore.selectedCar.position.lat, carsStore.selectedCar.position.lng], {
      animate: true,
      duration: 0.8,
      easeLinearity: 0.25,
    });
  }
}

// Watch for changes in cars or selection
watch(
  () => [carsStore.filteredCars, carsStore.selectedCarId, carsStore.followSelectedCar],
  () => {
    syncMarkers();
  },
  { deep: true },
);
</script>

<style>
.custom-car-div-icon {
  background: transparent;
  border: none;
}
</style>
