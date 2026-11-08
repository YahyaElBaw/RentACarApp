<template>
  <div class="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950 text-slate-100">
    <div class="w-full max-w-md bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl space-y-6">
      <!-- Header -->
      <div class="text-center space-y-2">
        <div class="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-xl shadow-indigo-500/30">
          <Navigation class="w-7 h-7 text-white" />
        </div>
        <h1 class="text-2xl font-black tracking-tight text-white">
          AutoTrack <span class="text-indigo-400">LIVE</span>
        </h1>
        <p class="text-xs text-slate-400">
          Car Rental Fleet Real-Time GPS Tracking
        </p>
      </div>

      <!-- Error message -->
      <div
        v-if="authStore.error"
        class="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2"
      >
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span>{{ authStore.error }}</span>
      </div>

      <!-- Form -->
      <form @submit.prevent="handleSubmit" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            CIN or Email
          </label>
          <div class="relative">
            <Mail class="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              v-model="email"
              type="text"
              required
              placeholder="e.g. 12345678 or admin@rentcar.com"
              class="w-full pl-10 pr-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Phone / Password
          </label>
          <div class="relative">
            <Lock class="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              v-model="password"
              type="password"
              required
              placeholder="e.g. 98765432 or password123"
              class="w-full pl-10 pr-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            />
          </div>
        </div>

        <button
          type="submit"
          :disabled="authStore.loading"
          class="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <span v-if="authStore.loading" class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          <span>{{ authStore.loading ? 'Authenticating...' : 'Sign In to Fleet Live' }}</span>
        </button>
      </form>

      <!-- Quick Fill Demo Accounts (Loaded from .env) -->
      <div class="pt-4 border-t border-white/10 space-y-3">
        <p class="text-[11px] font-medium text-slate-400 text-center uppercase tracking-wider">
          Quick Demo Accounts (.env)
        </p>
        <div class="grid grid-cols-3 gap-2">
          <button
            type="button"
            @click="fillDemo('admin')"
            class="px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-center transition"
          >
            <div class="font-bold text-white">Admin</div>
            <div class="text-[10px] text-slate-400">All Cars</div>
          </button>
          <button
            type="button"
            @click="fillDemo('agent')"
            class="px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-center transition"
          >
            <div class="font-bold text-white">Agent</div>
            <div class="text-[10px] text-slate-400">Assigned</div>
          </button>
          <button
            type="button"
            @click="fillDemo('customer')"
            class="px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-center transition"
          >
            <div class="font-bold text-white">Customer</div>
            <div class="text-[10px] text-slate-400">1 Rented Car</div>
          </button>
        </div>

        <div v-if="rentalAppUrl" class="text-center pt-2">
          <a
            :href="rentalAppUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="text-[11px] text-indigo-400 hover:text-indigo-300 underline underline-offset-2 transition"
          >
            &larr; Return to Car Rental Management App
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { Navigation, Mail, Lock, AlertCircle } from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();

const defaultAdminEmail = import.meta.env.VITE_DEFAULT_ADMIN_EMAIL || 'admin@rental.com';
const defaultAdminPass = import.meta.env.VITE_DEFAULT_ADMIN_PASSWORD || 'password123';
const defaultAgentEmail = import.meta.env.VITE_DEFAULT_AGENT_EMAIL || 'agent@rental.com';
const defaultAgentPass = import.meta.env.VITE_DEFAULT_AGENT_PASSWORD || 'password123';
const defaultCustomerEmail = import.meta.env.VITE_DEFAULT_CUSTOMER_EMAIL || 'customer@rental.com';
const defaultCustomerPass = import.meta.env.VITE_DEFAULT_CUSTOMER_PASSWORD || 'password123';
const rentalAppUrl = import.meta.env.VITE_RENTAL_APP_URL || 'http://localhost:5173';

const email = ref(defaultAdminEmail);
const password = ref(defaultAdminPass);

function fillDemo(role: 'admin' | 'agent' | 'customer') {
  if (role === 'admin') {
    email.value = defaultAdminEmail;
    password.value = defaultAdminPass;
  } else if (role === 'agent') {
    email.value = defaultAgentEmail;
    password.value = defaultAgentPass;
  } else {
    email.value = defaultCustomerEmail;
    password.value = defaultCustomerPass;
  }
}

async function handleSubmit() {
  const success = await authStore.login(email.value, password.value);
  if (success) {
    router.push('/');
  }
}
</script>
