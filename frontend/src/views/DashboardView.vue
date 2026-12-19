<template>
  <div class="space-y-6">
    <!-- Header Section -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ds-card-enter" style="--stagger: 0">
      <div class="min-w-0">
        <h1 class="ds-page-title truncate">
          Bonjour, {{ userFirstName }}
        </h1>
        <p class="text-[14px] text-[var(--ds-text-secondary)] mt-1">
          {{ headerSummaryText }}
          <span v-if="lastUpdated" class="text-[12px] text-[var(--ds-text-secondary)]/80 ml-2 ds-num">· Mis à jour à {{ lastUpdated }}</span>
        </p>
      </div>

      <Button variant="default" @click="router.push('/contrats/new')" class="w-full sm:w-auto shrink-0">
        <Plus class="w-[18px] h-[18px] stroke-[1.75]" />
        <span>Nouvelle location</span>
      </Button>
    </div>

    <!-- Error state -->
    <EmptyState
      v-if="dashboardError && !loading"
      :icon="AlertCircle"
      title="Impossible de charger le tableau de bord"
      description="Une erreur est survenue lors de la récupération des données."
    >
      <template #action>
        <Button variant="secondary" size="sm" @click="loadDashboardData(true)">Réessayer</Button>
      </template>
    </EmptyState>

    <!-- KPI Cards Grid (4 columns) -->
    <div :class="['grid grid-cols-1 sm:grid-cols-2 gap-4', authStore.isAdmin ? 'xl:grid-cols-4' : 'xl:grid-cols-2']">
      <Card
        v-for="(kpi, index) in kpis"
        :key="kpi.label"
        :style="{ '--stagger': index + 1 }"
        :class="[
          'relative flex flex-col justify-between p-5 ds-card-enter',
          kpi.featured ? 'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)]' : '',
          revenueMenuOwner === kpi.label ? 'z-30 overflow-visible' : 'overflow-hidden'
        ]"
      >
        <!-- Top row: 44px Tinted Icon Tile + Controls -->
        <div class="flex items-start justify-between gap-2 relative z-10">
          <div class="flex items-center gap-3 min-w-0">
            <div
              :class="[
                'w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0',
                kpi.featured ? 'bg-white/15 text-white' : kpi.tileClass
              ]"
            >
              <component :is="kpi.icon" class="w-5 h-5 stroke-[1.75]" />
            </div>
            <div class="min-w-0">
              <p :class="['text-[13px] font-medium truncate', kpi.featured ? 'text-white/85' : 'text-[var(--ds-text-secondary)]']">
                {{ t(kpi.label) }}
              </p>
              <p v-if="isPeriodKpi(kpi.label) && authStore.isAdmin" :class="['text-[12px] ds-num', kpi.featured ? 'text-white/75' : 'text-[var(--ds-text-secondary)]']">
                {{ loadingRevenue ? 'Actualisation...' : revenuePeriodLabel }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <!-- Period selector -->
            <div v-if="isPeriodKpi(kpi.label) && authStore.isAdmin" class="revenue-period-menu relative">
              <button
                type="button"
                @click.stop="revenueMenuOwner = revenueMenuOwner === kpi.label ? null : kpi.label"
                :class="[
                  'h-8 px-2.5 rounded-[10px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer whitespace-nowrap',
                  kpi.featured
                    ? 'bg-white/15 hover:bg-white/25 text-white'
                    : 'border border-[var(--ds-border)] bg-[#F4F5FB] hover:bg-[#E8EAF2] text-[var(--ds-text)]'
                ]"
                :title="revenuePeriodLabel"
              >
                <CalendarRange class="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
                <span>{{ revenuePeriodLabel }}</span>
              </button>

              <div
                v-if="revenueMenuOwner === kpi.label"
                class="absolute right-0 top-10 w-60 rounded-[16px] bg-[var(--ds-surface)] text-[var(--ds-text)] shadow-[var(--ds-shadow-overlay)] border border-[var(--ds-border)] p-1.5 space-y-1 z-50"
              >
                <button
                  type="button"
                  @click="selectRevenuePeriod('month')"
                  :class="['w-full flex items-center justify-between px-3 py-2 rounded-[10px] text-[13px] font-medium transition-colors duration-150 cursor-pointer', revenuePeriod === 'month' ? 'bg-[var(--ds-primary-tint)] text-[var(--ds-primary)]' : 'text-[var(--ds-text)] hover:bg-[#F4F5FB]']"
                >
                  <span>Ce mois ({{ shortMonthLabel(0) }})</span>
                  <Check v-if="revenuePeriod === 'month'" class="w-4 h-4 stroke-[1.75]" />
                </button>
                <button
                  type="button"
                  @click="selectRevenuePeriod('prevMonth')"
                  :class="['w-full flex items-center justify-between px-3 py-2 rounded-[10px] text-[13px] font-medium transition-colors duration-150 cursor-pointer', revenuePeriod === 'prevMonth' ? 'bg-[var(--ds-primary-tint)] text-[var(--ds-primary)]' : 'text-[var(--ds-text)] hover:bg-[#F4F5FB]']"
                >
                  <span>Mois dernier ({{ shortMonthLabel(-1) }})</span>
                  <Check v-if="revenuePeriod === 'prevMonth'" class="w-4 h-4 stroke-[1.75]" />
                </button>
                <button
                  type="button"
                  @click="revenuePeriod = 'custom'"
                  :class="['w-full flex items-center justify-between px-3 py-2 rounded-[10px] text-[13px] font-medium transition-colors duration-150 cursor-pointer', revenuePeriod === 'custom' ? 'bg-[var(--ds-primary-tint)] text-[var(--ds-primary)]' : 'text-[var(--ds-text)] hover:bg-[#F4F5FB]']"
                >
                  <span>Période personnalisée</span>
                  <Check v-if="revenuePeriod === 'custom'" class="w-4 h-4 stroke-[1.75]" />
                </button>
                <div v-if="revenuePeriod === 'custom'" class="p-2 pt-2.5 space-y-2 border-t border-[var(--ds-border)] mt-1">
                  <div class="space-y-1">
                    <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Du</label>
                    <input type="date" v-model="customFrom" class="w-full h-9 px-2.5 rounded-[10px] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[13px] text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)]" />
                  </div>
                  <div class="space-y-1">
                    <label class="text-[12px] font-medium text-[var(--ds-text-secondary)]">Au</label>
                    <input type="date" v-model="customTo" class="w-full h-9 px-2.5 rounded-[10px] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[13px] text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)]" />
                  </div>
                  <Button
                    size="sm"
                    @click.stop="applyCustomPeriod"
                    :disabled="loadingRevenue"
                    class="w-full"
                  >
                    {{ loadingRevenue ? 'Chargement...' : 'Appliquer' }}
                  </Button>
                </div>
              </div>
            </div>

            <!-- Hide/Show amount button -->
            <button
              v-if="kpi.sensitive"
              type="button"
              @click.stop="requestProfitReveal"
              :class="[
                'h-8 w-8 rounded-[10px] flex items-center justify-center transition-colors duration-150 cursor-pointer',
                kpi.featured
                  ? 'bg-white/15 hover:bg-white/25 text-white'
                  : 'border border-[var(--ds-border)] bg-[#F4F5FB] hover:bg-[#E8EAF2] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
              ]"
              :title="profitVisible ? 'Masquer le montant' : 'Afficher le montant'"
            >
              <EyeOff v-if="!profitVisible" class="w-4 h-4 stroke-[1.5]" />
              <Eye v-else class="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        <!-- Middle: KPI Number (36px Plus Jakarta Sans) -->
        <div class="mt-4 relative z-10">
          <div v-if="loading" :class="['h-10 w-28 rounded-[10px] animate-pulse', kpi.featured ? 'bg-white/20' : 'bg-[#F4F5FB]']"></div>
          <p
            v-else
            :class="[
              'ds-kpi truncate',
              kpi.featured ? 'text-white' : (kpi.sensitive && !profitVisible ? 'text-[var(--ds-text-secondary)]' : 'text-[var(--ds-text)]')
            ]"
          >
            <template v-if="kpi.type === 'currency'">
              <template v-if="kpi.sensitive && !profitVisible">••••••</template>
              <template v-else>
                {{ formatBaseCurrency(kpi.value) }}
                <span :class="['text-[14px] font-medium ml-1', kpi.featured ? 'text-white/80' : 'text-[var(--ds-text-secondary)]']">TND</span>
              </template>
            </template>
            <template v-else>
              {{ (kpi.label.includes('total') ? displayStats.totalCars : displayStats.availableCars) || kpi.value }}
            </template>
          </p>
        </div>

        <!-- Bottom: Progress Bar (for fleet cards) OR Full-Width Area Chart (for revenue & profit) -->
        <div v-if="kpi.type === 'count'" class="mt-4 space-y-1.5 relative z-10">
          <div class="flex items-center justify-between text-[12px] text-[var(--ds-text-secondary)]">
            <span>{{ kpi.progressLabel }}</span>
            <span class="font-medium text-[var(--ds-text)] ds-num">{{ availableSharePercent }}%</span>
          </div>
          <div class="h-1.5 w-full rounded-full bg-[#F4F5FB] overflow-hidden">
            <div
              class="h-full rounded-full transition-all duration-700 ease-out"
              :style="{ width: availableSharePercent + '%', backgroundColor: kpi.progressColor }"
            ></div>
          </div>
        </div>

        <div
          v-else
          class="mt-3 -mx-5 -mb-5 h-12 overflow-hidden rounded-b-[20px]"
          aria-hidden="true"
        >
          <svg class="w-full h-full block" preserveAspectRatio="none" viewBox="0 0 100 100">
            <defs>
              <linearGradient :id="'kpi-area-' + index" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" :stop-color="kpi.featured ? '#FFFFFF' : '#E11D48'" :stop-opacity="kpi.featured ? 0.28 : 0.18" />
                <stop offset="100%" :stop-color="kpi.featured ? '#FFFFFF' : '#E11D48'" stop-opacity="0" />
              </linearGradient>
            </defs>
            <path :d="kpi.path + ' L100,100 L0,100 Z'" :fill="`url(#kpi-area-${index})`" />
            <path
              :d="kpi.path"
              fill="none"
              :stroke="kpi.featured ? '#FFFFFF' : '#E11D48'"
              stroke-width="2"
              vector-effect="non-scaling-stroke"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="ds-chart-draw"
            />
          </svg>
        </div>
      </Card>
    </div>

    <!-- Quick Actions: 4 Equal Tiles Across Full Width -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ds-card-enter" style="--stagger: 5">
      <button
        v-for="action in quickActionTiles"
        :key="action.label"
        type="button"
        @click="router.push(action.route)"
        class="text-left rounded-[20px] bg-[var(--ds-surface)] p-4 shadow-[var(--ds-shadow-card)] ds-card-interactive flex items-center gap-3.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)]"
      >
        <div :class="['w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0', action.tileClass]">
          <component :is="action.icon" class="w-5 h-5 stroke-[1.75]" />
        </div>
        <div class="min-w-0">
          <p class="text-[14px] font-semibold text-[var(--ds-text)] truncate">{{ action.label }}</p>
          <p class="text-[12px] text-[var(--ds-text-secondary)] truncate mt-0.5">{{ action.description }}</p>
        </div>
      </button>
    </div>

    <!-- Main Area: Two Columns (2/3 Left + 1/3 Right) -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <!-- LEFT (2/3): Actions du jour / Calendrier mensuel + Prochains départs et retours -->
      <div class="xl:col-span-8 space-y-6 ds-card-enter" style="--stagger: 6">
        <Card class="overflow-hidden">
          <CardHeader class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--ds-border)]">
            <div>
              <CardTitle>Actions du jour</CardTitle>
              <CardDescription class="mt-0.5">
                Départs et retours prévus aujourd’hui
              </CardDescription>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <!-- Filters: Toutes / Départs / Retours -->
              <div class="inline-flex items-center gap-1 bg-[#F4F5FB] p-1 rounded-[12px]">
                <button
                  type="button"
                  @click="todayActionFilter = 'all'"
                  :class="[
                    'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors duration-150 inline-flex items-center gap-1.5 cursor-pointer',
                    todayActionFilter === 'all'
                      ? 'bg-[var(--ds-surface)] text-[var(--ds-text)] shadow-xs'
                      : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                  ]"
                >
                  <span>Toutes</span>
                  <span class="ds-num text-[11px] px-1.5 py-0.5 rounded-full bg-[#E8EAF2] text-[var(--ds-text)]">{{ todayActions.length }}</span>
                </button>

                <button
                  v-for="tab in sortedActionTabs"
                  :key="tab.value"
                  type="button"
                  @click="todayActionFilter = tab.value as 'départ' | 'retour'"
                  :class="[
                    'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors duration-150 inline-flex items-center gap-1.5 cursor-pointer',
                    todayActionFilter === tab.value
                      ? 'bg-[var(--ds-surface)] text-[var(--ds-text)] shadow-xs'
                      : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]'
                  ]"
                >
                  <span>{{ tab.label }}</span>
                  <span class="ds-num text-[11px] px-1.5 py-0.5 rounded-full bg-[#E8EAF2] text-[var(--ds-text)]">{{ tab.count }}</span>
                </button>
              </div>

              <!-- Single Calendar Modal Trigger Button -->
              <Button
                variant="secondary"
                size="sm"
                @click="showCalendarModal = true"
              >
                <Calendar class="w-[18px] h-[18px] stroke-[1.5]" />
                <span>Voir le calendrier</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent class="p-0">
            <!-- Loading Skeletons -->
            <div v-if="loading" class="p-5 space-y-3">
              <div v-for="i in 4" :key="'today-skel-' + i" class="h-12 rounded-[12px] bg-[#F4F5FB] animate-pulse"></div>
            </div>

            <!-- TODAY ACTIONS LIST -->
            <template v-else-if="filteredTodayActions && filteredTodayActions.length">
              <div class="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow class="hover:bg-transparent">
                      <TableHead class="pl-5">Heure</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Véhicule</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead class="pr-5 text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow
                      v-for="action in filteredTodayActions"
                      :key="action.id + action.type"
                      class="cursor-pointer"
                      @click="router.push(action.category === 'contrat' ? `/contrats/${action.id}` : `/reservations?id=${action.id}`)"
                    >
                      <TableCell class="pl-5 font-medium ds-num">
                        {{ formatActionTime(action.date) }}
                      </TableCell>
                      <TableCell>
                        <div class="min-w-0">
                          <p class="font-medium text-[var(--ds-text)] truncate">{{ action.clientName }}</p>
                          <p class="text-[12px] text-[var(--ds-text-secondary)] ds-num truncate">
                            {{ action.reference || 'Sans référence' }}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div class="min-w-0">
                          <p class="font-medium text-[var(--ds-text)] truncate">{{ action.car?.brand }} {{ action.car?.model }}</p>
                          <p class="text-[12px] text-[var(--ds-text-secondary)] ds-num">{{ action.car?.matricule || 'Non renseigné' }}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge :variant="action.type === 'départ' ? 'blue' : 'amber'">
                          {{ action.type === 'départ' ? 'Départ' : 'Retour' }}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge :variant="getStatusBadgeVariant(action.status)">
                          {{ getStatusLabel(action.status) }}
                        </Badge>
                      </TableCell>
                      <TableCell class="pr-5 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          @click.stop="router.push(action.category === 'contrat' ? `/contrats/${action.id}` : `/reservations?id=${action.id}`)"
                        >
                          Ouvrir
                        </Button>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>

              <!-- Mobile Stacked Cards -->
              <div class="md:hidden divide-y divide-[var(--ds-border)]">
                <div
                  v-for="action in filteredTodayActions"
                  :key="'m-' + action.id + action.type"
                  @click="router.push(action.category === 'contrat' ? `/contrats/${action.id}` : `/reservations?id=${action.id}`)"
                  class="p-4 space-y-2.5 hover:bg-[#F4F5FB] transition-colors duration-150 cursor-pointer"
                >
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <Badge :variant="action.type === 'départ' ? 'blue' : 'amber'">
                        {{ action.type === 'départ' ? 'Départ' : 'Retour' }}
                      </Badge>
                      <span class="text-[13px] font-medium text-[var(--ds-text)] ds-num">{{ formatActionTime(action.date) }}</span>
                    </div>
                    <Badge :variant="getStatusBadgeVariant(action.status)">
                      {{ getStatusLabel(action.status) }}
                    </Badge>
                  </div>
                  <div>
                    <p class="text-[14px] font-medium text-[var(--ds-text)]">{{ action.clientName }}</p>
                    <p class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">
                      {{ action.car?.brand }} {{ action.car?.model }} · <span class="ds-num">{{ action.car?.matricule || 'Non renseigné' }}</span>
                    </p>
                  </div>
                </div>
              </div>
            </template>

            <!-- Compact Empty State (max 160px) + Prochains départs et retours -->
            <div v-else class="divide-y divide-[var(--ds-border)]">
              <div class="px-5 py-6 max-h-[160px] flex items-center gap-4">
                <div class="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                  <Calendar class="w-5 h-5 stroke-[1.75]" />
                </div>
                <div class="min-w-0">
                  <p class="text-[14px] font-semibold text-[var(--ds-text)]">Aucune action prévue aujourd’hui</p>
                  <p class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">
                    Consultez ci-dessous les 5 prochains mouvements planifiés ou ouvrez le calendrier.
                  </p>
                </div>
              </div>

              <!-- Prochains départs et retours (Next 5 from existing data) -->
              <div class="p-5 space-y-3">
                <div class="flex items-center justify-between">
                  <h3 class="ds-section-title">Prochains départs et retours</h3>
                  <span class="text-[12px] text-[var(--ds-text-secondary)] ds-num">{{ upcomingMovements.length }} à venir</span>
                </div>

                <div v-if="loadingCalendar && upcomingMovements.length === 0" class="space-y-2.5">
                  <div v-for="i in 3" :key="'up-skel-' + i" class="h-12 rounded-[12px] bg-[#F4F5FB] animate-pulse"></div>
                </div>

                <div v-else-if="upcomingMovements.length === 0" class="py-4 text-[13px] text-[var(--ds-text-secondary)]">
                  Aucun départ ou retour à venir n’est enregistré.
                </div>

                <div v-else class="divide-y divide-[var(--ds-border)]">
                  <div
                    v-for="item in upcomingMovements"
                    :key="item.uid"
                    @click="router.push(item.route)"
                    class="py-3 flex items-center justify-between gap-3 hover:bg-[#F4F5FB] -mx-2 px-2 rounded-[12px] transition-colors duration-150 cursor-pointer"
                  >
                    <div class="flex items-center gap-3 min-w-0">
                      <Badge :variant="item.type === 'départ' ? 'blue' : 'amber'">
                        {{ item.type === 'départ' ? 'Départ' : 'Retour' }}
                      </Badge>
                      <div class="min-w-0">
                        <p class="text-[14px] font-medium text-[var(--ds-text)] truncate">{{ item.clientName }}</p>
                        <p class="text-[12px] text-[var(--ds-text-secondary)] truncate">
                          {{ item.carLabel }} · <span class="ds-num">{{ item.matricule }}</span>
                        </p>
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <p class="text-[13px] font-medium text-[var(--ds-text)] ds-num">{{ item.dateLabel }}</p>
                      <p class="text-[12px] text-[var(--ds-text-secondary)] ds-num">{{ item.timeLabel }}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <!-- RIGHT (1/3): État de la flotte + 3 prochaines échéances -->
      <div class="xl:col-span-4 space-y-6 ds-card-enter" style="--stagger: 7">
        <Card class="p-5 space-y-5">
          <div>
            <h2 class="ds-section-title">État de la flotte</h2>
            <p class="ds-caption mt-0.5">Répartition en temps réel des véhicules</p>
          </div>

          <!-- Donut Chart + Legend -->
          <div class="flex items-center gap-5">
            <div class="relative w-28 h-28 shrink-0">
              <svg class="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="38" fill="none" stroke="#F4F5FB" stroke-width="12" />
                <circle
                  v-for="seg in fleetDonutSegments"
                  :key="seg.label"
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  :stroke="seg.color"
                  stroke-width="12"
                  stroke-linecap="round"
                  :stroke-dasharray="seg.dashArray"
                  :stroke-dashoffset="seg.dashOffset"
                  class="transition-all duration-700 ease-out"
                />
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span class="text-[20px] font-bold text-[var(--ds-text)] ds-num font-['Plus_Jakarta_Sans',sans-serif] leading-none">
                  {{ fleetCounts.total }}
                </span>
                <span class="text-[11px] text-[var(--ds-text-secondary)] mt-0.5">véhicules</span>
              </div>
            </div>

            <div class="flex-1 space-y-2.5 min-w-0">
              <div v-for="seg in fleetLegend" :key="seg.label" class="flex items-center justify-between gap-2 text-[13px]">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: seg.color }"></span>
                  <span class="text-[var(--ds-text-secondary)] truncate">{{ seg.label }}</span>
                </div>
                <span class="font-semibold text-[var(--ds-text)] ds-num">{{ seg.count }}</span>
              </div>
            </div>
          </div>

          <div class="h-px bg-[var(--ds-border)]"></div>

          <!-- Prochaines échéances (top 3: visite, vidange, assurance) -->
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-[14px] font-semibold text-[var(--ds-text)]">Prochaines échéances</h3>
              <span class="text-[12px] text-[var(--ds-text-secondary)]">Top 3</span>
            </div>

            <div v-if="loadingCalendar && nextDeadlines.length === 0" class="space-y-2.5">
              <div v-for="i in 3" :key="'dl-skel-' + i" class="h-12 rounded-[12px] bg-[#F4F5FB] animate-pulse"></div>
            </div>

            <div v-else-if="nextDeadlines.length === 0" class="text-[13px] text-[var(--ds-text-secondary)] py-2">
              Aucune échéance renseignée sur les véhicules.
            </div>

            <div v-else class="space-y-2.5">
              <div
                v-for="dl in nextDeadlines"
                :key="dl.id"
                @click="router.push(`/cars/${dl.carId}`)"
                class="p-3 rounded-[14px] bg-[#F4F5FB] hover:bg-[#ECEEF8] transition-colors duration-150 cursor-pointer flex items-center justify-between gap-3"
              >
                <div class="min-w-0">
                  <p class="text-[13px] font-semibold text-[var(--ds-text)] truncate">{{ dl.carName }}</p>
                  <p class="text-[12px] text-[var(--ds-text-secondary)] truncate">
                    {{ dl.kindLabel }} · <span class="ds-num">{{ dl.matricule }}</span>
                  </p>
                </div>
                <Badge :variant="dl.variant" class="shrink-0">
                  {{ dl.statusText }}
                </Badge>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>

    <!-- Day Action Details Modal Dialog -->
    <Dialog v-model:open="showDayModal">
      <DialogContent close-variant="dark" v-if="selectedDayData" class="sm:max-w-xl p-6 overflow-y-auto max-h-[85vh]">
        <div class="space-y-4">
          <div class="border-b border-[var(--ds-border)] pb-3">
            <DialogTitle class="text-[18px] font-semibold text-[var(--ds-text)]">
              Actions du {{ selectedDayData.dateFormatted }}
            </DialogTitle>
            <p class="ds-caption mt-0.5">
              {{ selectedDayData.events.length }} action(s) pour cette date
            </p>
          </div>

          <div class="space-y-2.5">
            <div
              v-for="evt in selectedDayData.events"
              :key="evt.id + evt.dayType"
              @click="navigateToEvent(evt)"
              class="p-3.5 rounded-[14px] border border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[#F4F5FB] transition-colors duration-150 cursor-pointer flex items-center justify-between gap-3"
            >
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <Badge :variant="evt.dayType === 'depart' ? 'blue' : evt.dayType === 'retour' ? 'amber' : 'green'">
                    {{ evt.dayType === 'depart' ? 'Départ' : evt.dayType === 'retour' ? 'Retour' : 'Réservation' }}
                  </Badge>
                  <span class="text-[14px] font-medium text-[var(--ds-text)] truncate">{{ evt.carBrandModel }}</span>
                  <span class="text-[12px] text-[var(--ds-text-secondary)] ds-num">{{ evt.carMatricule }}</span>
                </div>
                <p class="text-[13px] text-[var(--ds-text-secondary)]">
                  Client : <span class="font-medium text-[var(--ds-text)]">{{ evt.clientName }}</span>
                </p>
                <p class="text-[12px] text-[var(--ds-text-secondary)] ds-num">
                  Du {{ evt.startDateStr }} au {{ evt.endDateStr }}
                </p>
              </div>
              <ArrowRight class="w-4 h-4 text-[var(--ds-text-secondary)] shrink-0" />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <!-- Monthly Calendar Modal -->
    <Dialog v-model:open="showCalendarModal">
      <DialogContent class="max-w-[96vw] xl:max-w-[1320px] max-h-[95vh] flex flex-col bg-white rounded-[20px] border-0 shadow-[var(--ds-shadow-overlay)] p-0 overflow-hidden">
        <div class="px-5 py-3 border-b border-[var(--ds-border)] flex items-center justify-between gap-3 shrink-0 pr-12">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-[12px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
              <Calendar class="w-5 h-5 stroke-[1.75]" />
            </div>
            <div>
              <DialogTitle class="font-display text-[17px] font-semibold text-[var(--ds-text)]">Calendrier mensuel</DialogTitle>
              <p class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">Planning mensuel des réservations et contrats par véhicule</p>
            </div>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto p-4 space-y-3">
          <div v-if="loadingCalendar" class="p-12 flex flex-col items-center justify-center gap-3">
            <Loader2 class="w-6 h-6 text-[var(--ds-primary)] animate-spin" />
            <p class="ds-caption">Chargement du calendrier...</p>
          </div>

          <template v-else>
            <div class="flex flex-wrap items-center justify-between gap-3 bg-[#F4F5FB] p-2.5 rounded-[14px]">
              <div class="flex items-center gap-2">
                <div class="flex items-center bg-[var(--ds-surface)] rounded-[10px] border border-[var(--ds-border)] p-0.5">
                  <button type="button" class="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--ds-text-secondary)] hover:bg-[#F4F5FB] cursor-pointer" @click="prevCalendarMonth">
                    <ChevronLeft class="w-4 h-4 stroke-[1.5]" />
                  </button>
                  <span class="px-3 text-[13px] font-semibold text-[var(--ds-text)] min-w-[130px] text-center capitalize">
                    {{ calendarMonthYearLabel }}
                  </span>
                  <button type="button" class="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--ds-text-secondary)] hover:bg-[#F4F5FB] cursor-pointer" @click="nextCalendarMonth">
                    <ChevronRight class="w-4 h-4 stroke-[1.5]" />
                  </button>
                </div>
                <Button variant="secondary" size="sm" @click="resetCalendarToToday">
                  Aujourd’hui
                </Button>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <select
                  v-model="calendarCarFilter"
                  class="h-9 px-3 rounded-[10px] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[13px] font-medium text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)] cursor-pointer"
                >
                  <option value="all">Tous les véhicules ({{ allCars.length }})</option>
                  <option v-for="car in allCars" :key="car._id" :value="car._id">
                    {{ car.matricule || 'Non renseigné' }}
                  </option>
                </select>

                <div class="inline-flex items-center gap-1 bg-[var(--ds-surface)] p-1 rounded-[10px] border border-[var(--ds-border)]">
                  <button
                    type="button"
                    @click="calendarActionFilter = 'all'"
                    :class="['px-2.5 py-1 rounded-[8px] text-[12px] font-medium transition-colors duration-150 cursor-pointer', calendarActionFilter === 'all' ? 'bg-[var(--ds-primary-tint)] text-[var(--ds-primary)]' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]']"
                  >
                    Toutes
                  </button>
                  <button
                    type="button"
                    @click="calendarActionFilter = 'reservation'"
                    :class="['px-2.5 py-1 rounded-[8px] text-[12px] font-medium transition-colors duration-150 cursor-pointer', calendarActionFilter === 'reservation' ? 'bg-[var(--ds-amber-tint)] text-[var(--ds-amber)]' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]']"
                  >
                    Réservations
                  </button>
                  <button
                    type="button"
                    @click="calendarActionFilter = 'contrat'"
                    :class="['px-2.5 py-1 rounded-[8px] text-[12px] font-medium transition-colors duration-150 cursor-pointer', calendarActionFilter === 'contrat' ? 'bg-[var(--ds-green-tint)] text-[var(--ds-green)]' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]']"
                  >
                    Contrats
                  </button>
                </div>

                <button
                  type="button"
                  @click="calendarCurrentOnly = !calendarCurrentOnly"
                  :class="[
                    'h-9 px-3 rounded-[10px] text-[12px] font-medium transition-colors duration-150 border cursor-pointer',
                    calendarCurrentOnly ? 'bg-[var(--ds-primary-tint)] text-[var(--ds-primary)] border-[#C7D2FE]' : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] border-[var(--ds-border)] hover:text-[var(--ds-text)]'
                  ]"
                >
                  Contrats en cours
                </button>
              </div>
            </div>

            <div class="border border-[var(--ds-border)] rounded-[16px] overflow-hidden bg-[var(--ds-border)]">
              <div class="grid grid-cols-7 bg-[#F4F5FB] text-[var(--ds-text-secondary)] text-center font-medium text-[12px] py-2 border-b border-[var(--ds-border)]">
                <div>Lun</div><div>Mar</div><div>Mer</div><div>Jeu</div><div>Ven</div><div>Sam</div><div>Dim</div>
              </div>
              <div class="grid grid-cols-7 gap-px bg-[var(--ds-border)]">
                <div
                  v-for="day in calendarGrid"
                  :key="day.dateStr"
                  @click="openDayModal(day)"
                  :class="[
                    'min-h-[74px] p-1.5 flex flex-col gap-1 transition-colors duration-150 cursor-pointer',
                    day.isCurrentMonth ? 'bg-[var(--ds-surface)] hover:bg-[#F4F5FB]' : 'bg-[#F4F5FB] text-[var(--ds-text-secondary)]',
                    day.isToday ? 'ring-2 ring-[var(--ds-primary)] ring-inset' : ''
                  ]"
                >
                  <div class="flex items-center justify-between">
                    <span
                      :class="[
                        'text-[12px] font-semibold ds-num',
                        day.isToday ? 'w-6 h-6 rounded-full bg-[var(--ds-primary)] text-white flex items-center justify-center' : (day.isCurrentMonth ? 'text-[var(--ds-text)]' : 'text-[var(--ds-text-secondary)] opacity-60')
                      ]"
                    >
                      {{ day.dayNumber }}
                    </span>
                    <span v-if="getDayEvents(day.dateStr).length > 0" class="text-[11px] text-[var(--ds-text-secondary)] ds-num">
                      {{ getDayEvents(day.dateStr).length }}
                    </span>
                  </div>

                  <div class="flex-1 flex flex-col gap-1 overflow-hidden">
                    <div
                      v-for="evt in getDayEvents(day.dateStr).slice(0, 3)"
                      :key="evt.id + evt.dayType"
                      @click.stop="navigateToEvent(evt)"
                      @mouseenter="hoveredEventId = String(evt.id)"
                      @mouseleave="hoveredEventId = null"
                      :class="[
                        'px-1.5 py-0.5 rounded-[6px] border text-[11px] font-medium flex items-center gap-1 truncate cursor-pointer transition-opacity duration-150',
                        eventHighlightClass(evt),
                        evt.dayType === 'depart' ? 'bg-[var(--ds-blue-tint)] border-[var(--ds-blue-border)] text-[var(--ds-blue)]'
                          : evt.dayType === 'retour' ? 'bg-[var(--ds-amber-tint)] border-[var(--ds-amber-border)] text-[var(--ds-amber)]'
                          : 'bg-[var(--ds-green-tint)] border-[var(--ds-green-border)] text-[var(--ds-green)]'
                      ]"
                    >
                      <span class="truncate ds-num">{{ evt.carMatricule }}</span>
                      <span class="ml-auto text-[10px] opacity-80 shrink-0">
                        {{ evt.dayType === 'depart' ? 'Dép' : evt.dayType === 'retour' ? 'Ret' : 'Rés' }}
                      </span>
                    </div>

                    <div v-if="getDayEvents(day.dateStr).length > 3" class="text-[11px] font-medium text-[var(--ds-primary)] text-center">
                      +{{ getDayEvents(day.dateStr).length - 3 }} autre(s)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </div>
      </DialogContent>
    </Dialog>

    <!-- Sensitive KPI Password Dialog -->
    <PasswordConfirmDialog
      :open="showProfitPwdModal"
      @update:open="(val: boolean) => { if (!val) showProfitPwdModal = false }"
      v-model:password="profitPwd"
      title="Accès"
      subtitle="Financier"
      description="Mot de passe requis pour afficher les données financières"
      placeholder="Mot de passe..."
      confirm-label="Valider"
      :loading="verifyingProfitPwd"
      :error="profitPwdError ? 'Mot de passe incorrect' : ''"
      @confirm="confirmProfitReveal"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, onActivated, computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { dashboardApi, contratApi, reservationApi, carApi, getImageUrl, authApi } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { useDataCacheStore } from '@/stores/dataCache'
