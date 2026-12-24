import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { NewsItem } from '../types'
import { getCategory } from '../data/categories'
import { Icon } from './Icon'
import { shortRelative, type Lang } from '../lib/format'

/**
 * Son saatlerin öne çıkan başlıkları için sade son dakika şeridi
 * ve arka planda yeni haber geldiğinde üstte beliren yenileme hapı.
 */
export function BreakingTicker({
  items,
  lang,
  newCount = 0,
  onRefresh,
}: {
  items: NewsItem[]
  lang: Lang
  newCount?: number
  onRefresh?: () => void
}) {
  const queryClient = useQueryClient()

  const headlines = useMemo(() => {
    return [...items]
      .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt))
      .slice(0, 8)
  }, [items])

  if (headlines.length === 0) return null

  const handleRefresh = () => {
    if (onRefresh) onRefresh()
    else void queryClient.invalidateQueries({ queryKey: ['news'] })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="mb-4 space-y-2">
      {newCount > 0 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-[0.76rem] font-semibold text-primary-fg shadow-md transition hover:opacity-90 active:scale-95"
          >
            <Icon name="RefreshCw" size={13} />
            <span>{newCount} yeni haber geldi — Yenile</span>
          </button>
        </div>
      )}

      <div className="flex items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface/90 px-3 py-2">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary/12 px-2.5 py-0.5 text-[0.66rem] font-bold tracking-wider text-primary uppercase">
          <span className="size-1.5 animate-pulse rounded-full bg-primary" />
          Gündem
        </span>

        <div className="no-scrollbar flex flex-1 items-center gap-5 overflow-x-auto text-[0.78rem]">
          {headlines.map((n) => (
            <Link
              key={n.id}
              to={`/haber/${n.slug}`}
              className="group flex shrink-0 items-center gap-2 text-muted transition hover:text-fg"
            >
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: getCategory(n.category).color }}
              />
              <span className="max-w-[320px] truncate font-medium group-hover:text-primary">
                {n.title}
              </span>
              <span className="text-[0.68rem] text-faint">
                {shortRelative(n.publishedAt, lang)}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
