<script setup lang="ts">
import { ref, onMounted, computed, watch, nextTick } from 'vue'
import { useRouter, useRoute, onBeforeRouteLeave } from 'vue-router'
import { contratApi, depenseApi, authApi, reservationApi, transferApi } from '@/api/index'
import { useDataCacheStore } from '@/stores/dataCache'
import { useComptabiliteLock } from '@/composables/useComptabiliteLock'
import DepenseListView from '@/views/DepenseListView.vue'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge/index'
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Activity, Calendar, Wallet, FileText, FileJson, TrendingDown, BarChart2, Car, Filter, Printer, Download, Check, Clock, ChevronLeft, ChevronRight, Lock, ShieldCheck, Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-vue-next'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const { isUnlocked, lock, unlock } = useComptabiliteLock()

const route = useRoute()
const router = useRouter()
const activeTab = ref<'registre' | 'depenses'>('registre')

onMounted(() => {
  if (route.query.tab === 'depenses') {
    activeTab.value = 'depenses'
  } else {
    activeTab.value = 'registre'
  }
  if (!isUnlocked.value) {
    nextTick(() => {
      passwordInputRef.value?.focus()
    })
  } else if (activeTab.value === 'registre') {
    fetchDashboardData()
  }
})

// Auto-lock when navigating away to another view (e.g. Dashboard, Contrats, Voitures)
onBeforeRouteLeave((to) => {
  if (to.path !== '/comptabilite') {
    lock()
  }
  accessPassword.value = ''
})

watch(() => route.query.tab, (newTab) => {
  if (newTab === 'depenses' || newTab === 'registre') {
    activeTab.value = newTab
  }
})

const selectTab = (tab: 'registre' | 'depenses') => {
  activeTab.value = tab
  if (tab === 'registre' && isUnlocked.value) {
    fetchDashboardData(true)
  }
}

const contrats = ref<any[]>([])
const depenses = ref<any[]>([])
const reservations = ref<any[]>([])
const transfers = ref<any[]>([])

const loading = ref(true)
const currentPage = ref(1)
const pageSize = 10

const filterPeriod = ref('this_month')
const showFilterMenu = ref(false)
const filterHover = ref(false)
const printHover = ref(false)
const downloadHover = ref(false)
const customStartDate = ref(new Date().toISOString().split('T')[0])
const customEndDate = ref(new Date().toISOString().split('T')[0])

watch(filterPeriod, () => { currentPage.value = 1 })
watch([customStartDate, customEndDate], () => { currentPage.value = 1 })

interface Transaction {
  date: Date
  dateStr: string
  desc: string
  amount: number
  type: 'CONTRAT' | 'RESERVATION' | 'TRANSFER' | 'DEPENSE'
  reference?: string
  car?: string
}

const getPeriodLabel = () => {
  if (filterPeriod.value === 'this_month') return 'Ce Mois'
  if (filterPeriod.value === 'last_month') return 'Mois Dernier'
  if (filterPeriod.value === 'this_year') return 'Cette Année'
  if (filterPeriod.value === 'custom') {
    return `Du ${new Date(customStartDate.value).toLocaleDateString('fr-FR')} au ${new Date(customEndDate.value).toLocaleDateString('fr-FR')}`
  }
  return 'Tout'
}

const isDateInPeriod = (dateString: string | Date | undefined) => {
  if (!dateString) return false
  const d = new Date(dateString)
  const now = new Date()
  
  if (filterPeriod.value === 'this_month') {
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }
  if (filterPeriod.value === 'last_month') {
    const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1
    const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
    return d.getMonth() === lastMonth && d.getFullYear() === year
  }
  if (filterPeriod.value === 'this_year') {
    return d.getFullYear() === now.getFullYear()
  }
  if (filterPeriod.value === 'custom') {
    const start = new Date(customStartDate.value)
    const end = new Date(customEndDate.value)
    start.setHours(0,0,0,0)
    end.setHours(23,59,59,999)
    return d >= start && d <= end
  }
  return true
}

const filteredContrats = computed(() => contrats.value.filter(c => c.status !== 'cancelled' && isDateInPeriod(c.startDate)))
const filteredReservationsWithAvance = computed(() =>
  reservations.value.filter(r => r.status !== 'cancelled' && Number(r.avance) > 0 && isDateInPeriod(r.createdAt || r.startDate))
)
const filteredTransfers = computed(() =>
  transfers.value.filter(t => t.status !== 'cancelled' && Number(t.price) > 0 && isDateInPeriod(t.date || t.createdAt))
)
const filteredDepenses = computed(() => depenses.value.filter(d => isDateInPeriod(d.date || d.createdAt)))

const getContratComptableAmount = (c: any) => {
  const avance = Math.max(0, Number(c.reservation?.avance) || 0)
  return Math.max(0, (c.totalAmount || 0) - avance)
}

