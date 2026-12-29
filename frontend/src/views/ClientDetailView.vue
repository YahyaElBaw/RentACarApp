<template>
  <div v-if="client" class="space-y-6">
    <!-- Header -->
    <Card class="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ds-card-enter" style="--stagger: 0">
      <div class="flex items-center gap-4 min-w-0">
        <div class="w-12 h-12 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
          <User class="w-6 h-6 stroke-[1.75]" />
        </div>
        <div class="min-w-0 space-y-1">
          <div class="flex items-center gap-2.5 flex-wrap group">
            <template v-if="editingField === 'name'">
              <div class="flex gap-2">
                <Input v-model="tempValue" class="h-10 text-[18px] font-semibold" @keyup.enter="triggerSave('name')" />
                <Button size="icon" variant="ghost" @click="triggerSave('firstName')" class="text-[#059669]"><Check class="w-5 h-5" /></Button>
                <Button size="icon" variant="ghost" @click="cancelEditing" class="text-[#E11D48]"><X class="w-5 h-5" /></Button>
              </div>
            </template>
            <template v-else>
              <h1 class="ds-page-title truncate">
                {{ client.firstName }} {{ client.lastName }}
              </h1>
              <button v-if="authStore.isAdmin" @click="openEditModal" class="opacity-0 group-hover:opacity-100 p-1.5 bg-[#F4F5FB] hover:bg-[#E8EAF2] rounded-[10px] transition-opacity cursor-pointer" title="Modifier le client">
                <Pencil class="w-4 h-4 text-[var(--ds-text-secondary)]" />
              </button>
            </template>
            <div class="flex items-center gap-2 flex-wrap">
              <Badge :class="['px-3 py-1 rounded-full border text-[12px] font-medium', getStatusInfo(client.status).class]">
                 {{ getStatusInfo(client.status).label }}
              </Badge>
              <Badge
                v-if="client.isChauffeur"
                class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[12px] font-semibold bg-indigo-50 text-indigo-700 border-indigo-200"
              >
                <span class="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>
                Chauffeur
              </Badge>
            </div>
          </div>
          <div class="flex items-center gap-2 text-[12px] text-[var(--ds-text-secondary)]">
            <span class="ds-num">Client #{{ client._id.slice(-6).toUpperCase() }}</span>
            <span>·</span>
            <span :class="['font-medium', isComplete ? 'text-[#059669]' : 'text-[#D97706]']">
              {{ isComplete ? 'Dossier complet' : 'Dossier incomplet' }}
            </span>
          </div>
        </div>
      </div>

      <div v-if="authStore.isAdmin" class="flex flex-wrap items-center gap-2">
        <Button
          v-if="!isComplete"
          @click="showFinishInfoDialog = true"
          class="bg-[#D97706] hover:bg-[#B45309] text-white"
        >
          <AlertCircle class="w-4 h-4 stroke-[1.75]" />
          <span>Finaliser le dossier</span>
        </Button>
        <Button variant="secondary" @click="openEditModal">
          <Pencil class="w-4 h-4 stroke-[1.5]" />
          <span>Modifier</span>
        </Button>
        <Button @click="downloadPdf" variant="secondary">
          <Download class="w-4 h-4 stroke-[1.5]" />
          <span>PDF</span>
        </Button>
        <Button @click="deleteClient" variant="destructive-outline">
          Désactiver
        </Button>
      </div>
    </Card>

    <!-- Pending Changes Save Bar -->
    <div v-if="clientDirty" class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-slate-900 text-white px-6 py-4 rounded-3xl shadow-2xl animate-in slide-in-from-bottom-4 duration-500">
      <div class="flex items-center gap-2">
        <div class="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse"></div>
        <span class="text-[10px] font-black uppercase tracking-widest">Modifications non enregistrées</span>
      </div>
      <div class="h-8 w-px bg-white/20"></div>
      <Button @click="cancelProfileChanges" variant="ghost" class="h-10 px-4 rounded-xl text-white/70 hover:text-white hover:bg-white/10 font-black uppercase text-[9px] tracking-widest transition-all">Annuler</Button>
      <Button @click="openProfilePasswordDialog" :disabled="saving" class="h-10 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black uppercase text-[9px] tracking-widest shadow-lg transition-all gap-2">
        <Check v-if="!saving" class="w-4 h-4" />
        <Loader2 v-else class="w-4 h-4 animate-spin" />
        Enregistrer
      </Button>
    </div>

    <!-- Main Dossier Card -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <!-- Left: Profile & Contact -->
      <div class="lg:col-span-4 space-y-6">
        <Card class="border border-slate-200/50 shadow-2xl shadow-slate-200/20 bg-white/70 backdrop-blur-3xl rounded-[2.5rem] overflow-hidden">
          <CardContent class="p-8 space-y-8">
            <div class="flex flex-col items-center text-center space-y-4">
               <div class="relative">
                 <Avatar class="w-28 h-28 border-4 border-white shadow-2xl">
                   <AvatarFallback class="bg-indigo-50 text-indigo-600 font-black text-2xl">
                     {{ getInitials(client.firstName, client.lastName) }}
                   </AvatarFallback>
                 </Avatar>
                 <div :class="['absolute bottom-1 right-1 w-7 h-7 rounded-full border-4 border-white shadow-lg', getStatusInfo(client.status).dot]"></div>
               </div>
               <div>
                  <span class="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em]">Contact Vérifié</span>
               </div>
            </div>

            <div class="space-y-6 pt-6 border-t border-slate-100">
                <div class="gap-4 grid grid-cols-1">
                  <div class="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center gap-4 group">
                     <div class="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-indigo-600">
                        <Phone class="w-5 h-5" />
                     </div>
                     <div class="flex-1">
                        <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Téléphone</span>
                        <div v-if="editingField === 'phone'" class="flex items-center gap-2 mt-1">
                           <CountryCodeSelect v-model="tempPhoneCountryCode" placeholder="Code" customClass="!w-24" />
                           <Input v-model="tempValue" class="h-8 text-xs font-black tabular-nums flex-1" @keyup.enter="triggerSave('phone')" />
                           <button @click="triggerSave('phone')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                           <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                        </div>
                        <div v-else class="flex items-center justify-between">
                           <span class="font-black text-slate-900 tabular-nums"> {{ (draftClient.phone && draftClient.phone !== '00000000') ? ((draftClient.phoneCountryCode ? draftClient.phoneCountryCode + ' ' : '') + draftClient.phone) : '—' }}</span>
                           <button v-if="authStore.isAdmin" @click="startEditing('phone')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                              <Pencil class="w-3.5 h-3.5 text-slate-400" />
                           </button>
                        </div>
                     </div>
                  </div>

                  <div class="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center gap-4 group">
                     <div class="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-indigo-600">
                        <Mail class="w-5 h-5" />
                     </div>
                     <div class="flex-1 overflow-hidden">
                        <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Email de contact</span>
                        <div v-if="editingField === 'email'" class="flex items-center gap-2 mt-1">
                           <Input v-model="tempValue" class="h-8 text-xs font-black" @keyup.enter="triggerSave('email')" />
                           <button @click="triggerSave('email')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                           <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                        </div>
                        <div v-else class="flex items-center justify-between">
                           <span class="font-bold text-slate-600 truncate block text-xs lowercase italic">{{ draftClient.email || 'N/A' }}</span>
                           <button v-if="authStore.isAdmin" @click="startEditing('email')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                              <Pencil class="w-3.5 h-3.5 text-slate-400" />
                           </button>
                        </div>
                     </div>
                  </div>

                  <div class="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center gap-4 group">
                     <div class="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-indigo-600">
                        <MapPin class="w-5 h-5" />
                     </div>
                     <div class="flex-1">
                        <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Adresse Principale</span>
                        <div v-if="editingField === 'address'" class="flex items-center gap-2 mt-1">
                           <Input v-model="tempValue" class="h-8 text-xs font-black" @keyup.enter="triggerSave('address')" />
                           <button @click="triggerSave('address')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                           <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                        </div>
                        <div v-else class="flex items-center justify-between">
                           <span class="font-bold text-slate-600 text-xs leading-tight block">{{ draftClient.address || 'Non spécifiée' }}</span>
                           <button v-if="authStore.isAdmin" @click="startEditing('address')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                              <Pencil class="w-3.5 h-3.5 text-slate-400" />
                           </button>
                        </div>
                     </div>
                  </div>
               </div>
            </div>

                <div class="flex justify-between items-center py-2 group">
                   <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <CreditCard class="w-3 h-3" /> {{ client.idCardType === 'passport' ? 'Numéro Passeport' : (client.idCardType === 'carte_sejour' ? 'Numéro Carte de Séjour' : 'Numéro CIN') }}
                   </span>
                   <div v-if="editingField === 'cin'" class="flex items-center gap-2">
                      <Input v-model="tempValue" class="h-8 w-32 text-xs font-black" @keyup.enter="triggerSave('cin')" />
                      <button @click="triggerSave('cin')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                      <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                   </div>
                   <div v-else class="flex items-center gap-2">
                      <span class="font-black text-slate-900 tabular-nums text-sm">{{ draftClient.cin }}</span>
                      <button v-if="authStore.isAdmin" @click="startEditing('cin')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                        <Pencil class="w-3 h-3 text-slate-400" />
                      </button>
                   </div>
                </div>
                <div class="flex justify-between items-center py-2 group border-b border-slate-50/50">
                   <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Calendar class="w-3 h-3" /> {{ client.idCardType === 'passport' ? 'Date de délivrance Passeport' : (client.idCardType === 'carte_sejour' ? "Date d'émission Carte de Séjour" : "Date d'exportation CIN") }}
                   </span>
                   <div v-if="editingField === 'cinDate'" class="flex items-center gap-2">
                      <Input type="date" v-model="tempValue" class="h-8 text-xs font-black" @keyup.enter="triggerSave('cinDate')" />
                      <button @click="triggerSave('cinDate')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                      <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                   </div>
                   <div v-else class="flex items-center gap-2">
                      <span class="font-black text-slate-700 text-sm tabular-nums">{{ formatDate(draftClient.cinDate) || 'N/A' }}</span>
                      <button v-if="authStore.isAdmin" @click="startEditing('cinDate')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                        <Pencil class="w-3 h-3 text-slate-400" />
                      </button>
                   </div>
                </div>
                <div class="flex justify-between items-center py-2 border-b border-slate-50 group">
                   <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <ShieldCheck class="w-3 h-3" /> Permis
                   </span>
                   <div v-if="editingField === 'drivingLicense'" class="flex items-center gap-2">
                      <Input v-model="tempValue" class="h-8 w-32 text-xs font-black" @keyup.enter="triggerSave('drivingLicense')" />
                      <button @click="triggerSave('drivingLicense')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                      <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                   </div>
                   <div v-else class="flex items-center gap-2">
                      <span class="font-black text-slate-900 tabular-nums text-sm uppercase">{{ draftClient.drivingLicense || 'N/A' }}</span>
                      <button v-if="authStore.isAdmin" @click="startEditing('drivingLicense')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                         <Pencil class="w-3 h-3 text-slate-400" />
                      </button>
                   </div>
                </div>
                <div class="flex justify-between items-center py-2 group border-b border-slate-50/50">
                   <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <MapPin class="w-3 h-3" /> Lieu de Permis
                   </span>
                   <div v-if="editingField === 'lieuPermis'" class="flex items-center gap-2">
                      <Input v-model="tempValue" class="h-8 text-xs font-black" @keyup.enter="triggerSave('lieuPermis')" />
                      <button @click="triggerSave('lieuPermis')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                      <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                   </div>
                   <div v-else class="flex items-center gap-2">
                      <span class="font-black text-slate-700 text-sm">{{ draftClient.lieuPermis || 'N/A' }}</span>
                      <button v-if="authStore.isAdmin" @click="startEditing('lieuPermis')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                         <Pencil class="w-3 h-3 text-slate-400" />
                      </button>
                   </div>
                </div>
                <div class="flex justify-between items-center py-2 group border-b border-slate-50/50">
                   <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Calendar class="w-3 h-3" /> Date d'exportation Permis
                   </span>
                   <div v-if="editingField === 'licenseDate'" class="flex items-center gap-2">
                      <Input type="date" v-model="tempValue" class="h-8 text-xs font-black" @keyup.enter="triggerSave('licenseDate')" />
                      <button @click="triggerSave('licenseDate')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                      <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                   </div>
                   <div v-else class="flex items-center gap-2">
                      <span class="font-black text-slate-700 text-sm tabular-nums">{{ formatDate(draftClient.licenseDate) || 'N/A' }}</span>
                      <button v-if="authStore.isAdmin" @click="startEditing('licenseDate')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                        <Pencil class="w-3 h-3 text-slate-400" />
                      </button>
                   </div>
                </div>
                <div class="flex justify-between items-center py-2 group">
                   <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Calendar class="w-3 h-3" /> Naissance
                   </span>
                   <div v-if="editingField === 'birthday'" class="flex items-center gap-2">
                      <Input type="date" v-model="tempValue" class="h-8 text-xs font-black" @keyup.enter="triggerSave('birthday')" />
                      <button @click="triggerSave('birthday')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                      <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                   </div>
                   <div v-else class="flex items-center gap-2">
                      <span class="font-black text-slate-700 text-sm tabular-nums">{{ formatDate(draftClient.birthday) }}</span>
                      <button v-if="authStore.isAdmin" @click="startEditing('birthday')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                         <Pencil class="w-3 h-3 text-slate-400" />
                      </button>
                   </div>
                </div>
                <div class="flex justify-between items-center py-2 group">
                   <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <MapPin class="w-3 h-3" /> Lieu de Naissance
                   </span>
                   <div v-if="editingField === 'lieuNaissance'" class="flex items-center gap-2">
                      <Input v-model="tempValue" class="h-8 text-xs font-black" @keyup.enter="triggerSave('lieuNaissance')" />
                      <button @click="triggerSave('lieuNaissance')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                      <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                   </div>
                   <div v-else class="flex items-center gap-2">
                      <span class="font-black text-slate-700 text-sm">{{ draftClient.lieuNaissance || 'N/A' }}</span>
                      <button v-if="authStore.isAdmin" @click="startEditing('lieuNaissance')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                         <Pencil class="w-3 h-3 text-slate-400" />
                      </button>
                   </div>
                </div>
                <div class="flex justify-between items-center py-2 group">
                   <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Globe class="w-3 h-3" /> Nationalité
                   </span>
                   <div v-if="editingField === 'nationality'" class="flex items-center gap-2">
                      <Input v-model="tempValue" class="h-8 text-xs font-black" @keyup.enter="triggerSave('nationality')" />
                      <button @click="triggerSave('nationality')" class="text-emerald-500"><Check class="w-4 h-4" /></button>
                      <button @click="cancelEditing" class="text-rose-500"><X class="w-4 h-4" /></button>
                   </div>
                   <div v-else class="flex items-center gap-2">
                      <span class="font-black text-slate-700 text-sm">{{ draftClient.nationality || 'N/A' }}</span>
                      <button v-if="authStore.isAdmin" @click="startEditing('nationality')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                         <Pencil class="w-3 h-3 text-slate-400" />
                      </button>
                   </div>
                </div>
                <div v-if="authStore.isAdmin && client.addedBy" class="flex justify-between items-center py-2 border-t border-slate-50 pt-4 mt-2">
                    <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                       <ShieldCheck class="w-3 h-3" /> Ajouté par
                    </span>
                    <Badge variant="secondary" class="font-black text-[10px] uppercase bg-slate-100 text-slate-600 border-none px-3">
                      {{ client.addedBy.firstName }} {{ client.addedBy.lastName }}
                    </Badge>
                 </div>
                 <div v-if="draftClient.description || editingField === 'description'" class="pt-6 border-t border-slate-100 space-y-3 group">
                     <div class="flex justify-between items-center">
                        <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Notes / Description</span>
                        <button v-if="authStore.isAdmin && editingField !== 'description'" @click="startEditing('description')" class="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-100 rounded transition-all">
                           <Pencil class="w-3 h-3 text-slate-400" />
                        </button>
                     </div>
                     <div v-if="editingField === 'description'" class="space-y-2">
                        <textarea v-model="tempValue" class="w-full h-32 rounded-xl border border-slate-200 p-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 bg-slate-50/50 resize-none"></textarea>
                        <div class="flex justify-end gap-2">
                           <Button size="sm" variant="ghost" @click="cancelEditing" class="text-rose-500 font-black uppercase text-[8px] tracking-widest">Annuler</Button>
                           <Button size="sm" @click="triggerSave('description')" class="bg-indigo-600 text-white font-black uppercase text-[8px] tracking-widest px-4 rounded-lg">Enregistrer</Button>
                        </div>
                     </div>
                     <p v-else class="text-xs font-bold text-slate-500 leading-relaxed italic bg-slate-50/50 p-4 rounded-2xl border border-slate-100">{{ draftClient.description || 'Aucune note' }}</p>
                 </div>
          </CardContent>
        </Card>
      </div>

      <!-- Right: Documents & History -->
      <div class="lg:col-span-8 space-y-8 animate-in delay-200">
        <!-- Identity Dossier Gallery -->
        <Card class="border border-slate-200/50 shadow-2xl shadow-slate-200/20 bg-white/70 backdrop-blur-3xl rounded-[2.5rem] overflow-hidden">
          <CardHeader class="p-8 pb-0">
             <CardTitle class="text-xl font-black text-slate-900 uppercase tracking-tight">Galerie <span class="text-indigo-600 italic">des Pièces Justificatives</span></CardTitle>
          </CardHeader>
          <CardContent class="p-8">
            <div class="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div v-for="doc in [
                { id: 'cinFront', label: client.idCardType === 'passport' ? 'Passeport' : (client.idCardType === 'carte_sejour' ? 'Carte de Séjour (Recto)' : 'CIN (Recto)') },
                ...(client.idCardType !== 'passport' ? [{ id: 'cinBack', label: client.idCardType === 'carte_sejour' ? 'Carte de Séjour (Verso)' : 'CIN (Verso)' }] : []),
                { id: 'licenseFront', label: 'Permis (Recto)' },
                { id: 'licenseBack', label: 'Permis (Verso)' }
              ]" :key="doc.id" class="space-y-3 group relative">
                <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest text-center block">{{ doc.label }}</span>
                <div 
                  class="aspect-[3/2] rounded-3xl overflow-hidden border-2 border-slate-100 bg-slate-50 flex items-center justify-center relative shadow-sm hover:border-indigo-400 transition-all duration-500 cursor-zoom-in" 
                  @click="openDocPreview(draftClient[doc.id], doc.label)"
                >
                  <img v-if="draftClient[doc.id]" :src="getImageUrl(draftClient[doc.id])" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                  <div v-else class="flex flex-col items-center gap-2 text-slate-300">
                    <FileWarning class="w-6 h-6 stroke-1" />
                    <span class="text-[8px] font-black uppercase tracking-tighter">Manquant</span>
                  </div>
                  <div v-if="draftClient[doc.id]" class="absolute inset-0 bg-indigo-600/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                </div>
                <!-- Action Buttons overlay -->
                <div class="absolute top-8 right-2 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-all z-10">
                  <button 
                    v-if="draftClient[doc.id]"
                    @click.stop="downloadImage(draftClient[doc.id], `${client.firstName}_${client.lastName}_${doc.label}`)"
                    class="p-2 bg-white/90 shadow-lg rounded-xl hover:bg-white hover:scale-110 hover:text-emerald-600 transition-all"
                    title="Télécharger l'image"
                  >
                    <Download class="w-3.5 h-3.5 text-emerald-600" />
                  </button>
                  <button 
                    v-if="authStore.isAdmin"
                    @click.stop="triggerFileReplacement(doc.id)"
                    class="p-2 bg-white/90 shadow-lg rounded-xl hover:bg-white hover:scale-110 transition-all"
                    title="Remplacer"
                  >
                    <Upload class="w-3.5 h-3.5 text-indigo-600" />
                  </button>
                  <button 
                    v-if="authStore.isAdmin && draftClient[doc.id]"
                    @click.stop="openCropper(doc.id)"
                    class="p-2 bg-white/90 shadow-lg rounded-xl hover:bg-white hover:scale-110 transition-all"
                    title="Recadrer"
                  >
                    <Pencil class="w-3.5 h-3.5 text-indigo-600" />
                  </button>
                  <button 
                    v-if="authStore.isAdmin && draftClient[doc.id]"
                    @click.stop="triggerFileDeletion(doc.id)"
                    class="p-2 bg-white/90 shadow-lg rounded-xl hover:bg-white hover:scale-110 hover:text-rose-600 transition-all"
                    title="Supprimer"
                  >
                    <Trash2 class="w-3.5 h-3.5 text-rose-500" />
                  </button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <!-- Rental Activity History -->
        <Card class="overflow-hidden ds-card-enter" style="--stagger: 2">
          <CardHeader class="p-5 flex flex-row items-center justify-between border-b border-[var(--ds-border)]">
            <CardTitle class="ds-section-title">Historique dossiers client</CardTitle>
            <Badge variant="default" class="ds-num">{{ unifiedHistory.length }} activités</Badge>
          </CardHeader>
          <CardContent class="p-0">
            <div class="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow class="hover:bg-transparent">
                    <TableHead class="pl-5">Type</TableHead>
                    <TableHead>Véhicule</TableHead>
                    <TableHead class="text-center">Période</TableHead>
                    <TableHead class="text-center">Statut</TableHead>
                    <TableHead class="pr-5 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow
                    v-for="item in paginatedHistory"
                    :key="item._id"
                    class="cursor-pointer"
                    @click="handleHistoryClick(item)"
                  >
                    <TableCell class="pl-5">
                      <Badge :variant="item.__type === 'contract' ? 'default' : 'gray'">
                        {{ item.__type === 'contract' ? 'Contrat' : 'Réservation' }}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div class="flex items-center gap-3">
                        <div class="w-9 h-9 rounded-[10px] bg-[#EEF0FF] flex items-center justify-center text-[#4F46E5] shrink-0">
                          <CarIcon class="w-4 h-4 stroke-[1.75]" />
                        </div>
                        <div class="min-w-0">
                          <p class="font-semibold text-[var(--ds-text)] text-[14px] truncate">{{ item.car?.brand }} {{ item.car?.model }}</p>
                          <p class="text-[12px] text-[var(--ds-text-secondary)] ds-num">{{ item.car?.matricule || 'Non renseigné' }}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell class="text-center">
                      <div class="text-[13px] text-[var(--ds-text)] ds-num">
                        {{ formatDate(item.startDate) }} → {{ formatDate(item.endDate) }}
                      </div>
                    </TableCell>
                    <TableCell class="text-center">
                      <Badge :class="['text-[12px] font-medium px-2.5 py-0.5 rounded-full border', getResStatusBadge(item.status).class]">
                        {{ getResStatusBadge(item.status).label }}
                      </Badge>
                    </TableCell>
                    <TableCell class="pr-5 text-right">
                      <Button variant="secondary" size="sm">
                        Ouvrir
                      </Button>
                    </TableCell>
                  </TableRow>
                  <TableRow v-if="unifiedHistory.length === 0">
                    <TableCell colspan="5" class="h-48 text-center">
                      <div class="flex flex-col items-center gap-2 text-[var(--ds-text-secondary)]">
                        <HistoryIcon class="w-8 h-8 stroke-[1.5]" />
                        <p class="text-[13px] font-medium">Aucune activité enregistrée</p>
                      </div>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

            <!-- Pagination Historique Client -->
            <div v-if="totalHistoryPages > 1" class="flex items-center justify-between px-5 py-3.5 border-t border-[var(--ds-border)] bg-[#F4F5FB]/60">
              <span class="text-[12px] text-[var(--ds-text-secondary)] ds-num">
                Page {{ historyPage }} sur {{ totalHistoryPages }} ({{ unifiedHistory.length }} résultats)
              </span>
              <div class="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  :disabled="historyPage <= 1"
                  @click="historyPage--"
                >
                  <ChevronLeft class="w-4 h-4 stroke-[1.5]" />
                  <span>Précédent</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  :disabled="historyPage >= totalHistoryPages"
                  @click="historyPage++"
                >
                  <span>Suivant</span>
                  <ChevronRight class="w-4 h-4 stroke-[1.5]" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>

    <!-- Lightbox Modal Redux (2-Side Rotation Left & Right) -->
    <ImageLightboxModal
      :open="!!selectedImage"
      @update:open="selectedImage = $event ? selectedImage : null"
      :images="clientDocsGallery"
      :initial-index="selectedDocIndex"
      :image-url="selectedImage || ''"
      :title="selectedImageTitle"
    />

    <!-- Finish Info Dialog -->
    <Dialog v-if="showFinishInfoDialog" :open="showFinishInfoDialog" @update:open="showFinishInfoDialog = $event">
      <DialogContent class="!top-0 !translate-y-0 !left-0 !translate-x-0 w-full h-full max-w-full max-h-full bg-white border-0 rounded-none p-0 sm:!top-[5%] sm:!left-1/2 sm:!-translate-x-1/2 sm:max-w-xl sm:max-h-[90vh] sm:rounded-[2.5rem] sm:border-none overflow-y-auto">
        <div class="p-5 sm:p-10 space-y-6 sm:space-y-8 min-h-full sm:min-h-0">
          <div class="flex items-center gap-3 sm:gap-4 border-b border-slate-100 pb-4 sm:pb-6">
            <div class="p-2 sm:p-3 bg-amber-50 rounded-xl sm:rounded-2xl shrink-0">
              <AlertCircle class="w-5 h-5 sm:w-6 sm:h-6 text-amber-500" />
            </div>
            <div class="min-w-0">
              <DialogTitle class="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight truncate">Compléter le <span class="text-amber-500 italic">Dossier Client</span></DialogTitle>
              <DialogDescription class="sr-only">Compléter les informations manquantes du dossier client</DialogDescription>
              <p class="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1 truncate">Veuillez renseigner les informations manquantes</p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div v-if="!client.cin" class="space-y-1.5 sm:space-y-2">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                {{ client.idCardType === 'passport' ? 'Numéro Passeport' : (client.idCardType === 'carte_sejour' ? 'Numéro Carte de Séjour' : 'Numéro CIN') }}
              </label>
              <Input v-model="finishForm.cin" :placeholder="client.idCardType === 'passport' ? 'Ex: EP012345' : (client.idCardType === 'carte_sejour' ? 'Ex: 01234567' : 'Ex: 01234567')" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>
            <div v-if="!client.drivingLicense" class="space-y-1.5 sm:space-y-2">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Permis de Conduire</label>
              <Input v-model="finishForm.drivingLicense" placeholder="Ex: 23/123456" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>
            <div v-if="!client.birthday" class="space-y-1.5 sm:space-y-2">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Date de Naissance</label>
              <Input type="date" v-model="finishForm.birthday" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>
            <div v-if="!client.address" class="space-y-1.5 sm:space-y-2 col-span-full">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Adresse Domicile</label>
              <Input v-model="finishForm.address" placeholder="Ex: 12 Rue des Oliviers, Tunis" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>
            <div v-if="!client.cinDate" class="space-y-1.5 sm:space-y-2">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                {{ client.idCardType === 'passport' ? 'Date de délivrance Passeport' : (client.idCardType === 'carte_sejour' ? "Date d'émission Carte de Séjour" : "Date d'exportation CIN") }}
              </label>
              <Input type="date" v-model="finishForm.cinDate" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>
            <div v-if="!client.licenseDate" class="space-y-1.5 sm:space-y-2">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Date d'exportation Permis</label>
              <Input type="date" v-model="finishForm.licenseDate" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>
            <div v-if="!client.lieuNaissance" class="space-y-1.5 sm:space-y-2">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Lieu de Naissance</label>
              <Input v-model="finishForm.lieuNaissance" placeholder="Ex: Djerba" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>
            <div v-if="!client.lieuPermis" class="space-y-1.5 sm:space-y-2">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Lieu de Permis</label>
              <Input v-model="finishForm.lieuPermis" placeholder="Ex: Djerba" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>
            <div v-if="!client.nationality" class="space-y-1.5 sm:space-y-2">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Nationalité</label>
              <Input v-model="finishForm.nationality" placeholder="Ex: Tunisienne" class="h-10 sm:h-12 rounded-xl text-sm" />
            </div>

            <!-- Identity Documents Upload (CIN) -->
            <div v-if="!client.cinFront" class="space-y-2 sm:space-y-3 pt-3 sm:pt-4 border-t border-slate-50 col-span-full sm:col-span-1">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                {{ client.idCardType === 'passport' ? 'Passeport (Photo)' : (client.idCardType === 'carte_sejour' ? 'Carte de Séjour Recto (Photo)' : 'CIN Recto (Photo)') }}
              </label>
              <div @click="cinFrontInput?.click()" class="h-20 sm:h-24 rounded-xl sm:rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-1 sm:gap-2 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all overflow-hidden relative">
                <img v-if="finishForm.cinFront" :src="getImageUrl(finishForm.cinFront)" class="absolute inset-0 w-full h-full object-cover opacity-50" />
                <div class="relative z-10 flex flex-col items-center gap-1">
                  <FileWarning v-if="!finishForm.cinFront" class="w-4 h-4 sm:w-5 sm:h-5 text-slate-300" />
                  <Check v-else class="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
                  <span class="text-[7px] sm:text-[8px] font-black uppercase tracking-widest text-slate-400">
                    {{ finishForm.cinFront ? 'Cliquer pour changer' : (client.idCardType === 'passport' ? 'Sélectionner Passeport' : (client.idCardType === 'carte_sejour' ? 'Sélectionner Carte de Séjour Recto' : 'Sélectionner CIN Recto')) }}
                  </span>
                </div>
                <input type="file" ref="cinFrontInput" class="hidden" accept="image/*" @change="e => handleFileSelection(e, 'cinFront')" />
              </div>
            </div>

            <div v-if="client.idCardType !== 'passport' && !client.cinBack" class="space-y-2 sm:space-y-3 pt-3 sm:pt-4 border-t border-slate-50 col-span-full sm:col-span-1">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                {{ client.idCardType === 'carte_sejour' ? 'Carte de Séjour Verso (Photo)' : 'CIN Verso (Photo)' }}
              </label>
              <div @click="cinBackInput?.click()" class="h-20 sm:h-24 rounded-xl sm:rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-1 sm:gap-2 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all overflow-hidden relative">
                <img v-if="finishForm.cinBack" :src="getImageUrl(finishForm.cinBack)" class="absolute inset-0 w-full h-full object-cover opacity-50" />
                <div class="relative z-10 flex flex-col items-center gap-1">
                  <FileWarning v-if="!finishForm.cinBack" class="w-4 h-4 sm:w-5 sm:h-5 text-slate-300" />
                  <Check v-else class="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
                  <span class="text-[7px] sm:text-[8px] font-black uppercase tracking-widest text-slate-400">
                    {{ finishForm.cinBack ? 'Cliquer pour changer' : (client.idCardType === 'carte_sejour' ? 'Sélectionner Carte de Séjour Verso' : 'Sélectionner CIN Verso') }}
                  </span>
                </div>
                <input type="file" ref="cinBackInput" class="hidden" accept="image/*" @change="e => handleFileSelection(e, 'cinBack')" />
              </div>
            </div>

            <!-- Driving License Upload -->
            <div v-if="!client.licenseFront" class="space-y-2 sm:space-y-3 pt-3 sm:pt-4 border-t border-slate-50 col-span-full sm:col-span-1">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Permis Recto (Photo)</label>
              <div @click="licenseFrontInput?.click()" class="h-20 sm:h-24 rounded-xl sm:rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-1 sm:gap-2 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all overflow-hidden relative">
                <img v-if="finishForm.licenseFront" :src="getImageUrl(finishForm.licenseFront)" class="absolute inset-0 w-full h-full object-cover opacity-50" />
                <div class="relative z-10 flex flex-col items-center gap-1">
                  <FileWarning v-if="!finishForm.licenseFront" class="w-4 h-4 sm:w-5 sm:h-5 text-slate-300" />
                  <Check v-else class="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
                  <span class="text-[7px] sm:text-[8px] font-black uppercase tracking-widest text-slate-400">{{ finishForm.licenseFront ? 'Cliquer pour changer' : 'Sélectionner Permis Recto' }}</span>
                </div>
                <input type="file" ref="licenseFrontInput" class="hidden" accept="image/*" @change="e => handleFileSelection(e, 'licenseFront')" />
              </div>
            </div>

            <div v-if="!client.licenseBack" class="space-y-2 sm:space-y-3 pt-3 sm:pt-4 border-t border-slate-50 col-span-full sm:col-span-1">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Permis Verso (Photo)</label>
              <div @click="licenseBackInput?.click()" class="h-20 sm:h-24 rounded-xl sm:rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-1 sm:gap-2 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all overflow-hidden relative">
                <img v-if="finishForm.licenseBack" :src="getImageUrl(finishForm.licenseBack)" class="absolute inset-0 w-full h-full object-cover opacity-50" />
                <div class="relative z-10 flex flex-col items-center gap-1">
                  <FileWarning v-if="!finishForm.licenseBack" class="w-4 h-4 sm:w-5 sm:h-5 text-slate-300" />
                  <Check v-else class="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
                  <span class="text-[7px] sm:text-[8px] font-black uppercase tracking-widest text-slate-400">{{ finishForm.licenseBack ? 'Cliquer pour changer' : 'Sélectionner Permis Verso' }}</span>
                </div>
                <input type="file" ref="licenseBackInput" class="hidden" accept="image/*" @change="e => handleFileSelection(e, 'licenseBack')" />
              </div>
            </div>
          </div>

          <div class="flex flex-col gap-2 sm:gap-3 pt-3 sm:pt-4">
             <Button @click="saveIncompleteInfo" :disabled="saving" class="h-11 sm:h-14 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[9px] sm:text-[10px] rounded-xl sm:rounded-2xl shadow-xl shadow-indigo-100 transition-all gap-2">
                <Check v-if="!saving" class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <Loader2 v-else class="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" />
                Enregistrer les Informations
             </Button>
             <Button variant="ghost" @click="showFinishInfoDialog = false" class="text-slate-400 font-black uppercase text-[8px] sm:text-[9px] tracking-widest">Peut-être plus tard</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <!-- Edit Profile Dialog -->
    <Dialog v-if="isEditing" :open="isEditing" @update:open="isEditing = $event">
      <DialogContent hideClose class="sm:max-w-4xl md:max-w-4xl w-[96vw] bg-white border-border shadow-3xl rounded-[2.5rem] p-0 overflow-hidden text-foreground max-h-[92vh] flex flex-col">
        <DialogDescription class="sr-only">Modifier les informations du profil client</DialogDescription>
        
        <!-- Header with Gradient Banner -->
        <DialogHeader class="px-8 sm:px-10 py-6 bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white relative overflow-hidden shrink-0">
          <div class="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
          <div class="absolute bottom-0 left-32 w-28 h-28 bg-white/5 rounded-full blur-2xl pointer-events-none"></div>
          <button
            type="button"
            @click="isEditing = false"
            class="absolute top-5 right-5 z-20 w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center transition-all duration-300 hover:rotate-90 active:scale-90 cursor-pointer"
          >
            <X class="w-5 h-5" />
          </button>
          
          <div class="flex items-center justify-between relative z-10 pr-12">
            <div class="flex items-center gap-4">
              <div class="w-13 h-13 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center shadow-lg shadow-indigo-900/20 shrink-0">
                <Pencil class="w-6 h-6 text-white" />
              </div>
              <div class="min-w-0">
                <p class="text-[9px] font-black uppercase tracking-[0.35em] text-indigo-200">Dossier Client</p>
                <DialogTitle class="text-xl sm:text-2xl font-black uppercase tracking-tight leading-tight truncate">
                  Modifier le Client
                </DialogTitle>
                <p class="text-white/80 font-bold uppercase tracking-widest text-[9.5px] mt-1 flex items-center gap-2">
                  <span>{{ client?.firstName }} {{ client?.lastName }}</span>
                  <span class="opacity-50">•</span>
                  <span class="font-mono">#{{ client?._id?.slice(-6).toUpperCase() }}</span>
                </p>
              </div>
            </div>

            <!-- Status Pill in Header -->
            <div class="hidden sm:flex items-center gap-2">
              <Badge :class="['text-[9px] font-black uppercase tracking-wider px-3 py-1 rounded-full border shadow-xs', getStatusInfo(editForm.status).class]">
                <div :class="['w-1.5 h-1.5 rounded-full mr-1.5 inline-block', getStatusInfo(editForm.status).dot]"></div>
                <span>{{ getStatusInfo(editForm.status).label }}</span>
              </Badge>
            </div>
          </div>
        </DialogHeader>

        <!-- Body Form (Scrollable) -->
        <div class="flex-1 overflow-y-auto custom-scrollbar p-6 sm:p-8 space-y-7 min-h-0 bg-white">
          
          <!-- 1. Coordonnées & État Civil -->
          <div class="space-y-4">
            <div class="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <div class="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <User class="w-4 h-4" />
              </div>
              <h4 class="text-[10px] font-black uppercase tracking-[0.2em] text-slate-800">1. Coordonnées & État Civil</h4>
            </div>

            <!-- Badge Chauffeur (Super Admin uniquement) -->
            <div v-if="authStore.isSuperAdmin" class="mb-3">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1.5">
                Badge Chauffeur
              </label>
              <button
                type="button"
                @click="editForm.isChauffeur = !editForm.isChauffeur"
                :class="[
                  'w-full py-2 px-3 rounded-xl border-2 transition-all duration-200 flex items-center justify-between font-bold text-xs',
                  editForm.isChauffeur
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                ]"
              >
                <span class="flex items-center gap-2">
                  <span :class="['w-2 h-2 rounded-full', editForm.isChauffeur ? 'bg-indigo-600' : 'bg-slate-400']"></span>
                  {{ editForm.isChauffeur ? 'Chauffeur activé (Transferts)' : 'Client standard (non chauffeur)' }}
                </span>
                <span class="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-white border border-current/20">
                  {{ editForm.isChauffeur ? 'Activé' : 'Désactivé' }}
                </span>
              </button>
            </div>

            <!-- Security / Vigilance -->
            <div class="mb-3">
              <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1.5">
                Sécurité & Vigilance
              </label>
              <div class="flex gap-2.5">
                <button
                  v-for="s in [
                    { id: 'WHITE_LIST', label: 'White List', color: 'bg-emerald-500' },
                    { id: 'BLACK_LIST', label: 'Black List', color: 'bg-amber-500' },
                    { id: 'BLOCK_LIST', label: 'Block List', color: 'bg-rose-500' }
                  ]"
                  :key="s.id"
                  type="button"
                  @click="editForm.status = s.id"
                  :class="[
                    'flex-1 py-2.5 px-3 rounded-xl border-2 transition-all duration-300 flex items-center justify-center gap-2 font-black text-[9px] uppercase tracking-[0.15em] cursor-pointer',
                    editForm.status === s.id
                      ? 'border-indigo-600 bg-indigo-600/5 text-indigo-600 shadow-sm'
                      : 'border-slate-100 bg-slate-50 text-slate-400 opacity-60 hover:opacity-100 hover:border-slate-200'
                  ]"
                >
                  <div :class="['w-2 h-2 rounded-full', s.color]"></div>
                  {{ s.label }}
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Prénom <span class="text-rose-500 font-bold">*</span>
                </label>
                <Input v-model="editForm.firstName" placeholder="Prénom" class="h-11 rounded-xl font-bold text-xs" />
              </div>
              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Nom de Famille <span class="text-rose-500 font-bold">*</span>
                </label>
                <Input v-model="editForm.lastName" placeholder="Nom de famille" class="h-11 rounded-xl font-bold text-xs" />
              </div>
              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Date de Naissance
                </label>
                <Input type="date" v-model="editForm.birthday" class="h-11 rounded-xl font-bold text-xs" @click.stop />
              </div>
              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Email
                </label>
                <div class="relative">
                  <Mail class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                  <Input v-model="editForm.email" placeholder="client@exemple.com" class="h-11 pl-10 rounded-xl font-bold text-xs lowercase" />
                </div>
              </div>
              <div class="space-y-1.5 sm:col-span-2">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1 flex items-center justify-between">
                  <span>Numéro de Téléphone</span>
                  <span v-if="isPhoneDisabled" class="text-[9px] font-black text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wider">
                    Désactivé (000)
                  </span>
                </label>
                <div class="flex gap-2">
                  <CountryCodeSelect v-model="editForm.phoneCountryCode" placeholder="Indicatif" />
                  <Input
                    v-model="editForm.phone"
                    :disabled="isPhoneDisabled"
                    class="h-11 rounded-xl flex-1 tabular-nums font-black text-xs transition-all"
                    :class="isPhoneDisabled ? 'bg-slate-100! text-slate-400! border-dashed cursor-not-allowed italic font-normal' : 'text-indigo-600'"
                    :placeholder="isPhoneDisabled ? 'Sans téléphone (Non requis)' : '20 000 000'"
                  />
                </div>
              </div>
              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Nationalité
                </label>
                <Input v-model="editForm.nationality" placeholder="Ex: Tunisienne" class="h-11 rounded-xl font-bold text-xs" />
              </div>
              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Lieu de Naissance
                </label>
                <Input v-model="editForm.lieuNaissance" placeholder="Ex: Djerba" class="h-11 rounded-xl font-bold text-xs" />
              </div>
              <div class="space-y-1.5 sm:col-span-2">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Adresse de Résidence
                </label>
                <div class="relative">
                  <MapPin class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                  <Input v-model="editForm.address" placeholder="Ex: Rue 123, Tunis..." class="h-11 pl-10 rounded-xl font-bold text-xs" />
                </div>
              </div>
              <div class="space-y-1.5 sm:col-span-2">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Notes Internes / Description
                </label>
                <textarea
                  v-model="editForm.description"
                  placeholder="Détails supplémentaires sur le client..."
                  class="w-full h-20 rounded-xl border border-slate-200 p-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 bg-slate-50/50 resize-none transition-all"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- 2. Pièces d'Identité & Permis -->
          <div class="space-y-4 pt-4 border-t border-slate-100">
            <div class="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <div class="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <CreditCard class="w-4 h-4" />
              </div>
              <h4 class="text-[10px] font-black uppercase tracking-[0.2em] text-slate-800">2. Pièces d'Identité & Permis</h4>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1.5 sm:col-span-2">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Type de Pièce d'Identité
                </label>
                <div class="relative">
                  <select v-model="editForm.idCardType" class="w-full h-11 rounded-xl border border-slate-200 px-4 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 appearance-none bg-slate-50/50">
                    <option value="cin">Carte d'Identité Nationale (CIN)</option>
                    <option value="passport">Passeport</option>
                    <option value="carte_sejour">Carte de Séjour</option>
                  </select>
                  <ChevronDown class="w-4 h-4 text-slate-400 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  {{ editForm.idCardType === 'passport' ? 'Numéro de Passeport' : (editForm.idCardType === 'carte_sejour' ? 'Numéro Carte de Séjour' : 'Identifiant National (CIN)') }}
                  <span v-if="!authStore.isSuperAdmin" class="text-rose-500 font-bold">*</span>
                </label>
                <div class="relative">
                  <CreditCard class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-600/30" />
                  <Input v-model="editForm.cin" class="h-11 pl-10 rounded-xl tabular-nums tracking-widest font-bold text-xs" :placeholder="editForm.idCardType === 'passport' ? 'Passeport' : '00000000'" />
                </div>
              </div>

              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  {{ editForm.idCardType === 'passport' ? 'Date de Délivrance' : "Date d'Émission CIN" }}
                </label>
                <Input type="date" v-model="editForm.cinDate" class="h-11 rounded-xl font-bold text-xs" @click.stop />
              </div>

              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Numéro Permis de Conduire
                  <span v-if="!authStore.isSuperAdmin" class="text-rose-500 font-bold">*</span>
                </label>
                <div class="relative">
                  <Shield class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-600/30" />
                  <Input v-model="editForm.drivingLicense" class="h-11 pl-10 rounded-xl tabular-nums tracking-widest font-bold text-xs" placeholder="00/000000" />
                </div>
              </div>

              <div class="space-y-1.5">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Date d'Exportation Permis
                </label>
                <Input type="date" v-model="editForm.licenseDate" class="h-11 rounded-xl font-bold text-xs" @click.stop />
              </div>

              <div class="space-y-1.5 sm:col-span-2">
                <label class="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Lieu de Délivrance Permis
                </label>
                <Input v-model="editForm.lieuPermis" placeholder="Ex: Djerba" class="h-11 rounded-xl font-bold text-xs" />
              </div>
            </div>
          </div>
        </div>

        <!-- Sticky Footer with Clean Modern Actions -->
        <DialogFooter class="px-8 sm:px-10 py-4 sm:py-5 bg-slate-50/90 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div class="text-[10px] text-slate-400 font-bold uppercase tracking-wider hidden sm:block">
            Tous les changements sont sécurisés
          </div>
          <div class="flex items-center gap-3 w-full sm:w-auto">
            <Button
              variant="ghost"
              @click="isEditing = false"
              class="flex-1 sm:flex-none h-11 px-6 rounded-xl font-black uppercase text-[10px] text-slate-500 hover:bg-slate-100 transition-colors"
            >
              Annuler
            </Button>
            <Button
              @click="requestFormSave"
              :disabled="saving"
              class="flex-1 sm:flex-none h-11 px-8 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-lg shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 gap-2 cursor-pointer disabled:opacity-50"
            >
              <Check v-if="!saving" class="w-4 h-4" />
              <Loader2 v-else class="w-4 h-4 animate-spin" />
              <span>Enregistrer les Modifications</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- Cropper Dialog -->
    <Dialog v-if="showCropper" :open="showCropper" @update:open="showCropper = $event">
      <DialogContent class="w-[95vw] md:max-w-4xl h-[90vh] flex flex-col bg-white border-none shadow-2xl rounded-[2.5rem] p-6 md:p-10 overflow-hidden">
        <div class="space-y-6 flex flex-col h-full">
          <div class="flex items-center justify-between border-b border-slate-100 pb-4">
            <div class="flex items-center gap-4">
              <div class="p-3 bg-indigo-50 rounded-2xl">
                <ShieldCheck class="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <DialogTitle class="text-2xl font-black text-slate-900 uppercase tracking-tight">Ajuster la <span class="text-indigo-600 italic">Photo</span></DialogTitle>
                <DialogDescription class="sr-only">Recadrer ou pivoter l'image</DialogDescription>
                <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Recadrer ou pivoter l'image</p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <Button @click="rotate(-90)" variant="secondary" class="rounded-2xl h-12 w-12 p-0 hover:bg-indigo-100 transition-all active:scale-90" title="Pivoter à gauche (-90°)">
                <RotateCcw class="w-5 h-5 text-indigo-600" />
              </Button>
              <Button @click="rotate(90)" variant="secondary" class="rounded-2xl h-12 w-12 p-0 hover:bg-indigo-100 transition-all active:scale-90" title="Pivoter à droite (+90°)">
                <RotateCw class="w-5 h-5 text-indigo-600" />
              </Button>
            </div>
          </div>

          <div class="flex-1 min-h-0 rounded-3xl overflow-hidden border-2 border-slate-100 bg-slate-50">
            <Cropper
              ref="cropperRef"
              :src="croppingImage"
              :stencil-props="{ aspectRatio: 3/2 }"
              class="h-full w-full"
            />
          </div>

          <div class="flex flex-col gap-3 pt-4">
             <Button @click="saveCroppedImage" :disabled="saving" class="h-14 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[10px] rounded-2xl shadow-xl shadow-indigo-100 transition-all gap-2">
                <Check v-if="!saving" class="w-4 h-4" />
                <Loader2 v-else class="w-4 h-4 animate-spin" />
                Appliquer les Modifications
             </Button>
             <Button variant="ghost" @click="showCropper = false" class="text-slate-400 font-black uppercase text-[9px] tracking-widest">Annuler</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <!-- Password Confirmation Dialog -->
    <PasswordConfirmDialog
      :open="showPasswordDialog"
      @update:open="(open: boolean) => { showPasswordDialog = open; if (!open) pendingFormSave = false }"
      v-model:password="adminPassword"
      title="Confirmation"
      subtitle="Admin"
      description="Mot de passe requis pour modifier les données"
      placeholder="••••••••"
      :confirm-label="pendingFormSave ? 'Confirmer la Modification' : 'Confirmer'"
      loading-label="Enregistrement..."
      :loading="saving"
      @confirm="confirmSave"
    />
    <input type="file" ref="replacementFileInput" class="hidden" accept="image/*" @change="handleReplacementFile" />
  </div>

  <!-- Loading State -->
  <div v-else-if="loading" class="flex flex-col items-center justify-center p-20 space-y-6">
    <div class="relative flex items-center justify-center">
       <div class="w-16 h-16 border-[6px] border-indigo-100 rounded-full"></div>
       <div class="w-16 h-16 border-[6px] border-indigo-600 border-t-transparent rounded-full animate-spin absolute inset-0"></div>
    </div>
    <div class="text-center space-y-1">
       <p class="text-indigo-600 font-black uppercase tracking-[0.4em] text-xs animate-pulse">Chargement Dossier</p>
       <p class="text-slate-300 font-bold italic text-[10px] uppercase tracking-widest">Veuillez patienter...</p>
    </div>
  </div>

  <!-- Error / Not Found State -->
  <div v-else class="flex flex-col items-center justify-center p-20 space-y-6 max-w-md mx-auto text-center">
    <div class="w-20 h-20 rounded-3xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-500 shadow-xl shadow-rose-500/10">
      <AlertCircle class="w-10 h-10" />
    </div>
    <div class="space-y-2">
      <h3 class="text-lg font-black uppercase tracking-tight text-slate-900">Impossible de charger le dossier</h3>
      <p class="text-xs text-slate-500 font-medium">Le client demandé est introuvable ou le serveur n'a pas répondu.</p>
    </div>
    <div class="flex items-center gap-3">
      <Button variant="outline" @click="router.push('/clients')" class="rounded-xl font-black uppercase text-[10px] tracking-wider border-slate-200 hover:bg-slate-50">
        <ChevronLeft class="w-4 h-4 mr-1" /> Retour aux clients
      </Button>
      <Button @click="fetchClientData" class="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black uppercase text-[10px] tracking-wider shadow-md">
        Réessayer
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { clientApi, reservationApi, contratApi, uploadApi, getImageUrl } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { useDataCacheStore } from '@/stores/dataCache'
import { useSocketStore } from '@/stores/socket'
import { usePasswordGuard, handlePasswordError } from '@/composables/usePasswordGuard'
import { formatDate } from '@/lib/utils'
import { useToast } from 'primevue/usetoast'
import { 
ChevronLeft, ChevronRight, Phone, Mail, MapPin, Globe,
CreditCard, ShieldCheck, Calendar, 
FileWarning, ExternalLink, Download, Pencil, RotateCw, RotateCcw, Upload, Trash2,
Car as CarIcon, History as HistoryIcon, X, AlertCircle, Check, Loader2, Eye, EyeOff, Lock, User, ChevronDown, Shield
} from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell 
} from '@/components/ui/table'
import { 
  Avatar, AvatarFallback 
} from '@/components/ui/avatar'
import {
  Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter
} from '@/components/ui/dialog'
import { PasswordConfirmDialog } from '@/components/ui/password-dialog'
import CountryCodeSelect from '@/components/CountryCodeSelect.vue'
import ImageLightboxModal from '@/components/ImageLightboxModal.vue'
import { Cropper } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const guard = usePasswordGuard()
const authStore = useAuthStore()
const cacheStore = useDataCacheStore()
const socketStore = useSocketStore()

