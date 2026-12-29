<template>
  <div class="space-y-6">
    <!-- 1. Header Section -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ds-card-enter" style="--stagger: 0">
      <div class="flex items-center gap-3.5">
        <div class="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
          <Search class="w-5 h-5 stroke-[1.75]" />
        </div>
        <div>
          <h1 class="ds-page-title">Disponibilité</h1>
          <p class="text-[13px] text-[var(--ds-text-secondary)] mt-0.5">
            Recherche en temps réel et réservation selon les dates
          </p>
        </div>
      </div>

      <div v-if="reservationStep > 0" class="flex gap-2">
        <Button variant="secondary" size="sm" @click="reservationStep = 0">
          <ChevronLeft class="w-4 h-4 stroke-[1.5]" /> Retour à la recherche
        </Button>
      </div>
    </div>

    <!-- Main Workflow Card -->
    <Card class="overflow-hidden ds-card-enter" style="--stagger: 1">
      <CardContent class="p-5 sm:p-6">
        <!-- Step 0: Search & Selection -->
        <div v-if="reservationStep === 0" class="space-y-6">
          <!-- Date, Price & Bureau de Change Top Grid -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <!-- Left: Date Begin, Date End, Days & Total Price Card -->
            <div class="lg:col-span-8 rounded-[20px] bg-[#F4F5FB] p-5 flex flex-col justify-between gap-4">
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                <div class="sm:col-span-5 space-y-1.5">
                  <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Date de départ</label>
                  <div class="flex gap-2">
                    <Input type="date" v-model="availabilitySearch.startDate" class="flex-1" />
                    <Input type="time" v-model="availabilitySearch.startTime" class="w-26" />
                  </div>
                </div>
                <div class="sm:col-span-2 space-y-1.5">
                  <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Jours</label>
                  <Input type="number" v-model.number="availabilitySearch.days" min="1" class="font-semibold ds-num text-center" />
                </div>
                <div class="sm:col-span-5 space-y-1.5">
                  <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Date de retour</label>
                  <div class="flex gap-2">
                    <Input type="date" v-model="availabilitySearch.endDate" disabled class="bg-[#E8EAF2]/60 text-[var(--ds-text-secondary)] flex-1" />
                    <Input type="time" v-model="availabilitySearch.endTime" disabled class="w-26 bg-[#E8EAF2]/60 text-[var(--ds-text-secondary)]" />
                  </div>
                </div>
              </div>

              <!-- Price Summary Strip -->
              <div class="pt-4 border-t border-[var(--ds-border)] flex flex-wrap items-center justify-between gap-4">
                <div class="flex flex-wrap items-center gap-6">
                  <div>
                    <span class="text-[12px] text-[var(--ds-text-secondary)] block">Durée</span>
                    <span class="text-[16px] font-semibold text-[var(--ds-text)] ds-num">
                      {{ availabilitySearch.days }} jour{{ availabilitySearch.days > 1 ? 's' : '' }}
                    </span>
                  </div>
                  <div>
                    <span class="text-[12px] text-[var(--ds-text-secondary)] block">Tarif / jour</span>
                    <span class="text-[16px] font-semibold text-[var(--ds-text)] ds-num">
                      {{ selectedCar ? `${overriddenDailyPrice} TND` : 'Sélectionnez un véhicule' }}
                    </span>
                  </div>
                </div>

                <div class="flex items-center gap-3">
                  <div class="text-right">
                    <span class="text-[12px] text-[var(--ds-text-secondary)] block">Prix total estimé</span>
                    <span class="text-[24px] font-bold text-[var(--ds-primary)] ds-num font-['Plus_Jakarta_Sans',sans-serif] leading-tight">
                      {{ totalStayTnd.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) }}
                      <span class="text-[13px] font-medium text-[var(--ds-text-secondary)]">TND</span>
                    </span>
                  </div>
                  <Loader2 v-if="searching" class="w-5 h-5 text-[var(--ds-primary)] animate-spin shrink-0" />
                  <Badge v-else variant="green">Temps réel</Badge>
                </div>
              </div>
            </div>

            <!-- Right: Bureau de Change Box -->
            <div class="lg:col-span-4 rounded-[20px] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-5 flex flex-col justify-between gap-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="w-9 h-9 rounded-[10px] bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                    <ArrowRightLeft class="w-4 h-4 stroke-[1.75]" />
                  </div>
                  <div class="min-w-0">
                    <h3 class="text-[14px] font-semibold text-[var(--ds-text)] truncate">Bureau de change</h3>
                    <p class="text-[11px] text-[var(--ds-text-secondary)] truncate">{{ ratesSource }}</p>
                  </div>
                </div>
                <button
                  type="button"
                  @click="loadChangeBoxRates"
                  :disabled="loadingRates"
                  class="w-8 h-8 rounded-[10px] bg-[#F4F5FB] hover:bg-[#E8EAF2] text-[var(--ds-text-secondary)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="Actualiser les cours"
                >
                  <RefreshCw :class="['w-3.5 h-3.5', loadingRates ? 'animate-spin' : '']" />
                </button>
              </div>

              <!-- Source currency selector + amount input -->
              <div class="flex items-center gap-2">
                <select
                  v-model="changeBoxSource"
                  class="h-9 px-2.5 rounded-[12px] border border-[var(--ds-border)] bg-[#F4F5FB] text-[13px] font-semibold text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)] cursor-pointer shrink-0"
                  title="Choisir la devise à convertir"
                >
                  <option value="TND">TND</option>
                  <option value="EUR">EUR</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="CHF">CHF</option>
                </select>
                <Input
                  type="number"
                  v-model.number="changeBoxCustomAmount"
                  min="0"
                  step="any"
                  :placeholder="changeBoxSource === 'TND' && totalStayTnd > 0 ? `Total : ${totalStayTnd}` : 'Montant...'"
                  class="h-9 text-[13px] ds-num flex-1"
                />
              </div>

              <!-- Converted Change Box Rows -->
              <div class="grid grid-cols-2 gap-2">
                <div
                  v-for="item in changeBoxDisplay"
                  :key="item.code"
                  @click="copyChangeAmount(item.code, item.value)"
                  class="p-2.5 rounded-[12px] bg-[#F4F5FB] hover:bg-[#ECEEF8] transition-colors cursor-pointer flex flex-col justify-between"
                  :title="item.rateHint + ' · Cliquer pour copier'"
                >
                  <div class="flex items-center justify-between text-[11px] text-[var(--ds-text-secondary)]">
                    <span class="font-semibold text-[var(--ds-text)]">{{ item.code }}</span>
                    <span class="ds-num">{{ item.rateShort }}</span>
                  </div>
                  <div class="flex items-center justify-between mt-1">
                    <span class="text-[14px] font-bold text-[var(--ds-text)] ds-num font-['Plus_Jakarta_Sans',sans-serif]">
                      {{ item.value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }} {{ item.symbol }}
                    </span>
                    <Check v-if="copiedChangeCode === item.code" class="w-3.5 h-3.5 text-[#059669]" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Results Area -->
          <div v-if="searched" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Car List / Grid -->
            <div class="space-y-4">
              <div class="flex items-center justify-between gap-2">
                <h3 class="ds-section-title flex items-center gap-2">
                  Véhicules disponibles
                  <Badge variant="default" class="ds-num">{{ filteredAvailableCars.length }}</Badge>
                </h3>

                <!-- View Mode Toggle: Lignes / Grille -->
                <div class="inline-flex items-center gap-1 p-1 bg-[#F4F5FB] rounded-[12px] shrink-0">
                  <button
                    type="button"
                    @click="setCarViewMode('lines')"
                    :class="[
                      'px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer',
                      carViewMode === 'lines' ? 'bg-[var(--ds-surface)] text-[var(--ds-primary)] shadow-xs' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                    ]"
                    title="Affichage en lignes"
                  >
                    <List class="w-3.5 h-3.5 stroke-[1.75]" />
                    <span>Lignes</span>
                  </button>
                  <button
                    type="button"
                    @click="setCarViewMode('grid')"
                    :class="[
                      'px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer',
                      carViewMode === 'grid' ? 'bg-[var(--ds-surface)] text-[var(--ds-primary)] shadow-xs' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                    ]"
                    title="Affichage en grille"
                  >
                    <LayoutGrid class="w-3.5 h-3.5 stroke-[1.75]" />
                    <span>Grille</span>
                  </button>
                </div>
              </div>

              <!-- Car Search Bar -->
              <div class="relative">
                <Input v-model="carQuery" placeholder="Rechercher un modèle ou matricule..." class="pl-10" />
                <Search class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ds-text-secondary)]" />
              </div>

              <div class="max-h-[560px] overflow-y-auto pr-1">
                <!-- Skeletons -->
                <div v-if="searching && availableCars.length === 0" class="flex flex-col gap-3">
                  <div
                    v-for="i in 4"
                    :key="'avail-skel-' + i"
                    class="p-4 rounded-[16px] bg-[#F4F5FB] animate-pulse flex items-center gap-4"
                  >
                    <div class="w-16 h-16 rounded-[12px] bg-[#E8EAF2] shrink-0"></div>
                    <div class="flex-1 space-y-2">
                      <div class="h-4 bg-[#E8EAF2] rounded w-3/4"></div>
                      <div class="h-3 bg-[#E8EAF2] rounded w-1/2"></div>
                    </div>
                  </div>
                </div>

                <!-- Empty state -->
                <div
                  v-else-if="!searching && filteredAvailableCars.length === 0"
                  class="py-10 flex flex-col items-center justify-center text-center rounded-[16px] border border-dashed border-[var(--ds-border)]"
                >
                  <CarIcon class="w-8 h-8 stroke-[1.5] text-[var(--ds-text-secondary)] mb-2" />
                  <p class="text-[14px] font-medium text-[var(--ds-text)]">Aucun véhicule disponible</p>
                  <p class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">Modifiez les dates ou les critères de recherche</p>
                </div>

                  <!-- Grid Mode -->
                <div v-else-if="carViewMode === 'grid'" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    v-for="car in filteredAvailableCars"
                    :key="'grid-' + car._id"
                    @click="selectedCar = car"
                    :class="[
                      'p-3.5 rounded-[16px] border transition-all duration-150 cursor-pointer flex flex-col justify-between gap-3',
                      selectedCar?._id === car._id
                        ? 'border-[var(--ds-primary)] bg-[#EEF0FF]/60'
                        : 'border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F4F5FB]'
                    ]"
                  >
                    <div
                      class="h-28 rounded-[12px] overflow-hidden flex items-center justify-center p-3 border border-[var(--ds-border)]"
                      :style="{ backgroundColor: resolveCarColorHex(car.color) }"
                    >
                      <CarBrandLogo
                        :brand="car.brand"
                        :logoUrl="car.logoMode === 'name' ? '' : (car.logoUrl || getBrandLogoUrl(car.brand))"
                        :logoMode="car.logoMode || 'auto'"
                        :colorClass="isLightHex(resolveCarColorHex(car.color)) ? 'text-slate-900' : 'text-white'"
                        sizeClass="w-16 h-16"
                      />
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center justify-between gap-2">
                        <h4 class="font-semibold text-[var(--ds-text)] text-[14px] truncate">{{ car.brand }} {{ car.model }}</h4>
                        <span
                          v-if="car.color"
                          class="inline-flex items-center gap-1 text-[11px] text-[var(--ds-text-secondary)] shrink-0"
                          :title="formatCarColorName(car.color)"
                        >
                          <span class="w-2.5 h-2.5 rounded-full border border-[var(--ds-border)]" :style="{ backgroundColor: resolveCarColorHex(car.color) }"></span>
                        </span>
                      </div>
                      <div class="flex items-center justify-between gap-2 mt-1.5">
                        <span class="text-[12px] font-medium text-[var(--ds-primary)] ds-num truncate">{{ car.matricule || 'Non renseigné' }}</span>
                        <span class="text-[14px] font-bold text-[var(--ds-text)] ds-num font-['Plus_Jakarta_Sans',sans-serif] shrink-0">
                          {{ car.dailyRate || car.dailyPrice }} <span class="text-[11px] font-medium text-[var(--ds-text-secondary)]">TND/j</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Lines Mode -->
                <div v-else class="flex flex-col gap-2.5">
                  <div
                    v-for="car in filteredAvailableCars"
                    :key="'line-' + car._id"
                    @click="selectedCar = car"
                    :class="[
                      'p-3.5 rounded-[16px] border transition-all duration-150 cursor-pointer flex items-center gap-4',
                      selectedCar?._id === car._id
                        ? 'border-[var(--ds-primary)] bg-[#EEF0FF]/60'
                        : 'border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F4F5FB]'
                    ]"
                  >
                    <div
                      class="w-14 h-14 rounded-[12px] overflow-hidden shrink-0 flex items-center justify-center p-1.5 border border-[var(--ds-border)]"
                      :style="{ backgroundColor: resolveCarColorHex(car.color) }"
                    >
                      <CarBrandLogo
                        :brand="car.brand"
                        :logoUrl="car.logoMode === 'name' ? '' : (car.logoUrl || getBrandLogoUrl(car.brand))"
                        :logoMode="car.logoMode || 'auto'"
                        :colorClass="isLightHex(resolveCarColorHex(car.color)) ? 'text-slate-900' : 'text-white'"
                        sizeClass="w-9 h-9"
                      />
                    </div>

                    <div class="flex-1 min-w-0">
                      <h4 class="font-semibold text-[var(--ds-text)] text-[14px] truncate">{{ car.brand }} {{ car.model }}</h4>
                      <div class="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-1 text-[12px] text-[var(--ds-text-secondary)]">
                        <span class="font-medium text-[var(--ds-primary)] ds-num">{{ car.matricule || 'Non renseigné' }}</span>
                        <span>·</span>
                        <span class="inline-flex items-center gap-1">
                          <span class="w-2.5 h-2.5 rounded-full border border-[var(--ds-border)] shrink-0" :style="{ backgroundColor: resolveCarColorHex(car.color) }"></span>
                          <span>{{ formatCarColorName(car.color) || 'Non renseigné' }}</span>
                        </span>
                        <span>·</span>
                        <span>{{ (car.carburant || car.fuelType || 'Essence').replace(/essance/i, 'Essence') }}</span>
                      </div>
                    </div>

                    <div class="text-right shrink-0">
                      <span class="text-[11px] text-[var(--ds-text-secondary)] block">Prix / jour</span>
                      <span class="text-[16px] font-bold text-[var(--ds-text)] ds-num font-['Plus_Jakarta_Sans',sans-serif]">
                        {{ car.dailyRate || car.dailyPrice }} <span class="text-[12px] font-medium text-[var(--ds-text-secondary)]">TND</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Selection Details -->
            <div class="lg:border-l lg:pl-6 border-[var(--ds-border)]">
              <div v-if="selectedCar" class="space-y-5">
                <div class="flex items-center gap-4">
                  <div
                    class="w-20 h-20 rounded-[16px] flex items-center justify-center p-2.5 shrink-0 border border-[var(--ds-border)]"
                    :style="{ backgroundColor: resolveCarColorHex(selectedCar.color) }"
                  >
                    <CarBrandLogo
                      :brand="selectedCar.brand"
                      :logoUrl="selectedCar.logoMode === 'name' ? '' : (selectedCar.logoUrl || getBrandLogoUrl(selectedCar.brand))"
                      :logoMode="selectedCar.logoMode || 'auto'"
                      :colorClass="isLightHex(resolveCarColorHex(selectedCar.color)) ? 'text-slate-900' : 'text-white'"
                      sizeClass="w-12 h-12"
                    />
                  </div>
                  <div class="min-w-0">
                    <h3 class="text-[20px] font-bold text-[var(--ds-text)] truncate">{{ selectedCar.brand }} {{ selectedCar.model }}</h3>
                    <p class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">Spécifications du véhicule</p>
                    <div class="flex flex-wrap gap-2 mt-2.5">
                      <Badge v-if="selectedCar.color" variant="outline" class="inline-flex items-center gap-1.5">
                        <span class="w-2.5 h-2.5 rounded-full border border-[var(--ds-border)]" :style="{ backgroundColor: resolveCarColorHex(selectedCar.color) }"></span>
                        {{ formatCarColorName(selectedCar.color) }}
                      </Badge>
                      <Badge variant="outline">{{ (selectedCar.carburant || selectedCar.fuelType || 'Essence').replace(/essance/i, 'Essence') }}</Badge>
                      <Badge variant="outline">{{ selectedCar.transmission || 'Manuelle' }}</Badge>
                    </div>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F4F5FB] p-4 rounded-[16px]">
                  <div class="space-y-1.5">
                    <label class="text-[12px] font-medium text-[var(--ds-primary)]">Prix journalier (ajustable)</label>
                    <div class="relative">
                      <Input type="number" v-model.number="overriddenDailyPrice" class="font-semibold text-[16px] pl-10 pr-12 ds-num" />
                      <DollarSign class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ds-primary)]" />
                      <span class="absolute right-3.5 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[var(--ds-text-secondary)]">TND</span>
                    </div>
                  </div>
                  <div class="space-y-1.5">
                    <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Total séjour ({{ availabilitySearch.days }}j)</label>
                    <div class="h-10 rounded-[12px] ds-brand-gradient flex items-center justify-center shadow-[var(--ds-shadow-primary)]">
                      <span class="text-[16px] font-bold text-white ds-num">{{ (overriddenDailyPrice * availabilitySearch.days).toLocaleString() }} TND</span>
                    </div>
                  </div>

                  <!-- Multi-Currency Display -->
                  <div class="sm:col-span-2 space-y-2">
                    <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Équivalents devises</label>
                    <div class="grid grid-cols-3 gap-2.5">
                      <div v-for="res in convertedValues" :key="res.label" class="p-2.5 bg-[var(--ds-surface)] rounded-[12px] text-center shadow-xs">
                        <span class="text-[11px] text-[var(--ds-text-secondary)] block">{{ res.label }}</span>
                        <span class="text-[13px] font-semibold text-[var(--ds-text)] ds-num">{{ res.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }} {{ res.symbol }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <Button @click="reservationStep = 1" class="w-full">
                  Assigner le client <ArrowRight class="w-4 h-4 stroke-[1.75]" />
                </Button>
              </div>
              <div v-else class="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-8 rounded-[16px] border border-dashed border-[var(--ds-border)]">
                <CarIcon class="w-10 h-10 text-[var(--ds-text-secondary)] mb-3 stroke-[1.5]" />
                <p class="text-[14px] font-semibold text-[var(--ds-text)]">Aucun véhicule sélectionné</p>
                <p class="text-[12px] text-[var(--ds-text-secondary)] mt-1">Choisissez une voiture dans la liste à gauche</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Step 1: Client Assignment -->
        <div v-else class="space-y-6">
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Client Search & List -->
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <h3 class="ds-section-title">Sélection des clients</h3>
                  <p class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">Maximum 2 conducteurs autorisés</p>
                </div>
                <Button @click="isAddingNewClient = true" variant="secondary" size="sm">
                  <UserPlus class="w-4 h-4 stroke-[1.5]" /> Nouveau client
                </Button>
              </div>

              <div class="relative">
                <Input v-model="clientQuery" placeholder="Rechercher par nom, prénom ou CIN..." class="pl-10 pr-10" />
                <Search class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ds-text-secondary)]" />
                <Loader2 v-if="searchingClients" class="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ds-primary)] animate-spin" />
              </div>

              <div class="grid grid-cols-1 gap-2.5 max-h-[400px] overflow-y-auto pr-1">
                <div
                  v-for="client in clientResults"
                  :key="client._id"
                  @click="toggleClientSelection(client)"
                  :class="[
                    'p-3.5 rounded-[14px] border transition-colors duration-150 cursor-pointer flex items-center justify-between',
                    selectedClients.some(c => c._id === client._id) ? 'border-[var(--ds-primary)] bg-[#EEF0FF]/60' : 'border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F4F5FB]'
                  ]"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <div :class="['w-9 h-9 rounded-[10px] flex items-center justify-center font-semibold text-[12px] shrink-0', selectedClients.some(c => c._id === client._id) ? 'ds-brand-gradient text-white' : 'bg-[#F4F5FB] text-[var(--ds-text-secondary)]']">
                      {{ client.firstName?.[0] }}{{ client.lastName?.[0] }}
                    </div>
                    <div class="min-w-0">
                      <p class="text-[14px] font-medium text-[var(--ds-text)] truncate">{{ client.firstName }} {{ client.lastName }}</p>
                      <p class="text-[12px] text-[var(--ds-text-secondary)] ds-num">{{ client.cin || 'Non renseigné' }}</p>
                    </div>
                  </div>
                  <CheckCircle2 v-if="selectedClients.some(c => c._id === client._id)" class="w-5 h-5 text-[var(--ds-primary)] shrink-0" />
                </div>
              </div>
            </div>

            <!-- Summary & Confirmation -->
            <div class="lg:border-l lg:pl-6 border-[var(--ds-border)]">
              <div class="bg-[#12132B] rounded-[20px] p-6 text-white space-y-5 shadow-[var(--ds-shadow-card)]">
                <div>
                  <p class="text-[12px] text-[#B4B7D6]">Résumé du dossier</p>
                  <h4 class="text-[20px] font-bold mt-0.5">{{ selectedCar?.brand }} {{ selectedCar?.model }}</h4>
                </div>

                <div class="space-y-2.5 text-[13px]">
                  <div class="flex justify-between items-center text-[#B4B7D6]">
                    <span>Période</span>
                    <span class="font-medium text-white ds-num">{{ availabilitySearch.days }} jour(s)</span>
                  </div>
                  <div class="flex justify-between items-center text-[#B4B7D6]">
                    <span>Conducteurs</span>
                    <span class="font-medium text-white ds-num">{{ selectedClients.length }} sélectionné(s)</span>
                  </div>

                  <div v-if="selectedClients.length > 0" class="space-y-2 pt-3 border-t border-white/10">
                    <p class="text-[12px] text-[#B4B7D6]">Conducteurs sélectionnés</p>
                    <div v-for="client in selectedClients" :key="client._id" class="flex items-center justify-between bg-white/[0.06] p-2.5 rounded-[12px]">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <div class="w-8 h-8 rounded-[8px] ds-brand-gradient flex items-center justify-center text-[11px] font-semibold shrink-0">
                          {{ client.firstName?.[0] }}{{ client.lastName?.[0] }}
                        </div>
                        <div class="min-w-0">
                          <p class="text-[13px] font-medium truncate">{{ client.firstName }} {{ client.lastName }}</p>
                          <p class="text-[11px] text-[#B4B7D6] ds-num">{{ client.cin }}</p>
                        </div>
                      </div>
                      <button @click="toggleClientSelection(client)" class="p-1.5 text-[#B4B7D6] hover:text-white cursor-pointer">
                        <X class="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div class="h-px bg-white/10 w-full my-2" />
                  <div class="flex justify-between items-end">
                    <span class="text-[13px] text-[#B4B7D6]">Total net</span>
                    <span class="text-[28px] font-bold text-white ds-num font-['Plus_Jakarta_Sans',sans-serif]">
                      {{ (overriddenDailyPrice * availabilitySearch.days).toLocaleString() }}
                      <span class="text-[13px] font-medium text-[#B4B7D6] ml-1">TND</span>
                    </span>
                  </div>
                </div>

                <Button @click="confirmFinalReservation()" :disabled="creatingReservation || selectedClients.length === 0" class="w-full">
                  <Loader2 v-if="creatingReservation" class="w-4 h-4 animate-spin" />
                  <CheckCircle2 v-else class="w-4 h-4 stroke-[1.75]" />
                  <span>{{ creatingReservation ? 'Finalisation...' : 'Valider la réservation' }}</span>
                </Button>
              </div>

              <!-- New Client Dialog -->
              <Dialog v-model:open="isAddingNewClient">
                <DialogContent close-variant="dark" class="sm:max-w-xl rounded-[20px] p-6">
                  <DialogHeader>
                    <div class="flex items-center gap-3">
                      <div class="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                        <UserPlus class="w-5 h-5 stroke-[1.75]" />
                      </div>
                      <div>
                        <DialogTitle class="text-[20px] font-bold text-[var(--ds-text)]">Nouveau client</DialogTitle>
                        <DialogDescription class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">
                          Enregistrement rapide d’un conducteur
                        </DialogDescription>
                      </div>
                    </div>
                  </DialogHeader>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                    <div class="space-y-1.5">
                      <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Prénom <span class="text-[#E11D48]">*</span></label>
                      <Input v-model="newClientForm.firstName" placeholder="Ex : Ahmed" />
                    </div>
                    <div class="space-y-1.5">
                      <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Nom <span class="text-[#E11D48]">*</span></label>
                      <Input v-model="newClientForm.lastName" placeholder="Ex : Ben Ali" />
                    </div>
                    <div class="space-y-1.5 sm:col-span-2">
                      <label class="text-[12px] font-medium text-[var(--ds-text-secondary)] flex items-center justify-between">
                        <span>Téléphone <span v-if="!isPhoneDisabled" class="text-[#E11D48]">*</span></span>
                        <Badge v-if="isPhoneDisabled" variant="amber">Désactivé (000)</Badge>
                      </label>
                      <div class="flex gap-2">
                        <CountryCodeSelect v-model="newClientForm.phoneCountryCode" placeholder="Indicatif" />
                        <Input
                          v-model="newClientForm.phone"
                          :disabled="isPhoneDisabled"
                          :placeholder="isPhoneDisabled ? 'Sans numéro (non requis)' : '20 123 456'"
                          class="flex-1 ds-num"
                          :class="isPhoneDisabled ? 'bg-[#F4F5FB] text-[var(--ds-text-secondary)] cursor-not-allowed' : ''"
                        />
                      </div>
                    </div>
                    <div class="space-y-1.5 sm:col-span-2">
                      <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">CIN <span class="opacity-70">(optionnel)</span></label>
                      <Input v-model="newClientForm.cin" placeholder="Numéro CIN" class="ds-num" />
                    </div>
                  </div>

                  <div class="mt-5 flex justify-end gap-2">
                    <Button variant="secondary" @click="isAddingNewClient = false">Annuler</Button>
                    <Button @click="createNewClient" :disabled="!isNewClientValid">
                      Enregistrer et sélectionner
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>

              <!-- Conflict Confirmation Dialog -->
              <Dialog v-model:open="showConflictDialog">
                <DialogContent class="sm:max-w-md glass-modal border border-white/60 shadow-3xl rounded-[2rem] p-8">
                  <DialogHeader>
                    <DialogTitle class="text-2xl font-black text-rose-600 uppercase flex items-center gap-3">
                      <AlertCircle class="w-8 h-8" />
                      Conflit Détecté
                    </DialogTitle>
                    <DialogDescription class="text-slate-500 font-medium mt-2">
                      Ce véhicule est déjà occupé pour cette période :
                    </DialogDescription>
                  </DialogHeader>

                  <!-- Conflict Details -->
                  <div v-if="conflictsData" class="mt-4 space-y-3">
                    <div v-for="res in conflictsData.reservations" :key="res._id" class="p-3 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-3">
                      <Calendar class="w-4 h-4 text-rose-500" />
                      <div class="flex-1">
                        <p class="text-[10px] font-black uppercase text-rose-900">Réservation par {{ res.clientName || 'Client' }}</p>
                        <p class="text-[8px] font-bold text-rose-400 uppercase">{{ new Date(res.startDate).toLocaleDateString() }} → {{ new Date(res.endDate).toLocaleDateString() }}</p>
                      </div>
                    </div>
                    <div v-for="ctr in conflictsData.contracts" :key="ctr._id" class="p-3 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-3">
                      <FileText class="w-4 h-4 text-rose-500" />
                      <div class="flex-1">
                        <p class="text-[10px] font-black uppercase text-rose-900">Contrat N° {{ ctr.contractNumber || ctr._id.slice(-6) }}</p>
                        <p class="text-[8px] font-bold text-rose-400 uppercase">{{ new Date(ctr.startDate).toLocaleDateString() }} → {{ new Date(ctr.endDate).toLocaleDateString() }}</p>
                      </div>
                    </div>
                  </div>

                  <div class="flex flex-col gap-3 mt-6">
                    <Button @click="confirmFinalReservation(true)" class="w-full h-14 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-rose-100">
                      Oui, Mettre en Attente & Forcer
                    </Button>
                    <Button variant="outline" @click="showConflictDialog = false" class="w-full h-12 rounded-xl font-bold text-slate-500">
                      Annuler
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, reactive, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useDataCacheStore } from '@/stores/dataCache'
import { reservationApi, carApi, clientApi, dashboardApi, carLogoApi } from '@/api'
import CarBrandLogo from '@/components/CarBrandLogo.vue'
import { DEFAULT_CLOUDINARY_LOGOS, resolveCarColorHex, isLightHex, normalizeBrandKey, formatCarColorName } from '@/lib/carColors'
import { useToast } from 'primevue/usetoast'
import { 
  Car as CarIcon, Calendar, 
  Zap, CheckCircle2, DollarSign, Calculator, X,
  Search, Loader2, ArrowRight, UserPlus, ChevronLeft,
  ArrowRightLeft, RefreshCw, Check, LayoutGrid, List
} from 'lucide-vue-next'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogTitle, DialogHeader, DialogDescription } from '@/components/ui/dialog'
import CountryCodeSelect from '@/components/CountryCodeSelect.vue'

