import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { useAllNews, useFeed, useProvinces, useAllTags } from '../lib/api'
import { useStore } from '../lib/store'
import { categories, getCategory } from '../data/categories'
import { NewsCard } from '../components/NewsCard'
import { CategoryMark } from '../components/CategoryMark'
import { Icon } from '../components/Icon'
import { groupByDay } from '../lib/format'

function PageHeader({
  title,
  subtitle,
  mark,
  color,
  children,
}: {
  title: string
  subtitle?: string
  mark?: import('../types').MarkName
  color?: string
  children?: React.ReactNode
}) {
  return (
    <header className="mb-6 border-b border-line pb-5">
      <div className="flex items-start gap-3.5">
        {mark && (
          <span
            className="grid size-12 shrink-0 place-items-center rounded-2xl"
            style={{
              background: `color-mix(in srgb, ${color ?? '#64748b'} 14%, transparent)`,
              color: color ?? '#64748b',
            }}
          >
            <CategoryMark mark={mark} color="currentColor" size={22} strokeWidth={1.7} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-3xl">{title}</h1>
          {subtitle && <p className="tnum mt-1 text-[0.8125rem] text-muted">{subtitle}</p>}
        </div>
      </div>
      {children}
    </header>
  )
}

function Feed({ items, lang }: { items: import('../types').NewsItem[]; lang: 'tr' | 'en' }) {
  const { t } = useTranslation()
  const grouped = groupByDay(items, (n) => n.publishedAt, lang)
  if (items.length === 0) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-muted">{t('feed.empty')}</p>
      </div>
    )
  }
  return (
    <div>
      {grouped.map(([day, list]) => (
        <div key={day}>
          <h2 className="sticky top-14 z-20 -mx-3 bg-bg/90 px-3 py-2.5 text-[0.6875rem] font-bold tracking-[0.12em] text-faint uppercase backdrop-blur sm:-mx-4 sm:px-4">
            {day}
          </h2>
          <div className="space-y-1 pb-4">
            {list.map((n) => (
              <NewsCard key={n.id} item={n} variant="row" lang={lang} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

import { Cover } from '../components/Cover'
import { shortRelative } from '../lib/format'

function CategoryFeedCard({ item, lang }: { item: import('../types').NewsItem; lang: 'tr' | 'en' }) {
  const { likes, bookmarks, toggleLike, toggleBookmark } = useStore()
  const liked = likes.includes(item.id)
  const saved = bookmarks.includes(item.id)
  return (
    <Link
      to={`/haber/${item.slug}`}
      className="gold-beam-card group block overflow-hidden rounded-2xl border border-line bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md"
    >
      <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-surface-2">
        <Cover
          id={item.id}
          category={item.category}
          image={item.source.image}
          className="absolute inset-0 size-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      </div>
      <h3 className="mt-3 line-clamp-3x text-[0.95rem] leading-snug font-semibold text-fg transition-colors group-hover:text-primary">
        {item.title}
      </h3>
      <p className="mt-1.5 line-clamp-2x text-[0.8rem] leading-relaxed text-muted">
        {item.excerpt}
      </p>
      <div className="mt-3 flex items-center justify-between gap-2 text-[0.72rem] text-faint">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Beğen"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleLike(item.id) }}
            className={clsx('flex items-center gap-1 rounded-full px-2 py-1 transition hover:bg-surface-3', liked ? 'text-accent' : 'text-muted')}
          >
            <Icon name="Heart" size={14} fill={liked ? 'currentColor' : 'none'} />
            <span className="tnum">{item.likes + (liked ? 1 : 0)}</span>
          </button>
          <button
            type="button"
            aria-label="Kaydet"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleBookmark(item.id) }}
            className={clsx('grid size-7 place-items-center rounded-full transition hover:bg-surface-3', saved ? 'text-primary' : 'text-muted')}
          >
            <Icon name="Bookmark" size={14} fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>
        <span className="tnum">{item.source.name} · {shortRelative(item.publishedAt, lang)}</span>
      </div>
    </Link>
  )
}

export function CategoryPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'tr'
  const cat = getCategory(slug ?? '')
  const { items } = useFeed({ category: slug })
  const { followed, toggleFollow, viewMode, setViewMode } = useStore()
  const on = followed.includes(cat.slug)
  const [limit, setLimit] = useState(18)

  useEffect(() => {
    document.title = `${cat.name} — ZEN Haber Merkezi`
    setLimit(18)
  }, [cat.name])

  const hero = items[0]
  const pickItems = items.slice(1, 5)
  const rest = items.slice(5)
  const visibleRest = rest.slice(0, limit)
  const mostRead = useMemo(
    () => [...items].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 6),
    [items],
  )

  return (
    <div className={clsx('mx-auto px-3 pt-5 pb-16 sm:px-5', viewMode === 'vitrin' ? 'max-w-[1440px]' : 'max-w-[820px]')}>
      <PageHeader
        title={cat.name}
        subtitle={`${items.length} haber`}
        mark={cat.mark}
        color={cat.color}
      >
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleFollow(cat.slug)}
            className={clsx(
              'flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[0.8125rem] font-medium transition',
              on ? 'border-primary/50 bg-primary/10 text-primary' : 'border-line text-muted hover:text-fg',
            )}
          >
            <Icon name={on ? 'Check' : 'Plus'} size={14} />
            {on ? t('feed.modeFollowing') : t('feed.emptyCta')}
          </button>

          <div className="ml-auto flex items-center gap-1 rounded-full border border-line bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('vitrin')}
              className={clsx(
                'flex items-center gap-1 rounded-full px-3 py-1 text-[0.74rem] font-semibold transition',
                viewMode === 'vitrin' ? 'bg-primary text-primary-fg shadow-sm' : 'text-muted hover:text-fg',
              )}
            >
              <Icon name="Sparkles" size={12} />
              Vitrin
            </button>
            <button
              type="button"
              onClick={() => setViewMode('akis')}
              className={clsx(
                'flex items-center gap-1 rounded-full px-3 py-1 text-[0.74rem] font-semibold transition',
                viewMode === 'akis' ? 'bg-primary text-primary-fg shadow-sm' : 'text-muted hover:text-fg',
              )}
            >
              <Icon name="ListFilter" size={12} />
              Akış
            </button>
          </div>
        </div>
      </PageHeader>

      {items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-sm text-muted">{t('feed.empty')}</p>
        </div>
      ) : viewMode === 'akis' ? (
        <div className="space-y-4">
          {items.slice(0, limit + 6).map((n) => (
            <CategoryFeedCard key={n.id} item={n} lang={lang} />
          ))}
          {items.length > limit + 6 && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => setLimit((v) => v + 18)}
                className="rounded-full border border-line bg-surface px-7 py-2.5 text-sm font-semibold text-fg transition hover:border-primary/50 hover:bg-surface-2"
              >
                Daha fazla göster
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {hero && (
            <section className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <NewsCard item={hero} variant="hero" lang={lang} />
              </div>
              <aside className="flex flex-col rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:col-span-4">
                <div className="mb-3 flex items-center gap-2 border-b border-line pb-3">
                  <span className="h-4 w-1 rounded-full" style={{ backgroundColor: cat.color }} />
                  <h2 className="font-editorial text-base font-bold text-fg">
                    {cat.name} Seçkisi
                  </h2>
                </div>
                <div className="flex flex-1 flex-col divide-y divide-line-soft">
                  {pickItems.map((n, idx) => (
                    <Link
                      key={n.id}
                      to={`/haber/${n.slug}`}
                      className="group flex items-start gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <span className="font-editorial tnum w-5 shrink-0 pt-0.5 text-right text-lg leading-none font-bold text-primary/70">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-editorial line-clamp-2x text-[0.9rem] leading-snug font-bold text-fg transition-colors group-hover:text-primary">
                          {n.title}
                        </h3>
                        <span className="mt-1 block text-[0.68rem] text-faint">
                          {n.source.name} · {shortRelative(n.publishedAt, lang)}
                        </span>
                      </div>
                      <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                        <Cover
                          id={n.id}
                          category={n.category}
                          image={n.source.image}
                          className="size-full transition-transform duration-300 group-hover:scale-105"
                          showIcon={false}
                        />
                      </div>
                    </Link>
                  ))}
                </div>
              </aside>
            </section>
          )}

          {visibleRest.length > 0 && (
            <section className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
              <div className="min-w-0">
                <div className="grid gap-5 sm:grid-cols-2">
                  {visibleRest.map((n, idx) =>
                    idx > 0 && idx % 6 === 0 ? (
                      <div key={n.id} className="sm:col-span-2">
                        <NewsCard item={n} variant="spotlight" lang={lang} />
                      </div>
                    ) : (
                      <NewsCard key={n.id} item={n} variant="standard" lang={lang} />
                    ),
                  )}
                </div>
                {rest.length > visibleRest.length && (
                  <div className="mt-8 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setLimit((v) => v + 18)}
                      className="rounded-full border border-line bg-surface px-7 py-2.5 text-sm font-semibold text-fg transition hover:border-primary/50 hover:bg-surface-2"
                    >
                      Daha fazla haber yükle
                    </button>
                  </div>
                )}
              </div>

              <aside className="space-y-6">
                <div className="sticky top-28 space-y-6">
                  <section className="rounded-2xl border border-line bg-surface p-5">
                    <div className="mb-3 flex items-center gap-2 border-b border-line pb-2.5">
                      <Icon name="Flame" size={17} className="text-primary" />
                      <h3 className="font-editorial text-base font-bold text-fg">
                        En Çok Okunanlar
                      </h3>
                    </div>
                    <div className="divide-y divide-line-soft">
                      {mostRead.map((n, i) => (
                        <Link
                          key={n.id}
                          to={`/haber/${n.slug}`}
                          className="group flex items-start gap-3 py-3 first:pt-1 last:pb-0"
                        >
                          <span className="font-editorial tnum w-5 shrink-0 text-right text-xl leading-none font-bold text-primary/65 group-hover:text-primary">
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <h4 className="line-clamp-2x text-[0.83rem] leading-snug font-semibold text-fg transition-colors group-hover:text-primary">
                              {n.title}
                            </h4>
                            <span className="mt-1 block text-[0.68rem] text-faint">
                              {n.source.name} · {shortRelative(n.publishedAt, lang)}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-line bg-surface p-5">
                    <h3 className="font-editorial mb-3 border-b border-line pb-2.5 text-base font-bold text-fg">
                      Diğer Bölümler
                    </h3>
                    <div className="space-y-1">
                      {categories
                        .filter((c) => c.slug !== cat.slug)
                        .map((c) => (
                          <Link
                            key={c.slug}
                            to={`/kategori/${c.slug}`}
                            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[0.82rem] font-medium text-fg transition hover:bg-surface-2 hover:text-primary"
                          >
                            <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
                            {c.name}
                          </Link>
                        ))}
                    </div>
                  </section>
                </div>
              </aside>
            </section>
          )}
        </>
      )}
    </div>
  )
}

export function TagPage() {
  const { tag } = useParams()
  const { i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'tr'
  const decoded = decodeURIComponent(tag ?? '')
  const { items } = useFeed({ tag: decoded })
  return (
    <div className="mx-auto max-w-[1000px] px-3 pb-16 sm:px-4">
      <PageHeader title={`#${decoded}`} subtitle={`${items.length} haber`} />
      <Feed items={items} lang={lang} />
    </div>
  )
}

const DATE_RANGES = [
  { key: '', label: 'Tüm zamanlar', hours: 0 },
  { key: '24h', label: 'Son 24 saat', hours: 24 },
  { key: '3d', label: 'Son 3 gün', hours: 24 * 3 },
  { key: '1w', label: 'Son hafta', hours: 24 * 7 },
  { key: '1m', label: 'Son ay', hours: 24 * 30 },
] as const

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'tr'
  const q = params.get('q') ?? ''
  const cat = params.get('kategori') ?? ''
  const range = params.get('zaman') ?? ''
  const sort = (params.get('sirala') ?? 'relevance') as 'relevance' | 'newest' | 'mostRead'
  const [input, setInput] = useState(q)
  const tags = useAllTags()

  const dateFrom = useMemo(() => {
    const found = DATE_RANGES.find((r) => r.key === range)
    if (!found || !found.hours) return undefined
    return new Date(Date.now() - found.hours * 3600_000).toISOString()
  }, [range])

  const { items } = useFeed({ query: q, filterCategory: cat || undefined, dateFrom, sort })

  useEffect(() => setInput(q), [q])

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  return (
    <div className="mx-auto max-w-[1000px] px-3 pb-16 sm:px-4">
      <PageHeader
        title={t('common.search')}
        subtitle={q ? `“${q}” için ${items.length} sonuç` : 'Konu, kurum veya etiket ara'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setParam('q', input.trim())
          }}
          className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5"
        >
          <Icon name="Search" size={17} className="text-faint" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('common.searchPlaceholder')}
            className="flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-faint"
          />
          {input && (
            <button type="button" onClick={() => { setInput(''); setParam('q', '') }}>
              <Icon name="X" size={15} className="text-faint hover:text-fg" />
            </button>
          )}
        </form>

        {/* Filtreler: kategori, tarih, sıralama */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[0.6875rem] font-semibold tracking-wide text-faint uppercase">
            Kategori
          </span>
          <button
            type="button"
            onClick={() => setParam('kategori', '')}
            className={clsx(
              'rounded-full border px-2.5 py-1 text-[0.6875rem] transition',
              !cat ? 'border-primary/50 bg-primary/10 text-primary' : 'border-line text-muted hover:text-fg',
            )}
          >
            Tümü
          </button>
          {categories.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => setParam('kategori', c.slug)}
              className={clsx(
                'flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.6875rem] transition',
                cat === c.slug
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-line text-muted hover:text-fg',
              )}
            >
              <CategoryMark mark={c.mark} color="currentColor" size={10} strokeWidth={2} />
              {c.name}
            </button>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[0.6875rem] font-semibold tracking-wide text-faint uppercase">
            Tarih
          </span>
          {DATE_RANGES.map((r) => (
            <button
              key={r.key || 'all'}
              type="button"
              onClick={() => setParam('zaman', r.key)}
              className={clsx(
                'rounded-full border px-2.5 py-1 text-[0.6875rem] transition',
                range === r.key
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-line text-muted hover:text-fg',
              )}
            >
              {r.label}
            </button>
          ))}
          <span className="mx-1 h-3 w-px bg-line" />
          <span className="mr-1 text-[0.6875rem] font-semibold tracking-wide text-faint uppercase">
            Sırala
          </span>
          {(
            [
              { key: 'relevance', label: 'Alakalı' },
              { key: 'newest', label: 'En yeni' },
              { key: 'mostRead', label: 'En çok okunan' },
            ] as const
          ).map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setParam('sirala', s.key)}
              className={clsx(
                'rounded-full border px-2.5 py-1 text-[0.6875rem] transition',
                sort === s.key
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-line text-muted hover:text-fg',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        {!q && tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {tags.slice(0, 18).map(([tag, count]) => (
              <Link
                key={tag}
                to={`/etiket/${encodeURIComponent(tag)}`}
                className="rounded-full border border-line px-3 py-1.5 text-[0.75rem] text-muted transition hover:bg-surface-2 hover:text-fg"
              >
                #{tag} <span className="text-faint">({count})</span>
              </Link>
            ))}
          </div>
        )}
      </PageHeader>
      <Feed items={items} lang={lang} />
    </div>
  )
}

export function ProvincePage() {
  const { province } = useParams()
  const { i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'tr'
  const { items } = useFeed({ province: decodeURIComponent(province ?? '') })
  return (
    <div className="mx-auto max-w-[1000px] px-3 pb-16 sm:px-4">
      <PageHeader
        title={decodeURIComponent(province ?? '')}
        subtitle={`${items.length} haber`}
        mark="locator"
        color="#dc2626"
      />
      <Feed items={items} lang={lang} />
    </div>
  )
}

export function SavedPage({ kind }: { kind: 'bookmarks' | 'likes' }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'tr'
  const { bookmarks, likes } = useStore()
  const { data } = useAllNews()
  const ids = kind === 'bookmarks' ? bookmarks : likes

  const items = useMemo(
    () => (data ?? []).filter((n) => ids.includes(n.id)),
    [data, ids],
  )

  return (
    <div className="mx-auto max-w-[1000px] px-3 pb-16 sm:px-4">
      <PageHeader
        title={kind === 'bookmarks' ? t('nav.bookmarks') : t('nav.likes')}
        subtitle={`${items.length} haber`}
      />
      <Feed items={items} lang={lang} />
    </div>
  )
}

export function CategoriesPage() {
  const { t } = useTranslation()
  const { data } = useAllNews()
  const provinces = useProvinces()
  const { followed, toggleFollow } = useStore()

  return (
    <div className="mx-auto max-w-[1000px] px-3 pb-16 sm:px-4">
      <PageHeader title={t('nav.categories')} subtitle={t('settings.categoriesDesc')} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => {
          const count = (data ?? []).filter((n) => n.category === c.slug).length
          const on = followed.includes(c.slug)
          return (
            <div
              key={c.slug}
              className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-4 transition hover:border-line"
            >
              <Link
                to={`/kategori/${c.slug}`}
                className="grid size-11 shrink-0 place-items-center rounded-xl"
                style={{
                  background: `color-mix(in srgb, ${c.color} 14%, transparent)`,
                  color: c.color,
                }}
              >
                <CategoryMark mark={c.mark} color="currentColor" size={21} strokeWidth={1.7} />
              </Link>
              <Link to={`/kategori/${c.slug}`} className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-fg">{c.name}</span>
                <span className="tnum block text-[0.6875rem] text-faint">{count} haber</span>
              </Link>
              <button
                type="button"
                onClick={() => toggleFollow(c.slug)}
                aria-label="Takip et"
                className={clsx(
                  'grid size-8 shrink-0 place-items-center rounded-full border transition',
                  on ? 'border-primary/50 bg-primary/10 text-primary' : 'border-line text-faint hover:text-fg',
                )}
              >
                <Icon name={on ? 'Check' : 'Plus'} size={15} />
              </button>
            </div>
          )
        })}
      </div>

      {provinces.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-fg">
            <Icon name="MapPin" size={17} className="text-muted" />
            İl bazında
          </h2>
          <div className="flex flex-wrap gap-2">
            {provinces.map(([p, count]) => (
              <Link
                key={p}
                to={`/il/${encodeURIComponent(p)}`}
                className="rounded-full border border-line px-3.5 py-1.5 text-[0.8125rem] text-muted transition hover:bg-surface-2 hover:text-fg"
              >
                {p} <span className="text-faint">({count})</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