import { useCalculatorStore } from '@/stores/calculator'
import {
  Car as CarIcon, FileText, Users, Calendar, Wallet,
  TrendingUp, CheckCircle2,
  DollarSign, Calculator, CalendarRange, Check,
  Search, Loader2, ShieldAlert, Bell,
  ChevronLeft, ChevronRight, ArrowRight,
  Eye, EyeOff, Plus, AlertCircle
} from 'lucide-vue-next'
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell
} from '@/components/ui/table'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { PasswordConfirmDialog } from '@/components/ui/password-dialog'

const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()
const stats = ref<any>({})
const alerts = ref<any[]>([])
const todayActions = ref<any[]>([])
const loading = ref(true)
const dashboardError = ref(false)
const lastUpdated = ref<string>('')

const formatActionTime = (dateVal: any) => {
  if (!dateVal) return '—'
  return new Date(dateVal).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}
const hoveredKpi = ref<number | null>(null)
const history = ref<any[]>([])
const calculatorStore = useCalculatorStore()

// Calendar Modal State
const showCalendarModal = ref(false)

// Calendar hover spotlight: dims every other action chip; the hovered action
// AND its paired action of the same contrat/réservation (départ ↔ retour) stay crisp.
const hoveredEventId = ref<string | null>(null)