const router = useRouter()
const toast = useToast()
const authStore = useAuthStore()

const brandLogos = ref<Record<string, string>>({ ...DEFAULT_CLOUDINARY_LOGOS })
const getBrandLogoUrl = (brand?: string): string => {
  const key = normalizeBrandKey(brand)
  return key ? brandLogos.value[key] || '' : ''
}
const loadBrandLogos = async () => {
  try {
    const res = await carLogoApi.getAll()
    if (res?.logos) brandLogos.value = { ...DEFAULT_CLOUDINARY_LOGOS, ...res.logos }
  } catch {}
}

const reservationStep = ref(0)
const searching = ref(false)
const searched = ref(false)
const creatingReservation = ref(false)
const showConflictDialog = ref(false)
const conflictsData = ref<any>(null)
const availableCars = ref<any[]>([])
const selectedCar = ref<any>(null)
const overriddenDailyPrice = ref(0)
const carQuery = ref('')

const clientQuery = ref('')
const clientResults = ref<any[]>([])
const selectedClients = ref<any[]>([])
const searchingClients = ref(false)
const isAddingNewClient = ref(false)

const newClientForm = reactive({
  firstName: '',
  lastName: '',
  phoneCountryCode: '',
  phone: '',
  cin: ''
})

const creatingNewClient = ref(false)
const isPhoneDisabled = computed(() => {
  const isAllowed = authStore.isAdmin || authStore.isSuperAdmin;
  if (!isAllowed) return false;
  const c = newClientForm.phoneCountryCode.trim();
  return c === '000' || c === '+000';
});