const allTransactions = computed<Transaction[]>(() => {
  const txns: Transaction[] = []

  filteredReservationsWithAvance.value.forEach(r => {
    const dateObj = new Date(r.createdAt || r.startDate)
    const dateStr = dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    const resRef = `REC-${String(r._id || '').slice(-8).toUpperCase()}`
    txns.push({
      date: dateObj,
      dateStr,
      desc: `Avance réservation ${resRef}`,
      amount: Number(r.avance) || 0,
      type: 'RESERVATION',
      reference: resRef,
      car: r.car?.matricule || ''
    })
  })

  filteredContrats.value.forEach(c => {
    const dateObj = new Date(c.startDate)
    const dateStr = dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    const carMatricule = c.car?.matricule || ''
    const avance = Math.max(0, Number(c.reservation?.avance) || 0)
    const hasResAvance = Boolean(c.reservation && avance > 0)
    const resRef = hasResAvance
      ? `REC-${String(c.reservation._id || c.reservation).slice(-8).toUpperCase()}`
      : ''
    txns.push({
      date: dateObj,
      dateStr,
      desc: hasResAvance
        ? `Contrat ${c.reference} (Paiement reste de réservation ${resRef})`
        : `Contrat ${c.reference}`,
      amount: getContratComptableAmount(c),
      type: 'CONTRAT',
      reference: c.reference,
      car: carMatricule
    })
  })

  filteredTransfers.value.forEach(t => {
    const dateObj = new Date(t.date || t.createdAt)
    const dateStr = dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    const typeText = t.type === 'excursion' ? 'Excursion' : 'Transfert'
    const routeText = t.start && t.end ? ` (${t.start} → ${t.end})` : ''
    txns.push({
      date: dateObj,
      dateStr,
      desc: `${typeText} ${t.numTransfer}${routeText}`,
      amount: Number(t.price) || 0,
      type: 'TRANSFER',
      reference: t.numTransfer,
      car: t.car?.matricule || ''
    })
  })

  filteredDepenses.value.forEach(d => {
    const dateObj = new Date(d.date || d.createdAt)
    const dateStr = dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    txns.push({
      date: dateObj,
      dateStr,
      desc: d.description || d.category || 'Depense',
      amount: -(d.amount || 0),
      type: 'DEPENSE',
      car: d.car?.matricule || undefined
    })
  })

  txns.sort((a, b) => a.date.getTime() - b.date.getTime())
  return txns
})

interface DateGroup {
  dateKey: string
  dateStr: string
  transactions: Transaction[]
}

const groupedTransactions = computed<DateGroup[]>(() => {
  const groups = new Map<string, DateGroup>()
  for (const tx of allTransactions.value) {
    const key = tx.date.toISOString().split('T')[0]
    if (!groups.has(key)) {
      groups.set(key, { dateKey: key, dateStr: tx.dateStr, transactions: [] })
    }
    groups.get(key)!.transactions.push(tx)
  }
  return Array.from(groups.values())
})

const totalGroupPages = computed(() => Math.ceil(groupedTransactions.value.length / pageSize))
const paginatedGroups = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return groupedTransactions.value.slice(start, start + pageSize)
})

const totalIncomeFiltered = computed(() => {
  const contratIncome = filteredContrats.value.reduce((acc, c) => acc + getContratComptableAmount(c), 0)
  const reservationAvances = filteredReservationsWithAvance.value.reduce((acc, r) => acc + (Number(r.avance) || 0), 0)
  const transferIncome = filteredTransfers.value.reduce((acc, t) => acc + (Number(t.price) || 0), 0)
  return contratIncome + reservationAvances + transferIncome
})

const totalDepenseFiltered = computed(() => {
  return filteredDepenses.value.reduce((acc, d) => acc + (d.amount || 0), 0)
})

const netIncomeFiltered = computed(() => totalIncomeFiltered.value - totalDepenseFiltered.value)

const cacheStore = useDataCacheStore()

const fetchDashboardData = async (force = false) => {
  // If cache is ready, load immediately
  if (cacheStore.contratsSummary.length > 0 && cacheStore.depenses.length > 0 && !force) {
    contrats.value = cacheStore.contratsSummary
    depenses.value = cacheStore.depenses
    reservations.value = cacheStore.reservations
    loading.value = false
    // Background refresh
    Promise.all([
      cacheStore.getContratsSummary(true),
      cacheStore.getDepenses(true),
      reservationApi.getAll(),
      transferApi.getAll().catch(() => [])
    ]).then(([resContrats, resDepenses, resReservations, resTransfers]) => {
      contrats.value = resContrats
      depenses.value = resDepenses
      reservations.value = resReservations || []
      transfers.value = Array.isArray(resTransfers) ? resTransfers : []
    })
    return
  }

  loading.value = contrats.value.length === 0
  try {
    const [resContrats, resDepenses, resReservations, resTransfers] = await Promise.all([
      cacheStore.getContratsSummary(force),
      cacheStore.getDepenses(force),
      reservationApi.getAll(),
      transferApi.getAll().catch(() => [])
    ])
    contrats.value = resContrats
    depenses.value = resDepenses
    reservations.value = resReservations || []
    transfers.value = Array.isArray(resTransfers) ? resTransfers : []
  } catch (error) {
    console.error('Failed to load dashboard data:', error)
  } finally {
    loading.value = false
  }
}

const accessPassword = ref('')
const passwordError = ref('')
const verifyingPassword = ref(false)
const showPassword = ref(false)
const passwordInputRef = ref<HTMLInputElement | null>(null)