const eventHighlightClass = (evt: any): string => {
  if (!hoveredEventId.value) return 'shadow-2xs'
  if (hoveredEventId.value === String(evt.id)) {
    return 'opacity-100 scale-[1.08] shadow-xl ring-2 ring-slate-900/15 relative z-20 bg-opacity-100'
  }
  return 'opacity-15 blur-[0.5px] scale-[0.97] shadow-none'
}

// Today Actions State & Filter
const todayActionFilter = ref<'all' | 'départ' | 'retour'>('all')

const filteredTodayActions = computed(() => {
  if (!todayActions.value) return []
  if (todayActionFilter.value === 'all') return todayActions.value
  return todayActions.value.filter(a => a.type?.toLowerCase() === todayActionFilter.value)
})

// Sorted filter tabs: Toutes always first, then the rest sorted by count desc
const sortedActionTabs = computed(() => {
  const departCount = (todayActions.value || []).filter(a => a.type?.toLowerCase() === 'départ').length
  const retourCount = (todayActions.value || []).filter(a => a.type?.toLowerCase() === 'retour').length
  const tabs = [
    { value: 'départ', label: 'Départs', count: departCount, dot: 'bg-indigo-400' },
    { value: 'retour', label: 'Retours', count: retourCount, dot: 'bg-emerald-400' },
  ].sort((a, b) => b.count - a.count)
  return tabs
})