const isPhoneExempt = computed(() => {
  const isAllowed = authStore.isAdmin || authStore.isSuperAdmin;
  if (!isAllowed) return false;
  const p = newClientForm.phone.trim();
  const c = newClientForm.phoneCountryCode.trim();
  return c === '000' || c === '+000' || p === '00000000' || (authStore.isSuperAdmin && !p && !c);
});

watch(() => newClientForm.phoneCountryCode, () => {
  if (isPhoneDisabled.value) {
    newClientForm.phone = '';
  }
});

const isNewClientValid = computed(() =>
  !!(newClientForm.firstName.trim() && newClientForm.lastName.trim() && (newClientForm.phone.trim() || isPhoneExempt.value))
)

const availabilitySearch = reactive({
  startDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
  startTime: '08:00',
  endDate: new Date(Date.now() + 172800000).toISOString().split('T')[0],
  endTime: '08:00',
  days: 1
})

const filteredAvailableCars = computed(() => {
  if (!carQuery.value) return availableCars.value
  const q = carQuery.value.toLowerCase()
  return availableCars.value.filter(car => 
    car.brand?.toLowerCase().includes(q) || 
    car.model?.toLowerCase().includes(q) || 
    car.matricule?.toLowerCase().includes(q)
  )
})

const carViewMode = ref<'lines' | 'grid'>(
  (typeof window !== 'undefined' && (localStorage.getItem('dispo_cars_view_mode') as 'lines' | 'grid')) || 'lines'
)
const setCarViewMode = (mode: 'lines' | 'grid') => {
  carViewMode.value = mode
  try { localStorage.setItem('dispo_cars_view_mode', mode) } catch {}
}

