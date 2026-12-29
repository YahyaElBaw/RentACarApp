export const CAR_COLOR_PRESETS = [
  { label: 'Blanc', hex: '#ffffff' },
  { label: 'Noir', hex: '#0f172a' },
  { label: 'Gris', hex: '#64748b' },
  { label: 'Argent', hex: '#cbd5e1' },
  { label: 'Bleu', hex: '#2563eb' },
  { label: 'Bleu Nuit', hex: '#1e3a8a' },
  { label: 'Rouge', hex: '#dc2626' },
  { label: 'Bordeaux', hex: '#7f1d1d' },
  { label: 'Vert', hex: '#16a34a' },
  { label: 'Beige', hex: '#e7dcc8' },
  { label: 'Marron', hex: '#78350f' },
  { label: 'Orange', hex: '#ea580c' },
  { label: 'Jaune', hex: '#eab308' },
]

const COLOR_NAME_PALETTE: { label: string; rgb: [number, number, number] }[] = [
  { label: 'Blanc', rgb: [255, 255, 255] },
  { label: 'Blanc', rgb: [248, 250, 252] },
  { label: 'Blanc Cassé', rgb: [245, 245, 240] },
  { label: 'Noir', rgb: [0, 0, 0] },
  { label: 'Noir', rgb: [15, 23, 42] },
  { label: 'Anthracite', rgb: [51, 65, 85] },
  { label: 'Gris Foncé', rgb: [75, 85, 99] },
  { label: 'Gris', rgb: [148, 163, 184] },
  { label: 'Gris Clair', rgb: [212, 212, 216] },
  { label: 'Argent', rgb: [203, 213, 225] },
  { label: 'Bleu Nuit', rgb: [30, 58, 138] },
  { label: 'Bleu', rgb: [37, 99, 235] },
  { label: 'Bleu Ciel', rgb: [125, 211, 252] },
  { label: 'Turquoise', rgb: [6, 182, 212] },
  { label: 'Bordeaux', rgb: [127, 29, 29] },
  { label: 'Rouge', rgb: [220, 38, 38] },
  { label: 'Vert Foncé', rgb: [20, 83, 45] },
  { label: 'Vert', rgb: [22, 163, 74] },
  { label: 'Champagne', rgb: [234, 224, 200] },
  { label: 'Beige', rgb: [214, 198, 165] },
  { label: 'Marron', rgb: [120, 53, 15] },
  { label: 'Orange', rgb: [234, 88, 12] },
  { label: 'Jaune', rgb: [234, 179, 8] },
  { label: 'Or', rgb: [217, 164, 6] },
  { label: 'Violet', rgb: [124, 58, 237] },
  { label: 'Rose', rgb: [236, 72, 153] },
]

export function formatCarColorName(raw?: string | null): string {
  const s = String(raw || '').trim()
  if (!s) return ''

  const hexMatch = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!hexMatch) return s

  let clean = hexMatch[1].toLowerCase()
  if (clean.length === 3) {
    clean = clean.split('').map(ch => ch + ch).join('')
  }
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)

  let bestLabel = 'Blanc'
  let bestDist = Infinity
  for (const entry of COLOR_NAME_PALETTE) {
    const rMean = (r + entry.rgb[0]) / 2
    const dr = r - entry.rgb[0]
    const dg = g - entry.rgb[1]
    const db = b - entry.rgb[2]
    // Perceptually weighted RGB distance (redmean) for closer human color matching
    const dist =
      (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
    if (dist < bestDist) {
      bestDist = dist
      bestLabel = entry.label
    }
  }
  return bestLabel
}

export function resolveCarColorHex(raw?: string): string {
  const c = (raw || '').trim()
  if (!c) return '#e2e8f0'
  if (/^#[0-9a-f]{3,6}$/i.test(c)) return c
  const lower = c.toLowerCase()
  if (lower.includes('blanc') || lower.includes('white')) return '#ffffff'
  if (lower.includes('noir') || lower.includes('black')) return '#0f172a'
  if (lower.includes('argent') || lower.includes('silver')) return '#cbd5e1'
  if (lower.includes('gris fonc') || lower.includes('dark gr')) return '#334155'
  if (lower.includes('gris') || lower.includes('gray') || lower.includes('grey')) return '#64748b'
  if (lower.includes('bleu nuit') || lower.includes('navy')) return '#1e3a8a'
  if (lower.includes('bleu') || lower.includes('blue')) return '#2563eb'
  if (lower.includes('bordeaux')) return '#7f1d1d'
  if (lower.includes('rouge') || lower.includes('red')) return '#dc2626'
  if (lower.includes('vert') || lower.includes('green')) return '#16a34a'
  if (lower.includes('beige') || lower.includes('champagne') || lower.includes('sable')) return '#e7dcc8'
  if (lower.includes('marron') || lower.includes('brown')) return '#78350f'
  if (lower.includes('orange')) return '#ea580c'
  if (lower.includes('jaune') || lower.includes('yellow')) return '#eab308'
  if (lower.includes('violet') || lower.includes('purple')) return '#7c3aed'
  return '#6366f1'
}

export function normalizeCarColorToHex(raw?: string | null): string {
  const s = String(raw || '').trim()
  if (!s) return ''
  return resolveCarColorHex(s)
}

export function isLightHex(hex: string): boolean {
  let clean = hex.replace('#', '')
  if (clean.length === 3) clean = clean.split('').map(ch => ch + ch).join('')
  if (clean.length !== 6) return false
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62
}

export const LOCAL_CAR_BRANDS = [
  'peugeot', 'renault', 'dacia', 'volkswagen', 'vw', 'toyota', 'hyundai', 'kia',
  'citroen', 'fiat', 'mercedes', 'mercedes-benz', 'bmw', 'audi', 'ford', 'opel',
  'nissan', 'suzuki', 'seat', 'skoda', 'mg', 'chery', 'geely', 'byd', 'isuzu',
  'mitsubishi', 'chevrolet', 'mahindra', 'haval', 'jeep', 'land-rover', 'mazda',
  'honda', 'volvo', 'mini', 'porsche', 'alfa-romeo',
] as const

export const LOCAL_CAR_LOGOS: Record<string, string> = Object.fromEntries(
  LOCAL_CAR_BRANDS.map((b) => [b, `./car-logos/${b}.png`])
)

// Kept as alias for backward compatibility across views; points to local project library
export const DEFAULT_CLOUDINARY_LOGOS: Record<string, string> = LOCAL_CAR_LOGOS

export function normalizeBrandKey(brand?: string): string {
  return (brand || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
