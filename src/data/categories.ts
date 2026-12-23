import type { Category } from '../types'

/**
 * ZEN Haber Merkezi — 7 ana kategori:
 *   mor / camgöbeği → Yapay Zeka & Teknoloji
 *   zümrüt          → Bilim
 *   kırmızı / amber → Sinema & Yabancı Dizi
 *   altın / pembe   → Edebiyat & Kültür Sanat
 */
export const categories: Category[] = [
  {
    slug: 'yapay-zeka',
    name: 'Yapay Zeka',
    nameEn: 'AI',
    mark: 'cpu',
    color: '#8b5cf6',
    gradient: ['#8b5cf6', '#3b0764'],
    order: 1,
  },
  {
    slug: 'teknoloji',
    name: 'Teknoloji',
    nameEn: 'Tech',
    mark: 'gear',
    color: '#06b6d4',
    gradient: ['#06b6d4', '#164e63'],
    order: 2,
  },
  {
    slug: 'bilim',
    name: 'Bilim',
    nameEn: 'Science',
    mark: 'atom',
    color: '#10b981',
    gradient: ['#10b981', '#064e3b'],
    order: 3,
  },
  {
    slug: 'sinema',
    name: 'Sinema',
    nameEn: 'Cinema',
    mark: 'film',
    color: '#f43f5e',
    gradient: ['#f43f5e', '#881337'],
    order: 4,
  },
  {
    slug: 'yabanci-dizi',
    name: 'Yabancı Dizi',
    nameEn: 'TV Series',
    mark: 'tv',
    color: '#f59e0b',
    gradient: ['#f59e0b', '#78350f'],
    order: 5,
  },
  {
    slug: 'edebiyat',
    name: 'Edebiyat',
    nameEn: 'Literature',
    mark: 'book',
    color: '#d97706',
    gradient: ['#d97706', '#713f12'],
    order: 6,
  },
  {
    slug: 'kultur-sanat',
    name: 'Kültür Sanat',
    nameEn: 'Culture & Arts',
    mark: 'rosette',
    color: '#ec4899',
    gradient: ['#ec4899', '#831843'],
    order: 7,
  },
]

export const categoryMap: Record<string, Category> = Object.fromEntries(
  categories.map((c) => [c.slug, c]),
)

export const CATEGORY_ALIASES: Record<string, string> = {
  ai: 'yapay-zeka',
  tech: 'teknoloji',
  science: 'bilim',
  dizi: 'yabanci-dizi',
  kultur: 'kultur-sanat',
  sanat: 'kultur-sanat',
  gundem: 'teknoloji',
}

export function resolveCategory(slug: string): string {
  return CATEGORY_ALIASES[slug] ?? slug
}

export function getCategory(slug: string): Category {
  const key = resolveCategory(slug)
  return (
    categoryMap[key] ?? {
      slug: key,
      name: key,
      nameEn: key,
      mark: 'headlines',
      color: '#8b5cf6',
      gradient: ['#4c1d95', '#0f172a'],
      order: 99,
    }
  )
}
