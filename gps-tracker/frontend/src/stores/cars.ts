import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { apiClient } from '../api/client';
import { CarWithLiveState, CarPosition, CarStatus } from '../types';

export const useCarsStore = defineStore('cars', () => {
  const cars = ref<CarWithLiveState[]>([]);
  const selectedCarId = ref<string | null>(null);
  const followSelectedCar = ref<boolean>(false);
  const zoomTrigger = ref<number>(0);
  const resetViewTrigger = ref<number>(0);
  const searchQuery = ref<string>('');
  const statusFilter = ref<'all' | 'moving' | 'idle' | 'offline'>('all');
  const loading = ref<boolean>(false);
  const error = ref<string | null>(null);

  const selectedCar = computed(() => {
    return cars.value.find((c) => c.id === selectedCarId.value) || null;
  });

  const filteredCars = computed(() => {
    const q = searchQuery.value.toLowerCase().trim();
    return cars.value.filter((car) => {
      // Filter by status
      if (statusFilter.value !== 'all' && car.status !== statusFilter.value) {
        return false;
      }
      // Filter by search query (plate, brand, model)
      if (q) {
        const matchPlate = car.plate.toLowerCase().includes(q);
        const matchBrand = car.brand.toLowerCase().includes(q);
        const matchModel = car.model.toLowerCase().includes(q);
        return matchPlate || matchBrand || matchModel;
      }
      return true;
    });
  });

  const metrics = computed(() => {
    let moving = 0;
    let idle = 0;
    let offline = 0;
    for (const car of cars.value) {
      if (car.status === 'moving') moving++;
      else if (car.status === 'idle') idle++;
      else offline++;
    }
    return {
      total: cars.value.length,
      moving,
      idle,
      offline,
    };
  });

  async function fetchCars() {
    loading.value = true;
    error.value = null;
    try {
      const response = await apiClient.get<CarWithLiveState[]>('/cars');
      cars.value = response.data;
      // Keep overview on initial load so user sees full fleet across the map
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Failed to fetch vehicles from fleet';
    } finally {
      loading.value = false;
    }
  }

  function updateCarPosition(carId: string, position: CarPosition, status: CarStatus) {
    const index = cars.value.findIndex((c) => c.id === carId);
    if (index !== -1) {
      cars.value[index] = {
        ...cars.value[index],
        position,
        status,
      };
      // Trigger shallow reactivity for all computed lists (activeCars, etc.)
      cars.value = [...cars.value];
    }
  }

  function markCarOffline(carId: string) {
    const index = cars.value.findIndex((c) => c.id === carId);
    if (index !== -1) {
      cars.value[index] = {
        ...cars.value[index],
        status: 'offline',
      };
      cars.value = [...cars.value];
    }
  }

  function selectCar(id: string, autoFollow = true, triggerZoom = true) {
    if (!id) {
      closeFollow();
      return;
    }
    selectedCarId.value = id;
    if (autoFollow) {
      followSelectedCar.value = true;
    }
    if (triggerZoom) {
      zoomTrigger.value = Date.now();
    }
  }

  function focusCar(id: string) {
    selectCar(id, true, true);
  }

  function closeFollow() {
    followSelectedCar.value = false;
    selectedCarId.value = null;
    resetViewTrigger.value = Date.now();
  }

  function resetToAllView() {
    closeFollow();
  }

  function toggleFollow(forceState?: boolean) {
    const nextState = typeof forceState === 'boolean' ? forceState : !followSelectedCar.value;
    followSelectedCar.value = nextState;
    if (nextState && selectedCarId.value) {
      zoomTrigger.value = Date.now();
    } else {
      closeFollow();
    }
  }

  function setStatusFilter(status: 'all' | 'moving' | 'idle' | 'offline') {
    statusFilter.value = status;
  }

  return {
    cars,
    selectedCarId,
    followSelectedCar,
    zoomTrigger,
    resetViewTrigger,
    searchQuery,
    statusFilter,
    loading,
    error,
    selectedCar,
    filteredCars,
    metrics,
    fetchCars,
    updateCarPosition,
    markCarOffline,
    selectCar,
    focusCar,
    closeFollow,
    resetToAllView,
    toggleFollow,
    setStatusFilter,
  };
});
