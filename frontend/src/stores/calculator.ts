import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useCalculatorStore = defineStore('calculator', () => {
  const isOpen = ref(false);
  const activeTab = ref<'calc' | 'currency'>('calc');

  const open = (tab: 'calc' | 'currency' = 'calc') => {
    activeTab.value = tab;
    isOpen.value = true;
  };

  const close = () => {
    isOpen.value = false;
  };

  const toggle = (tab: 'calc' | 'currency' = 'calc') => {
    if (isOpen.value) {
      isOpen.value = false;
    } else {
      open(tab);
    }
  };

  return {
    isOpen,
    activeTab,
    open,
    close,
    toggle,
  };
});
