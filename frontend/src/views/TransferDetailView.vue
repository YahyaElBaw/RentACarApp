<template>
  <div class="space-y-6 pb-10">
    <!-- Loading -->
    <div v-if="loading" class="py-24 flex flex-col items-center justify-center gap-3">
      <Loader2 class="w-8 h-8 text-[#4F46E5] animate-spin" />
      <p class="text-xs font-semibold text-slate-400 uppercase tracking-widest">Chargement du dossier...</p>
    </div>

    <!-- Error / Not Found -->
    <Card v-else-if="!transfer" class="p-12 text-center space-y-4">
      <AlertCircle class="w-10 h-10 text-rose-500 mx-auto" />
      <h2 class="text-lg font-bold text-slate-900">Transfert ou excursion introuvable</h2>
      <p class="text-xs text-slate-500">Le dossier demandé n'existe pas ou a été supprimé.</p>
      <Button variant="outline" @click="router.push('/transfers')" class="rounded-[12px]">
        <ChevronLeft class="w-4 h-4 mr-1.5" /> Retour aux transferts
      </Button>
    </Card>

    <!-- Main Detail View -->
    <template v-else>
      <!-- Top Header & Action Buttons -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="flex items-start sm:items-center gap-3">
          <Button variant="outline" size="icon" @click="router.push('/transfers')" class="h-10 w-10 rounded-[12px] shrink-0">
            <ChevronLeft class="w-4 h-4" />
          </Button>
          <div>
            <div class="flex items-center gap-2.5 flex-wrap">
              <h1 class="ds-page-title font-mono">{{ transfer.numTransfer }}</h1>
              <Badge :class="transfer.type === 'excursion' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200'">
                {{ transfer.type === 'excursion' ? 'Excursion' : 'Transfert' }}
              </Badge>
              <Badge :class="statusBadgeClass(transfer.status)">
                {{ statusLabel(transfer.status) }}
              </Badge>
            </div>
            <p class="ds-caption mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>{{ formatDateFull(transfer.date) }} à {{ formatTimeShort(transfer.date) }}</span>
              <span>·</span>
              <span>{{ currentAgency?.name || 'Agence' }}</span>
              <template v-if="createdByName">
                <span>·</span>
                <span>Créé par <strong class="text-slate-700">{{ createdByName }}</strong></span>
              </template>
            </p>
          </div>
        </div>

        <!-- 3 Document Buttons -->
        <div class="flex flex-wrap items-center gap-2.5">
          <Button
            @click="openPreview('mission')"
            class="h-10 px-4 ds-brand-gradient text-white rounded-[12px] font-semibold gap-2 shadow-[var(--ds-shadow-primary)]"
          >
            <FileCheck2 class="w-4 h-4" />
            Ordre de mission
          </Button>
          <Button
            variant="outline"
            @click="openPreview('archive')"
            class="h-10 px-4 rounded-[12px] font-semibold gap-2 bg-white border-slate-200 hover:bg-slate-50"
          >
            <Printer class="w-4 h-4 text-slate-600" />
            Imprimer (Archive)
          </Button>
          <Button
            variant="outline"
            @click="downloadPdf"
            class="h-10 px-4 rounded-[12px] font-semibold gap-2 bg-white border-indigo-200 text-indigo-700 hover:bg-indigo-50"
          >
            <FileDown class="w-4 h-4" />
            Document PDF
          </Button>
        </div>
      </div>

      <!-- Summary KPIs -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card class="p-4 flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-[12px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
            <Navigation class="w-5 h-5" />
          </div>
          <div class="min-w-0">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Itinéraire</p>
            <p class="text-sm font-bold text-slate-900 truncate">{{ transfer.start }} → {{ transfer.end }}</p>
          </div>
        </Card>

        <Card class="p-4 flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-[12px] bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Car class="w-5 h-5" />
          </div>
          <div class="min-w-0">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Véhicule</p>
            <p class="text-sm font-bold text-slate-900 truncate">
              {{ transfer.car ? `${transfer.car.brand} ${transfer.car.model}` : 'Non assigné' }}
            </p>
            <p v-if="transfer.car?.matricule" class="text-[11px] font-mono text-slate-500">{{ transfer.car.matricule }}</p>
          </div>
        </Card>

        <Card class="p-4 flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-[12px] bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Banknote class="w-5 h-5" />
          </div>
          <div>
            <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Prix donné</p>
            <p class="text-xl font-black font-mono text-emerald-700">{{ Number(transfer.price || 0).toFixed(0) }} <span class="text-xs font-bold">TND</span></p>
          </div>
        </Card>
      </div>

      <!-- 2-Column Details -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <!-- Left: Chauffeur & Véhicule -->
        <Card class="p-5 space-y-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <div class="flex items-center gap-2">
              <UserCheck class="w-4 h-4 text-[#4F46E5]" />
              <h2 class="text-sm font-bold uppercase tracking-wider text-slate-800">Chauffeur &amp; Véhicule</h2>
            </div>
            <Badge v-if="transfer.chauffeur?.isChauffeur" class="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px]">
              Badge Chauffeur
            </Badge>
          </div>

          <div class="space-y-3 text-xs">
            <div class="grid grid-cols-2 gap-3 bg-[#F4F5FB]/70 p-3.5 rounded-[12px]">
              <div>
                <p class="text-[10px] font-bold uppercase text-slate-400">Chauffeur</p>
                <p class="font-bold text-slate-900 mt-0.5">{{ getClientDisplayName(transfer.chauffeur) || 'Non renseigné' }}</p>
              </div>
              <div>
                <p class="text-[10px] font-bold uppercase text-slate-400">Téléphone</p>
                <p class="font-mono font-semibold text-slate-700 mt-0.5">{{ formatPhone(transfer.chauffeur) }}</p>
              </div>
              <div>
                <p class="text-[10px] font-bold uppercase text-slate-400">{{ idLabel(transfer.chauffeur) }}</p>
                <p class="font-mono font-semibold text-slate-700 mt-0.5">{{ transfer.chauffeur?.cin || '—' }}</p>
              </div>
              <div>
                <p class="text-[10px] font-bold uppercase text-slate-400">Permis de conduire</p>
                <p class="font-mono font-semibold text-slate-700 mt-0.5">{{ transfer.chauffeur?.drivingLicense || '—' }}</p>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-[12px]">
              <div>
                <p class="text-[10px] font-bold uppercase text-slate-400">Véhicule</p>
                <p class="font-bold text-slate-900 mt-0.5">{{ transfer.car ? `${transfer.car.brand} ${transfer.car.model}` : '—' }}</p>
              </div>
              <div>
                <p class="text-[10px] font-bold uppercase text-slate-400">Matricule</p>
                <p class="font-mono font-bold text-slate-800 mt-0.5">{{ transfer.car?.matricule || '—' }}</p>
              </div>
              <div>
                <p class="text-[10px] font-bold uppercase text-slate-400">Couleur</p>
                <p class="font-semibold text-slate-700 mt-0.5">{{ formatCarColorName(transfer.car?.color) || '—' }}</p>
              </div>
              <div>
                <p class="text-[10px] font-bold uppercase text-slate-400">Agence</p>
                <p class="font-semibold text-slate-700 mt-0.5">{{ currentAgency?.name || '—' }}</p>
              </div>
            </div>
          </div>
        </Card>

        <!-- Right: Client & Description -->
        <Card class="p-5 space-y-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <div class="flex items-center gap-2">
              <User class="w-4 h-4 text-[#4F46E5]" />
              <h2 class="text-sm font-bold uppercase tracking-wider text-slate-800">Client &amp; Description</h2>
            </div>
          </div>

          <div v-if="transfer.client" class="grid grid-cols-2 gap-3 bg-[#F4F5FB]/70 p-3.5 rounded-[12px] text-xs">
            <div>
              <p class="text-[10px] font-bold uppercase text-slate-400">Client</p>
              <p class="font-bold text-slate-900 mt-0.5">{{ getClientDisplayName(transfer.client) }}</p>
            </div>
            <div>
              <p class="text-[10px] font-bold uppercase text-slate-400">Téléphone</p>
              <p class="font-mono font-semibold text-slate-700 mt-0.5">{{ formatPhone(transfer.client) }}</p>
            </div>
            <div>
              <p class="text-[10px] font-bold uppercase text-slate-400">{{ idLabel(transfer.client) }}</p>
              <p class="font-mono font-semibold text-slate-700 mt-0.5">{{ transfer.client.cin || '—' }}</p>
            </div>
            <div>
              <p class="text-[10px] font-bold uppercase text-slate-400">Nationalité</p>
              <p class="font-semibold text-slate-700 mt-0.5">{{ transfer.client.nationality || '—' }}</p>
            </div>
            <div class="col-span-2" v-if="transfer.client.address">
              <p class="text-[10px] font-bold uppercase text-slate-400">Adresse</p>
              <p class="font-medium text-slate-700 mt-0.5">{{ transfer.client.address }}</p>
            </div>
          </div>
          <div v-else class="bg-slate-50 border border-dashed border-slate-200 rounded-[12px] p-4 text-xs text-slate-500 italic">
            Aucun client spécifique rattaché à ce service.
          </div>

          <div class="space-y-1.5">
            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Description / Remarques complètes</p>
            <div class="bg-slate-50 border border-slate-200/80 rounded-[12px] p-3.5 text-xs text-slate-700 whitespace-pre-line min-h-[92px]">
              {{ transfer.description?.trim() ? transfer.description : 'Aucune description enregistrée.' }}
            </div>
          </div>
        </Card>
      </div>
    </template>

    <!-- Document Preview Modal (Ordre de mission OR Archive Bureau) -->
    <Dialog v-model:open="showPreviewModal">
      <DialogContent hideClose class="w-[95vw] sm:max-w-4xl max-h-[92vh] flex flex-col bg-slate-100 border-0 rounded-[20px] p-0 overflow-hidden">
        <div class="px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <DialogTitle class="text-sm font-bold text-slate-900">
              {{ previewMode === 'mission' ? `Ordre de Mission — ${transfer?.numTransfer}` : `Fiche Archive Bureau — ${transfer?.numTransfer}` }}
            </DialogTitle>
            <p class="text-[11px] text-slate-500">
              {{ previewMode === 'mission' ? 'Document réglementaire avec double signature (Client & Agence)' : 'Document complet d’archivage incluant description et détails' }}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <Button @click="printCurrentDocument" class="h-9 px-4 ds-brand-gradient text-white rounded-[10px] text-xs font-semibold gap-1.5">
              <Printer class="w-3.5 h-3.5" /> Imprimer
            </Button>
            <Button variant="outline" @click="downloadPdf" class="h-9 px-3 rounded-[10px] text-xs font-semibold gap-1.5 bg-white">
              <FileDown class="w-3.5 h-3.5" /> PDF
            </Button>
            <button type="button" @click="showPreviewModal = false" class="w-8 h-8 rounded-[8px] bg-slate-100 hover:bg-slate-200 flex items-center justify-center">
              <X class="w-4 h-4 text-slate-600" />
            </button>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto p-4 sm:p-6">
          <div ref="printableRef" class="bg-white max-w-[794px] mx-auto shadow-md rounded-[8px] p-8 text-slate-900 space-y-5 border border-slate-200">
            <!-- Agency Header -->
            <div class="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <h2 class="text-lg font-black uppercase tracking-tight text-slate-900">{{ currentAgency?.name || 'DJERBA RENT A CAR' }}</h2>
                <p class="text-[11px] text-slate-600 mt-0.5">{{ currentAgency?.address || 'Djerba, Tunisie' }}</p>
                <p class="text-[11px] text-slate-600">
                  <span v-if="currentAgency?.phone">Tél: {{ currentAgency.phone }}</span>
                  <span v-if="currentAgency?.mf"> · MF: {{ currentAgency.mf }}</span>
                  <span v-if="currentAgency?.rc"> · RC: {{ currentAgency.rc }}</span>
                </p>
              </div>
              <div class="text-right">
                <div class="inline-block px-3 py-1 rounded bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest">
                  {{ previewMode === 'mission' ? 'ORDRE DE MISSION' : 'ARCHIVE BUREAU' }}
                </div>
                <p class="font-mono font-black text-sm text-indigo-700 mt-1.5">{{ transfer?.numTransfer }}</p>
                <p class="text-[10px] text-slate-500">Édité le {{ new Date().toLocaleDateString('fr-FR') }}</p>
              </div>
            </div>

            <!-- Service Summary Grid -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
              <div>
                <p class="text-[9px] font-bold uppercase text-slate-400">Type de service</p>
                <p class="font-bold text-slate-900">{{ transfer?.type === 'excursion' ? 'Excursion' : 'Transfert' }}</p>
              </div>
              <div>
                <p class="text-[9px] font-bold uppercase text-slate-400">Date &amp; Heure</p>
                <p class="font-bold text-slate-900">{{ formatDateFull(transfer?.date) }} · {{ formatTimeShort(transfer?.date) }}</p>
              </div>
              <div>
                <p class="text-[9px] font-bold uppercase text-slate-400">Statut</p>
                <p class="font-bold text-slate-900">{{ statusLabel(transfer?.status || '') }}</p>
              </div>
              <div>
                <p class="text-[9px] font-bold uppercase text-slate-400">Montant convenu</p>
                <p class="font-mono font-black text-emerald-700">{{ Number(transfer?.price || 0).toFixed(0) }} TND</p>
              </div>
            </div>

            <!-- Route -->
            <div class="border border-slate-200 rounded-lg p-3.5 text-xs">
              <p class="text-[9px] font-bold uppercase text-slate-400 mb-1">Itinéraire de la mission</p>
              <p class="font-bold text-sm text-slate-900">{{ transfer?.start }} → {{ transfer?.end }}</p>
            </div>

            <!-- Chauffeur, Vehicle & Client Table -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div class="border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                <p class="text-[10px] font-black uppercase tracking-wider text-indigo-700 border-b border-slate-100 pb-1">Chauffeur &amp; Véhicule</p>
                <p><span class="text-slate-500">Chauffeur :</span> <strong>{{ getClientDisplayName(transfer?.chauffeur) }}</strong></p>
                <p><span class="text-slate-500">{{ idLabel(transfer?.chauffeur) }} :</span> <span class="font-mono">{{ transfer?.chauffeur?.cin || '—' }}</span></p>
                <p><span class="text-slate-500">Permis :</span> <span class="font-mono">{{ transfer?.chauffeur?.drivingLicense || '—' }}</span></p>
                <p><span class="text-slate-500">Tél. :</span> <span class="font-mono">{{ formatPhone(transfer?.chauffeur) }}</span></p>
                <div class="pt-1 border-t border-slate-100 mt-1">
                  <p><span class="text-slate-500">Véhicule :</span> <strong>{{ transfer?.car ? `${transfer.car.brand} ${transfer.car.model}` : '—' }}</strong></p>
                  <p><span class="text-slate-500">Matricule :</span> <strong class="font-mono">{{ transfer?.car?.matricule || '—' }}</strong> <span v-if="transfer?.car?.color">({{ formatCarColorName(transfer.car.color) }})</span></p>
                </div>
              </div>

              <div class="border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                <p class="text-[10px] font-black uppercase tracking-wider text-indigo-700 border-b border-slate-100 pb-1">Client / Passager</p>
                <template v-if="transfer?.client">
                  <p><span class="text-slate-500">Nom &amp; Prénom :</span> <strong>{{ getClientDisplayName(transfer.client) }}</strong></p>
                  <p><span class="text-slate-500">{{ idLabel(transfer.client) }} :</span> <span class="font-mono">{{ transfer.client.cin || '—' }}</span></p>
                  <p><span class="text-slate-500">Tél. :</span> <span class="font-mono">{{ formatPhone(transfer.client) }}</span></p>
                  <p v-if="transfer.client.nationality"><span class="text-slate-500">Nationalité :</span> {{ transfer.client.nationality }}</p>
                  <p v-if="transfer.client.address"><span class="text-slate-500">Adresse :</span> {{ transfer.client.address }}</p>
                </template>
                <p v-else class="text-slate-400 italic pt-2">Service effectué sans fiche client associée.</p>
              </div>
            </div>

            <!-- Full Description (Archive Bureau only, hidden in Ordre de Mission) -->
            <div v-if="previewMode === 'archive'" class="border border-slate-200 rounded-lg p-3.5 text-xs">
              <p class="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Description / Remarques</p>
              <p class="text-slate-700 whitespace-pre-line">{{ transfer?.description?.trim() ? transfer.description : 'Aucune remarque.' }}</p>
            </div>

            <!-- Regulatory Rules (for Ordre de Mission) -->
            <div v-if="previewMode === 'mission'" class="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-[10px] text-slate-600 space-y-1 leading-relaxed">
              <p class="font-black uppercase tracking-wider text-slate-800 mb-1">Règlement &amp; Clauses de l'Ordre de Mission</p>
              <p>• Le présent ordre de mission autorise exclusivement le chauffeur désigné à effectuer le trajet indiqué à bord du véhicule mentionné ci-dessus.</p>
              <p>• Le chauffeur s'engage à respecter strictement le code de la route, les horaires convenus et la réglementation du transport touristique en vigueur.</p>
              <p>• Le véhicule doit être utilisé uniquement pour la prestation définie ; toute modification d'itinéraire ou prolongation nécessite l'accord préalable de l'agence.</p>
              <p>• Le client et l'agence attestent par leurs signatures l'exactitude des informations et la bonne exécution du service.</p>
            </div>

            <!-- Archive Metadata (for Archive Bureau) -->
            <div v-else class="bg-slate-50 border border-slate-200 rounded-lg p-3 text-[10px] text-slate-500 flex flex-wrap justify-between gap-2">
              <span>Créé le : <strong>{{ formatDateFull(transfer?.createdAt) }}</strong></span>
              <span>Créé par : <strong>{{ createdByName || '—' }}</strong></span>
              <span>Réf. dossier : <strong class="font-mono">{{ transfer?.numTransfer }}</strong></span>
            </div>

            <!-- 2 Signature Boxes (Ordre de Mission only, removed from Archive) -->
            <div v-if="previewMode === 'mission'" class="grid grid-cols-2 gap-6 pt-2">
              <div class="border border-slate-300 rounded-lg p-4 h-28 flex flex-col justify-between">
                <p class="text-[10px] font-black uppercase tracking-widest text-slate-600">Signature du Client</p>
                <p class="text-[9px] text-slate-400 italic">Lu et approuvé</p>
              </div>
              <div class="relative border border-slate-300 rounded-lg p-4 h-28 flex flex-col justify-between overflow-hidden">
                <p class="relative z-10 text-[10px] font-black uppercase tracking-widest text-slate-600">
                  Pour l'Agence {{ currentAgency?.name || 'DJERBA RENT A CAR' }}
                </p>
                <div class="relative z-10 flex items-end justify-between">
                  <p class="text-[9px] text-slate-400 italic">Cachet et signature autorisée</p>
                  <span class="text-[11px] font-black uppercase tracking-wider text-blue-700/25 border-2 border-blue-700/25 px-2 py-0.5 rounded -rotate-6 select-none">
                    {{ currentAgency?.name || 'AGENCE' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ChevronLeft, Navigation, Car, Banknote, User, UserCheck,
  FileCheck2, Printer, FileDown, Loader2, AlertCircle, X
} from 'lucide-vue-next';
import { transferApi, agenceApi, carApi, clientApi, userApi } from '@/api';
import { formatCarColorName } from '@/lib/carColors';
import { useAuthStore } from '@/stores/auth';
import { useToast } from 'primevue/usetoast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();

const loading = ref(true);
const transfer = ref<any>(null);
const agencies = ref<any[]>([]);
const fallbackCarAgence = ref<any>(null);
const fallbackCreatedByName = ref('');
const showPreviewModal = ref(false);
const previewMode = ref<'mission' | 'archive'>('mission');
const printableRef = ref<HTMLElement | null>(null);

const currentAgency = computed(() => {
  const carAgence = transfer.value?.car?.agence || fallbackCarAgence.value;
  if (carAgence && typeof carAgence === 'object' && carAgence.name) {
    return carAgence;
  }
  if (!agencies.value.length) return null;
  if (carAgence) {
    const id = typeof carAgence === 'object' ? carAgence._id : carAgence;
    const found = agencies.value.find(a => String(a._id) === String(id));
    if (found) return found;
  }
  return agencies.value[0];
});

const createdByName = computed(() => {
  const u = transfer.value?.createdBy;
  if (u && typeof u === 'object') {
    const name = `${u.firstName || ''} ${u.lastName || ''}`.trim();
    if (name) return name;
  }
  return fallbackCreatedByName.value;
});

const getClientDisplayName = (c: any) => {
  if (!c) return '';
  const full = `${c.lastName || ''} ${c.firstName || ''}`.trim();
  return full || c.cin || c.phone || 'Client';
};

const formatPhone = (c: any) => {
  if (!c?.phone) return '—';
  return c.phoneCountryCode ? `${c.phoneCountryCode} ${c.phone}` : c.phone;
};

const idLabel = (c: any) => {
  if (!c) return 'CIN / Passeport';
  if (c.idCardType === 'passport') return 'Passeport';
  if (c.idCardType === 'carte_sejour') return 'Carte de séjour';
  return 'CIN';
};

const formatDateFull = (val: string | Date | undefined) => {
  if (!val) return '—';
  const d = new Date(val);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatTimeShort = (val: string | Date | undefined) => {
  if (!val) return '';
  const d = new Date(val);
  return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

const statusLabel = (status: string) => {
  if (status === 'completed') return 'Terminé';
  if (status === 'pending') return 'En attente';
  if (status === 'cancelled') return 'Annulé';
  return status || '—';
};

const statusBadgeClass = (status: string) => {
  if (status === 'completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'pending') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
};

const openPreview = (mode: 'mission' | 'archive') => {
  previewMode.value = mode;
  showPreviewModal.value = true;
};

const printCurrentDocument = () => {
  if (!printableRef.value) return;
  const printWin = window.open('', '_blank', 'width=900,height=750');
  if (!printWin) {
    toast.add({ severity: 'warn', summary: 'Pop-up bloquée', detail: "Veuillez autoriser l'ouverture de la fenêtre d'impression.", life: 3500 });
    return;
  }
  const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
    .map(el => el.outerHTML)
    .join('\n');
  printWin.document.write(`
    <!DOCTYPE html>
    <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <title>${previewMode.value === 'mission' ? 'Ordre de Mission' : 'Archive Bureau'} - ${transfer.value?.numTransfer || ''}</title>
        ${styles}
        <style>
          @page { size: A4; margin: 12mm; }
          body { background: #fff !important; margin: 0; padding: 0; }
        </style>
      </head>
      <body>
        ${printableRef.value.outerHTML}
      </body>
    </html>
  `);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => {
    printWin.print();
    printWin.close();
  }, 350);
};

const downloadPdf = () => {
  if (!transfer.value) return;
  const t = transfer.value;
  const agency = currentAgency.value;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text((agency?.name || 'DJERBA RENT A CAR').toUpperCase(), margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  const agencyContact = [agency?.address, agency?.phone ? `Tél: ${agency.phone}` : '', agency?.mf ? `MF: ${agency.mf}` : '']
    .filter(Boolean)
    .join('  |  ');
  doc.text(agencyContact || 'Service Transferts & Excursions', margin, 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text('ORDRE DE MISSION', pageWidth - margin, 13, { align: 'right' });
  doc.setFontSize(10);
  doc.setTextColor(165, 180, 252);
  doc.text(t.numTransfer || '', pageWidth - margin, 20, { align: 'right' });
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(`Édité le ${new Date().toLocaleDateString('fr-FR')}`, pageWidth - margin, 26, { align: 'right' });

  // Service Summary Table
  autoTable(doc, {
    startY: 38,
    margin: { left: margin, right: margin },
    head: [['TYPE DE SERVICE', 'DATE & HEURE', 'ITINÉRAIRE', 'STATUT', 'PRIX (TND)']],
    body: [[
      t.type === 'excursion' ? 'Excursion' : 'Transfert',
      `${formatDateFull(t.date)} ${formatTimeShort(t.date)}`,
      `${t.start || ''} -> ${t.end || ''}`,
      statusLabel(t.status),
      `${Number(t.price || 0).toFixed(0)} TND`
    ]],
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 8.5, cellPadding: 3.5, textColor: [30, 41, 59] },
    columnStyles: { 4: { halign: 'right', fontStyle: 'bold', textColor: [5, 150, 105] } }
  });

  // Chauffeur, Vehicle & Client Table
  const afterSummaryY = (doc as any).lastAutoTable.finalY + 6;
  autoTable(doc, {
    startY: afterSummaryY,
    margin: { left: margin, right: margin },
    head: [['CHAUFFEUR & VÉHICULE', 'CLIENT / PASSAGER']],
    body: [[
      [
        `Chauffeur : ${getClientDisplayName(t.chauffeur) || '—'}`,
        `${idLabel(t.chauffeur)} : ${t.chauffeur?.cin || '—'}`,
        `Permis : ${t.chauffeur?.drivingLicense || '—'}`,
        `Tél. : ${formatPhone(t.chauffeur)}`,
        `Véhicule : ${t.car ? `${t.car.brand} ${t.car.model}` : '—'}`,
        `Matricule : ${t.car?.matricule || '—'}${t.car?.color ? ` (${formatCarColorName(t.car.color)})` : ''}`
      ].join('\n'),
      t.client
        ? [
            `Nom : ${getClientDisplayName(t.client)}`,
            `${idLabel(t.client)} : ${t.client.cin || '—'}`,
            `Tél. : ${formatPhone(t.client)}`,
            t.client.nationality ? `Nationalité : ${t.client.nationality}` : '',
            t.client.address ? `Adresse : ${t.client.address}` : ''
          ].filter(Boolean).join('\n')
        : 'Service effectué sans client spécifique.'
    ]],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    styles: { fontSize: 8.5, cellPadding: 4, textColor: [30, 41, 59], valign: 'top' }
  });

  // Regulatory rules
  const currentY = (doc as any).lastAutoTable.finalY + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text("RÈGLEMENT & CLAUSES DE L'ORDRE DE MISSION", margin, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  const rules = [
    "• Le présent ordre de mission autorise exclusivement le chauffeur désigné à effectuer le trajet indiqué à bord du véhicule mentionné.",
    "• Le chauffeur s'engage à respecter le code de la route, les horaires convenus et la réglementation en vigueur.",
    "• Toute modification d'itinéraire ou prolongation nécessite l'accord préalable de l'agence.",
    "• Le client et l'agence attestent par leurs signatures l'exactitude des informations et la bonne exécution du service."
  ];
  let ruleY = currentY + 5;
  rules.forEach((r) => {
    const lines = doc.splitTextToSize(r, pageWidth - margin * 2);
    doc.text(lines, margin, ruleY);
    ruleY += lines.length * 4;
  });

  // Signatures
  const sigY = Math.max(ruleY + 8, 230);
  const boxW = (pageWidth - margin * 2 - 10) / 2;
  doc.setDrawColor(148, 163, 184);
  doc.rect(margin, sigY, boxW, 28);
  doc.rect(margin + boxW + 10, sigY, boxW, 28);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('SIGNATURE DU CLIENT', margin + 4, sigY + 6);
  doc.text(`POUR L'AGENCE ${(agency?.name || '').toUpperCase()}`, margin + boxW + 14, sigY + 6);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Lu et approuvé', margin + 4, sigY + 24);
  doc.text('Cachet et signature autorisée', margin + boxW + 14, sigY + 24);

  doc.save(`Ordre_Mission_${t.numTransfer || 'transfert'}.pdf`);
  toast.add({ severity: 'success', summary: 'PDF généré', detail: `Ordre_Mission_${t.numTransfer}.pdf téléchargé.`, life: 2500 });
};

onMounted(async () => {
  loading.value = true;
  try {
    const id = String(route.params.id || '');
    const [trRes, agRes] = await Promise.allSettled([
      transferApi.getOne(id),
      agenceApi.getAll()
    ]);
    transfer.value = trRes.status === 'fulfilled' ? trRes.value : null;
    agencies.value = agRes.status === 'fulfilled' && Array.isArray(agRes.value) ? agRes.value : [];
    if (transfer.value?.car?._id && !transfer.value?.car?.agence) {
      const carRes = await carApi.getOne(transfer.value.car._id).catch(() => null);
      if (carRes?.agence) fallbackCarAgence.value = carRes.agence;
    }
    if (transfer.value?.chauffeur?._id && !transfer.value?.chauffeur?.drivingLicense) {
      const chRes = await clientApi.getOne(transfer.value.chauffeur._id).catch(() => null);
      if (chRes) transfer.value.chauffeur = { ...transfer.value.chauffeur, ...chRes };
    }
    if (transfer.value?.client?._id && !transfer.value?.client?.address) {
      const clRes = await clientApi.getOne(transfer.value.client._id).catch(() => null);
      if (clRes) transfer.value.client = { ...transfer.value.client, ...clRes };
    }
    const rawCreatedBy = transfer.value?.createdBy;
    if (rawCreatedBy && typeof rawCreatedBy === 'string') {
      const me: any = authStore.user;
      if (me && String(me.id || me._id) === String(rawCreatedBy)) {
        fallbackCreatedByName.value = `${me.firstName || ''} ${me.lastName || ''}`.trim();
      } else {
        const usersList = await userApi.getAll().catch(() => []);
        const found = Array.isArray(usersList)
          ? usersList.find((u: any) => String(u._id || u.id) === String(rawCreatedBy))
          : null;
        if (found) {
          fallbackCreatedByName.value = `${found.firstName || ''} ${found.lastName || ''}`.trim();
        }
      }
    }
  } finally {
    loading.value = false;
  }
});
</script>
