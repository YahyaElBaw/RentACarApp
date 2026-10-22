<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500">
    <p class="text-xs font-bold uppercase tracking-widest">Redirection vers le tableau de bord...</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
onMounted(() => {
  router.replace('/')
})
</script>