const rates = ref<Record<string, number>>({
  EUR: +(1 / 3.29).toFixed(6),
  USD: +(1 / 2.96).toFixed(6),
  GBP: +(1 / 3.88).toFixed(6),
  CHF: +(1 / 3.53).toFixed(6),
})
const ratesSource = ref('Cours achat espèces (1 EUR ≈ 3.29 TND)')
const loadingRates = ref(false)
const changeBoxSource = ref<'TND' | 'EUR' | 'USD' | 'GBP' | 'CHF'>('TND')
const changeBoxCustomAmount = ref<string | number>('')
const copiedChangeCode = ref<string | null>(null)

const loadChangeBoxRates = async () => {
  loadingRates.value = true
  try {
    const data = await dashboardApi.getExchangeRates()
    if (data?.rates) {
      rates.value = {
        EUR: data.rates.EUR || +(1 / 3.29).toFixed(6),
        USD: data.rates.USD || +(1 / 2.96).toFixed(6),
        GBP: data.rates.GBP || +(1 / 3.88).toFixed(6),
        CHF: data.rates.CHF || +(1 / 3.53).toFixed(6),
      }
      if (data.source) ratesSource.value = data.source
    }
  } catch {
    // Keep bureau-de-change fallback rates
  } finally {
    loadingRates.value = false
  }
}