// Big Calendar State
const allContrats = ref<any[]>([])
const allReservations = ref<any[]>([])
const allCars = ref<any[]>([])
const loadingCalendar = ref(false)
const calendarCurrentDate = ref(new Date())
const calendarCarFilter = ref<string>('all')
const calendarActionFilter = ref<'all' | 'reservation' | 'contrat'>('all')
const calendarCurrentOnly = ref(false)

// Selected Day Modal State
const selectedDayData = ref<{ dateStr: string; dateFormatted: string; events: any[] } | null>(null)
const showDayModal = ref(false)

// Revenue Period State
type RevenuePeriod = 'month' | 'prevMonth' | 'custom'
const revenuePeriod = ref<RevenuePeriod>('month')
const customFrom = ref('')
const customTo = ref('')
const revenueMenuOwner = ref<string | null>(null)
const loadingRevenue = ref(false)

const isPeriodKpi = (label: string) => label === 'dashboard.revenue' || label === 'dashboard.profit'

const toLocalDateTime = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`

const formatDateStr = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const calendarMonthYearLabel = computed(() => {
  const months = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ]
  const d = calendarCurrentDate.value
  return `${months[d.getMonth()]} ${d.getFullYear()}`
})

const prevCalendarMonth = () => {
  const d = calendarCurrentDate.value
  calendarCurrentDate.value = new Date(d.getFullYear(), d.getMonth() - 1, 1)
}

const nextCalendarMonth = () => {
  const d = calendarCurrentDate.value
  calendarCurrentDate.value = new Date(d.getFullYear(), d.getMonth() + 1, 1)
}

const resetCalendarToToday = () => {
  calendarCurrentDate.value = new Date()
}

interface CalendarGridDay {
  date: Date
  dateStr: string
  dayNumber: number
  isCurrentMonth: boolean
  isToday: boolean
}

const calendarGrid = computed<CalendarGridDay[]>(() => {
  const year = calendarCurrentDate.value.getFullYear()
  const month = calendarCurrentDate.value.getMonth()

  const firstDayOfMonth = new Date(year, month, 1)
  const lastDayOfMonth = new Date(year, month + 1, 0)

  let startDayOfWeek = firstDayOfMonth.getDay() - 1
  if (startDayOfWeek < 0) startDayOfWeek = 6

  const todayStr = formatDateStr(new Date())
  const days: CalendarGridDay[] = []

  const prevMonthLastDay = new Date(year, month, 0).getDate()
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthLastDay - i)
    const dateStr = formatDateStr(d)
    days.push({
      date: d,
      dateStr,
      dayNumber: d.getDate(),
      isCurrentMonth: false,
      isToday: dateStr === todayStr
    })
  }

  for (let day = 1; day <= lastDayOfMonth.getDate(); day++) {
    const d = new Date(year, month, day)
    const dateStr = formatDateStr(d)
    days.push({
      date: d,
      dateStr,
      dayNumber: day,
      isCurrentMonth: true,
      isToday: dateStr === todayStr
    })
  }

  const remaining = 7 - (days.length % 7)
  if (remaining < 7) {
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i)
      const dateStr = formatDateStr(d)
      days.push({
        date: d,
        dateStr,
        dayNumber: i,
        isCurrentMonth: false,
        isToday: dateStr === todayStr
      })
    }
  }

  return days
})

const calendarEvents = computed(() => {
  const events: any[] = []

  // Process Contrats (exclude cancelled)
  for (const c of allContrats.value) {
    if (!c.startDate || !c.endDate) continue
    const status = String(c.status || 'active').toLowerCase()
    if (status === 'cancelled' || status === 'annulé') continue

    const carObj = c.car || {}
    const clientsList = Array.isArray(c.clients) ? c.clients : []
    const firstClient = clientsList[0] || null
    const clientName = firstClient
      ? `${firstClient.lastName || ''} ${firstClient.firstName || ''}`.trim()
      : (c.clientName || 'Client')

    const startD = new Date(c.startDate)
    const endD = new Date(c.endDate)

    events.push({
      id: c._id || c.id,
      category: 'contrat',
      reference: c.reference || 'CTR',
      carId: carObj._id || carObj.id,
      carBrandModel: carObj.brand ? `${carObj.brand} ${carObj.model || ''}`.trim() : 'Véhicule',
      carMatricule: carObj.matricule || 'Sans Plaque',
      clientName,
      startDateStr: formatDateStr(startD),
      endDateStr: formatDateStr(endD),
      status: c.status || 'active',
      raw: c
    })
  }

  // Process Reservations (exclude cancelled and pending/planifiée)
  for (const r of allReservations.value) {
    if (!r.startDate || !r.endDate) continue
    const status = String(r.status || 'pending').toLowerCase()
    if (status === 'cancelled' || status === 'annulé' || status === 'pending' || status === 'planifié' || status === 'planifiee' || status === 'converted') continue

    const carObj = r.car || {}
    const clientsList = Array.isArray(r.clients) ? r.clients : []
    const firstClient = clientsList[0] || null
    const clientName = r.clientName || (firstClient ? `${firstClient.lastName || ''} ${firstClient.firstName || ''}`.trim() : 'Client')

    const startD = new Date(r.startDate)
    const endD = new Date(r.endDate)

    events.push({
      id: r._id || r.id,
      category: 'reservation',
      reference: 'RES',
      carId: carObj._id || carObj.id,
      carBrandModel: carObj.brand ? `${carObj.brand} ${carObj.model || ''}`.trim() : 'Non Assigné',
      carMatricule: carObj.matricule || 'Sans Plaque',
      clientName,
      startDateStr: formatDateStr(startD),
      endDateStr: formatDateStr(endD),
      status: r.status || 'pending',
      raw: r
    })
  }

  return events
})

const filteredCalendarEvents = computed(() => {
  return calendarEvents.value.filter(evt => {
    if (calendarActionFilter.value !== 'all' && evt.category !== calendarActionFilter.value) {
      return false
    }
    if (calendarCurrentOnly.value) {
      if (evt.category !== 'contrat') return false
      const status = String((evt.raw && evt.raw.status) || evt.status || '').toLowerCase()
      if (status !== 'active') return false
    }
    if (calendarCarFilter.value !== 'all') {
      if (evt.carId !== calendarCarFilter.value) return false
    }
    return true
  })
})

const getDayEvents = (dateStr: string) => {
  return filteredCalendarEvents.value.reduce<any[]>((acc, evt) => {
    if (dateStr < evt.startDateStr || dateStr > evt.endDateStr) return acc

    const isStart = dateStr === evt.startDateStr
    const isEnd = dateStr === evt.endDateStr

    if (evt.category === 'reservation') {
      acc.push({ ...evt, dayType: 'reservation' })
    } else if (isStart) {
      acc.push({ ...evt, dayType: 'depart' })
    } else if (isEnd) {
      acc.push({ ...evt, dayType: 'retour' })
    }

    return acc
  }, [])
}

const openDayModal = (day: CalendarGridDay) => {
  const events = getDayEvents(day.dateStr)
  if (!events.length) return

  const options: Intl.DateTimeFormatOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
  const formatted = day.date.toLocaleDateString('fr-FR', options)

  selectedDayData.value = {
    dateStr: day.dateStr,
    dateFormatted: formatted.charAt(0).toUpperCase() + formatted.slice(1),
    events
  }
  showDayModal.value = true
}

const navigateToEvent = (evt: any) => {
  showDayModal.value = false
  if (evt.category === 'contrat') {
    router.push(`/contrats/${evt.id}`)
  } else {
    router.push(`/reservations?id=${evt.id}`)
  }
}

const getPeriodRange = (): { from?: string; to?: string } => {
  const now = new Date()
  if (revenuePeriod.value === 'month') {
    return {
      from: toLocalDateTime(new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0)),
      to: toLocalDateTime(now)
    }
  }
  if (revenuePeriod.value === 'prevMonth') {
    return {
      from: toLocalDateTime(new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0)),
      to: toLocalDateTime(new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59))
    }
  }
  return {
    from: customFrom.value ? toLocalDateTime(new Date(customFrom.value + 'T00:00:00')) : '',
    to: customTo.value ? toLocalDateTime(new Date(customTo.value + 'T23:59:59')) : ''
  }
}

const shortMonthLabel = (offsetMonths: number) => {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1)
  const shortMonths = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
  return `${shortMonths[d.getMonth()]} ${d.getFullYear()}`
}

const revenuePeriodLabel = computed(() => {
  if (revenuePeriod.value === 'month') return shortMonthLabel(0)
  if (revenuePeriod.value === 'prevMonth') return shortMonthLabel(-1)
  if (customFrom.value && customTo.value) {
    const f = customFrom.value.split('-')
    const t = customTo.value.split('-')
    if (f.length === 3 && t.length === 3) return `${f[2]}/${f[1]} – ${t[2]}/${t[1]}`
  }
  return 'Personnalisée'
})

const selectRevenuePeriod = (p: RevenuePeriod) => {
  revenuePeriod.value = p
  revenueMenuOwner.value = null
  loadRevenue()
}

const applyCustomPeriod = () => {
  if (!customFrom.value || !customTo.value) return
  revenueMenuOwner.value = null
  loadRevenue()
}

const loadRevenue = async () => {
  if (!authStore.isAdmin) return
  loadingRevenue.value = true
  try {
    const range = getPeriodRange()
    const data = await dashboardApi.getStats(range)
    if (stats.value) {
      stats.value.totalRevenue = data.kpis?.totalRevenue ?? 0
      stats.value.netProfit = data.kpis?.netProfit ?? 0
    }
  } catch (err) {
    console.error('Failed to load revenue for period', err)
  } finally {
    loadingRevenue.value = false
  }
}

const onDocClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement
  if (revenueMenuOwner.value && !target.closest('.revenue-period-menu')) {
    revenueMenuOwner.value = null
  }
}

// Animation State for Count-Up
const displayStats = reactive({
  totalCars: 0,
  availableCars: 0
})

const startCountUp = (key: 'totalCars' | 'availableCars', target: number) => {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    displayStats[key] = target
    return
  }
  const duration = 600
  const startTime = performance.now()
  const startValue = displayStats[key]
  const diff = target - startValue
  if (diff === 0) return
  const step = (now: number) => {
    const elapsed = now - startTime
    const progress = Math.min(elapsed / duration, 1)
    const eased = 1 - Math.pow(1 - progress, 3)
    displayStats[key] = Math.round(startValue + diff * eased)
    if (progress < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

const currencies = ref([
  { label: 'TND', icon: 'Globe', rate: 1, symbol: 'TND' },
  { label: 'EUR', icon: 'Euro', rate: 0.2973, symbol: '€' },
  { label: 'USD', icon: 'DollarSign', rate: 0.3326, symbol: '$' }
])
const activeCurrency = ref(currencies.value[0])

const converter = reactive({
  amount: 1000,
  currency: 'TND'
})

const convertedValues = computed(() => {
  const amt = converter.amount || 0
  
  const eurRate = currencies.value.find(c => c.label === 'EUR')?.rate || 0.2973
  const usdRate = currencies.value.find(c => c.label === 'USD')?.rate || 0.3326

  let tnd = 0
  if (converter.currency === 'TND') tnd = amt
  else if (converter.currency === 'EUR') tnd = amt / eurRate
  else if (converter.currency === 'USD') tnd = amt / usdRate

  return {
    converter: [
      { label: 'TND', value: tnd, symbol: 'TND' },
      { label: 'EUR', value: tnd * eurRate, symbol: '€' },
      { label: 'USD', value: tnd * usdRate, symbol: '$' }
    ]
  }
})

const fetchLiveRates = async () => {
  try {
    const cached = localStorage.getItem('exchange_rates_tnd')
    if (cached) {
      const parsed = JSON.parse(cached)
      if (Date.now() - parsed.timestamp < 3600000 && Array.isArray(parsed.currencies)) {
        currencies.value = parsed.currencies
        const currentActiveLabel = activeCurrency.value.label
        activeCurrency.value = currencies.value.find(c => c.label === currentActiveLabel) || currencies.value[0]
        lastUpdated.value = new Date(parsed.timestamp || Date.now()).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        return
      }
    }
  } catch {}

  try {
    const data = await dashboardApi.getExchangeRates()
    if (data && data.rates) {
      const newCurrencies = [
        { label: 'TND', icon: 'Globe', rate: 1, symbol: 'TND' },
        { label: 'EUR', icon: 'Euro', rate: typeof data.rates.EUR === 'number' ? data.rates.EUR : 0.2973, symbol: '€' },
        { label: 'USD', icon: 'DollarSign', rate: typeof data.rates.USD === 'number' ? data.rates.USD : 0.3326, symbol: '$' }
      ]
      currencies.value = newCurrencies
      const currentActiveLabel = activeCurrency.value.label
      activeCurrency.value = currencies.value.find(c => c.label === currentActiveLabel) || currencies.value[0]
      const timeStr = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      lastUpdated.value = timeStr
      try {
        localStorage.setItem('exchange_rates_tnd', JSON.stringify({
          currencies: newCurrencies,
          lastUpdated: timeStr,
          timestamp: Date.now()
        }))
      } catch {}
    }
  } catch (err) {
    // Keep fallback static currencies silently
  }
}
const formatBaseCurrency = (amount: number) => {
  return new Intl.NumberFormat('fr-TN', {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount || 0)
}

const generateSparklinePath = (data: number[]) => {
  if (!data || data.length < 2) return 'M0,80 Q50,20 100,80'
  const width = 100, height = 100
  const max = Math.max(...data, 1), min = Math.min(...data, 0), range = max - min || 1
  const points = data.map((val, i) => ({
    x: (i / (data.length - 1)) * width,
    y: height - ((val - min) / range) * 70 - 15
  }))
  let path = `M${points[0].x},${points[0].y}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i], p1 = points[i + 1]
    path += ` Q${p0.x},${p0.y} ${(p0.x + p1.x) / 2},${(p0.y + p1.y) / 2}`
  }
  path += ` L${points[points.length - 1].x},${points[points.length - 1].y}`
  return path
}