// Core Reactive State
const client = ref<any>(null)
const reservations = ref<any[]>([])
const contracts = ref<any[]>([])
const loading = ref(true)
const saving = ref(false)
const fetchError = ref(false)

const draftClient = reactive<any>({})
const clientDirty = ref(false)
const pendingFormSave = ref(false)
const pendingDelete = ref(false)

const showFinishInfoDialog = ref(false)
const isEditing = ref(false)

const finishForm = reactive({
  cin: '',
  drivingLicense: '',
  birthday: '',
  address: '',
  cinDate: '',
  licenseDate: '',
  cinFront: '',
  cinBack: '',
  licenseFront: '',
  licenseBack: '',
  lieuNaissance: '',
  lieuPermis: '',
  nationality: '',
  isChauffeur: false
})

const editForm = reactive({
  firstName: '',
  lastName: '',
  cin: '',
  drivingLicense: '',
  email: '',
  phone: '',
  phoneCountryCode: '',
  address: '',
  description: '',
  birthday: '',
  cinDate: '',
  licenseDate: '',
  status: '',
  idCardType: '',
  lieuNaissance: '',
  lieuPermis: '',
  nationality: '',
  isChauffeur: false
})

// Inline Editing State
const editingField = ref<string | null>(null)
const tempValue = ref<any>(null)
const tempPhoneCountryCode = ref('')
const showPasswordDialog = ref(false)
const adminPassword = ref('')
const showPassword = ref(false)