const copyChangeAmount = async (code: string, val: number) => {
  try {
    await navigator.clipboard.writeText(val.toFixed(2))
    copiedChangeCode.value = code
    setTimeout(() => { copiedChangeCode.value = null }, 1500)
  } catch {}
}

const cacheStore = useDataCacheStore()
let currentSearchId = 0
let isMounted = false

const searchAvailability = async (force = false) => {
  if (availableCars.value.length === 0) {
    searching.value = true
  }
  searched.value = true
  const searchId = ++currentSearchId
  const previousId = selectedCar.value?._id

  try {
    const startIso = `${availabilitySearch.startDate}T${availabilitySearch.startTime}:00`
    const endIso = `${availabilitySearch.endDate}T${availabilitySearch.endTime}:00`

    // Use cached lookups via dataCacheStore
    const cars = await cacheStore.getAvailableCars(startIso, endIso, force)
    if (searchId !== currentSearchId) return // Ignore stale responses
    availableCars.value = cars

    // Verify if previous selection is still valid
    if (previousId) {
      const stillAvailable = availableCars.value.find((c: any) => c._id === previousId)
      if (!stillAvailable) {
        selectedCar.value = null
      } else {
        selectedCar.value = stillAvailable
      }
    }
  } catch (err) {
    if (searchId !== currentSearchId) return
    console.error('Search failed', err)
    toast.add({ severity: 'error', summary: "Erreur", detail: "Impossible d'effectuer la recherche", life: 3000 })
  } finally {
    if (searchId === currentSearchId) {
      searching.value = false
    }
  }
}

