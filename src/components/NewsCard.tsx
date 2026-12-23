import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Heart, Share2 } from 'lucide-react'
import clsx from 'clsx'
import type { NewsItem } from '../types'
import { getCategory } from '../data/categories'
import { formatCount, readMinutes, shortRelative, type Lang } from '../lib/format'
import { useStore } from '../lib/store'
import { setLike as setLikeRemote, setBookmark as setBookmarkRemote } from '../lib/api'
import { playLike, playSave } from '../lib/sound'
import { bus, EVENTS } from '../lib/bus'
import { Cover } from './Cover'
import { CategoryMark } from './CategoryMark'
import { shareUrl } from '../lib/share'

/** Giriş yoksa giriş penceresini açar ve false döner. */
function signedInGuard(): boolean {
  const raw = localStorage.getItem('eh.supabase.auth')
  if (!(raw && raw.length > 40)) {
    bus.emit(EVENTS.openLogin)
    return false
  }
  return true
}

export function CategoryBadge({
  slug,
  className,
  size = 'md',
  overlay = false,
}: {
  slug: string
  className?: string
  size?: 'sm' | 'md'
  overlay?: boolean
}) {
  const cat = getCategory(slug)
  return (
    <span
      className={clsx(
        'inline-flex w-fit items-center self-start rounded-full font-semibold whitespace-nowrap',
        size === 'sm' ? 'gap-1 px-2 py-[3px] text-[0.625rem]' : 'gap-1.5 px-2.5 py-1 text-[0.6875rem]',
        overlay
          ? 'bg-black/55 text-white backdrop-blur-md ring-1 ring-white/15'
          : 'text-white',
        className,
      )}
      style={overlay ? undefined : { background: cat.color }}
    >
      <CategoryMark mark={cat.mark} color="currentColor" size={size === 'sm' ? 10 : 12} strokeWidth={2} />
      {cat.name}
    </span>
  )
}

function Meta({ item, lang, className }: { item: NewsItem; lang: Lang; className?: string }) {
  return (
    <div className={clsx('tnum flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-faint', className)}>
      <span>{shortRelative(item.publishedAt, lang)}</span>
      {item.views > 0 && (
        <>
          <span>·</span>
          <span>{formatCount(item.views, lang)} görüntülenme</span>
        </>
      )}
      {item.commentsCount > 0 && (
        <>
          <span>·</span>
          <span>{item.commentsCount} yorum</span>
        </>
      )}
    </div>
  )
}

function QuickActions({ item }: { item: NewsItem }) {
  const { bookmarks, likes, toggleBookmark, toggleLike } = useStore()
  const [liked, setLiked] = useState(likes.includes(item.id))
  const [saved, setSaved] = useState(bookmarks.includes(item.id))
  const [beat, setBeat] = useState(0)
  const [pop, setPop] = useState(0)

  const btn =
    'grid size-8 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/15 backdrop-blur-md transition-all duration-150 hover:bg-black/70 dark:hover:text-[#fde047] dark:hover:ring-[#f5c451]/60 active:scale-90'

  const onLike = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!signedInGuard()) return
    const next = !liked
    setLiked(next)
    setBeat((b) => b + 1)
    toggleLike(item.id)
    if (next) playLike()
    try {
      await setLikeRemote(item.id, next)
    } catch {
      setLiked(!next)
      toggleLike(item.id)
    }
  }

  const onSave = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!signedInGuard()) return
    const next = !saved
    setSaved(next)
    setPop((p) => p + 1)
    toggleBookmark(item.id)
    if (next) playSave()
    try {
      await setBookmarkRemote(item.id, next)
    } catch {
      setSaved(!next)
      toggleBookmark(item.id)
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Beğen"
        aria-pressed={liked}
        onClick={onLike}
        className={clsx(btn, liked && 'text-accent ring-accent/70 bg-accent/25')}
      >
        <span key={beat} className={clsx('inline-flex', beat > 0 && 'eh-heart-pop')}>
          <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
        </span>
      </button>
      <button
        type="button"
        aria-label="Kaydet"
        aria-pressed={saved}
        onClick={onSave}
        className={clsx(btn, saved && 'text-primary ring-primary/70 bg-primary/25')}
      >
        <span key={pop} className={clsx('inline-flex', pop > 0 && 'eh-pop')}>
          <Bookmark size={14} fill={saved ? 'currentColor' : 'none'} />
        </span>
      </button>
      <button
        type="button"
        aria-label="Paylaş"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          void shareUrl(item)
        }}
        className={btn}
      >
        <Share2 size={14} />
      </button>
    </div>
  )
}

