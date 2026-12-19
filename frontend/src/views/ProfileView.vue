<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { userApi } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { useToast } from 'primevue/usetoast'
import { UserCircle2, KeyRound, Eye, EyeOff, Loader2, Check } from 'lucide-vue-next'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const toast = useToast()
const authStore = useAuthStore()

const loading = ref(true)
const savingProfile = ref(false)
const savingPassword = ref(false)

const profileForm = reactive({
  firstName: '',
  lastName: '',
  cin: '',
  phone: '',
})

const pwdForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const showPwd = reactive({
  current: false,
  new: false,
  confirm: false,
})

const loadProfile = async () => {
  loading.value = true
  try {
    const profile = await userApi.profile()
    if (profile) {
      profileForm.firstName = profile.firstName || ''
      profileForm.lastName = profile.lastName || ''
      profileForm.cin = profile.cin || ''
      profileForm.phone = profile.phone || ''
    }
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || 'Impossible de charger votre profil.',
      life: 3500,
    })
  } finally {
    loading.value = false
  }
}

const saveProfile = async () => {
  savingProfile.value = true
  try {
    const updated = await userApi.updateProfile({
      firstName: profileForm.firstName,
      lastName: profileForm.lastName,
      phone: profileForm.phone,
    })
    profileForm.cin = updated?.cin || profileForm.cin
    if (authStore.user) {
      authStore.user.firstName = updated?.firstName ?? profileForm.firstName
      authStore.user.lastName = updated?.lastName ?? profileForm.lastName
    }
    toast.add({
      severity: 'success',
      summary: 'Profil mis à jour',
      detail: 'Vos informations personnelles ont été enregistrées.',
      life: 3000,
    })
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || 'Erreur lors de la mise à jour du profil.',
      life: 4000,
    })
  } finally {
    savingProfile.value = false
  }
}

const savePassword = async () => {
  if (!pwdForm.currentPassword || !pwdForm.newPassword) {
    toast.add({
      severity: 'warn',
      summary: 'Champs requis',
      detail: 'Saisissez votre mot de passe actuel et le nouveau.',
      life: 3000,
    })
    return
  }
  if (pwdForm.newPassword !== pwdForm.confirmPassword) {
    toast.add({
      severity: 'warn',
      summary: 'Confirmation',
      detail: 'Le nouveau mot de passe et sa confirmation ne correspondent pas.',
      life: 3000,
    })
    return
  }
  savingPassword.value = true
  try {
    await userApi.changePassword({
      currentPassword: pwdForm.currentPassword,
      newPassword: pwdForm.newPassword,
    })
    pwdForm.currentPassword = ''
    pwdForm.newPassword = ''
    pwdForm.confirmPassword = ''
    toast.add({
      severity: 'success',
      summary: 'Mot de passe modifié',
      detail: 'Votre mot de passe a été changé avec succès.',
      life: 3500,
    })
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || 'Erreur lors du changement de mot de passe.',
      life: 4000,
    })
  } finally {
    savingPassword.value = false
  }
}