const userFirstName = computed(() => {
  const u = authStore.user
  return u?.firstName || u?.lastName || 'Équipe'
})

const headerSummaryText = computed(() => {
  const total = stats.value.totalCars ?? 0
  const avail = stats.value.availableCars ?? 0
  const departs = (todayActions.value || []).filter(a => a.type?.toLowerCase() === 'départ').length
  const departText = departs === 0
    ? 'aucun départ aujourd’hui'
    : `${departs} départ${departs > 1 ? 's' : ''} aujourd’hui`
  return `${avail} voiture${avail > 1 ? 's' : ''} disponible${avail > 1 ? 's' : ''} sur ${total}, ${departText}`
})

const availableSharePercent = computed(() => {
  const total = Number(stats.value.totalCars || 0)
  const avail = Number(stats.value.availableCars || 0)
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((avail / total) * 100)))
})

const kpis = computed(() => {
  const base: any[] = [
    {
      label: 'dashboard.totalCars',
      value: stats.value.totalCars || 0,
      icon: CarIcon,
      tileClass: 'bg-[#EEF0FF] text-[#4F46E5]',
      progressLabel: 'Taux de disponibilité',
      progressColor: '#4F46E5',
      type: 'count',
    },
    {
      label: 'dashboard.available',
      value: stats.value.availableCars || 0,
      icon: CheckCircle2,
      tileClass: 'bg-[#ECFDF5] text-[#059669]',
      progressLabel: 'Part du parc libre',
      progressColor: '#059669',
      type: 'count',
    }
  ]
  if (authStore.isAdmin) {
    base.push(
      {
        label: 'dashboard.revenue',
        value: stats.value.totalRevenue || 0,
        icon: DollarSign,
        featured: true,
        type: 'currency',
        sensitive: true,
        path: generateSparklinePath(history.value.map(h => h.revenue)),
      },
      {
        label: 'dashboard.profit',
        value: stats.value.netProfit || 0,
        icon: Wallet,
        tileClass: 'bg-[#FFF1F2] text-[#E11D48]',
        type: 'currency',
        sensitive: true,
        path: generateSparklinePath(history.value.map(h => h.profit)),
      }
    )
  }
  return base
})