// Lightbox & Cropper state
const selectedImage = ref<string | null>(null)
const selectedImageTitle = ref<string>('document')
const showCropper = ref(false)
const croppingImage = ref<string | null>(null)
const croppingField = ref<string | null>(null)
const cropperRef = ref<any>(null)
const rotation = ref(0)

// Template Refs for File Inputs
const cinFrontInput = ref<HTMLInputElement | null>(null)
const cinBackInput = ref<HTMLInputElement | null>(null)
const licenseFrontInput = ref<HTMLInputElement | null>(null)
const licenseBackInput = ref<HTMLInputElement | null>(null)
const replacementFileInput = ref<HTMLInputElement | null>(null)
const targetReplacementField = ref<string | null>(null)

const isPhoneDisabled = computed(() => {
  const code = editForm.phoneCountryCode
  return (code === '000' || code === '+000') && (authStore.isAdmin || authStore.isSuperAdmin)
})

const openEditModal = () => {
  if (!client.value) return
  editForm.firstName = client.value.firstName || ''
  editForm.lastName = client.value.lastName || ''
  editForm.cin = client.value.cin || ''
  editForm.drivingLicense = client.value.drivingLicense || ''
  editForm.email = client.value.email || ''
  editForm.phone = client.value.phone || ''
  editForm.phoneCountryCode = client.value.phoneCountryCode || ''
  editForm.address = client.value.address || ''
  editForm.description = client.value.description || ''
  editForm.birthday = toSafeIsoDate(client.value.birthday)
  editForm.cinDate = toSafeIsoDate(client.value.cinDate)
  editForm.licenseDate = toSafeIsoDate(client.value.licenseDate)
  editForm.status = client.value.status || 'WHITE_LIST'
  editForm.idCardType = client.value.idCardType || 'cin'
  editForm.lieuNaissance = client.value.lieuNaissance || ''
  editForm.lieuPermis = client.value.lieuPermis || ''
  editForm.nationality = client.value.nationality || ''
  editForm.isChauffeur = Boolean(client.value.isChauffeur)
  isEditing.value = true
}

