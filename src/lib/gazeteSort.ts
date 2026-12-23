import type { TamSayiGazete } from './api'

export type GazeteCategory = 'ULUSAL' | 'CORUM' | 'YEREL'

export type GazeteFilter = 'ALL' | GazeteCategory

export interface CategorizedGazeteSection {
  category: GazeteCategory
  label: string
  subtitle: string
  items: TamSayiGazete[]
}

const CORUM_KEYS = new Set(['hakimiyet', 'corum hakimiyet', 'corum haber', 'kesin karar'])

const ULUSAL_PRIORITY: Record<string, number> = {
  oksijen: 1,
  agos: 2,
  sozcu: 3,
  cumhuriyet: 4,
  aksam: 5,
  posta: 6,
  birgun: 7,
  evrensel: 8,
  'milli gazete': 9,
}

const EXTRA_ULUSAL = new Set([
  'sok',
  'oksijen',
  'agos',
  'birgun',
  'evrensel',
  'cumhuriyet',
  'aksam',
  'posta',
  'milli gazete',
  'sozcu',
  'fanatik',
  'star',
  'turkiye',
  'yeni safak',
  'sabah',
  'hurriyet',
  'milliyet',
  'karar',
  'yeni asya',
  'yeni akit',
  'dogru haber',
  'dunya',
  'ekonomim',
  'nasil bir ekonomi',
  'turkgun',
  'korkusuz',
  'aydınlik',
  'aydinlik',
  'takvim',
  'yeni cag',
  'yenicag',
  'anayurt',
])

const YEREL_PREFIXES = ['sonsoz', 'baskent', 'oncu', 'yesil giresun', 'giresun ileri', 'yeni anamur']

const TR_MONTHS: Record<string, number> = {
  ocak: 1,
  subat: 2,
  mart: 3,
  nisan: 4,
  mayis: 5,
  haziran: 6,
  temmuz: 7,
  agustos: 8,
  eylul: 9,
  ekim: 10,
  kasim: 11,
  aralik: 12,
}

export function normalizeGazeteKey(raw: string): string {
  return raw
    .replace(/\s+gazetesi?$/i, '')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'g')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'u')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'c')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function parseTurkishDateKey(dateStr?: string | null, id?: string | null): number {
  const trNow = new Date(Date.now() + 3 * 3600 * 1000)
  const trTom = new Date(trNow.getTime() + 86400 * 1000)
  const todayKey = trNow.getUTCFullYear() * 10000 + (trNow.getUTCMonth() + 1) * 100 + trNow.getUTCDate()
  const maxKey = trTom.getUTCFullYear() * 10000 + (trTom.getUTCMonth() + 1) * 100 + trTom.getUTCDate()
  const clamp = (k: number) => (k > maxKey ? todayKey : k)

  if (id) {
    const idIso = id.match(/(\d{4})-(\d{2})-(\d{2})/)
    if (idIso) {
      return clamp(Number(idIso[1]) * 10000 + Number(idIso[2]) * 100 + Number(idIso[3]))
    }
  }
  const s = (dateStr || '').trim()
  if (!s) return 0

  const dmy = s.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/)
  if (dmy) {
    return clamp(Number(dmy[3]) * 10000 + Number(dmy[2]) * 100 + Number(dmy[1]))
  }

  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/)
  if (iso) {
    return clamp(Number(iso[1]) * 10000 + Number(iso[2]) * 100 + Number(iso[3]))
  }

  const norm = normalizeGazeteKey(s)
  const tr = norm.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/)
  if (tr && TR_MONTHS[tr[2]]) {
    return clamp(Number(tr[3]) * 10000 + TR_MONTHS[tr[2]] * 100 + Number(tr[1]))
  }
  return 0
}

export function classifyTamSayiGazete(item: TamSayiGazete, rawIndex: number, rawList: TamSayiGazete[]): GazeteCategory {
  const key = normalizeGazeteKey(item.name || item.title || '')
  if (CORUM_KEYS.has(key)) return 'CORUM'
  if (EXTRA_ULUSAL.has(key)) return 'ULUSAL'
  if (YEREL_PREFIXES.some((p) => key.startsWith(p))) return 'YEREL'

  const anayurtIdx = rawList.findIndex((x) => normalizeGazeteKey(x.name || '') === 'anayurt')
  if (anayurtIdx >= 0 && rawIndex <= anayurtIdx) {
    return 'ULUSAL'
  }
  return 'YEREL'
}

export function groupAndSortTamSayi(list: TamSayiGazete[]): CategorizedGazeteSection[] {
  const ulusal: Array<{ item: TamSayiGazete; dateKey: number; prio: number; rawIdx: number }> = []
  const corum: Array<{ item: TamSayiGazete; dateKey: number; rawIdx: number }> = []
  const yerel: Array<{ item: TamSayiGazete; dateKey: number; rawIdx: number }> = []

  list.forEach((item, rawIdx) => {
    const key = normalizeGazeteKey(item.name || item.title || '')
    const dateKey = parseTurkishDateKey(item.date, item.id)
    const cat = classifyTamSayiGazete(item, rawIdx, list)

    if (cat === 'CORUM') {
      corum.push({ item, dateKey, rawIdx })
    } else if (cat === 'ULUSAL') {
      const prio = ULUSAL_PRIORITY[key] ?? 100 + rawIdx
      ulusal.push({ item, dateKey, prio, rawIdx })
    } else {
      yerel.push({ item, dateKey, rawIdx })
    }
  })

  ulusal.sort((a, b) => {
    if (b.dateKey !== a.dateKey) return b.dateKey - a.dateKey
    if (a.prio !== b.prio) return a.prio - b.prio
    return a.rawIdx - b.rawIdx
  })

  corum.sort((a, b) => {
    if (b.dateKey !== a.dateKey) return b.dateKey - a.dateKey
    return a.rawIdx - b.rawIdx
  })

  yerel.sort((a, b) => {
    if (b.dateKey !== a.dateKey) return b.dateKey - a.dateKey
    return a.rawIdx - b.rawIdx
  })

  const sections: CategorizedGazeteSection[] = []
  if (ulusal.length > 0) {
    sections.push({
      category: 'ULUSAL',
      label: 'Ulusal Gazeteler',
      subtitle: 'En yeni sayılar üstte • Güncellik ve okunma önceliğine göre',
      items: ulusal.map((x) => x.item),
    })
  }
  if (corum.length > 0) {
    sections.push({
      category: 'CORUM',
      label: 'Çorum Gazeteleri',
      subtitle: 'Yerel baskı ve tam sayfa ekleri',
      items: corum.map((x) => x.item),
    })
  }
  if (yerel.length > 0) {
    sections.push({
      category: 'YEREL',
      label: 'Yerel Gazeteler',
      subtitle: 'Bölgesel basın arşivinden en güncel sayılar',
      items: yerel.map((x) => x.item),
    })
  }
  return sections
}