const quickActionTiles = computed(() => {
  const tiles = [
    {
      label: 'Disponibilité',
      description: 'Vérifier les véhicules libres',
      icon: Search,
      tileClass: 'bg-[#ECFDF5] text-[#059669]',
      route: '/availability',
    },
    {
      label: 'Réservation',
      description: 'Planifier une future location',
      icon: Calendar,
      tileClass: 'bg-[#FFFBEB] text-[#D97706]',
      route: '/reservations?add=true',
    },
    {
      label: 'Nouveau client',
      description: 'Créer une fiche conducteur',
      icon: Users,
      tileClass: 'bg-[#EEF0FF] text-[#4F46E5]',
      route: '/clients',
    },
  ]

  if (authStore.isAdmin) {
    tiles.push({
      label: 'Ajout véhicule',
      description: 'Ajouter une voiture au parc',
      icon: CarIcon,
      tileClass: 'bg-[#FFF1F2] text-[#E11D48]',
      route: '/cars?add=true',
    })
  } else {
    tiles.push({
      label: 'Tous les contrats',
      description: 'Consulter les dossiers actifs',
      icon: FileText,
      tileClass: 'bg-[#EEF0FF] text-[#4F46E5]',
      route: '/contrats',
    })
  }

  return tiles
})

// Prochains départs et retours (next 5 upcoming movements from existing contrats & reservations)
const upcomingMovements = computed(() => {
  const nowMs = Date.now()
  const items: any[] = []

  const pushMovement = (dateVal: any, type: 'départ' | 'retour', raw: any, category: 'contrat' | 'réservation') => {
    if (!dateVal) return
    const d = new Date(dateVal)
    const ms = d.getTime()
    if (isNaN(ms) || ms < nowMs) return
    const carObj = raw.car || {}
    const clientsList = Array.isArray(raw.clients) ? raw.clients : []
    const firstClient = clientsList[0] || null
    const clientName = raw.clientName || (firstClient ? `${firstClient.lastName || ''} ${firstClient.firstName || ''}`.trim() : 'Client')
    items.push({
      uid: `${category}-${raw._id || raw.id}-${type}`,
      ms,
      type,
      clientName,
      carLabel: carObj.brand ? `${carObj.brand} ${carObj.model || ''}`.trim() : 'Véhicule',
      matricule: carObj.matricule || 'Non renseigné',
      dateLabel: d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
      timeLabel: d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      route: category === 'contrat' ? `/contrats/${raw._id || raw.id}` : `/reservations?id=${raw._id || raw.id}`,
    })
  }

  for (const c of allContrats.value) {
    const s = String(c.status || '').toLowerCase()
    if (s === 'cancelled' || s === 'annulé' || s === 'closed' || s === 'terminé' || s === 'clôturé') continue
    pushMovement(c.startDate, 'départ', c, 'contrat')
    pushMovement(c.endDate, 'retour', c, 'contrat')
  }

  for (const r of allReservations.value) {
    const s = String(r.status || '').toLowerCase()
    if (s === 'cancelled' || s === 'annulé' || s === 'converted') continue
    pushMovement(r.startDate, 'départ', r, 'réservation')
    pushMovement(r.endDate, 'retour', r, 'réservation')
  }

  return items.sort((a, b) => a.ms - b.ms).slice(0, 5)
})