// Sync endTime with startTime
watch(() => availabilitySearch.startTime, (newVal) => {
  availabilitySearch.endTime = newVal
})

let searchDebounce: any = null
watch([() => availabilitySearch.startDate, () => availabilitySearch.startTime, () => availabilitySearch.days], () => {
  if (!availabilitySearch.startDate || !availabilitySearch.startTime) return
  const start = new Date(`${availabilitySearch.startDate}T${availabilitySearch.startTime}`)
  const end = new Date(start.getTime() + availabilitySearch.days * 24 * 60 * 60 * 1000)
  availabilitySearch.endDate = end.toISOString().split('T')[0]
  
  // Only debounce subsequent user changes after initial mount
  if (!isMounted) return
  clearTimeout(searchDebounce)
  searchDebounce = setTimeout(searchAvailability, 300)
})

watch(selectedCar, (newCar) => {
  if (newCar) {
    overriddenDailyPrice.value = newCar.dailyPrice || newCar.dailyRate || 0
  }
})

const totalStayTnd = computed(() => (overriddenDailyPrice.value || 0) * (availabilitySearch.days || 1))

const changeBoxBaseTnd = computed(() => {
  const customVal = Number(changeBoxCustomAmount.value)
  if (changeBoxSource.value === 'TND') {
    if (!isNaN(customVal) && customVal > 0) return customVal
    return totalStayTnd.value
  }
  const srcRate = rates.value[changeBoxSource.value] || 1
  const amt = !isNaN(customVal) && customVal > 0 ? customVal : 100
  return amt / srcRate
})

