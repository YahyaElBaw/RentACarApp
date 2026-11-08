<template>
  <div class="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
    <!-- Top Navigation -->
    <HeaderBar />

    <!-- Filter & Search Bar -->
    <FilterBar />

    <!-- Map & Side Details Layout -->
    <main class="flex-1 relative flex overflow-hidden">
      <!-- Interactive Leaflet Map -->
      <LeafletMap />

      <!-- Slide-over Car Details Panel -->
      <CarSidePanel
        v-if="carsStore.selectedCar"
        :car="carsStore.selectedCar"
        @close="carsStore.closeFollow()"
      />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { useCarsStore } from '../stores/cars';
import { useSocketStore } from '../stores/socket';
import HeaderBar from '../components/HeaderBar.vue';
import FilterBar from '../components/FilterBar.vue';
import LeafletMap from '../components/LeafletMap.vue';
import CarSidePanel from '../components/CarSidePanel.vue';

const carsStore = useCarsStore();
const socketStore = useSocketStore();

onMounted(async () => {
  await carsStore.fetchCars();
  socketStore.connect();
});

onUnmounted(() => {
  socketStore.disconnect();
});
</script>