const unlockComptabilite = async () => {
  if (!accessPassword.value) {
    passwordError.value = 'Veuillez saisir votre mot de passe'
    return
  }
  verifyingPassword.value = true
  passwordError.value = ''
  try {
    const res = await authApi.verifyPassword(accessPassword.value)
    if (res?.valid) {
      unlock()
      fetchDashboardData()
    } else {
      passwordError.value = 'Mot de passe incorrect'
    }
  } catch (err) {
    passwordError.value = 'Erreur lors de la vérification'
  } finally {
    verifyingPassword.value = false
  }
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

const buildBilanPDF = () => {
  let startStr = ''
  let endStr = ''
  const now = new Date()
  
  if (filterPeriod.value === 'this_month') {
    startStr = new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString('fr-FR')
    endStr = new Date(now.getFullYear(), now.getMonth() + 1, 0).toLocaleDateString('fr-FR')
  } else if (filterPeriod.value === 'last_month') {
    const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1
    const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
    startStr = new Date(year, lastMonth, 1).toLocaleDateString('fr-FR')
    endStr = new Date(year, lastMonth + 1, 0).toLocaleDateString('fr-FR')
  } else if (filterPeriod.value === 'this_year') {
    startStr = new Date(now.getFullYear(), 0, 1).toLocaleDateString('fr-FR')
    endStr = new Date(now.getFullYear(), 11, 31).toLocaleDateString('fr-FR')
  } else if (filterPeriod.value === 'custom') {
    startStr = new Date(customStartDate.value).toLocaleDateString('fr-FR')
    endStr = new Date(customEndDate.value).toLocaleDateString('fr-FR')
  }

  const doc = new jsPDF()
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14

  // ── PAGE 1 : PAGE DE GARDE (Date & Résumé du mois / période) ──
  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, pageWidth, 48, 'F')
  doc.setFillColor(79, 70, 229)
  doc.rect(0, 48, pageWidth, 2.5, 'F')

  doc.setTextColor(165, 180, 252)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('DJERBA RENT A CAR', margin, 16)

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(22)
  doc.text('BILAN FINANCIER & COMPTABLE', margin, 29)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(203, 213, 225)
  const periodText = startStr && endStr ? `Du ${startStr} au ${endStr}` : getPeriodLabel()
  doc.text(`Periode : ${periodText}   |   Edite le ${new Date().toLocaleDateString('fr-FR')}`, margin, 39)

  // Summary box / title on Page 1
  doc.setTextColor(15, 23, 42)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('RESUME GLOBAL DE LA PERIODE', margin, 64)

  const contratTotal = filteredContrats.value.reduce((acc, c) => acc + getContratComptableAmount(c), 0)
  const resaAvanceTotal = filteredReservationsWithAvance.value.reduce((acc, r) => acc + (Number(r.avance) || 0), 0)
  const transferTotal = filteredTransfers.value.reduce((acc, t) => acc + (Number(t.price) || 0), 0)

  autoTable(doc, {
    startY: 69,
    margin: { left: margin, right: margin },
    head: [['CATEGORIE', 'OPERATIONS', 'MONTANT (TND)']],
    body: [
      ['Recettes - Contrats de location', `${filteredContrats.value.length} contrat(s)`, `+ ${contratTotal.toFixed(3)}`],
      ['Recettes - Avances reservations', `${filteredReservationsWithAvance.value.length} avance(s)`, `+ ${resaAvanceTotal.toFixed(3)}`],
      ['Recettes - Transferts & Excursions', `${filteredTransfers.value.length} service(s)`, `+ ${transferTotal.toFixed(3)}`],
      [
        { content: 'TOTAL RECETTES', styles: { fontStyle: 'bold', fillColor: [236, 253, 245], textColor: [5, 150, 105] } },
        { content: `${filteredContrats.value.length + filteredReservationsWithAvance.value.length + filteredTransfers.value.length} entree(s)`, styles: { fontStyle: 'bold', fillColor: [236, 253, 245], textColor: [5, 150, 105] } },
        { content: `+ ${totalIncomeFiltered.value.toFixed(3)}`, styles: { fontStyle: 'bold', fillColor: [236, 253, 245], textColor: [5, 150, 105], halign: 'right' } }
      ],
      [
        { content: 'TOTAL DEPENSES', styles: { fontStyle: 'bold', fillColor: [255, 241, 242], textColor: [225, 29, 72] } },
        { content: `${filteredDepenses.value.length} depense(s)`, styles: { fontStyle: 'bold', fillColor: [255, 241, 242], textColor: [225, 29, 72] } },
        { content: `- ${totalDepenseFiltered.value.toFixed(3)}`, styles: { fontStyle: 'bold', fillColor: [255, 241, 242], textColor: [225, 29, 72], halign: 'right' } }
      ],
      [
        { content: 'RESULTAT NET', styles: { fontStyle: 'bold', fontSize: 10, fillColor: [238, 242, 255], textColor: [79, 70, 229] } },
        { content: `${allTransactions.value.length} operation(s)`, styles: { fontStyle: 'bold', fontSize: 9, fillColor: [238, 242, 255], textColor: [79, 70, 229] } },
        { content: `${netIncomeFiltered.value >= 0 ? '+' : ''} ${netIncomeFiltered.value.toFixed(3)}`, styles: { fontStyle: 'bold', fontSize: 10, fillColor: [238, 242, 255], textColor: [79, 70, 229], halign: 'right' } }
      ]
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold', cellPadding: 4 },
    styles: { fontSize: 9, cellPadding: 4, textColor: [30, 41, 59] },
    columnStyles: {
      1: { cellWidth: 42, halign: 'center' },
      2: { cellWidth: 48, halign: 'right', fontStyle: 'bold' }
    }
  })

  // Monthly breakdown on Page 1
  const monthlyMap = new Map<string, { label: string; income: number; expense: number }>()
  for (const tx of allTransactions.value) {
    const y = tx.date.getFullYear()
    const m = tx.date.getMonth()
    const key = `${y}-${String(m + 1).padStart(2, '0')}`
    const monthLabel = tx.date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    const entry = monthlyMap.get(key) || {
      label: monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1),
      income: 0,
      expense: 0
    }
    if (tx.amount >= 0) entry.income += tx.amount
    else entry.expense += Math.abs(tx.amount)
    monthlyMap.set(key, entry)
  }

  if (monthlyMap.size > 0) {
    const afterResumeY = (doc as any).lastAutoTable.finalY + 12
    doc.setTextColor(15, 23, 42)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('RECAPITULATIF MENSUEL', margin, afterResumeY)

    const monthRows = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, m]) => {
        const net = m.income - m.expense
        return [
          m.label,
          `+ ${m.income.toFixed(3)}`,
          `- ${m.expense.toFixed(3)}`,
          `${net >= 0 ? '+' : ''} ${net.toFixed(3)}`
        ]
      })

    autoTable(doc, {
      startY: afterResumeY + 4,
      margin: { left: margin, right: margin },
      head: [['MOIS', 'RECETTES (TND)', 'DEPENSES (TND)', 'NET (TND)']],
      body: monthRows,
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold', cellPadding: 3.5 },
      styles: { fontSize: 8.5, cellPadding: 3.5, textColor: [30, 41, 59] },
      columnStyles: {
        1: { halign: 'right', textColor: [5, 150, 105], fontStyle: 'bold' },
        2: { halign: 'right', textColor: [225, 29, 72], fontStyle: 'bold' },
        3: { halign: 'right', textColor: [79, 70, 229], fontStyle: 'bold' }
      }
    })
  }

  // ── PAGE 2+ : DETAIL DES OPERATIONS ──
  doc.addPage()

  doc.setFontSize(16)
  doc.setTextColor(15, 23, 42)
  doc.setFont('helvetica', 'bold')
  doc.text('DETAIL DES OPERATIONS', margin, 18)

  doc.setFontSize(9)
  doc.setTextColor(79, 70, 229)
  doc.setFont('helvetica', 'bold')
  doc.text(`Periode : ${periodText}  |  ${allTransactions.value.length} operation(s)`, margin, 25)

  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.5)
  doc.line(margin, 29, pageWidth - margin, 29)

  // ── Build grouped rows (same as comptabilite view) ──
  const groups = groupedTransactions.value
  const bodyRows: any[][] = []

  const sanitizePdfText = (s: string) =>
    String(s || '')
      .replace(/→/g, '->')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')

  for (const group of groups) {
    for (let i = 0; i < group.transactions.length; i++) {
      const tx = group.transactions[i]
      const dateCell = i === 0 ? group.dateStr : ''
      const typeLabel =
        tx.type === 'CONTRAT'
          ? 'Contrat'
          : tx.type === 'RESERVATION'
            ? 'Avance Resa'
            : tx.type === 'TRANSFER'
              ? (tx.desc.startsWith('Excursion') ? 'Excursion' : 'Transfert')
              : 'Depense'
      const amountStr = tx.amount >= 0
        ? `+ ${tx.amount.toFixed(3)}`
        : `- ${Math.abs(tx.amount).toFixed(3)}`
      bodyRows.push([
        dateCell,
        typeLabel,
        sanitizePdfText(tx.desc + (tx.car ? ` (${tx.car})` : '')),
        amountStr
      ])
    }
  }

  autoTable(doc, {
    startY: 34,
    head: [['DATE', 'TYPE', 'DETAILS OPERATIONS', 'MONTANT (TND)']],
    body: bodyRows,
    theme: 'grid',
    margin: { left: margin, right: margin },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 5
    },
    styles: {
      fontSize: 8,
      cellPadding: { top: 4, right: 5, bottom: 4, left: 5 },
      textColor: [51, 65, 85],
      lineColor: [241, 245, 249],
      lineWidth: 0.2,
      overflow: 'linebreak'
    },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: 'bold', halign: 'center', textColor: [15, 23, 42] },
      1: { cellWidth: 24, halign: 'center' },
      2: { cellWidth: 'auto', overflow: 'linebreak' },
      3: { cellWidth: 34, halign: 'right', fontStyle: 'bold' }
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const raw = data.row.raw as string[]

        if (data.column.index === 1) {
          if (raw[1] === 'Contrat' || raw[1] === 'Transfert' || raw[1] === 'Excursion' || raw[1] === 'Avance Resa') {
            data.cell.styles.textColor = [16, 185, 129]
            data.cell.styles.fontStyle = 'bold'
          } else {
            data.cell.styles.textColor = [244, 63, 94]
            data.cell.styles.fontStyle = 'bold'
          }
        }

        if (data.column.index === 3) {
          if (raw[3]?.startsWith('+')) data.cell.styles.textColor = [16, 185, 129]
          if (raw[3]?.startsWith('-')) data.cell.styles.textColor = [244, 63, 94]
        }
      }
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) {
        const raw = data.row.raw as string[]
        if (raw[0]) {
          doc.setDrawColor(79, 70, 229)
          doc.setLineWidth(0.8)
          doc.line(data.cell.x, data.cell.y, data.cell.x + data.cell.width, data.cell.y)
        }
      }
    }
  })

  // ── Results Summary Section ──
  let finalY = (doc as any).lastAutoTable.finalY + 10
  const summaryWidth = 80
  const summaryX = pageWidth - margin - summaryWidth

  if (finalY + 40 > pageHeight) {
    doc.addPage()
    finalY = 20
  }

  autoTable(doc, {
    startY: finalY,
    tableWidth: summaryWidth,
    margin: { left: summaryX },
    head: [],
    body: [
      [
        { content: 'Total Recettes', styles: { fontStyle: 'bold', textColor: [30, 30, 30], fontSize: 7 } },
        { content: `${totalIncomeFiltered.value.toFixed(3)} TND`, styles: { halign: 'right', fontStyle: 'bold', textColor: [30, 30, 30], fontSize: 7 } }
      ],
      [
        { content: 'Total Depenses', styles: { fontStyle: 'bold', textColor: [30, 30, 30], fontSize: 7 } },
        { content: `${totalDepenseFiltered.value.toFixed(3)} TND`, styles: { halign: 'right', fontStyle: 'bold', textColor: [30, 30, 30], fontSize: 7 } }
      ],
      [
        { content: 'NET', styles: { fontStyle: 'bold', textColor: [79, 70, 229], fontSize: 8 } },
        { content: `${netIncomeFiltered.value.toFixed(3)} TND`, styles: { halign: 'right', fontStyle: 'bold', textColor: [79, 70, 229], fontSize: 8 } }
      ]
    ],
    theme: 'grid',
    styles: {
      fontSize: 7,
      cellPadding: 3,
      lineColor: [220, 220, 220],
      lineWidth: 0.2,
      textColor: [30, 30, 30]
    },
    columnStyles: {
      0: { cellWidth: 36, fontStyle: 'bold' },
      1: { cellWidth: 44 }
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 2) {
        data.cell.styles.fillColor = [238, 242, 255]
      }
    }
  })

  // ── Footer ──
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(7)
    doc.setTextColor(148, 163, 184)
    doc.setFont('helvetica', 'normal')
    doc.text(`DJERBA RENT A CAR - Bilan Financier`, margin, pageHeight - 8)
    doc.text(`Page ${i} / ${pageCount}`, pageWidth - margin, pageHeight - 8, { align: 'right' })
  }

  const safeFilenameDate = startStr && endStr 
    ? `${startStr.replace(/\//g, '-')}_Au_${endStr.replace(/\//g, '-')}`
    : 'Période_Complète'

  return { doc, safeFilenameDate }
}