const toSafeIsoDate = (val: any): string => {
  if (!val) return ''
  try {
    const d = new Date(val)
    return isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0]
  } catch {
    return ''
  }
}

watch(() => editForm.phoneCountryCode, (code) => {
  if ((code === '000' || code === '+000') && (authStore.isAdmin || authStore.isSuperAdmin)) {
    editForm.phone = ''
  }
})

const clientDocsGallery = computed(() => {
  if (!client.value) return []
  const docList = [
    {
      id: 'cinFront',
      label: client.value.idCardType === 'passport' ? 'Passeport' : (client.value.idCardType === 'carte_sejour' ? 'Carte de Séjour (Recto)' : "Carte d'Identité (Recto)"),
      sub: client.value.idCardType === 'passport' ? 'Page principale' : 'Photo & Identité'
    },
    ...(client.value.idCardType !== 'passport' ? [{
      id: 'cinBack',
      label: client.value.idCardType === 'carte_sejour' ? 'Carte de Séjour (Verso)' : "Carte d'Identité (Verso)",
      sub: 'Adresse & Date de délivrance'
    }] : []),
    {
      id: 'licenseFront',
      label: 'Permis de Conduire (Recto)',
      sub: 'Catégories & Date'
    },
    {
      id: 'licenseBack',
      label: 'Permis de Conduire (Verso)',
      sub: 'Tableau des catégories'
    }
  ]

  return docList
    .map(doc => {
      const rawUrl = draftClient[doc.id] || client.value?.[doc.id]
      if (!rawUrl) return null
      return {
        url: getImageUrl(rawUrl),
        title: `${client.value?.firstName || ''} ${client.value?.lastName || ''} — ${doc.label}`,
        subtitle: doc.sub,
        id: doc.id
      }
    })
    .filter(Boolean) as Array<{ url: string; title: string; subtitle: string; id: string }>
})

