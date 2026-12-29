<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="ds-page-title">Transferts &amp; Excursions</h1>
        <p class="ds-caption mt-1">Services courts sans contrat (trajets, aéroport, excursions)</p>
      </div>
      <Button @click="openCreateModal" class="ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)] h-11 px-5 rounded-[12px] font-semibold gap-2 shrink-0">
        <Plus class="w-4 h-4" />
        Nouveau transfert
      </Button>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Card class="p-5">
        <div class="flex items-center justify-between">
          <span class="text-[13px] font-medium text-[var(--ds-text-secondary)]">Total services</span>
          <div class="w-10 h-10 rounded-[12px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center">
            <Navigation class="w-5 h-5" />
          </div>
        </div>
        <div class="ds-kpi mt-3">{{ transfers.length }}</div>
      </Card>
      <Card class="p-5">
        <div class="flex items-center justify-between">
          <span class="text-[13px] font-medium text-[var(--ds-text-secondary)]">Transferts</span>
          <div class="w-10 h-10 rounded-[12px] bg-blue-50 text-blue-600 flex items-center justify-center">
            <ArrowRight class="w-5 h-5" />
          </div>
        </div>
        <div class="ds-kpi text-blue-700 mt-3">{{ transferCount }}</div>
      </Card>
      <Card class="p-5">
        <div class="flex items-center justify-between">
          <span class="text-[13px] font-medium text-[var(--ds-text-secondary)]">Excursions</span>
          <div class="w-10 h-10 rounded-[12px] bg-amber-50 text-amber-600 flex items-center justify-center">
            <Compass class="w-5 h-5" />
          </div>
        </div>
        <div class="ds-kpi text-amber-700 mt-3">{{ excursionCount }}</div>
      </Card>
      <Card class="p-5 ds-brand-gradient text-white">
        <div class="flex items-center justify-between">
          <span class="text-[13px] font-medium text-indigo-100">Revenu total</span>
          <div class="w-10 h-10 rounded-[12px] bg-white/15 text-white flex items-center justify-center">
            <Banknote class="w-5 h-5" />
          </div>
        </div>
        <div class="ds-kpi text-white mt-3">{{ totalRevenue.toFixed(0) }} <span class="text-sm font-semibold text-indigo-100">TND</span></div>
      </Card>
    </div>

    <!-- Filters & Search -->
    <Card class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex items-center gap-2 flex-wrap">
        <button
          v-for="tab in typeTabs"
          :key="tab.value"
          type="button"
          @click="activeType = tab.value"
          :class="[
            'h-9 px-4 rounded-[10px] text-xs font-semibold transition-all',
            activeType === tab.value
              ? 'bg-[#4F46E5] text-white shadow-xs'
              : 'bg-[#F4F5FB] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
          ]"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="relative w-full sm:w-80">
        <Search class="w-4 h-4 text-[var(--ds-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          v-model="searchQuery"
          placeholder="Rechercher (code, trajet, chauffeur, client)..."
          class="h-10 pl-10 pr-8 rounded-[12px] bg-[#F4F5FB] border-transparent focus:bg-white focus:border-[#4F46E5]"
        />
        <button v-if="searchQuery" @click="searchQuery = ''" type="button" class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </Card>

    <!-- List / Table -->
    <Card class="overflow-hidden">
      <div v-if="loading" class="p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 class="w-6 h-6 text-[#4F46E5] animate-spin" />
        <p class="ds-caption">Chargement des transferts...</p>
      </div>

      <EmptyState
        v-else-if="filteredTransfers.length === 0"
        title="Aucun transfert ou excursion"
        description="Enregistrez un service court sans contrat (transfert aéroport, excursion, mise à disposition)."
      >
        <Button @click="openCreateModal" class="mt-2 ds-brand-gradient text-white rounded-[12px]">
          <Plus class="w-4 h-4 mr-1.5" /> Nouveau transfert
        </Button>
      </EmptyState>

      <div v-else class="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow class="bg-[#F4F5FB]/80">
              <TableHead>Code &amp; Type</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Trajet (Départ → Arrivée)</TableHead>
              <TableHead>Chauffeur &amp; Véhicule</TableHead>
              <TableHead>Client</TableHead>
              <TableHead class="text-right">Montant</TableHead>
              <TableHead class="text-center">Statut</TableHead>
              <TableHead class="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow
              v-for="tr in filteredTransfers"
              :key="tr._id"
              @click="router.push(`/transfers/${tr._id}`)"
              class="hover:bg-[#F4F5FB]/60 transition-colors cursor-pointer"
            >
              <TableCell>
                <div class="font-mono font-bold text-xs text-[#4F46E5]">{{ tr.numTransfer }}</div>
                <Badge :class="tr.type === 'excursion' ? 'bg-amber-50 text-amber-700 border-amber-200 mt-1' : 'bg-blue-50 text-blue-700 border-blue-200 mt-1'">
                  {{ tr.type === 'excursion' ? 'Excursion' : 'Transfert' }}
                </Badge>
              </TableCell>
              <TableCell class="whitespace-nowrap">
                <div class="text-xs font-semibold text-[var(--ds-text)] tabular-nums">{{ formatDateShort(tr.date) }}</div>
                <div class="text-[11px] text-[var(--ds-text-secondary)] font-mono">{{ formatTimeShort(tr.date) }}</div>
              </TableCell>
              <TableCell>
                <div class="flex items-center gap-1.5 text-xs font-semibold text-[var(--ds-text)]">
                  <span>{{ tr.start }}</span>
                  <ArrowRight class="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />
                  <span>{{ tr.end }}</span>
                </div>
                <p v-if="tr.description" class="text-[11px] text-[var(--ds-text-secondary)] truncate max-w-[260px] mt-0.5">{{ tr.description }}</p>
              </TableCell>
              <TableCell>
                <div class="text-xs font-semibold text-[var(--ds-text)]">
                  {{ typeof tr.chauffeur === 'object' ? getClientDisplayName(tr.chauffeur) : (tr.chauffeur || 'Non renseigné') }}
                </div>
                <div v-if="tr.car" class="text-[11px] text-[var(--ds-text-secondary)]">{{ tr.car.brand }} {{ tr.car.model }} ({{ tr.car.matricule }})</div>
                <div v-else class="text-[11px] text-slate-400">Véhicule non assigné</div>
              </TableCell>
              <TableCell>
                <template v-if="tr.client">
                  <div class="text-xs font-semibold text-[var(--ds-text)]">{{ getClientDisplayName(tr.client) }}</div>
                  <div class="text-[11px] text-[var(--ds-text-secondary)] font-mono">
                    {{ tr.client.cin || tr.client.phone || '—' }}
                  </div>
                </template>
                <span v-else class="text-xs text-slate-400 italic">Sans client</span>
              </TableCell>
              <TableCell class="text-right font-mono font-bold text-sm text-emerald-700 whitespace-nowrap">
                {{ Number(tr.price || 0).toFixed(0) }} TND
              </TableCell>
              <TableCell class="text-center">
                <Badge :class="statusBadgeClass(tr.status)">
                  {{ statusLabel(tr.status) }}
                </Badge>
              </TableCell>
              <TableCell class="text-right whitespace-nowrap">
                <div class="flex items-center justify-end gap-1.5" @click.stop>
                  <Button variant="outline" size="sm" @click="router.push(`/transfers/${tr._id}`)" class="h-8 w-8 p-0 rounded-lg text-indigo-600 hover:bg-indigo-50" title="Voir les détails">
                    <Eye class="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="outline" size="sm" @click="openEditModal(tr)" class="h-8 w-8 p-0 rounded-lg" title="Modifier">
                    <Pencil class="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="outline" size="sm" @click="confirmDelete(tr)" class="h-8 w-8 p-0 rounded-lg text-rose-600 hover:bg-rose-50 hover:border-rose-200" title="Supprimer">
                    <Trash2 class="w-3.5 h-3.5" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </Card>

    <!-- Create / Edit Modal -->
    <Dialog v-model:open="showModal">
      <DialogContent hideClose class="w-[95vw] sm:max-w-2xl lg:max-w-4xl max-h-[92vh] flex flex-col bg-white border-0 rounded-[20px] p-0 overflow-hidden shadow-[var(--ds-shadow-overlay)]">
        <!-- Header -->
        <div class="px-6 py-4 ds-brand-gradient text-white flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-[12px] bg-white/15 backdrop-blur-xs flex items-center justify-center">
              <Navigation class="w-5 h-5" />
            </div>
            <div>
              <DialogTitle class="text-base font-bold tracking-tight">{{ editingId ? 'Modifier le transfert' : 'Nouveau transfert / excursion' }}</DialogTitle>
              <p class="text-[11px] text-indigo-100/90 mt-0.5">Service court sans contrat</p>
            </div>
          </div>
          <button type="button" @click="showModal = false" class="w-9 h-9 rounded-[10px] bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors">
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="submitForm" class="flex-1 min-h-0 flex flex-col">
          <div class="flex-1 overflow-y-auto p-5 space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <!-- Left Column -->
              <div class="space-y-4">
                <!-- Card 1: Code, Type & Date -->
                <div class="bg-[#F4F5FB]/70 border border-[var(--ds-border)] rounded-[16px] p-4 space-y-3.5">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">Référence &amp; Planning</span>
                  </div>

                  <div class="grid grid-cols-2 gap-3">
                    <div class="space-y-1">
                      <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">N° Transfert *</Label>
                      <Input v-model="form.numTransfer" required placeholder="TRF-00001" class="h-10 bg-white border-[var(--ds-border)] rounded-[10px] font-mono font-bold uppercase text-xs" />
                    </div>
                    <div class="space-y-1">
                      <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)] whitespace-nowrap">Type de service</Label>
                      <div class="grid grid-cols-2 gap-1 bg-white border border-[var(--ds-border)] p-1 rounded-[10px] h-10">
                        <button type="button" @click="form.type = 'transfer'" :class="['px-2 rounded-[7px] text-xs font-semibold whitespace-nowrap transition-all', form.type === 'transfer' ? 'bg-[#EEF0FF] text-[#4F46E5]' : 'text-slate-500 hover:text-slate-800']">
                          Transfert
                        </button>
                        <button type="button" @click="form.type = 'excursion'" :class="['px-2 rounded-[7px] text-xs font-semibold whitespace-nowrap transition-all', form.type === 'excursion' ? 'bg-amber-50 text-amber-700' : 'text-slate-500 hover:text-slate-800']">
                          Excursion
                        </button>
                      </div>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-3">
                    <div class="space-y-1">
                      <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">Date *</Label>
                      <Input type="date" v-model="form.date" required class="h-10 bg-white border-[var(--ds-border)] rounded-[10px] text-xs" />
                    </div>
                    <div class="space-y-1">
                      <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">Heure</Label>
                      <Input type="time" v-model="form.time" class="h-10 bg-white border-[var(--ds-border)] rounded-[10px] text-xs" />
                    </div>
                  </div>
                </div>

                <!-- Card 2: Trajet, Chauffeur & Prix -->
                <div class="bg-[#F4F5FB]/70 border border-[var(--ds-border)] rounded-[16px] p-4 space-y-3.5">
                  <span class="block text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">Trajet &amp; Tarification</span>

                  <div class="grid grid-cols-2 gap-3">
                    <div class="space-y-1">
                      <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">Départ *</Label>
                      <Input v-model="form.start" required placeholder="Ex: Aéroport Djerba" class="h-10 bg-white border-[var(--ds-border)] rounded-[10px] text-xs" />
                    </div>
                    <div class="space-y-1">
                      <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">Destination *</Label>
                      <Input v-model="form.end" required placeholder="Ex: Hôtel Midoun" class="h-10 bg-white border-[var(--ds-border)] rounded-[10px] text-xs" />
                    </div>
                  </div>

                  <div class="space-y-1.5">
                    <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">Chauffeur * <span class="text-slate-400 font-normal">(Client enregistré)</span></Label>
                    <button type="button" @click="openPicker = openPicker === 'chauffeur' ? null : 'chauffeur'"
                      class="w-full h-10 bg-white border border-[var(--ds-border)] rounded-[10px] px-3 flex items-center justify-between text-left text-xs font-semibold hover:border-indigo-300 transition-colors">
                      <span class="truncate">{{ selectedChauffeurObj ? `${getClientDisplayName(selectedChauffeurObj)} (${selectedChauffeurObj.cin || selectedChauffeurObj.phone || '—'})` : 'Sélectionner un chauffeur...' }}</span>
                      <ChevronDown class="w-4 h-4 text-slate-400 shrink-0 transition-transform" :class="openPicker === 'chauffeur' ? 'rotate-180 text-[#4F46E5]' : ''" />
                    </button>
                    <div v-if="openPicker === 'chauffeur'" class="bg-white rounded-[12px] border border-indigo-200 overflow-hidden shadow-xs">
                      <div class="p-2 border-b border-slate-100 relative">
                        <Search class="w-3.5 h-3.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input v-model="chauffeurSearch" placeholder="Rechercher chauffeur (nom, CIN, tél)..." class="w-full h-8 pl-7 pr-3 text-xs rounded-lg border border-slate-200 bg-slate-50 outline-none focus:bg-white focus:border-[#4F46E5]" />
                      </div>
                      <div class="max-h-36 overflow-y-auto p-1.5 space-y-1">
                        <button v-for="ch in filteredChauffeurs" :key="ch._id" type="button" @click="form.chauffeur = ch._id; openPicker = null"
                          :class="['w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between', form.chauffeur === ch._id ? 'bg-[#4F46E5] text-white' : 'hover:bg-[#F4F5FB] text-slate-700']">
                          <span class="truncate">{{ getClientDisplayName(ch) }} <span class="opacity-70 font-mono">({{ ch.cin || ch.phone || '—' }})</span></span>
                          <Check v-if="form.chauffeur === ch._id" class="w-3.5 h-3.5 shrink-0" />
                        </button>
                        <div v-if="!filteredChauffeurs.length" class="py-3 px-2 text-center text-[11px] text-slate-500">
                          Aucun client avec le badge Chauffeur (attribuable par Super Admin dans Clients).
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="space-y-1">
                    <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)] whitespace-nowrap">Prix (TND)</Label>
                    <Input type="number" min="0" step="0.5" v-model.number="form.price" placeholder="0" class="h-10 bg-white border-[var(--ds-border)] rounded-[10px] font-mono font-bold text-xs text-emerald-700" />
                  </div>

                  <div class="space-y-1">
                    <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">Statut</Label>
                    <div class="grid grid-cols-3 gap-1.5">
                      <button v-for="st in statusOptions" :key="st.value" type="button" @click="form.status = st.value"
                        :class="['h-9 rounded-[9px] text-xs font-semibold border transition-all', form.status === st.value ? 'bg-[#4F46E5] text-white border-[#4F46E5] shadow-xs' : 'bg-white text-slate-600 border-[var(--ds-border)] hover:bg-slate-50']">
                        {{ st.label }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Right Column -->
              <div class="space-y-4">
                <!-- Card 3: Véhicule & Client -->
                <div class="bg-[#F4F5FB]/70 border border-[var(--ds-border)] rounded-[16px] p-4 space-y-3.5">
                  <span class="block text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">Véhicule &amp; Client</span>

                  <!-- Véhicule Picker (Obligatoire) -->
                  <div class="space-y-1.5">
                    <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">Véhicule *</Label>
                    <button type="button" @click="openPicker = openPicker === 'car' ? null : 'car'"
                      class="w-full h-10 bg-white border border-[var(--ds-border)] rounded-[10px] px-3 flex items-center justify-between text-left text-xs font-semibold hover:border-indigo-300 transition-colors">
                      <span class="truncate">{{ selectedCarObj ? `${selectedCarObj.brand} ${selectedCarObj.model} (${selectedCarObj.matricule})` : 'Sélectionner un véhicule *...' }}</span>
                      <ChevronDown class="w-4 h-4 text-slate-400 shrink-0 transition-transform" :class="openPicker === 'car' ? 'rotate-180 text-[#4F46E5]' : ''" />
                    </button>
                    <div v-if="openPicker === 'car'" class="bg-white rounded-[12px] border border-indigo-200 overflow-hidden shadow-xs">
                      <div class="p-2 border-b border-slate-100 relative">
                        <Search class="w-3.5 h-3.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input v-model="carSearch" placeholder="Rechercher véhicule..." class="w-full h-8 pl-7 pr-3 text-xs rounded-lg border border-slate-200 bg-slate-50 outline-none focus:bg-white focus:border-[#4F46E5]" />
                      </div>
                      <div class="max-h-36 overflow-y-auto p-1.5 space-y-1">
                        <button v-for="c in filteredCars" :key="c._id" type="button" @click="form.car = c._id; openPicker = null"
                          :class="['w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between', form.car === c._id ? 'bg-[#4F46E5] text-white' : 'hover:bg-[#F4F5FB] text-slate-700']">
                          <span>{{ c.brand }} {{ c.model }} ({{ c.matricule }})</span>
                          <Check v-if="form.car === c._id" class="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <!-- Client Picker (Optionnel + Création rapide) -->
                  <div class="space-y-2 pt-2 border-t border-[var(--ds-border)]">
                    <div class="flex items-center justify-between gap-2">
                      <Label class="text-[11px] font-semibold text-[var(--ds-text-secondary)]">Client <span class="text-slate-400 font-normal">(Optionnel)</span></Label>
                      <div class="flex items-center gap-2">
                        <button v-if="form.client" type="button" @click="form.client = ''" class="text-[11px] font-semibold text-rose-600 hover:underline">Retirer</button>
                        <button type="button" @click="showQuickClient = !showQuickClient; if (showQuickClient) openPicker = null"
                          class="text-[11px] font-semibold text-[#4F46E5] hover:underline flex items-center gap-1 whitespace-nowrap">
                          <UserPlus class="w-3.5 h-3.5" />
                          {{ showQuickClient ? 'Choisir existant' : 'Nouveau rapide' }}
                        </button>
                      </div>
                    </div>

                    <template v-if="!showQuickClient">
                      <button type="button" @click="openPicker = openPicker === 'client' ? null : 'client'"
                        class="w-full h-10 bg-white border border-[var(--ds-border)] rounded-[10px] px-3 flex items-center justify-between text-left text-xs font-semibold hover:border-indigo-300 transition-colors">
                        <span class="truncate">{{ selectedClientObj ? `${getClientDisplayName(selectedClientObj)} (${selectedClientObj.cin || selectedClientObj.phone || '—'})` : 'Aucun client sélectionné...' }}</span>
                        <ChevronDown class="w-4 h-4 text-slate-400 shrink-0 transition-transform" :class="openPicker === 'client' ? 'rotate-180 text-[#4F46E5]' : ''" />
                      </button>
                      <div v-if="openPicker === 'client'" class="bg-white rounded-[12px] border border-indigo-200 overflow-hidden shadow-xs">
                        <div class="p-2 border-b border-slate-100 relative">
                          <Search class="w-3.5 h-3.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input v-model="clientSearch" placeholder="Rechercher (nom, CIN, passeport, tél)..." class="w-full h-8 pl-7 pr-3 text-xs rounded-lg border border-slate-200 bg-slate-50 outline-none focus:bg-white focus:border-[#4F46E5]" />
                        </div>
                        <div class="max-h-40 overflow-y-auto p-1.5 space-y-1">
                          <button v-for="cl in filteredClients" :key="cl._id" type="button" @click="form.client = cl._id; openPicker = null"
                            :class="['w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between', form.client === cl._id ? 'bg-[#4F46E5] text-white' : 'hover:bg-[#F4F5FB] text-slate-700']">
                            <span class="truncate">{{ getClientDisplayName(cl) }} <span class="opacity-70 font-mono">({{ cl.cin || cl.phone || '—' }})</span></span>
                            <Check v-if="form.client === cl._id" class="w-3.5 h-3.5 shrink-0" />
                          </button>
                          <div v-if="!filteredClients.length" class="py-3 text-center text-[11px] text-slate-400">Aucun client trouvé</div>
                        </div>
                      </div>
                    </template>

                    <div v-else class="p-3 rounded-[12px] border border-indigo-200 bg-white space-y-2.5">
                      <p class="text-[11px] font-medium text-[#4F46E5]">
                        CIN/Passeport uniquement, ou Nom &amp; Téléphone uniquement.
                      </p>
                      <div class="grid grid-cols-2 gap-2">
                        <select v-model="quickClient.idCardType" class="h-9 px-2.5 rounded-lg border border-slate-200 bg-[#F4F5FB] text-xs font-semibold">
                          <option value="cin">CIN</option>
                          <option value="passport">Passeport</option>
                        </select>
                        <Input v-model="quickClient.cin" :placeholder="quickClient.idCardType === 'passport' ? 'N° Passeport' : 'N° CIN'" class="h-9 text-xs bg-[#F4F5FB] rounded-lg" />
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <Input v-model="quickClient.name" placeholder="Nom complet" class="h-9 text-xs bg-[#F4F5FB] rounded-lg" />
                        <Input v-model="quickClient.phone" placeholder="Téléphone" class="h-9 text-xs bg-[#F4F5FB] rounded-lg" />
                      </div>
                      <div class="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" @click="showQuickClient = false" class="h-8 text-xs">Annuler</Button>
                        <Button type="button" size="sm" :disabled="creatingQuickClient" @click="createQuickClient" class="h-8 text-xs ds-brand-gradient text-white">
                          <Loader2 v-if="creatingQuickClient" class="w-3.5 h-3.5 mr-1 animate-spin" />
                          Créer
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Card 4: Description -->
                <div class="bg-[#F4F5FB]/70 border border-[var(--ds-border)] rounded-[16px] p-4 space-y-2">
                  <Label class="text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">Description / Remarques</Label>
                  <textarea
                    v-model="form.description"
                    rows="4"
                    placeholder="Détails du trajet, nombre de passagers, bagages, remarques..."
                    class="w-full rounded-[10px] border border-[var(--ds-border)] bg-white p-3 text-xs font-medium outline-none focus:border-[#4F46E5] resize-none"
                  ></textarea>
                </div>
              </div>
            </div>
          </div>

          <div class="px-6 py-3.5 bg-[#F4F5FB] border-t border-[var(--ds-border)] flex items-center justify-end gap-2.5 shrink-0">
            <Button type="button" variant="outline" @click="showModal = false" class="h-10 px-4 rounded-[12px] bg-white">Annuler</Button>
            <Button type="submit" :disabled="submitting" class="h-10 px-5 ds-brand-gradient text-white rounded-[12px] font-semibold gap-2 shadow-[var(--ds-shadow-primary)]">
              <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
              {{ editingId ? 'Enregistrer' : 'Créer le transfert' }}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  Navigation, Plus, Search, X, ArrowRight, Compass, Banknote,
  Pencil, Trash2, Loader2, ChevronDown, Check, UserPlus, Eye
} from 'lucide-vue-next';
import { transferApi, carApi, clientApi } from '@/api';
import { useDataCacheStore } from '@/stores/dataCache';
import { useToast } from 'primevue/usetoast';

const router = useRouter();
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';

const toast = useToast();
const cacheStore = useDataCacheStore();

const transfers = ref<any[]>([]);
const cars = ref<any[]>([]);
const clients = ref<any[]>([]);
const loading = ref(true);
const submitting = ref(false);
const showModal = ref(false);
const editingId = ref<string | null>(null);

const activeType = ref<'all' | 'transfer' | 'excursion'>('all');
const searchQuery = ref('');

const openPicker = ref<'car' | 'client' | 'chauffeur' | null>(null);
const carSearch = ref('');
const clientSearch = ref('');
const chauffeurSearch = ref('');

const showQuickClient = ref(false);
const creatingQuickClient = ref(false);
const quickClient = reactive({
  idCardType: 'cin' as 'cin' | 'passport',
  cin: '',
  name: '',
  phone: '',
});

const form = reactive({
  numTransfer: '',
  type: 'transfer' as 'transfer' | 'excursion',
  date: new Date().toISOString().split('T')[0],
  time: '09:00',
  start: '',
  end: '',
  chauffeur: '',
  client: '',
  car: '',
  description: '',
  price: 0,
  status: 'completed' as 'pending' | 'completed' | 'cancelled',
});

const typeTabs: { label: string; value: 'all' | 'transfer' | 'excursion' }[] = [
  { label: 'Tous', value: 'all' },
  { label: 'Transferts', value: 'transfer' },
  { label: 'Excursions', value: 'excursion' },
];

const statusOptions: { label: string; value: 'completed' | 'pending' | 'cancelled' }[] = [
  { label: 'Terminé', value: 'completed' },
  { label: 'En attente', value: 'pending' },
  { label: 'Annulé', value: 'cancelled' },
];

const transferCount = computed(() => transfers.value.filter(t => t.type !== 'excursion').length);
const excursionCount = computed(() => transfers.value.filter(t => t.type === 'excursion').length);
const totalRevenue = computed(() =>
  transfers.value
    .filter(t => t.status !== 'cancelled')
    .reduce((sum, t) => sum + (Number(t.price) || 0), 0)
);

const getClientDisplayName = (cl: any) => {
  if (!cl) return '—';
  const full = `${cl.lastName || ''} ${cl.firstName || ''}`.replace(/-+/g, ' ').trim();
  return full || cl.cin || cl.phone || 'Client';
};

const filteredTransfers = computed(() => {
  let list = transfers.value;
  if (activeType.value !== 'all') {
    list = list.filter(t => (t.type || 'transfer') === activeType.value);
  }
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return list;
  return list.filter(t => {
    const clientName = t.client ? getClientDisplayName(t.client) : '';
    const chauffeurName = typeof t.chauffeur === 'object' ? getClientDisplayName(t.chauffeur) : (t.chauffeur || '');
    const carLabel = t.car ? `${t.car.brand || ''} ${t.car.model || ''} ${t.car.matricule || ''}` : '';
    const hay = `${t.numTransfer || ''} ${t.start || ''} ${t.end || ''} ${chauffeurName} ${t.description || ''} ${clientName} ${carLabel}`.toLowerCase();
    return hay.includes(q);
  });
});

const selectedCarObj = computed(() => cars.value.find(c => c._id === form.car) || null);
const selectedClientObj = computed(() => clients.value.find(c => c._id === form.client) || null);
const selectedChauffeurObj = computed(() => clients.value.find(c => c._id === form.chauffeur) || null);

const filteredChauffeurs = computed(() => {
  const chauffeursOnly = clients.value.filter(c => Boolean(c.isChauffeur));
  const q = chauffeurSearch.value.trim().toLowerCase();
  if (!q) return chauffeursOnly.slice(0, 50);
  return chauffeursOnly
    .filter(c => `${c.lastName || ''} ${c.firstName || ''} ${c.cin || ''} ${c.phone || ''}`.toLowerCase().includes(q))
    .slice(0, 60);
});

const filteredCars = computed(() => {
  const q = carSearch.value.trim().toLowerCase();
  if (!q) return cars.value;
  return cars.value.filter(c => `${c.brand || ''} ${c.model || ''} ${c.matricule || ''}`.toLowerCase().includes(q));
});

const filteredClients = computed(() => {
  const q = clientSearch.value.trim().toLowerCase();
  if (!q) return clients.value.slice(0, 50);
  return clients.value
    .filter(c => `${c.lastName || ''} ${c.firstName || ''} ${c.cin || ''} ${c.phone || ''}`.toLowerCase().includes(q))
    .slice(0, 60);
});

const loadData = async () => {
  loading.value = true;
  try {
    const [trRes, carRes, clientRes] = await Promise.allSettled([
      transferApi.getAll(),
      cacheStore.cars.length ? Promise.resolve(cacheStore.cars) : cacheStore.getCars().catch(() => carApi.getAll()),
      cacheStore.clients.length ? Promise.resolve(cacheStore.clients) : cacheStore.getClients().catch(() => clientApi.getAll()),
    ]);

    if (trRes.status === 'fulfilled') {
      transfers.value = Array.isArray(trRes.value) ? trRes.value : [];
    } else {
      console.error('Failed to load transfers', trRes.reason);
      toast.add({ severity: 'error', summary: 'Erreur', detail: 'Impossible de charger les transferts.', life: 3500 });
    }

    if (carRes.status === 'fulfilled') {
      const carList = Array.isArray(carRes.value) ? carRes.value : (carRes.value as any)?.data || [];
      cars.value = carList.filter((c: any) => !c.disabled);
    }

    if (clientRes.status === 'fulfilled') {
      const clientList = Array.isArray(clientRes.value) ? clientRes.value : (clientRes.value as any)?.data || [];
      clients.value = clientList.filter((c: any) => !c.disabled);
    }
  } finally {
    loading.value = false;
  }
};

const openCreateModal = async () => {
  editingId.value = null;
  form.numTransfer = '';
  form.type = 'transfer';
  form.date = new Date().toISOString().split('T')[0];
  form.time = '09:00';
  form.start = '';
  form.end = '';
  form.chauffeur = '';
  form.client = '';
  form.car = '';
  form.description = '';
  form.price = 0;
  form.status = 'completed';
  openPicker.value = null;
  showQuickClient.value = false;
  carSearch.value = '';
  clientSearch.value = '';
  chauffeurSearch.value = '';
  showModal.value = true;

  try {
    const res = await transferApi.getNextCode();
    if (res?.code && !editingId.value && !form.numTransfer) {
      form.numTransfer = res.code;
    }
  } catch {
    let maxNum = 0;
    for (const item of transfers.value) {
      const m = String(item.numTransfer || '').match(/^TRF-(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    form.numTransfer = `TRF-${String(maxNum + 1).padStart(5, '0')}`;
  }
};

const openEditModal = (tr: any) => {
  editingId.value = tr._id;
  const d = tr.date ? new Date(tr.date) : new Date();
  form.numTransfer = tr.numTransfer || '';
  form.type = tr.type === 'excursion' ? 'excursion' : 'transfer';
  form.date = d.toISOString().split('T')[0];
  form.time = d.toTimeString().slice(0, 5);
  form.start = tr.start || '';
  form.end = tr.end || '';
  form.chauffeur = tr.chauffeur?._id || (typeof tr.chauffeur === 'string' && clients.value.some(c => c._id === tr.chauffeur) ? tr.chauffeur : '');
  form.client = tr.client?._id || tr.client || '';
  form.car = tr.car?._id || tr.car || '';
  form.description = tr.description || '';
  form.price = Number(tr.price) || 0;
  form.status = tr.status || 'completed';
  openPicker.value = null;
  showQuickClient.value = false;
  carSearch.value = '';
  clientSearch.value = '';
  chauffeurSearch.value = '';
  showModal.value = true;
};

const createQuickClient = async () => {
  const cin = quickClient.cin.trim();
  const name = quickClient.name.trim();
  const phone = quickClient.phone.trim();

  if (!cin && (!name || !phone)) {
    toast.add({
      severity: 'warn',
      summary: 'Informations requises',
      detail: 'Entrez au minimum un CIN/Passeport ou un Nom + Téléphone.',
      life: 3500,
    });
    return;
  }

  creatingQuickClient.value = true;
  try {
    const parts = name ? name.split(/\s+/) : [];
    const firstName = parts.length > 1 ? parts.slice(1).join(' ') : '-';
    const lastName = parts.length > 0 ? parts[0] : (cin || phone);

    const payload: any = {
      firstName,
      lastName,
      idCardType: quickClient.idCardType,
      phone: phone || '',
    };
    if (cin) {
      payload.cin = cin;
    }

    const created = await clientApi.create(payload);
    clients.value = [created, ...clients.value];
    form.client = created._id;
    showQuickClient.value = false;
    quickClient.cin = '';
    quickClient.name = '';
    quickClient.phone = '';
    toast.add({ severity: 'success', summary: 'Client créé', detail: 'Client ajouté et sélectionné.', life: 2500 });
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur client',
      detail: err.response?.data?.message || 'Impossible de créer le client.',
      life: 3500,
    });
  } finally {
    creatingQuickClient.value = false;
  }
};

const submitForm = async () => {
  if (submitting.value) return;
  if (!form.chauffeur) {
    toast.add({ severity: 'warn', summary: 'Chauffeur requis', detail: 'Veuillez sélectionner un chauffeur parmi les clients enregistrés.', life: 3500 });
    return;
  }
  if (!form.car) {
    toast.add({ severity: 'warn', summary: 'Véhicule requis', detail: 'Veuillez sélectionner un véhicule.', life: 3500 });
    return;
  }
  submitting.value = true;
  try {
    const isoDate = new Date(`${form.date}T${form.time || '09:00'}:00`).toISOString();
    const payload: any = {
      numTransfer: form.numTransfer.trim().toUpperCase(),
      type: form.type,
      date: isoDate,
      start: form.start.trim(),
      end: form.end.trim(),
      chauffeur: form.chauffeur.trim(),
      client: form.client || '',
      car: form.car || '',
      description: form.description.trim(),
      price: Math.max(0, Number(form.price) || 0),
      status: form.status,
    };

    if (editingId.value) {
      await transferApi.update(editingId.value, payload);
      toast.add({ severity: 'success', summary: 'Mis à jour', detail: 'Transfert modifié avec succès.', life: 2500 });
    } else {
      await transferApi.create(payload);
      toast.add({ severity: 'success', summary: 'Créé', detail: 'Transfert enregistré avec succès.', life: 2500 });
    }
    showModal.value = false;
    await loadData();
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Erreur',
      detail: err.response?.data?.message || "Erreur lors de l'enregistrement.",
      life: 3500,
    });
  } finally {
    submitting.value = false;
  }
};

const confirmDelete = async (tr: any) => {
  if (!window.confirm(`Supprimer le transfert ${tr.numTransfer} ?`)) return;
  try {
    await transferApi.delete(tr._id);
    transfers.value = transfers.value.filter(t => t._id !== tr._id);
    toast.add({ severity: 'success', summary: 'Supprimé', detail: `Transfert ${tr.numTransfer} supprimé.`, life: 2500 });
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: err.response?.data?.message || 'Suppression impossible.', life: 3500 });
  }
};

const formatDateShort = (d: string) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatTimeShort = (d: string) => {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

const statusLabel = (s: string) =>
  s === 'pending' ? 'En attente' : s === 'cancelled' ? 'Annulé' : 'Terminé';

const statusBadgeClass = (s: string) =>
  s === 'pending'
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : s === 'cancelled'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

onMounted(loadData);
</script>
