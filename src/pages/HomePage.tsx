import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import type { NewsItem } from '../types'
import { categories, getCategory } from '../data/categories'
import { useAllNews, useFeed, useMostRead, audioUrlFor, selectForYou } from '../lib/api'
import { useStore } from '../lib/store'
import { useAudioQueue } from '../lib/audioQueue'
import { cleanForTts } from '../lib/ttsText'
import { interestScore, useInterests } from '../lib/interest'
import { NewsCard } from '../components/NewsCard'
import { Cover } from '../components/Cover'
import { StoryBar } from '../components/StoryBar'
import { PushBanner } from '../components/PushBanner'
import { BreakingTicker } from '../components/BreakingTicker'
import { Icon } from '../components/Icon'
import { shortRelative, type Lang } from '../lib/format'

const HERO_SLIDE_MS = 4500

function HeroCarousel({ items, lang }: { items: NewsItem[]; lang: Lang }) {
  const [active, setActive] = useState(0)
  const [prev, setPrev] = useState<number | null>(null)
  const [dir, setDir] = useState<1 | -1>(1)
  const [paused, setPaused] = useState(false)
  const clearTimerRef = useRef<number | null>(null)
  const count = items.length

  const safeActive = count > 0 ? active % count : 0
  const firstId = items[0]?.id

  useEffect(() => {
    setActive(0)
    setPrev(null)
  }, [firstId])

  const goTo = useCallback(
    (nextIdx: number, direction: 1 | -1 = 1) => {
      if (count <= 1) return
      const normalized = ((nextIdx % count) + count) % count
      setActive((curr) => {
        const currNorm = curr % count
        if (currNorm === normalized) return currNorm
        setPrev(currNorm)
        setDir(direction)
        if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current)
        clearTimerRef.current = window.setTimeout(() => setPrev(null), 580)
        return normalized
      })
    },
    [count],
  )

  useEffect(() => {
    return () => {
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (paused || count <= 1) return
    const id = window.setInterval(() => {
      setActive((curr) => {
        const currNorm = curr % count
        const nextNorm = (currNorm + 1) % count
        setPrev(currNorm)
        setDir(1)
        if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current)
        clearTimerRef.current = window.setTimeout(() => setPrev(null), 580)
        return nextNorm
      })
    }, HERO_SLIDE_MS)
    return () => window.clearInterval(id)
  }, [paused, count])

  if (count === 0) return null
  if (count === 1) return <NewsCard item={items[0]} variant="hero" lang={lang} />

  const currentItem = items[safeActive]
  const prevItem = prev !== null && prev < count && prev !== safeActive ? items[prev] : null

  return (
    <div
      className="group/carousel relative h-full overflow-hidden rounded-2xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative h-full overflow-hidden rounded-2xl">
        {prevItem && (
          <div
            key={`out-${prevItem.id}-${safeActive}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              animation: `${dir === 1 ? 'eh-hero-out-next' : 'eh-hero-out-prev'} 560ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
            }}
          >
            <NewsCard item={prevItem} variant="hero" lang={lang} />
          </div>
        )}

        <div
          key={`in-${currentItem.id}-${safeActive}`}
          className="relative z-20 h-full"
          style={
            prevItem
              ? {
                  animation: `${dir === 1 ? 'eh-hero-in-next' : 'eh-hero-in-prev'} 560ms cubic-bezier(0.22, 1, 0.36, 1) both`,
                }
              : undefined
          }
        >
          <NewsCard item={currentItem} variant="hero" lang={lang} />
        </div>
      </div>

      <button
        type="button"
        aria-label="Önceki manşet"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          goTo(safeActive - 1, -1)
        }}
        className="absolute top-1/2 left-3 z-30 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white/90 ring-1 ring-white/20 backdrop-blur-md opacity-0 transition-all duration-200 group-hover/carousel:opacity-100 hover:bg-primary hover:text-white"
      >
        <Icon name="ChevronLeft" size={18} />
      </button>
      <button
        type="button"
        aria-label="Sonraki manşet"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          goTo(safeActive + 1, 1)
        }}
        className="absolute top-1/2 right-3 z-30 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white/90 ring-1 ring-white/20 backdrop-blur-md opacity-0 transition-all duration-200 group-hover/carousel:opacity-100 hover:bg-primary hover:text-white"
      >
        <Icon name="ChevronRight" size={18} />
      </button>

      {/* Alt şerit ilerleme çubukları */}
      <div className="absolute right-5 bottom-4 left-5 z-30 flex items-center gap-2">
        {items.map((n, i) => {
          const isCurr = i === safeActive
          return (
            <button
              key={n.id}
              type="button"
              aria-label={`Manşet ${i + 1}: ${n.title}`}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                goTo(i, i >= safeActive ? 1 : -1)
              }}
              className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/25 transition hover:bg-white/45"
            >
              {isCurr && (
                <span
                  key={`prog-${n.id}-${safeActive}`}
                  className="absolute inset-0 origin-left rounded-full bg-[#e06d44]"
                  style={{
                    animation: `eh-hero-dot-fill ${HERO_SLIDE_MS}ms linear forwards`,
                    animationPlayState: paused ? 'paused' : 'running',
                  }}
                />
              )}
              {i < safeActive && <span className="absolute inset-0 rounded-full bg-white/75" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const MODES = ['latest', 'featured', 'following', 'foryou'] as const
const PAGE_SIZE = 18

const MODE_KEYS: Record<(typeof MODES)[number], string> = {
  latest: 'feed.modeLatest',
  featured: 'feed.modeFeatured',
  following: 'feed.modeFollowing',
  foryou: 'feed.modeForYou',
}

export function HomePage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'tr'
  const { data, isLoading } = useAllNews()
  const { feedMode, setFeedMode, setViewMode, followed, likes, hideRead, readMarks, setHideRead, signedIn } =
    useStore()
  const { startQueue } = useAudioQueue()
  const { data: interests = [] } = useInterests(signedIn)
  const [activeCat, setActiveCat] = useState<string>('all')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [seenIds, setSeenIds] = useState<Set<string> | null>(null)

  useEffect(() => {
    setViewMode('vitrin')
  }, [setViewMode])

  useEffect(() => {
    if (data?.length && !seenIds) {
      setSeenIds(new Set(data.map((n) => n.id)))
    }
  }, [data, seenIds])

  const newNewsCount = useMemo(() => {
    if (!data?.length || !seenIds) return 0
    return data.filter((n) => !seenIds.has(n.id)).length
  }, [data, seenIds])

  const list = useMemo(() => {
    if (!data) return []
    if (feedMode === 'foryou') {
      const sorted = selectForYou(data, likes)
      const scored = sorted.map((n) => ({
        n,
        score: interestScore(n, interests),
      }))
      scored.sort((a, b) => b.score - a.score)
      const result = scored.map((x) => x.n)
      return hideRead ? result.filter((n) => !readMarks.includes(n.id)) : result
    }
    return null
  }, [data, feedMode, likes, hideRead, readMarks, interests])

  const { items } = useFeed({
    mode: feedMode,
    followed,
    hideRead,
    readMarks,
  })
  const mostRead = useMostRead()

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const item of data ?? []) {
      counts[item.category] = (counts[item.category] || 0) + 1
    }
    return counts
  }, [data])

  const feed = list ?? items
  const heroItems = feed.slice(0, 5)
  const heroIds = new Set(heroItems.map((n) => n.id))
  const briefItems = feed.slice(5, 9)
  const briefIds = new Set(briefItems.map((n) => n.id))

  const restAll = feed.filter((n) => !heroIds.has(n.id) && !briefIds.has(n.id))
  const filteredRest =
    activeCat === 'all' ? restAll : restAll.filter((n) => n.category === activeCat)

  const visible = filteredRest.slice(0, limit)
  const remaining = filteredRest.length - visible.length

  const modeLabel = (m: (typeof MODES)[number]) => t(MODE_KEYS[m])

  return (
    <div className="mx-auto max-w-[1440px] px-3 pt-5 pb-16 sm:px-5">
      {isLoading && !data ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="skeleton h-[440px] rounded-2xl lg:col-span-8" />
          <div className="skeleton h-[440px] rounded-2xl lg:col-span-4" />
        </div>
      ) : feed.length === 0 ? (
        <div className="py-24 text-center">
          <p className="font-editorial text-xl font-bold text-fg">{t('feed.empty')}</p>
          <p className="mt-2 text-sm text-muted">{t('feed.emptyDesc')}</p>
          <Link
            to="/kategoriler"
            className="mt-5 inline-block rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-fg"
          >
            {t('feed.emptyCta')}
          </Link>
        </div>
      ) : (
        <>
          {/* BÖLÜM 1 — Son Dakika Şeridi + Tam Genişlik Dergi Manşet Bento */}
          <BreakingTicker
            items={data ?? []}
            lang={lang}
            newCount={newNewsCount}
            onRefresh={() => {
              if (data?.length) setSeenIds(new Set(data.map((n) => n.id)))
            }}
          />
          <section className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <HeroCarousel items={heroItems} lang={lang} />
            </div>

            {/* Sağ Editoryal Sütun: Günün Seçkisi */}
            <aside className="flex flex-col rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:col-span-4">
              <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-4 w-1 rounded-full bg-primary" />
                  <h2 className="font-editorial text-base font-bold tracking-tight text-fg">
                    Günün Seçkisi
                  </h2>
                </div>
                <Link
                  to="/feed"
                  className="text-[0.72rem] font-semibold text-primary transition hover:underline"
                >
                  Canlı Akış →
                </Link>
              </div>

              <div className="flex flex-1 flex-col divide-y divide-line-soft">
                {briefItems.map((n, idx) => {
                  const cat = getCategory(n.category)
                  return (
                    <Link
                      key={n.id}
                      to={`/haber/${n.slug}`}
                      className="group flex items-start gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <span className="font-editorial tnum w-5 shrink-0 pt-0.5 text-right text-lg leading-none font-bold text-primary/70">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span
                          className="text-[0.65rem] font-bold tracking-wider uppercase"
                          style={{ color: cat.color }}
                        >
                          {cat.name}
                        </span>
                        <h3 className="font-editorial mt-0.5 line-clamp-2x text-[0.9rem] leading-snug font-bold text-fg transition-colors group-hover:text-primary">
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
                  )
                })}
              </div>
            </aside>
          </section>

          {/* BÖLÜM 2 — Kontrol Şeridi + Hikâyeler */}
          <section className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2.5 sm:px-4">
            <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setFeedMode(m)
                    setLimit(PAGE_SIZE)
                  }}
                  className={clsx(
                    'rounded-full px-3 py-1 text-[0.76rem] font-semibold whitespace-nowrap transition',
                    feedMode === m ? 'bg-fg text-bg shadow-sm' : 'text-muted hover:text-fg',
                  )}
                >
                  {modeLabel(m)}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setHideRead(!hideRead)}
              className={clsx(
                'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.74rem] font-medium transition',
                hideRead
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-line text-muted hover:text-fg',
              )}
            >
              <Icon name="Check" size={13} />
              {t('feed.hideRead')}
            </button>

            <button
              type="button"
              disabled={feed.length === 0}
              onClick={() => {
                const withAudio = feed.filter((n) => n.hasAudio)
                const withoutAudio = feed.filter((n) => !n.hasAudio)
                const playlist = [...withAudio, ...withoutAudio].slice(0, 10)
                const tracks = playlist.map((n) => ({
                  id: n.id,
                  title: n.title,
                  subtitle: n.source.name,
                  href: `/haber/${n.slug}`,
                  audioUrl: audioUrlFor(n) || undefined,
                  ttsText: cleanForTts(
                    `${n.title}. ${(n.fullText && n.body?.length ? n.body : [n.excerpt]).join(' ')}`,
                  ),
                }))
                startQueue(tracks, 0)
              }}
              className="flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-[0.75rem] font-semibold text-primary-fg shadow-sm transition hover:opacity-90 disabled:opacity-40"
            >
              <Icon name="Headphones" size={14} />
              Günün Bülteni (10)
            </button>

            <span className="ml-auto hidden items-center gap-1.5 text-[0.74rem] font-medium text-faint sm:flex">
              <Icon name="TrendingUp" size={14} className="text-primary" />
              {feed.length} güncel içerik
            </span>
          </section>

          <StoryBar items={data ?? []} />
          <PushBanner />

          {/* BÖLÜM 3 — 3'lü Bayi & Sesli Bülten & Köşe Vitrini */}
          <section className="mt-6 grid gap-3.5 md:grid-cols-3">
            <Link
              to="/gazete"
              className="group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/14 via-surface to-surface p-4 transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-fg shadow-sm">
                <Icon name="Newspaper" size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.65rem] font-bold tracking-wider text-primary uppercase">
                  Tam Sayı Bayi & Arşiv
                </span>
                <span className="font-editorial mt-0.5 block text-base font-bold text-fg">
                  eGazete & Dergiler
                </span>
                <span className="block truncate text-[0.74rem] text-muted">
                  68 tam sayı gazete, 27 dergi ve 81 il manşeti
                </span>
              </span>
              <Icon
                name="ArrowRight"
                size={16}
                className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
              />
            </Link>

            <Link
              to="/podcast"
              className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent/15 text-accent">
                <Icon name="Mic" size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.65rem] font-bold tracking-wider text-accent uppercase">
                  Ahenk Cep Sesli Bülten
                </span>
                <span className="font-editorial mt-0.5 block text-base font-bold text-fg">
                  ZENPOD Günlük Özet
                </span>
                <span className="block truncate text-[0.74rem] text-muted">
                  Yapay zeka, bilim ve kültür gündemi tek yayında
                </span>
              </span>
              <Icon
                name="ArrowRight"
                size={16}
                className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
              />
            </Link>

            <Link
              to="/kose"
              className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-fg">
                <Icon name="Feather" size={21} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.65rem] font-bold tracking-wider text-faint uppercase">
                  Derinlemesine İnceleme
                </span>
                <span className="font-editorial mt-0.5 block text-base font-bold text-fg">
                  Köşe Yazıları
                </span>
                <span className="block truncate text-[0.74rem] text-muted">
                  Yazarlar, eleştiriler ve kültür-teknoloji yorumları
                </span>
              </span>
              <Icon
                name="ArrowRight"
                size={16}
                className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </section>

          {/* BÖLÜM 4 — Dergi Akışı + Sağ Sabit Editoryal Sütun */}
          <section className="mt-9 grid gap-8 lg:grid-cols-[1fr_320px]">
            <main className="min-w-0">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-6 w-1.5 rounded-full bg-primary" />
                  <h2 className="font-editorial text-2xl font-bold text-fg">
                    Son Gelişmeler
                  </h2>
                </div>

                {/* Yerinde Hızlı Kategori Süzgeci */}
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCat('all')
                      setLimit(PAGE_SIZE)
                    }}
                    className={clsx(
                      'shrink-0 rounded-full px-3 py-1 text-[0.74rem] font-semibold transition',
                      activeCat === 'all'
                        ? 'bg-primary text-primary-fg'
                        : 'bg-surface border border-line text-muted hover:text-fg',
                    )}
                  >
                    Tümü
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => {
                        setActiveCat(c.slug)
                        setLimit(PAGE_SIZE)
                      }}
                      className={clsx(
                        'shrink-0 rounded-full px-3 py-1 text-[0.74rem] font-semibold transition',
                        activeCat === c.slug
                          ? 'bg-fg text-bg'
                          : 'bg-surface border border-line text-muted hover:text-fg',
                      )}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dergi Ritmi: her 6 kartta bir geniş yatay spotlight + 2 sütun editoryal ızgara */}
              <div className="grid gap-5 sm:grid-cols-2">
                {visible.map((n, idx) =>
                  idx > 0 && idx % 6 === 0 ? (
                    <div key={n.id} className="sm:col-span-2">
                      <NewsCard item={n} variant="spotlight" lang={lang} />
                    </div>
                  ) : (
                    <NewsCard key={n.id} item={n} variant="standard" lang={lang} />
                  ),
                )}
              </div>

              {remaining > 0 && (
                <div className="mt-8 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLimit((v) => v + PAGE_SIZE)}
                    className="rounded-full border border-line bg-surface px-7 py-2.5 text-sm font-semibold text-fg transition hover:border-primary/50 hover:bg-surface-2"
                  >
                    Daha fazla haber yükle
                  </button>
                  <span className="text-[0.72rem] text-faint">
                    {remaining} içerik daha seni bekliyor
                  </span>
                </div>
              )}
            </main>

            {/* Sağ Editoryal Ray */}
            <aside className="space-y-6">
              <div className="sticky top-28 space-y-6">
                {/* En Çok Okunanlar */}
                <section className="rounded-2xl border border-line bg-surface p-5">
                  <div className="mb-3 flex items-center gap-2 border-b border-line pb-2.5">
                    <Icon name="Flame" size={17} className="text-primary" />
                    <h3 className="font-editorial text-base font-bold text-fg">
                      En Çok Okunanlar
                    </h3>
                  </div>
                  <div className="divide-y divide-line-soft">
                    {mostRead.slice(0, 6).map((n, i) => (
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
                            {getCategory(n.category).name} · {shortRelative(n.publishedAt, lang)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>

                {/* Kategori Dizini */}
                <section className="rounded-2xl border border-line bg-surface p-5">
                  <h3 className="font-editorial mb-3 border-b border-line pb-2.5 text-base font-bold text-fg">
                    Bölümler
                  </h3>
                  <div className="space-y-1.5">
                    {categories.map((c) => (
                      <Link
                        key={c.slug}
                        to={`/kategori/${c.slug}`}
                        className="group flex items-center justify-between rounded-xl px-2.5 py-2 text-[0.82rem] transition hover:bg-surface-2"
                      >
                        <span className="flex items-center gap-2.5 font-medium text-fg group-hover:text-primary">
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: c.color }}
                          />
                          {c.name}
                        </span>
                        <span className="tnum rounded-full bg-surface-2 px-2 py-0.5 text-[0.7rem] font-semibold text-muted">
                          {categoryCounts[c.slug] || 0}
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              </div>
            </aside>
          </section>
        </>
      )}
    </div>
  )
}