const selectedDocIndex = computed(() => {
  if (!selectedImage.value) return 0
  const idx = clientDocsGallery.value.findIndex(item => item.url === selectedImage.value)
  return idx >= 0 ? idx : 0
})

const openDocPreview = (docUrl: string, label?: string) => {
  if (!docUrl) return
  selectedImage.value = getImageUrl(docUrl)
  selectedImageTitle.value = `${client.value?.firstName || 'client'}_${client.value?.lastName || ''}_${label || 'document'}`
}

const downloadImage = async (url: string | null, defaultName = 'document') => {
  if (!url) return
  try {
    const fullUrl = getImageUrl(url)
    const response = await fetch(fullUrl)
    const blob = await response.blob()
    const blobUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = blobUrl
    let ext = 'jpg'
    if (blob.type === 'image/png') ext = 'png'
    else if (blob.type === 'image/jpeg') ext = 'jpg'
    else if (blob.type === 'image/webp') ext = 'webp'
    else if (blob.type === 'application/pdf') ext = 'pdf'
    else {
      const match = url.match(/\.([a-zA-Z0-9]+)(?:\?|$)/)
      if (match) ext = match[1]
    }
    const cleanName = (defaultName || 'document').trim().replace(/[^a-zA-Z0-9_ -]/g, '_')
    link.download = `${cleanName}.${ext}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(blobUrl)
    toast.add({ severity: 'success', summary: 'Téléchargement', detail: 'Image téléchargée avec succès.', life: 2500 })
  } catch (err) {
    console.error('Download error:', err)
    const fallbackLink = document.createElement('a')
    fallbackLink.href = getImageUrl(url)
    fallbackLink.target = '_blank'
    fallbackLink.download = `${defaultName}.jpg`
    fallbackLink.click()
  }
}

const fetchClientData = async () => {
  loading.value = true
  fetchError.value = false
  try {
    const clientId = route.params.id as string
    if (!clientId) {
      throw new Error('ID client manquant')
    }

    const [clientData, resData, contData] = await Promise.all([
      clientApi.getOne(clientId),
      reservationApi.getAll({ clientId: clientId }).catch(err => {
        console.warn('Failed to fetch reservations for client:', err)
        return []
      }),
      contratApi.getAll({ clientId: clientId }).catch(err => {
        console.warn('Failed to fetch contracts for client:', err)
        return []
      })
    ])

    if (!clientData) {
      throw new Error('Dossier client introuvable')
    }

    client.value = clientData
    initDraft()
    reservations.value = Array.isArray(resData) ? resData : []
    contracts.value = Array.isArray(contData) ? contData : []

    // Initialize finish form
    finishForm.cin = clientData.cin || ''
    finishForm.drivingLicense = clientData.drivingLicense || ''
    finishForm.birthday = toSafeIsoDate(clientData.birthday)
    finishForm.address = clientData.address || ''
    finishForm.cinDate = toSafeIsoDate(clientData.cinDate)
    finishForm.licenseDate = toSafeIsoDate(clientData.licenseDate)
    finishForm.cinFront = clientData.cinFront || ''
    finishForm.cinBack = clientData.cinBack || ''
    finishForm.licenseFront = clientData.licenseFront || ''
    finishForm.licenseBack = clientData.licenseBack || ''
    finishForm.lieuNaissance = clientData.lieuNaissance || ''
    finishForm.lieuPermis = clientData.lieuPermis || ''
    finishForm.nationality = clientData.nationality || ''

    // Initialize edit form
    editForm.firstName = clientData.firstName || ''
    editForm.lastName = clientData.lastName || ''
    editForm.cin = clientData.cin || ''
    editForm.drivingLicense = clientData.drivingLicense || ''
    editForm.email = clientData.email || ''
    editForm.phone = clientData.phone || ''
    editForm.phoneCountryCode = clientData.phoneCountryCode || ''
    editForm.address = clientData.address || ''
    editForm.description = clientData.description || ''
    editForm.birthday = toSafeIsoDate(clientData.birthday)
    editForm.cinDate = toSafeIsoDate(clientData.cinDate)
    editForm.licenseDate = toSafeIsoDate(clientData.licenseDate)
    editForm.status = clientData.status || ''
    editForm.idCardType = clientData.idCardType || 'cin'
    editForm.lieuNaissance = clientData.lieuNaissance || ''
    editForm.lieuPermis = clientData.lieuPermis || ''
    editForm.nationality = clientData.nationality || ''

    if (route.query.finishInfo === 'true' && !isComplete.value) {
      showFinishInfoDialog.value = true
    }
  } catch (err: any) {
    console.error('Failed to fetch client details', err)
    fetchError.value = true
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err?.response?.data?.message || err?.message || 'Impossible de charger le dossier client.',
      life: 5000
    })
  } finally {
    loading.value = false
  }
}

const unifiedHistory = computed(() => {
  const safeContracts = Array.isArray(contracts.value) ? contracts.value : []
  const safeReservations = Array.isArray(reservations.value) ? reservations.value : []

  // Extract IDs of reservations that are already converted to contracts
  const linkedResIds = safeContracts
    .map(c => c?.reservation?._id || c?.reservation)
    .filter(Boolean)

  const filteredReservations = safeReservations.filter(r => r && !linkedResIds.includes(r._id))

  // Combine and sort
  const combined = [
    ...safeContracts.map(c => ({ ...c, __type: 'contract' })),
    ...filteredReservations.map(r => ({ ...r, __type: 'reservation' }))
  ]

  return combined.sort((a, b) => {
    const timeA = a.startDate ? new Date(a.startDate).getTime() : 0
    const timeB = b.startDate ? new Date(b.startDate).getTime() : 0
    return (isNaN(timeB) ? 0 : timeB) - (isNaN(timeA) ? 0 : timeA)
  })
});

const historyPage = ref(1)
const historyPageSize = 5
const totalHistoryPages = computed(() => Math.max(1, Math.ceil(unifiedHistory.value.length / historyPageSize)))
const paginatedHistory = computed(() => {
  const start = (historyPage.value - 1) * historyPageSize
  return unifiedHistory.value.slice(start, start + historyPageSize)
})

const deleteClient = () => {
  if (!client.value) return
  if (!confirm('Êtes-vous sûr de vouloir supprimer ce client ? Cette action est irréversible.')) return
  pendingDelete.value = true
  showPasswordDialog.value = true
  adminPassword.value = ''
}

const confirmDelete = async () => {
  if (!client.value) return
  saving.value = true
  try {
    await clientApi.delete(client.value._id, adminPassword.value)
    cacheStore.invalidateClients()
    socketStore.notifyDataChange('client:change', { action: 'removed' })
    guard.reset()
    router.push('/clients')
    toast.add({ severity: 'success', summary: 'Supprimé', detail: 'Le client a été désactivé.', life: 3000 })
  } catch (err: any) {
    console.error('Failed to delete client', err)
    if (handlePasswordError(err, toast)) return
    const msg = err.response?.data?.message || 'Erreur lors de la suppression.'
    toast.add({ severity: 'error', summary: 'Erreur', detail: msg, life: 5000 })
  } finally {
    saving.value = false
    showPasswordDialog.value = false
    pendingDelete.value = false
  }
}

const handleHistoryClick = (item: any) => {
  if (item.__type === 'contract') {
    // Direct contract item
    router.push(`/contrats/${item._id}`)
  } else if (item.contrat) {
    // Reservation linked to a contract
    const contratId = item.contrat._id || item.contrat
    router.push(`/contrats/${contratId}`)
  } else {
    // Pure reservation
    router.push(`/reservations?id=${item._id}`)
  }
}

const isComplete = computed(() => {
  if (!client.value) return true
  const hasBasicInfo = !!(
    client.value.cin && 
    client.value.drivingLicense && 
    client.value.birthday && 
    client.value.address &&
    client.value.cinFront &&
    client.value.licenseFront &&
    client.value.licenseBack
  )
  if (client.value.idCardType === 'passport') {
    return hasBasicInfo
  }
  return hasBasicInfo && !!client.value.cinBack
})

const handleFileSelection = async (event: any, field: 'cinFront' | 'cinBack' | 'licenseFront' | 'licenseBack') => {
  const file = event.target.files?.[0]
  if (!file) return
  
  try {
    const res = await uploadApi.upload(file)
    finishForm[field] = res.url
    toast.add({ severity: 'info', summary: 'Photo Chargée', detail: 'La pièce jointe a été envoyée avec succès.', life: 2000 })
  } catch (err) {
    console.error('File upload failed', err)
    toast.add({ severity: 'error', summary: 'Erreur Upload', detail: 'Impossible de charger la photo.', life: 3000 })
  }
}

const saveIncompleteInfo = async () => {
  if (!client.value) return
  saving.value = true
  
  // Prepare payload: only send fields that are actually filled
  const payload: any = {}
  if (finishForm.cin) payload.cin = finishForm.cin
  if (finishForm.drivingLicense) payload.drivingLicense = finishForm.drivingLicense
  if (finishForm.birthday) payload.birthday = new Date(finishForm.birthday)
  if (finishForm.cinDate) payload.cinDate = new Date(finishForm.cinDate)
  if (finishForm.licenseDate) payload.licenseDate = new Date(finishForm.licenseDate)
  if (finishForm.address) payload.address = finishForm.address
  if (finishForm.lieuNaissance) payload.lieuNaissance = finishForm.lieuNaissance
  if (finishForm.lieuPermis) payload.lieuPermis = finishForm.lieuPermis
  if (finishForm.nationality) payload.nationality = finishForm.nationality
  if (finishForm.cinFront) payload.cinFront = finishForm.cinFront
  if (finishForm.cinBack && client.value.idCardType !== 'passport') payload.cinBack = finishForm.cinBack
  if (finishForm.licenseFront) payload.licenseFront = finishForm.licenseFront
  if (finishForm.licenseBack) payload.licenseBack = finishForm.licenseBack

  try {
    console.log('[Frontend] Sending update payload:', JSON.stringify(payload, null, 2));
    const updatedClient = await clientApi.update(client.value._id, payload)
    console.log('[Frontend] Received update response:', JSON.stringify(updatedClient, null, 2));
    cacheStore.invalidateClients();
    socketStore.notifyDataChange('client:change', { action: 'updated' });
    
    // Update local state immediately
    client.value = updatedClient
    
    // Clear the query parameter
    if (route.query.finishInfo) {
      router.replace({ query: {} })
    }

    // Still refresh everything else (contracts, etc) just in case
    await fetchClientData()
    
    showFinishInfoDialog.value = false
    toast.add({ 
      severity: 'success', 
      summary: 'Dossier Mis à Jour', 
      detail: 'Les informations ont été enregistrées avec succès.', 
      life: 3000 
    })
  } catch (err: any) {
    console.error('Failed to update client info', err)
    const errorMsg = err.response?.data?.message || 'Impossible de mettre à jour le dossier.'
    toast.add({ 
      severity: 'error', 
      summary: 'Erreur de Mise à Jour', 
      detail: errorMsg, 
      life: 5000 
    })
  } finally {
    saving.value = false
  }
}

const requestFormSave = () => {
  pendingFormSave.value = true
  adminPassword.value = ''
  showPasswordDialog.value = true
}

const confirmFormSave = async () => {
  if (!client.value || !adminPassword.value) return
  saving.value = true

  try {
    const payload: any = { ...editForm }
    if (authStore.isSuperAdmin && (
      (payload.phoneCountryCode === '000' || payload.phoneCountryCode === '+000') ||
      payload.phone === '00000000' ||
      (!payload.phone && !payload.phoneCountryCode)
    )) {
      payload.phone = ''
      payload.phoneCountryCode = ''
    }
    if (!payload.cinDate) delete payload.cinDate
    if (!payload.licenseDate) delete payload.licenseDate
    if (!payload.birthday) delete payload.birthday
    payload.password = adminPassword.value

    const updatedClient = await clientApi.update(client.value._id, payload)
    guard.reset()
    client.value = updatedClient
    await fetchClientData()
    isEditing.value = false
    pendingFormSave.value = false
    cacheStore.invalidateClients()
    socketStore.notifyDataChange('client:change', { action: 'updated' })
    showPasswordDialog.value = false
    adminPassword.value = ''
    toast.add({ 
      severity: 'success', 
      summary: 'Profil Mis à Jour', 
      detail: 'Les modifications ont été enregistrées avec succès.', 
      life: 3000 
    })
  } catch (err: any) {
    console.error('Failed to update client profile', err)
    if (handlePasswordError(err, toast)) return
    toast.add({ 
      severity: 'error', 
      summary: 'Erreur', 
      detail: 'Impossible de mettre à jour le profil.', 
      life: 5000 
    })
  } finally {
    saving.value = false
  }
}

const startEditing = (field: string) => {
  editingField.value = field
  tempValue.value = draftClient[field]
  if (field === 'phone') {
    tempPhoneCountryCode.value = draftClient.phoneCountryCode || ''
  }
  if ((field === 'birthday' || field === 'cinDate' || field === 'licenseDate') && tempValue.value) {
    tempValue.value = toSafeIsoDate(tempValue.value)
  }
}

const cancelEditing = () => {
  editingField.value = null
  tempValue.value = null
}

const triggerSave = (field: string) => {
  draftClient[field] = tempValue.value
  if (field === 'phone') {
    draftClient.phoneCountryCode = tempPhoneCountryCode.value
  }
  editingField.value = null
  tempValue.value = null
  clientDirty.value = true
}

const initDraft = () => {
  if (!client.value) return
  Object.keys(draftClient).forEach((k) => delete draftClient[k])
  Object.assign(draftClient, JSON.parse(JSON.stringify(client.value)))
  clientDirty.value = false
}

const buildProfilePayload = () => {
  const editable = [
    'firstName', 'lastName', 'cin', 'drivingLicense', 'email', 'phone', 'phoneCountryCode',
    'address', 'description', 'birthday', 'cinDate', 'licenseDate',
    'lieuNaissance', 'lieuPermis', 'nationality',
    'cinFront', 'cinBack', 'licenseFront', 'licenseBack'
  ]
  const payload: any = {}
  for (const f of editable) {
    if (draftClient[f] !== undefined && draftClient[f] !== null) payload[f] = draftClient[f]
  }
  ;['birthday', 'cinDate', 'licenseDate'].forEach((f) => {
    if (payload[f]) payload[f] = new Date(payload[f])
  })
  if (authStore.isSuperAdmin && (
    (payload.phoneCountryCode === '000' || payload.phoneCountryCode === '+000') ||
    payload.phone === '00000000' ||
    (!payload.phone && !payload.phoneCountryCode)
  )) {
    payload.phone = ''
    payload.phoneCountryCode = ''
  }
  return payload
}

const openProfilePasswordDialog = () => {
  adminPassword.value = ''
  showPasswordDialog.value = true
}

const cancelProfileChanges = () => {
  editingField.value = null
  tempValue.value = null
  initDraft()
}

const confirmDraftSave = async () => {
  if (!client.value || !adminPassword.value) return
  saving.value = true
  try {
    const payload = buildProfilePayload()
    payload.password = adminPassword.value

    const updatedClient = await clientApi.update(client.value._id, payload)
    guard.reset()
    client.value = updatedClient
    await fetchClientData()
    showPasswordDialog.value = false
    adminPassword.value = ''
    toast.add({ severity: 'success', summary: 'Profil Mis à Jour', detail: 'Les modifications ont été enregistrées.', life: 3000 })
  } catch (err: any) {
    console.error('Failed to save profile', err)
    if (handlePasswordError(err, toast)) return
    const msg = err.response?.data?.message || 'Erreur lors de la mise à jour.'
    toast.add({ severity: 'error', summary: 'Erreur', detail: msg, life: 5000 })
  } finally {
    saving.value = false
  }
}

const confirmSave = async () => {
  if (pendingDelete.value) {
    await confirmDelete()
    return
  }
  if (pendingFormSave.value) {
    await confirmFormSave()
    return
  }
  await confirmDraftSave()
  cacheStore.invalidateClients()
  socketStore.notifyDataChange('client:change', { action: 'updated' })
}

const openCropper = (field: string) => {
  croppingField.value = field
  croppingImage.value = getImageUrl(draftClient[field])
  showCropper.value = true
  rotation.value = 0
}

const rotate = (angle = 90) => {
  if (cropperRef.value) {
    cropperRef.value.rotate(angle);
  }
}

const saveCroppedImage = async () => {
  if (!cropperRef.value || !croppingField.value || !client.value) return
  
  const { canvas } = cropperRef.value.getResult()
  if (!canvas) return
  
  saving.value = true
  try {
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    const file = new File([blob], `${croppingField.value}.jpg`, { type: 'image/jpeg' })
    
    const uploadRes = await uploadApi.upload(file)
    
    // Stage the cropped image into the draft — apply via Enregistrer + password
    draftClient[croppingField.value] = uploadRes.url
    clientDirty.value = true
    croppingField.value = null
    showCropper.value = false
    toast.add({ severity: 'success', summary: 'Aperçu Mis à Jour', detail: 'Cliquez sur « Enregistrer » pour appliquer.', life: 3000 })
  } catch (err) {
    console.error('Failed to crop/upload image', err)
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Échec de l\'upload de l\'image.', life: 5000 })
  } finally {
    saving.value = false
  }
}

const triggerFileReplacement = (field: string) => {
  targetReplacementField.value = field
  replacementFileInput.value?.click()
}

const handleReplacementFile = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file || !targetReplacementField.value) return
  
  saving.value = true
  try {
    const uploadRes = await uploadApi.upload(file)
    draftClient[targetReplacementField.value] = uploadRes.url
    clientDirty.value = true
    toast.add({ severity: 'success', summary: 'Aperçu Mis à Jour', detail: 'Cliquez sur « Enregistrer » pour appliquer.', life: 3000 })
  } catch (err) {
    console.error('Failed to upload replacement file', err)
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Échec de l\'upload de l\'image.', life: 5000 })
  } finally {
    saving.value = false
    target.value = '' // Clear input
  }
}

const triggerFileDeletion = (field: string) => {
  if (!confirm('Êtes-vous sûr de vouloir supprimer cette image ?')) return
  draftClient[field] = ''
  clientDirty.value = true
}

const downloadPdf = async () => {
  if (!client.value) return;
  try {
    const blob = await clientApi.getPdf(client.value._id);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `client-${client.value.lastName}-${client.value.firstName}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch (err) {
    console.error('Failed to download PDF', err);
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Impossible de générer le PDF.', life: 3000 });
  }
};

onMounted(fetchClientData)
watch(() => route.params.id as string, (newId: string) => {
  if (newId) fetchClientData()
})

const getStatusInfo = (status?: string) => {
  const s = (status || '').toUpperCase()
  switch (s) {
    case 'WHITE_LIST':
      return { label: 'Dossier Conforme', class: 'bg-emerald-50 text-emerald-600 border-emerald-100/50', dot: 'bg-emerald-500' }
    case 'BLACK_LIST':
      return { label: 'Surveillance Active', class: 'bg-amber-50 text-amber-600 border-amber-100/50', dot: 'bg-amber-500' }
    case 'BLOCK_LIST':
      return { label: 'Compte Restreint', class: 'bg-rose-50 text-rose-600 border-rose-100/50', dot: 'bg-rose-500' }
    default:
      return { label: 'Statut Inconnu', class: 'bg-slate-50 text-slate-400 border-slate-100', dot: 'bg-slate-300' }
  }
}

const getResStatusBadge = (status?: string) => {
  const s = (status || '').toLowerCase()
  switch (s) {
    case 'confirmed':
    case 'executed':
      return { label: 'Exécuté', class: 'bg-emerald-50 text-emerald-600 border-emerald-100' }
    case 'active':
      return { label: 'Actif', class: 'bg-indigo-50 text-indigo-600 border-indigo-100' }
    case 'closed':
      return { label: 'Terminé', class: 'bg-slate-100 text-slate-600 border-slate-200' }
    case 'pending':
      return { label: 'Planifié', class: 'bg-amber-50 text-amber-600 border-amber-100' }
    case 'cancelled':
      return { label: 'Annulé', class: 'bg-rose-50 text-rose-400 border-rose-100' }
    default:
      return { label: status || '—', class: 'bg-slate-50 text-slate-400' }
  }
}

const getInitials = (firstName: string, lastName: string) => {
  return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase()
}
</script>

<style scoped>
.client-detail-container {
  font-family: 'Inter', sans-serif;
}

.delay-200 {
  animation-delay: 0.2s;
}

:deep(.dialog-blur) {
  backdrop-filter: blur(20px);
}
</style>