onMounted(() => {
  void loadProfile()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3.5 ds-card-enter" style="--stagger: 0">
      <div class="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
        <UserCircle2 class="w-5 h-5 stroke-[1.75]" />
      </div>
      <div>
        <h1 class="ds-page-title">Mon profil</h1>
        <p class="text-[13px] text-[var(--ds-text-secondary)] mt-0.5">
          Vos informations personnelles et la sécurité de votre compte
        </p>
      </div>
    </div>

    <div v-if="loading" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="h-80 rounded-[20px] bg-white/80 animate-pulse"></div>
      <div class="h-80 rounded-[20px] bg-white/80 animate-pulse"></div>
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Left Column: User Details -->
      <Card class="h-full flex flex-col bg-white rounded-[20px] border-0 shadow-[var(--ds-shadow-card)] ds-card-enter" style="--stagger: 1">
        <CardHeader class="p-6 pb-4 border-b border-[var(--ds-border)]">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-[12px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
              <UserCircle2 class="w-5 h-5 stroke-[1.75]" />
            </div>
            <div>
              <CardTitle class="font-display text-[18px] font-semibold text-[var(--ds-text)]">
                Informations personnelles
              </CardTitle>
              <CardDescription class="text-[13px] text-[var(--ds-text-secondary)] mt-0.5">
                Identifiant et coordonnées de votre compte
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent class="p-6 space-y-4 flex-1 flex flex-col">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <Label class="text-[12px] font-medium text-[var(--ds-text)]">Prénom</Label>
              <Input
                v-model="profileForm.firstName"
                placeholder="Votre prénom"
                class="h-11 rounded-[12px] bg-[#F4F5FB] border-[var(--ds-border)] text-[14px]"
              />
            </div>
            <div class="space-y-1.5">
              <Label class="text-[12px] font-medium text-[var(--ds-text)]">Nom</Label>
              <Input
                v-model="profileForm.lastName"
                placeholder="Votre nom"
                class="h-11 rounded-[12px] bg-[#F4F5FB] border-[var(--ds-border)] text-[14px]"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <Label class="text-[12px] font-medium text-[var(--ds-text)]">UID / CIN (Identifiant)</Label>
            <Input
              v-model="profileForm.cin"
              disabled
              class="h-11 rounded-[12px] bg-[#F4F5FB]/70 border-[var(--ds-border)] font-mono ds-num text-[14px] text-[var(--ds-text-secondary)] cursor-not-allowed"
            />
          </div>

          <div class="space-y-1.5">
            <Label class="text-[12px] font-medium text-[var(--ds-text)]">Téléphone</Label>
            <Input
              v-model="profileForm.phone"
              placeholder="+216 ..."
              class="h-11 rounded-[12px] bg-[#F4F5FB] border-[var(--ds-border)] text-[14px] ds-num"
            />
          </div>

          <div class="mt-auto pt-2 flex justify-end">
            <Button
              @click="saveProfile"
              :disabled="savingProfile"
              class="ds-brand-gradient text-white rounded-[12px] h-10 px-5 text-[13px] font-semibold shadow-[var(--ds-shadow-primary)] cursor-pointer"
            >
              <Loader2 v-if="savingProfile" class="w-4 h-4 mr-2 animate-spin" />
              <Check v-else class="w-4 h-4 mr-1.5 stroke-[1.75]" />
              Enregistrer le profil
            </Button>
          </div>
        </CardContent>
      </Card>

      <!-- Right Column: Change Password -->
      <Card class="h-full flex flex-col bg-white rounded-[20px] border-0 shadow-[var(--ds-shadow-card)] ds-card-enter" style="--stagger: 2">
        <CardHeader class="p-6 pb-4 border-b border-[var(--ds-border)]">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-[12px] bg-[#FFFBEB] text-[#D97706] flex items-center justify-center shrink-0">
              <KeyRound class="w-5 h-5 stroke-[1.75]" />
            </div>
            <div>
              <CardTitle class="font-display text-[18px] font-semibold text-[var(--ds-text)]">
                Changer le mot de passe
              </CardTitle>
              <CardDescription class="text-[13px] text-[var(--ds-text-secondary)] mt-0.5">
                Mettez à jour votre mot de passe de connexion
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent class="p-6 space-y-4 flex-1 flex flex-col">
          <div class="space-y-1.5">
            <Label class="text-[12px] font-medium text-[var(--ds-text)]">Mot de passe actuel</Label>
            <div class="relative">
              <Input
                :type="showPwd.current ? 'text' : 'password'"
                v-model="pwdForm.currentPassword"
                autocomplete="current-password"
                placeholder="••••••••"
                class="h-11 rounded-[12px] bg-[#F4F5FB] border-[var(--ds-border)] pr-10 text-[14px]"
              />
              <button
                type="button"
                @click="showPwd.current = !showPwd.current"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] p-1 cursor-pointer"
              >
                <EyeOff v-if="showPwd.current" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <Label class="text-[12px] font-medium text-[var(--ds-text)]">Nouveau mot de passe</Label>
            <div class="relative">
              <Input
                :type="showPwd.new ? 'text' : 'password'"
                v-model="pwdForm.newPassword"
                autocomplete="new-password"
                placeholder="••••••••"
                class="h-11 rounded-[12px] bg-[#F4F5FB] border-[var(--ds-border)] pr-10 text-[14px]"
              />
              <button
                type="button"
                @click="showPwd.new = !showPwd.new"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] p-1 cursor-pointer"
              >
                <EyeOff v-if="showPwd.new" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <Label class="text-[12px] font-medium text-[var(--ds-text)]">Confirmer le nouveau mot de passe</Label>
            <div class="relative">
              <Input
                :type="showPwd.confirm ? 'text' : 'password'"
                v-model="pwdForm.confirmPassword"
                autocomplete="new-password"
                placeholder="••••••••"
                class="h-11 rounded-[12px] bg-[#F4F5FB] border-[var(--ds-border)] pr-10 text-[14px]"
              />
              <button
                type="button"
                @click="showPwd.confirm = !showPwd.confirm"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] p-1 cursor-pointer"
              >
                <EyeOff v-if="showPwd.confirm" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>

          <div class="mt-auto pt-2 flex justify-end">
            <Button
              @click="savePassword"
              :disabled="savingPassword"
              class="h-10 px-5 rounded-[12px] bg-[#D97706] hover:bg-[#B45309] text-white text-[13px] font-semibold shadow-sm cursor-pointer"
            >
              <Loader2 v-if="savingPassword" class="w-4 h-4 mr-2 animate-spin" />
              Modifier le mot de passe
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