const printBilanPDF = () => {
  const { doc } = buildBilanPDF()
  doc.autoPrint()
  doc.output('dataurlnewwindow')
}

const downloadBilanPDF = () => {
  const { doc, safeFilenameDate } = buildBilanPDF()
  doc.save(`Bilan_Financier_${safeFilenameDate}.pdf`)
}

const toIsoDate = (val: string | Date | undefined): string => {
  if (!val) {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  }
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
    return val.slice(0, 10)
  }
  const d = new Date(val)
  if (isNaN(d.getTime())) {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const formatCategoryLabel = (cat?: string): string => {
  if (!cat || !cat.trim()) return 'Général'
  const cleaned = cat.replace(/[-_]+/g, ' ').trim()
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

const downloadComptabiliteJSON = () => {
  const now = new Date()
  const recettes: Array<{ date: string; montant: number; description: string }> = []
  let fileSuffix = ''

  if (filterPeriod.value === 'this_month' || filterPeriod.value === 'last_month') {
    const isLast = filterPeriod.value === 'last_month'
    const targetMonth = isLast ? (now.getMonth() === 0 ? 11 : now.getMonth() - 1) : now.getMonth()
    const targetYear = isLast && now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
    const monthName = new Date(targetYear, targetMonth, 1).toLocaleDateString('fr-FR', { month: 'long' })
    const recetteDate =
      targetYear === now.getFullYear() && targetMonth === now.getMonth()
        ? toIsoDate(now)
        : toIsoDate(new Date(targetYear, targetMonth + 1, 0))

    recettes.push({
      date: recetteDate,
      montant: Number(totalIncomeFiltered.value.toFixed(3)),
      description: `recette ${monthName} ${targetYear}`,
    })
    fileSuffix = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}`
  } else {
    const monthlyGroups = new Map<string, { year: number; month: number; total: number }>()
    for (const c of filteredContrats.value) {
      const d = new Date(c.startDate)
      if (isNaN(d.getTime())) continue
      const y = d.getFullYear()
      const m = d.getMonth()
      const key = `${y}-${String(m + 1).padStart(2, '0')}`
      const entry = monthlyGroups.get(key) || { year: y, month: m, total: 0 }
      entry.total += Number(c.totalAmount) || 0
      monthlyGroups.set(key, entry)
    }

    const sortedKeys = Array.from(monthlyGroups.keys()).sort()
    for (const key of sortedKeys) {
      const g = monthlyGroups.get(key)!
      const monthName = new Date(g.year, g.month, 1).toLocaleDateString('fr-FR', { month: 'long' })
      const recetteDate =
        g.year === now.getFullYear() && g.month === now.getMonth()
          ? toIsoDate(now)
          : toIsoDate(new Date(g.year, g.month + 1, 0))
      recettes.push({
        date: recetteDate,
        montant: Number(g.total.toFixed(3)),
        description: `recette ${monthName} ${g.year}`,
      })
    }
    fileSuffix = filterPeriod.value === 'this_year' ? `${now.getFullYear()}` : 'complet'
  }

  const depensesExport = [...filteredDepenses.value]
    .sort((a, b) => new Date(a.date || a.createdAt).getTime() - new Date(b.date || b.createdAt).getTime())
    .map((d) => {
      const categorieLabel = formatCategoryLabel(d.category)
      const rawDesc = typeof d.description === 'string' ? d.description.trim() : ''
      const carInfo = d.car ? [d.car.brand, d.car.model, d.car.matricule].filter(Boolean).join(' ') : ''
      const description = rawDesc || (carInfo ? `Dépense ${categorieLabel} - ${carInfo}` : `Dépense ${categorieLabel}`)
      return {
        date: toIsoDate(d.date || d.createdAt),
        montant: Number((Number(d.amount) || 0).toFixed(3)),
        description,
        categorie: categorieLabel,
      }
    })

  const payload = {
    recettes,
    depenses: depensesExport,
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `comptabilite_${fileSuffix}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="comptabilite-view">
    <!-- ECRAN 1 : VERROUILLE (Saisie du mot de passe) -->
    <div v-if="!isUnlocked" class="min-h-[75vh] flex items-center justify-center p-4">
      <Card class="w-full max-w-md p-6 sm:p-8 space-y-6 ds-card-enter" style="--stagger: 0">
        <div class="flex flex-col items-center text-center space-y-3">
          <div class="w-14 h-14 rounded-[16px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center">
            <Lock class="w-6 h-6 stroke-[1.75]" />
          </div>
          <div>
            <h2 class="text-[22px] font-bold text-[var(--ds-text)]">Accès comptabilité</h2>
            <p class="text-[13px] text-[var(--ds-text-secondary)] mt-1">
              Saisissez votre mot de passe pour accéder à la comptabilité et aux dépenses.
            </p>
          </div>
        </div>

        <form @submit.prevent="unlockComptabilite" class="space-y-4">
          <div class="space-y-1.5">
            <div class="relative">
              <Input
                ref="passwordInputRef"
                :type="showPassword ? 'text' : 'password'"
                v-model="accessPassword"
                placeholder="Mot de passe..."
                class="pr-11"
                :disabled="verifyingPassword"
                @keydown.enter="unlockComptabilite"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)] hover:text-[var(--ds-primary)] transition-colors p-1 cursor-pointer"
              >
                <EyeOff v-if="showPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>

            <p v-if="passwordError" class="text-[12px] font-medium text-[var(--ds-rose)] pl-1">
              {{ passwordError }}
            </p>
          </div>

          <Button
            type="submit"
            :disabled="verifyingPassword || !accessPassword"
            class="w-full"
          >
            <Loader2 v-if="verifyingPassword" class="w-4 h-4 animate-spin" />
            <ShieldCheck v-else class="w-4 h-4 stroke-[1.75]" />
            <span>{{ verifyingPassword ? 'Vérification...' : 'Déverrouiller l’accès' }}</span>
          </Button>

          <button
            type="button"
            @click="router.push('/')"
            class="w-full py-2 text-center text-[13px] font-medium text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft class="w-4 h-4 stroke-[1.5]" />
            Retour au tableau de bord
          </button>
        </form>
      </Card>
    </div>

    <!-- ECRAN 2 : DEVERROUILLE -->
    <div v-else class="space-y-6">
      <div class="flex flex-col gap-5 ds-card-enter" style="--stagger: 0">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
              <BarChart2 class="w-5 h-5 stroke-[1.75]" />
            </div>
            <div>
              <h1 class="ds-page-title">Comptabilité</h1>
              <p class="text-[13px] text-[var(--ds-text-secondary)] mt-0.5">
                Registre des contrats et dépenses
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <Button v-if="activeTab === 'registre'" @click="printBilanPDF" variant="secondary">
              <Printer class="w-4 h-4 stroke-[1.5]" />
              <span>Imprimer bilan</span>
            </Button>

            <Button v-if="activeTab === 'registre'" @click="downloadBilanPDF" variant="secondary">
              <Download class="w-4 h-4 stroke-[1.5]" />
              <span>Télécharger PDF</span>
            </Button>

            <Button v-if="activeTab === 'registre'" @click="downloadComptabiliteJSON" variant="secondary">
              <FileJson class="w-4 h-4 stroke-[1.5]" />
              <span>Télécharger JSON</span>
            </Button>

            <Button
              @click="lock(); accessPassword = ''"
              variant="destructive-outline"
              size="icon"
              title="Verrouiller la comptabilité"
            >
              <Lock class="w-4 h-4 stroke-[1.5]" />
            </Button>
          </div>
        </div>

        <!-- TABS SWITCHER -->
        <div class="inline-flex items-center gap-1 p-1 bg-[#E8EAF2]/70 rounded-[12px] w-fit">
          <button
            type="button"
            @click="selectTab('registre')"
            :class="[
              'flex items-center gap-2 px-4 py-2 rounded-[10px] font-medium text-[13px] transition-colors cursor-pointer',
              activeTab === 'registre'
                ? 'bg-white text-indigo-600 shadow-md shadow-slate-200/50 scale-[1.02]'
                : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
            ]"
          >
            <BarChart2 class="w-4 h-4" />
            <span>Bilan &amp; Registre</span>
          </button>

          <button
            type="button"
            @click="selectTab('depenses')"
            :class="[
              'flex items-center gap-2.5 px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300',
              activeTab === 'depenses'
                ? 'bg-white text-rose-600 shadow-md shadow-slate-200/50 scale-[1.02]'
                : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
            ]"
          >
            <Wallet class="w-4 h-4" />
            <span>Gestion des Dépenses</span>
          </button>
        </div>
      </div>

      <!-- ONGLET 1 : BILAN & REGISTRE COMPTABLE -->
      <div v-if="activeTab === 'registre'" class="space-y-12 animate-in fade-in duration-300">
        <div class="flex flex-col gap-8">
          <!-- Quick Period Switcher Toolbar -->
          <div class="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
            <div class="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
              <button
                v-for="p in [
                  { id: 'this_month', label: 'Ce Mois' },
                  { id: 'last_month', label: 'Mois Dernier' },
                  { id: 'this_year', label: 'Cette Année' },
                  { id: 'all', label: 'Tout le Temps' },
                  { id: 'custom', label: 'Personnalisé' }
                ]"
                :key="p.id"
                @click="filterPeriod = p.id"
                :class="[
                  'px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0',
                  filterPeriod === p.id
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                ]"
              >
                {{ p.label }}
              </button>
            </div>

            <div v-if="filterPeriod === 'custom'" class="flex items-center gap-2 w-full md:w-auto animate-in fade-in duration-300">
              <Input type="date" v-model="customStartDate" class="h-10 w-36 rounded-xl border-slate-200 text-xs font-bold text-slate-700 bg-slate-50" />
              <span class="text-slate-400 font-bold text-xs">au</span>
              <Input type="date" v-model="customEndDate" class="h-10 w-36 rounded-xl border-slate-200 text-xs font-bold text-slate-700 bg-slate-50" />
            </div>
          </div>

          <!-- KPI GRID -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
            <!-- INCOME -->
            <Card class="bg-indigo-600 border-none shadow-2xl shadow-indigo-600/30 rounded-[2.5rem] text-white relative overflow-hidden">
              <div class="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
              <CardContent class="p-8 relative z-10 flex flex-col justify-between h-full">
                <div class="flex items-center gap-4 mb-8">
                  <div class="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md">
                    <Wallet class="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p class="text-[9px] font-black uppercase tracking-[0.2em] opacity-80">Recettes (Contrats)</p>
                  </div>
                </div>
                <div>
                  <div v-if="loading" class="h-12 w-32 bg-white/20 rounded-xl animate-pulse mb-1"></div>
                  <div v-else class="text-5xl font-black tabular-nums tracking-tighter">{{ totalIncomeFiltered.toFixed(0) }}</div>
                  <span class="text-xs uppercase font-bold tracking-widest opacity-60">TND</span>
                </div>
              </CardContent>
            </Card>

            <!-- EXPENSES -->
            <Card class="bg-rose-50 border-none shadow-xl shadow-rose-100/50 rounded-[2.5rem] relative overflow-hidden">
              <CardContent class="p-8 flex flex-col justify-between h-full">
                <div class="flex items-center gap-4 mb-8">
                  <div class="w-12 h-12 bg-rose-500/10 rounded-2xl flex items-center justify-center">
                    <TrendingDown class="w-5 h-5 text-rose-600" />
                  </div>
                  <div>
                    <p class="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">Depenses Cumulees</p>
                  </div>
                </div>
                <div>
                  <div v-if="loading" class="h-10 w-28 bg-rose-200/60 rounded-xl animate-pulse mb-1"></div>
                  <div v-else class="text-4xl font-black tabular-nums tracking-tighter text-slate-800">{{ totalDepenseFiltered.toFixed(0) }}</div>
                  <span class="text-xs uppercase font-bold tracking-widest text-slate-400">TND</span>
                </div>
              </CardContent>
            </Card>

            <!-- NET -->
            <Card class="bg-emerald-50 border-none shadow-xl shadow-emerald-100/50 rounded-[2.5rem] relative overflow-hidden group">
              <CardContent class="p-8 flex flex-col justify-between h-full">
                <div class="flex items-center gap-4 mb-8">
                  <div class="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center">
                    <Wallet class="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <p class="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">Revenu Net</p>
                  </div>
                </div>
                <div>
                  <div v-if="loading" class="h-10 w-28 bg-emerald-200/60 rounded-xl animate-pulse mb-1"></div>
                  <div v-else class="text-4xl font-black tabular-nums tracking-tighter text-slate-800">{{ netIncomeFiltered.toFixed(0) }}</div>
                  <span class="text-xs uppercase font-bold tracking-widest text-slate-400">TND</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <!-- MAIN LIST -->
        <div v-if="loading" class="space-y-4">
          <div v-for="i in 3" :key="i" class="h-24 bg-slate-100 rounded-[2rem] animate-pulse"></div>
        </div>
        
        <div v-else class="space-y-6">
          <Card class="border border-slate-100 shadow-2xl shadow-slate-200/50 bg-white rounded-[2.5rem] overflow-hidden">
            <CardHeader class="p-8 pb-4 flex flex-row items-center justify-between">
              <div class="space-y-1">
                <CardTitle class="text-xl font-black text-slate-900 uppercase">Registre <span class="text-indigo-600 italic">Comptable</span></CardTitle>
                <CardDescription class="text-[9px] font-black text-slate-400 uppercase tracking-widest pl-0.5">Contrats & Depenses classes par date</CardDescription>
              </div>
              <Badge class="bg-slate-100 text-slate-500 border-none font-black text-[10px] tracking-widest">
                {{ allTransactions.length }} Operations
              </Badge>
            </CardHeader>
            <CardContent class="p-0">
              <Table>
                <TableHeader>
                  <TableRow class="bg-slate-50/50 border-b border-slate-100">
                    <TableHead class="pl-10 py-5 text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase w-[15%]">DATE</TableHead>
                    <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase w-[12%] text-center">TYPE</TableHead>
                    <TableHead class="text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase w-[43%]">DETAILS</TableHead>
                    <TableHead class="pr-10 text-right text-slate-400 font-black text-[9px] tracking-[0.3em] uppercase w-[15%]">MONTANT</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <template v-for="(group, gIdx) in paginatedGroups" :key="group.dateKey">
                    <TableRow 
                      v-for="(tx, tIdx) in group.transactions" 
                      :key="`${group.dateKey}-${tIdx}`"
                      :class="[
                        'group transition-all duration-300',
                        tIdx === 0 && gIdx > 0 ? 'border-t-2 border-indigo-200' : 'border-slate-100',
                        tx.type !== 'DEPENSE' ? 'hover:bg-emerald-50/50' : 'hover:bg-rose-50/50'
                      ]"
                    >
                      <!-- DATE (merged via rowspan) -->
                      <TableCell v-if="tIdx === 0" :rowspan="group.transactions.length" class="pl-10 py-5 border-r border-slate-100 bg-slate-50/30">
                        <div class="flex flex-col items-center gap-2">
                          <div class="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500">
                            <Calendar class="w-5 h-5" />
                          </div>
                          <span class="font-black text-slate-900 tabular-nums uppercase text-[11px] tracking-tighter text-center leading-tight">{{ tx.dateStr }}</span>
                          <Badge class="bg-indigo-600/10 text-indigo-600 text-[8px] font-black tracking-widest border-none px-2 py-0.5">
                            {{ group.transactions.length }} op.
                          </Badge>
                        </div>
                      </TableCell>
                      
                      <!-- TYPE -->
                      <TableCell class="text-center">
                        <Badge 
                          :class="[
                            'text-[9px] uppercase tracking-widest font-black px-3 py-1 border-none',
                            tx.type === 'CONTRAT'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : tx.type === 'RESERVATION'
                                ? 'bg-indigo-500/10 text-indigo-600'
                                : tx.type === 'TRANSFER'
                                  ? 'bg-blue-500/10 text-blue-600'
                                  : 'bg-rose-500/10 text-rose-500'
                          ]"
                        >
                          {{ tx.type === 'CONTRAT' ? 'Contrat' : tx.type === 'RESERVATION' ? 'Avance Résa' : tx.type === 'TRANSFER' ? (tx.desc.startsWith('Excursion') ? 'Excursion' : 'Transfert') : 'Depense' }}
                        </Badge>
                      </TableCell>
                      
                      <!-- DETAILS -->
                      <TableCell>
                        <div class="flex items-center gap-3">
                          <div :class="[
                            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all group-hover:scale-110',
                            tx.type === 'CONTRAT'
                              ? 'bg-emerald-50 text-emerald-500'
                              : tx.type === 'RESERVATION'
                                ? 'bg-indigo-50 text-indigo-500'
                                : tx.type === 'TRANSFER'
                                  ? 'bg-blue-50 text-blue-500'
                                  : 'bg-rose-50 text-rose-400'
                          ]">
                            <Car v-if="tx.type === 'CONTRAT' || tx.type === 'RESERVATION' || tx.type === 'TRANSFER'" class="w-5 h-5" />
                            <TrendingDown v-else class="w-5 h-5" />
                          </div>
                          <div>
                            <p class="text-sm font-bold text-slate-700 leading-tight">{{ tx.desc }}</p>
                            <p v-if="tx.car" class="text-[9px] font-black text-slate-400 mt-1 uppercase tracking-widest">{{ tx.car }}</p>
                          </div>
                        </div>
                      </TableCell>
                      
                      <!-- AMOUNT -->
                      <TableCell class="pr-10 text-right">
                        <p :class="['text-xl font-black tabular-nums tracking-tighter', tx.amount > 0 ? 'text-emerald-500' : 'text-rose-400']">
                          {{ tx.amount > 0 ? '+' : '' }}{{ tx.amount.toFixed(0) }}
                          <span class="text-[9px] uppercase ml-1 opacity-60">TND</span>
                        </p>
                      </TableCell>
                    </TableRow>
                  </template>
                </TableBody>
              </Table>

              <!-- Empty State -->
              <div v-if="allTransactions.length === 0" class="py-20 text-center space-y-6 bg-slate-50 border-t border-slate-100">
                <Activity class="w-12 h-12 mx-auto text-slate-300" />
                <p class="text-[10px] font-black uppercase tracking-widest opacity-40">Aucune operation comptable pour cette periode</p>
              </div>
              <div v-if="groupedTransactions.length > pageSize" class="flex items-center justify-between px-10 py-5 border-t border-slate-100 bg-slate-50/50">
                <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Page {{ currentPage }} / {{ totalGroupPages }} — {{ groupedTransactions.length }} jours
                </p>
                <div class="flex items-center gap-2">
                  <Button variant="outline" size="sm" :disabled="currentPage <= 1" @click="currentPage--" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 disabled:opacity-30">
                    <ChevronLeft class="w-4 h-4 mr-1" /> Precedent
                  </Button>
                  <Button variant="outline" size="sm" :disabled="currentPage >= totalGroupPages" @click="currentPage++" class="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest border-slate-200 disabled:opacity-30">
                    Suivant <ChevronRight class="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <!-- ONGLET 2 : GESTION DES DEPENSES -->
      <div v-else-if="activeTab === 'depenses'" class="animate-in fade-in duration-300">
        <DepenseListView :embedded="true" />
      </div>

    </div>
  </div>
</template>

<style scoped>
.comptabilite-view {
  font-family: 'Outfit', sans-serif;
}
</style>