// État de la flotte (disponibles, louées, en maintenance)
const fleetCounts = computed(() => {
  const activeCars = (allCars.value || []).filter((c: any) => !c.disabled)
  if (activeCars.length > 0) {
    let available = 0
    let maintenance = 0
    let rented = 0
    for (const c of activeCars) {
      const st = String(c.status || '').toLowerCase()
      if (st.includes('maint')) maintenance++
      else if (c.isAvailable === true || st === 'disponible' || st === 'available') available++
      else rented++
    }
    return { total: activeCars.length, available, rented, maintenance }
  }
  const total = Number(stats.value.totalCars || 0)
  const available = Number(stats.value.availableCars || 0)
  const rented = Math.max(0, total - available)
  return { total, available, rented, maintenance: 0 }
})

const fleetLegend = computed(() => [
  { label: 'Disponibles', count: fleetCounts.value.available, color: '#059669' },
  { label: 'Louées', count: fleetCounts.value.rented, color: '#4F46E5' },
  { label: 'En maintenance', count: fleetCounts.value.maintenance, color: '#D97706' },
])

const fleetDonutSegments = computed(() => {
  const total = fleetCounts.value.total
  if (total <= 0) return []
  const circumference = 2 * Math.PI * 38
  let cumulative = 0
  return fleetLegend.value
    .filter(seg => seg.count > 0)
    .map(seg => {
      const len = (seg.count / total) * circumference
      const gap = Math.min(4, len * 0.15)
      const dashArray = `${Math.max(0, len - gap)} ${circumference}`
      const dashOffset = -cumulative
      cumulative += len
      return {
        label: seg.label,
        color: seg.color,
        dashArray,
        dashOffset,
      }
    })
})

