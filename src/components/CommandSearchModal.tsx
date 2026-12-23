import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { useAllNews, useColumns, useGazeteler } from '../lib/api'
import { Icon } from './Icon'

const RECENT_KEY = 'eh.recentSearch.v1'

type SearchHit = {
  id: string
  kind: 'Haber' | 'Köşe' | 'Gazete' | 'Dergi'
  title: string
  subtitle: string
  href?: string
  externalPdf?: string
}

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    return raw ? (JSON.parse(raw) as string[]).slice(0, 5) : []
  } catch {
    return []
  }
}

function saveRecent(q: string) {
  const clean = q.trim()
  if (!clean) return
  try {
    const prev = loadRecent().filter((x) => x.toLowerCase() !== clean.toLowerCase())
    localStorage.setItem(RECENT_KEY, JSON.stringify([clean, ...prev].slice(0, 5)))
  } catch {}
}

export function CommandSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const [recent, setRecent] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const { data: allNews = [] } = useAllNews()
  const { data: colData } = useColumns({ limit: 80 })
  const { data: gazeteData } = useGazeteler()

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIdx(0)
      setRecent(loadRecent())
      const t = setTimeout(() => inputRef.current?.focus(), 30)
      return () => clearTimeout(t)
    }
  }, [open])

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLocaleLowerCase('tr')
    if (!q) return []
    const out: SearchHit[] = []

    const newsMatches = allNews
      .filter((n) => `${n.title} ${n.excerpt} ${n.category} ${n.province || ''}`.toLocaleLowerCase('tr').includes(q))
      .slice(0, 5)
    for (const n of newsMatches) {
      out.push({
        id: `n_${n.id}`,
        kind: 'Haber',
        title: n.title,
        subtitle: `${n.source.name}${n.province ? ` · ${n.province}` : ''}`,
        href: `/haber/${n.slug}`,
      })
    }

    const colMatches = (colData?.items || [])
      .filter((c) => `${c.title} ${c.author_name} ${c.source_name}`.toLocaleLowerCase('tr').includes(q))
      .slice(0, 4)
    for (const c of colMatches) {
      out.push({
        id: `c_${c.id}`,
        kind: 'Köşe',
        title: c.title,
        subtitle: `${c.author_name} · ${c.source_name}`,
        href: `/kose/${c.slug}`,
      })
    }

    const gMatches = (gazeteData?.tam_sayi || [])
      .filter((g) => `${g.name} ${g.title} ${g.date}`.toLocaleLowerCase('tr').includes(q))
      .slice(0, 4)
    for (const g of gMatches) {
      out.push({
        id: `g_${g.id}`,
        kind: 'Gazete',
        title: g.name,
        subtitle: g.date || 'e-Gazete',
        href: '/gazete',
      })
    }

    const dMatches = (gazeteData?.dergiler || [])
      .filter((d) => `${d.name} ${d.title} ${d.date}`.toLocaleLowerCase('tr').includes(q))
      .slice(0, 4)
    for (const d of dMatches) {
      out.push({
        id: `d_${d.id}`,
        kind: 'Dergi',
        title: d.name,
        subtitle: d.date || 'e-Dergi',
        externalPdf: d.pdf || undefined,
        href: d.pdf ? undefined : '/gazete',
      })
    }

    return out
  }, [query, allNews, colData?.items, gazeteData])

  useEffect(() => {
    setActiveIdx(0)
  }, [hits.length, query])

  if (!open) return null

  const openHit = (hit: SearchHit) => {
    saveRecent(query)
    onClose()
    if (hit.externalPdf) {
      window.open(hit.externalPdf, '_blank', 'noopener,noreferrer')
    } else if (hit.href) {
      navigate(hit.href)
    }
  }

  const submitFullSearch = () => {
    const clean = query.trim()
    if (!clean) return
    saveRecent(clean)
    onClose()
    navigate(`/ara?q=${encodeURIComponent(clean)}`)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-3 pt-16 backdrop-blur-sm sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Icon name="Search" size={18} className="shrink-0 text-primary" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose()
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIdx((i) => Math.min(Math.max(hits.length - 1, 0), i + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIdx((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                if (hits[activeIdx]) openHit(hits[activeIdx])
                else submitFullSearch()
              }
            }}
            placeholder="Haber, köşe yazısı, e-gazete veya e-dergi ara..."
            className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-faint"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="text-faint hover:text-fg">
              <Icon name="X" size={16} />
            </button>
          )}
          <kbd className="hidden rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[0.625rem] font-semibold text-faint sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="p-3">
              {recent.length > 0 ? (
                <>
                  <p className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-wider text-faint">
                    Son Aramalar
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setQuery(r)}
                        className="rounded-full border border-line bg-surface-2 px-3 py-1 text-xs text-muted transition hover:text-fg"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="py-6 text-center text-xs text-muted">
                  Haberler, köşe yazarları, 55 e-gazete ve tüm e-dergiler içinde anlık arayın.
                </p>
              )}
            </div>
          ) : hits.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-medium text-fg">Hızlı sonuç bulunamadı</p>
              <button
                type="button"
                onClick={submitFullSearch}
                className="mt-3 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white"
              >
                Tüm arşivde &ldquo;{query.trim()}&rdquo; ara
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">
              {hits.map((h, i) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => openHit(h)}
                  className={clsx(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition',
                    i === activeIdx ? 'bg-primary/12 text-fg' : 'hover:bg-surface-2 text-fg',
                  )}
                >
                  <span
                    className={clsx(
                      'shrink-0 rounded-md px-2 py-0.5 text-[0.625rem] font-bold uppercase',
                      h.kind === 'Haber' && 'bg-primary/15 text-primary',
                      h.kind === 'Köşe' && 'bg-accent/15 text-accent',
                      h.kind === 'Gazete' && 'bg-emerald-500/15 text-emerald-500',
                      h.kind === 'Dergi' && 'bg-amber-500/15 text-amber-500',
                    )}
                  >
                    {h.kind}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{h.title}</p>
                    <p className="truncate text-xs text-muted">{h.subtitle}</p>
                  </div>
                  <Icon name="ArrowRight" size={14} className="shrink-0 text-faint" />
                </button>
              ))}
            </div>
          )}
        </div>

        {query.trim() && (
          <div className="flex items-center justify-between border-t border-line bg-surface-2/60 px-4 py-2 text-xs text-muted">
            <span>Enter ile aç · ↑↓ ile gezin</span>
            <button type="button" onClick={submitFullSearch} className="font-semibold text-primary hover:underline">
              Tüm sonuçları gör →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