type Variant = 'hero' | 'overlay' | 'standard' | 'compact' | 'row' | 'spotlight'

export function NewsCard({
  item,
  variant = 'standard',
  lang = 'tr',
  showExcerpt = true,
}: {
  item: NewsItem
  variant?: Variant
  lang?: Lang
  showExcerpt?: boolean
}) {
  const cat = getCategory(item.category)

  /* Dergi vurgusu (yatay geniş kart) */
  if (variant === 'spotlight') {
    return (
      <Link
        to={`/haber/${item.slug}`}
        className="group grid overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-300 hover:border-primary/45 hover:shadow-xl md:grid-cols-12"
      >
        <div className="relative aspect-[16/10] overflow-hidden md:col-span-6 md:aspect-auto md:min-h-[260px]">
          <Cover
            id={item.id}
            category={item.category}
            image={item.source.image}
            className="absolute inset-0 size-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div className="absolute top-3 left-3">
            <CategoryBadge slug={item.category} size="sm" overlay />
          </div>
          <div className="absolute top-3 right-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <QuickActions item={item} />
          </div>
        </div>
        <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-6">
          <div>
            <div className="flex items-center gap-2 text-[0.7rem] font-semibold tracking-wider text-primary uppercase">
              <span>Editörün Seçimi</span>
              <span className="text-line">·</span>
              <span className="text-muted normal-case tracking-normal">{item.source.name}</span>
            </div>
            <h3 className="font-editorial mt-2.5 text-xl leading-[1.22] font-bold text-fg transition-colors group-hover:text-primary sm:text-[1.45rem]">
              {item.title}
            </h3>
            {showExcerpt && (
              <p className="mt-3 line-clamp-3x text-[0.875rem] leading-relaxed text-muted">
                {item.excerpt}
              </p>
            )}
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-line-soft pt-3.5">
            <Meta item={item} lang={lang} />
            <span className="text-[0.72rem] font-semibold text-primary">
              {readMinutes(item)} dk okuma →
            </span>
          </div>
        </div>
      </Link>
    )
  }

  /* Hero ve yan kartlar: görsel, başlık ve özet tek kutuda, alttan yukarı karartmayla */
  if (variant === 'hero' || variant === 'overlay') {
    const isHero = variant === 'hero'
    return (
      <Link
        to={`/haber/${item.slug}`}
        className="group relative block h-full overflow-hidden rounded-2xl border border-line bg-surface-2 transition-all duration-300 hover:border-primary/45 hover:shadow-2xl"
      >
        <div className={clsx('relative w-full overflow-hidden', isHero ? 'aspect-[4/3] sm:aspect-[16/10] lg:h-[480px] lg:aspect-auto' : 'aspect-[4/3]')}>
          <Cover
            id={item.id}
            category={item.category}
            image={item.source.image}
            className="absolute inset-0 size-full transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
          <div
            className={clsx(
              'absolute inset-0',
              isHero
                ? 'bg-gradient-to-t from-[#0d0c0b] via-[#0d0c0b]/60 to-transparent'
                : 'bg-gradient-to-t from-[#0d0c0b]/95 via-[#0d0c0b]/50 to-transparent',
            )}
          />
          <div className="absolute top-3.5 right-3.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <QuickActions item={item} />
          </div>
          <div className={clsx('absolute inset-x-0 bottom-0', isHero ? 'p-5 pb-12 sm:p-7 sm:pb-12' : 'p-4')}>
            <div className="flex flex-wrap items-center gap-2">
              <CategoryBadge slug={item.category} size="sm" overlay />
              <span className="rounded-full bg-black/45 px-2.5 py-0.5 text-[0.65rem] font-medium text-white/80 backdrop-blur-md">
                {item.source.name}
              </span>
            </div>
            <h2
              className={clsx(
                'font-editorial mt-3 font-bold text-white transition-colors group-hover:text-[#f8d3c2]',
                isHero
                  ? 'text-2xl leading-[1.16] sm:text-[2rem] lg:text-[2.15rem]'
                  : 'line-clamp-3x text-[1rem] leading-[1.26]',
              )}
            >
              {item.title}
            </h2>
            {showExcerpt && isHero && (
              <p className="mt-3 line-clamp-2x max-w-2xl text-[0.88rem] leading-relaxed text-white/75">
                {item.excerpt}
              </p>
            )}
            <Meta item={item} lang={lang} className={isHero ? 'mt-3.5 text-white/60' : 'mt-2 text-white/55'} />
          </div>
        </div>
      </Link>
    )
  }

  if (variant === 'standard') {
    return (
      <Link
        to={`/haber/${item.slug}`}
        className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
          <Cover
            id={item.id}
            category={item.category}
            image={item.source.image}
            className="absolute inset-0 size-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div className="absolute top-2.5 left-2.5">
            <CategoryBadge slug={item.category} size="sm" overlay />
          </div>
          <div className="absolute top-2 right-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <QuickActions item={item} />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-center justify-between text-[0.68rem] font-medium text-faint">
            <span className="truncate">{item.source.name}</span>
            <span>{readMinutes(item)} dk</span>
          </div>
          <h3 className="font-editorial line-clamp-3x text-[1.04rem] leading-[1.28] font-bold text-fg transition-colors group-hover:text-primary">
            {item.title}
          </h3>
          {showExcerpt && (
            <p className="line-clamp-2x text-[0.8rem] leading-relaxed text-muted">{item.excerpt}</p>
          )}
          <Meta item={item} lang={lang} className="mt-auto border-t border-line-soft pt-2.5" />
        </div>
      </Link>
    )
  }

  if (variant === 'compact') {
    return (
      <Link
        to={`/haber/${item.slug}`}
        className="group flex items-start gap-3 rounded-lg p-2 transition-all duration-150 hover:bg-surface-2 hover:translate-x-0.5"
      >
        <div className="size-16 shrink-0 overflow-hidden rounded-lg">
          <Cover
            id={item.id}
            category={item.category}
            image={item.source.image}
            className="size-full transition-transform duration-300 ease-out group-hover:scale-105"
            showIcon={false}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="line-clamp-2x text-[0.8125rem] leading-snug font-medium text-fg transition-colors group-hover:text-primary">
            {item.title}
          </h4>
          <div className="tnum mt-1 flex items-center gap-1.5 text-[0.65625rem] text-faint">
            <span style={{ color: cat.color }}>{cat.name}</span>
            <span>·</span>
            <span>{shortRelative(item.publishedAt, lang)}</span>
          </div>
        </div>
      </Link>
    )
  }

  return (
    <Link
      to={`/haber/${item.slug}`}
      className="gold-beam-card group flex gap-4 rounded-2xl border border-transparent px-3 py-4 transition-all duration-200 hover:bg-surface"
    >
      <div className="min-w-0 flex-1">
        <CategoryBadge slug={item.category} size="sm" className="mb-2" />
        <h3 className="line-clamp-2x text-[1rem] leading-snug font-semibold text-fg group-hover:text-primary">
          {item.title}
        </h3>
        {showExcerpt && (
          <p className="mt-1.5 line-clamp-2x text-[0.8125rem] leading-relaxed text-muted">{item.excerpt}</p>
        )}
        <div className="mt-2 flex items-center gap-3">
          <Meta item={item} lang={lang} />
          <span className="text-[0.6875rem] text-faint">· {readMinutes(item)} dk okuma</span>
        </div>
      </div>
      <div className="hidden aspect-[4/3] w-44 shrink-0 overflow-hidden rounded-xl sm:block">
        <Cover
          id={item.id}
          category={item.category}
          image={item.source.image}
          className="size-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      </div>
    </Link>
  )
}