// Prochaines échéances (top 3: visite, vidange, assurance from real car fields)
const nextDeadlines = computed(() => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const list: any[] = []

  for (const c of allCars.value || []) {
    if (c.disabled) continue
    const carId = c._id || c.id
    const carName = `${c.brand || ''} ${c.model || ''}`.trim() || 'Véhicule'
    const matricule = c.matricule || 'Non renseigné'

    if (c.nextTechnicalVisitDate) {
      const d = new Date(c.nextTechnicalVisitDate)
      const daysLeft = Math.ceil((d.getTime() - today.getTime()) / (1000 * 3600 * 24))
      list.push({
        id: `visite-${carId}`,
        carId,
        carName,
        matricule,
        kindLabel: 'Visite technique',
        urgencyScore: daysLeft,
        variant: daysLeft < 0 ? 'red' : daysLeft <= 30 ? 'amber' : 'gray',
        statusText: daysLeft < 0 ? `Retard ${Math.abs(daysLeft)}j` : daysLeft === 0 ? 'Aujourd’hui' : `Dans ${daysLeft}j`,
      })
    }

    if (c.insuranceDate) {
      const d = new Date(c.insuranceDate)
      const daysLeft = Math.ceil((d.getTime() - today.getTime()) / (1000 * 3600 * 24))
      list.push({
        id: `assurance-${carId}`,
        carId,
        carName,
        matricule,
        kindLabel: 'Assurance',
        urgencyScore: daysLeft,
        variant: daysLeft < 0 ? 'red' : daysLeft <= 30 ? 'amber' : 'gray',
        statusText: daysLeft < 0 ? `Retard ${Math.abs(daysLeft)}j` : daysLeft === 0 ? 'Aujourd’hui' : `Dans ${daysLeft}j`,
      })
    }

    if (c.nextOilChangeMileage && typeof c.mileage === 'number') {
      const remKm = c.nextOilChangeMileage - c.mileage
      const pseudoDays = remKm / 100
      list.push({
        id: `vidange-${carId}`,
        carId,
        carName,
        matricule,
        kindLabel: 'Vidange',
        urgencyScore: pseudoDays,
        variant: remKm <= 0 ? 'red' : remKm <= 3000 ? 'amber' : 'gray',
        statusText: remKm <= 0 ? `+${Math.abs(remKm)} km` : `${remKm} km`,
      })
    }
  }

  return list.sort((a, b) => a.urgencyScore - b.urgencyScore).slice(0, 3)
})

const profitVisible = ref(false)
const showProfitPwdModal = ref(false)
const profitPwd = ref('')
const profitPwdError = ref(false)
const verifyingProfitPwd = ref(false)

const requestProfitReveal = () => {
  if (profitVisible.value) {
    profitVisible.value = false
    return
  }
  profitPwd.value = ''
  profitPwdError.value = false
  showProfitPwdModal.value = true
}

const confirmProfitReveal = async () => {
  verifyingProfitPwd.value = true
  try {
    const res = await authApi.verifyPassword(profitPwd.value)
    if (res?.valid) {
      profitVisible.value = true
      showProfitPwdModal.value = false
    } else {
      profitPwdError.value = true
    }
  } catch {
    profitPwdError.value = true
  } finally {
    verifyingProfitPwd.value = false
  }
}

const secondaryQuickActions = computed(() => [])

const getStatusLabel = (status: string) => {
  if (!status) return 'Non renseigné';
  const s = status.toLowerCase();
  switch (s) {
    case 'active':
    case 'confirmed': return 'En cours';
    case 'soon': return 'À venir';
    case 'pending': return 'En attente';
    case 'closed':
    case 'terminé': return 'Terminé';
    case 'clôturé': return 'Clôturé';
    case 'cancelled':
    case 'annulé': return 'Annulé';
    default: return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
  }
};

const getStatusBadgeVariant = (status: string): 'blue' | 'amber' | 'gray' | 'red' | 'green' => {
  if (!status) return 'gray';
  const s = status.toLowerCase();
  switch (s) {
    case 'active':
    case 'confirmed':
    case 'soon': return 'blue';
    case 'pending': return 'amber';
    case 'closed':
    case 'terminé':
    case 'clôturé': return 'gray';
    case 'cancelled':
    case 'annulé': return 'red';
    default: return 'gray';
  }
};

const loadCalendarData = async () => {
  loadingCalendar.value = true
  try {
    const [contrats, reservations, cars] = await Promise.all([
      contratApi.getAll(),
      reservationApi.getAll(),
      carApi.getAll()
    ])
    allContrats.value = contrats || []
    allReservations.value = reservations || []
    allCars.value = cars || []
  } catch (err) {
    console.error('Failed to load calendar data', err)
  } finally {
    loadingCalendar.value = false
  }
}

const cacheStore = useDataCacheStore()

const hasCountedUp = ref(false)
const applyDashboardData = (dashData: any) => {
  if (!dashData) return
  stats.value = dashData.kpis || {}
  alerts.value = dashData.alerts || []
  todayActions.value = dashData.todayActions || []
  history.value = dashData.history || []
  if (!hasCountedUp.value) {
    hasCountedUp.value = true
    setTimeout(() => {
      startCountUp('totalCars', stats.value.totalCars || 0)
      startCountUp('availableCars', stats.value.availableCars || 0)
    }, 80)
  } else {
    displayStats.totalCars = stats.value.totalCars || 0
    displayStats.availableCars = stats.value.availableCars || 0
  }
}

const loadDashboardData = async (force = false) => {
  dashboardError.value = false
  try {
    fetchLiveRates()
    const dashData = await cacheStore.getDashboardData(getPeriodRange(), force)
    applyDashboardData(dashData)
  } catch (err) {
    console.error('Failed to load dashboard data', err)
    dashboardError.value = true
  }
}

// Watch calendar modal: lazily load heavy calendar datasets when user opens the calendar modal
watch(showCalendarModal, (open: boolean) => {
  if (open && allCars.value.length === 0) {
    loadCalendarData()
  }
})

const handleDataUpdate = () => {
  loadDashboardData(true)
}

onMounted(async () => {
  document.addEventListener('click', onDocClick)
  window.addEventListener('contract:change', handleDataUpdate)
  window.addEventListener('reservation:change', handleDataUpdate)
  window.addEventListener('dashboard:refresh', handleDataUpdate)
  window.addEventListener('car:change', handleDataUpdate)
  window.addEventListener('depense:change', handleDataUpdate)
  window.addEventListener('client:change', handleDataUpdate)
  window.addEventListener('focus', handleDataUpdate)

  if (cacheStore.dashboardData) {
    // Instant render from cache (0ms)
    applyDashboardData(cacheStore.dashboardData)
    loading.value = false
    // Silent background refresh
    loadDashboardData(true)
  } else {
    loading.value = true
    await loadDashboardData()
    loading.value = false
  }
  if (allCars.value.length === 0) {
    loadCalendarData()
  }
})

onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  window.removeEventListener('contract:change', handleDataUpdate)
  window.removeEventListener('reservation:change', handleDataUpdate)
  window.removeEventListener('dashboard:refresh', handleDataUpdate)
  window.removeEventListener('car:change', handleDataUpdate)
  window.removeEventListener('depense:change', handleDataUpdate)
  window.removeEventListener('client:change', handleDataUpdate)
  window.removeEventListener('focus', handleDataUpdate)
})

onActivated(() => {
  loadDashboardData(true)
  if (showCalendarModal.value) {
    loadCalendarData()
  }
})
</script>