const changeBoxDisplay = computed(() => {
  const baseTnd = changeBoxBaseTnd.value
  const allDefs = [
    { code: 'TND', symbol: 'TND' },
    { code: 'EUR', symbol: '€' },
    { code: 'USD', symbol: '$' },
    { code: 'GBP', symbol: '£' },
    { code: 'CHF', symbol: 'CHF' },
  ]
  return allDefs
    .filter(d => d.code !== changeBoxSource.value)
    .slice(0, 4)
    .map(d => {
      const rate = d.code === 'TND' ? 1 : (rates.value[d.code] || 1)
      const tndPerUnit = d.code === 'TND' ? 1 : (1 / rate)
      return {
        code: d.code,
        symbol: d.symbol,
        rateShort: d.code === 'TND' ? 'Base' : `1=${tndPerUnit.toFixed(2)}`,
        rateHint: d.code === 'TND' ? 'Dinar Tunisien' : `1 ${d.code} = ${tndPerUnit.toFixed(2)} TND`,
        value: baseTnd * rate,
      }
    })
})

const convertedValues = computed(() => {
  const tndPrice = totalStayTnd.value
  return [
    { label: 'TND', value: tndPrice, symbol: 'TND' },
    { label: 'EUR', value: tndPrice * (rates.value.EUR || 1 / 3.29), symbol: '€' },
    { label: 'USD', value: tndPrice * (rates.value.USD || 1 / 2.96), symbol: '$' }
  ]
})

const toggleClientSelection = (client: any) => {
  const index = selectedClients.value.findIndex(c => c._id === client._id)
  if (index === -1) {
    if (selectedClients.value.length >= 2) {
      toast.add({ severity: 'warn', summary: 'Limite atteinte', detail: 'Maximum 2 clients', life: 3000 })
      return
    }
    selectedClients.value.push(client)
  } else {
    selectedClients.value.splice(index, 1)
  }
}

const fetchInitialClients = async () => {
  searchingClients.value = true
  try {
    const data = await clientApi.getAll({ limit: 10 })
    clientResults.value = data
  } catch (err) {
    console.error('Failed to fetch initial clients', err)
  } finally {
    searchingClients.value = false
  }
}

const searchClients = async () => {
  if (!clientQuery.value || clientQuery.value.length < 2) {
    fetchInitialClients()
    return
  }
  searchingClients.value = true
  try {
    clientResults.value = await clientApi.getAll({ search: clientQuery.value })
  } catch (err) {
    console.error('Client search failed', err)
  } finally {
    searchingClients.value = false
  }
}

let searchTimeout: any = null
watch(clientQuery, () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(searchClients, 300)
})

const createNewClient = async () => {
  if (!isNewClientValid.value) return
  creatingNewClient.value = true
  try {
    const isExempt = (authStore.isAdmin || authStore.isSuperAdmin) && (
      (newClientForm.phoneCountryCode === '000' || newClientForm.phoneCountryCode === '+000') ||
      newClientForm.phone.trim() === '00000000' ||
      (!newClientForm.phone.trim() && !newClientForm.phoneCountryCode)
    )
    const payload: any = {
      firstName: newClientForm.firstName.trim(),
      lastName: newClientForm.lastName.trim(),
      phoneCountryCode: isExempt ? '' : newClientForm.phoneCountryCode,
      phone: isExempt ? '' : newClientForm.phone.trim(),
      source: 'availability'
    }
    if (newClientForm.cin.trim()) payload.cin = newClientForm.cin.trim()
    const created = await clientApi.create(payload)
    if (selectedClients.value.length < 2) {
      selectedClients.value.push(created)
    } else {
      toast.add({ severity: 'warn', summary: 'Limite Sélection', detail: 'Client créé mais non sélectionné (max 2)', life: 3000 })
    }
    isAddingNewClient.value = false
    Object.assign(newClientForm, {
      firstName: '', lastName: '', phoneCountryCode: '', phone: '', cin: ''
    })
    toast.add({ severity: 'success', summary: 'Succès', detail: 'Client créé', life: 3000 })
    fetchInitialClients() // Refresh the list to show the new client
  } catch (err: any) {
    toast.add({ severity: 'error', summary: 'Erreur', detail: 'Échec création client', life: 3000 })
  } finally {
    creatingNewClient.value = false
  }
}

const confirmFinalReservation = async (force = false) => {
  creatingReservation.value = true
  showConflictDialog.value = false
  try {
    const startIso = `${availabilitySearch.startDate}T${availabilitySearch.startTime}:00`
    const endIso = `${availabilitySearch.endDate}T${availabilitySearch.endTime}:00`
    
    await reservationApi.create({
      startDate: startIso,
      endDate: endIso,
      car: selectedCar.value._id,
      clients: selectedClients.value.map(c => c._id),
      totalAmount: overriddenDailyPrice.value * availabilitySearch.days,
      force: force
    })
    
    toast.add({ severity: 'success', summary: 'Succès', detail: force ? 'Réservation forcée (autres mises en attente)' : 'Réservation créée', life: 3000 })
    router.push('/reservations')
  } catch (err: any) {
    if (err.response?.status === 409) {
      conflictsData.value = err.response?.data?.conflicts
      showConflictDialog.value = true
      return
    }
    const errorDetail = err.response?.data?.message || 'Échec réservation';
    toast.add({ 
      severity: 'error', 
      summary: 'Erreur', 
      detail: typeof errorDetail === 'object' ? JSON.stringify(errorDetail) : errorDetail, 
      life: 5000 
    })
  } finally {
    creatingReservation.value = false
  }
}

// Lazy load clients only when transitioning to Step 1 (client assignment)
watch(reservationStep, (step) => {
  if (step === 1 && clientResults.value.length === 0) {
    fetchInitialClients()
  }
})

onMounted(() => {
  void loadBrandLogos()
  // 1. Immediately launch availability search without blocking
  searchAvailability()
  isMounted = true

  // 2. Fetch bureau de change rates from backend API (1 EUR ≈ 3.29 TND)
  loadChangeBoxRates()
})
</script>
