import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileDown,
  MapPin,
  Minus,
  Newspaper,
  Plus,
  RotateCw,
  X,
} from 'lucide-react'

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

interface MansetCoverItem {
  name: string
  thumb: string
  full: string
}

interface MansetCity {
  id: string
  name: string
  slug: string
}

interface MansetIndexResponse {
  date: string
  national: MansetCoverItem[]
  cities: MansetCity[]
  updatedAt: string
}

interface MansetCityResponse {
  citySlug: string
  label: string
  items: MansetCoverItem[]
}

async function fetchJson<T>(path: string): Promise<T> {
  const endpoints = [BASE ? `${BASE}${path}` : '', path].filter(Boolean)
  for (const ep of endpoints) {
    try {
      const res = await fetch(ep)
      if (!res.ok) continue
      const ct = res.headers.get('content-type') || ''
      if (!ct.includes('json')) continue
      return (await res.json()) as T
    } catch {}
  }
  throw new Error('Manşetler yüklenemedi')
}

async function embedCoverBuffer(pdfDoc: import('pdf-lib').PDFDocument, buf: ArrayBuffer) {
  const u8 = new Uint8Array(buf, 0, Math.min(12, buf.byteLength))
  const isJpg = u8.length >= 3 && u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff
  const isPng = u8.length >= 4 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47
  if (isJpg) return await pdfDoc.embedJpg(buf)
  if (isPng) return await pdfDoc.embedPng(buf)

  const blob = new Blob([buf])
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas hatası')
  ctx.drawImage(bitmap, 0, 0)
  const jpgBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94))
  if (!jpgBlob) throw new Error('Dönüştürme hatası')
  return await pdfDoc.embedJpg(await jpgBlob.arrayBuffer())
}

function CityAccordionContent({
  city,
  onOpenCover,
}: {
  city: MansetCity
  onOpenCover: (items: MansetCoverItem[], index: number, groupLabel: string) => void
}) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['mansetler-city', city.slug],
    queryFn: () => fetchJson<MansetCityResponse>(`/api/mansetler?city=${encodeURIComponent(city.slug)}`),
    staleTime: 10 * 60_000,
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <span>{city.name} yerel gazeteleri yükleniyor...</span>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="py-6 text-center text-xs text-muted">
        <p>{city.name} gazeteleri alınamadı.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-2 rounded-lg bg-accent px-3 py-1 font-semibold text-white"
        >
          Tekrar Dene
        </button>
      </div>
    )
  }

  const items = data?.items ?? []
  if (items.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-muted">
        {city.name} için bugün manşet görseli bulunamadı.
      </p>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3 pt-3 pb-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {items.map((item, idx) => (
        <button
          key={`${city.slug}-${item.name}-${idx}`}
          type="button"
          onClick={() => onOpenCover(items, idx, `${city.name} Yerel Gazeteleri`)}
          className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface p-2 text-left transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md"
        >
          <div className="relative aspect-[1/1.42] w-full overflow-hidden rounded-lg bg-surface-2">
            <img
              src={item.thumb}
              alt={item.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-103"
            />
          </div>
          <span className="mt-2 line-clamp-1 text-center text-xs font-bold text-fg group-hover:text-accent">
            {item.name}
          </span>
        </button>
      ))}
    </div>
  )
}

export function MansetlerPage() {
  const queryClient = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['mansetler-index'],
    queryFn: () => fetchJson<MansetIndexResponse>('/api/mansetler'),
    staleTime: 10 * 60_000,
  })

  const [selectedCitySlug, setSelectedCitySlug] = useState('')
  const [openCities, setOpenCities] = useState<Record<string, boolean>>({})
  const cityRefs = useRef<Record<string, HTMLDivElement | null>>({})

  // Lightbox + Zoom / Pan / Pinch state
  const [lightbox, setLightbox] = useState<{
    items: MansetCoverItem[]
    index: number
    groupLabel: string
  } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragRef = useRef({ startX: 0, startY: 0, initX: 0, initY: 0, moved: false })
  const pinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false,
    startDist: 0,
    startZoom: 1,
  })

  // PDF İndirme Durumu
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'loading'>('idle')
  const [pdfProgress, setPdfProgress] = useState('')

  const resetZoomPan = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setIsDragging(false)
    pinchRef.current.active = false
  }

  const zoomIn = () => setZoom((z) => Math.min(4.5, +(z + 0.45).toFixed(2)))
  const zoomOut = () =>
    setZoom((z) => {
      const next = Math.max(1, +(z - 0.45).toFixed(2))
      if (next <= 1) setPan({ x: 0, y: 0 })
      return next
    })

  const stepCover = (dir: -1 | 1) => {
    resetZoomPan()
    setLightbox((cur) =>
      cur ? { ...cur, index: (cur.index + dir + cur.items.length) % cur.items.length } : null,
    )
  }

  useEffect(() => {
    if (!lightbox) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightbox(null)
        resetZoomPan()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        stepCover(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        stepCover(-1)
      } else if (e.key === '+' || e.key === '=') {
        zoomIn()
      } else if (e.key === '-') {
        zoomOut()
      } else if (e.key === '0') {
        resetZoomPan()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox])

  const handleSelectCity = (slug: string) => {
    setSelectedCitySlug(slug)
    if (!slug) return
    const el = cityRefs.current[slug]
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const toggleCity = (slug: string) => {
    setOpenCities((prev) => ({ ...prev, [slug]: !prev[slug] }))
  }

  const openCover = (items: MansetCoverItem[], index: number, groupLabel: string) => {
    resetZoomPan()
    setLightbox({ items, index, groupLabel })
  }

  // Fare Sürükleme
  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    e.preventDefault()
    setIsDragging(true)
    dragRef.current = { startX: e.clientX, startY: e.clientY, initX: pan.x, initY: pan.y, moved: false }
  }
  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true
    if (zoom > 1) {
      setPan({ x: dragRef.current.initX + dx, y: dragRef.current.initY + dy })
    }
  }
  const onMouseUp = () => setIsDragging(false)

  // Dokunmatik: Tek parmak kaydırma + İki parmak Pinch Zoom
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      )
      pinchRef.current = { active: true, startDist: dist, startZoom: zoom }
      setIsDragging(false)
    } else if (e.touches.length === 1) {
      pinchRef.current.active = false
      setIsDragging(true)
      dragRef.current = {
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        initX: pan.x,
        initY: pan.y,
        moved: false,
      }
    }
  }
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchRef.current.active && pinchRef.current.startDist > 0) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      )
      const ratio = dist / pinchRef.current.startDist
      const nextZoom = Math.min(4.5, Math.max(1, +(pinchRef.current.startZoom * ratio).toFixed(2)))
      setZoom(nextZoom)
      if (nextZoom <= 1) setPan({ x: 0, y: 0 })
    } else if (e.touches.length === 1 && isDragging && zoom > 1) {
      const dx = e.touches[0].clientX - dragRef.current.startX
      const dy = e.touches[0].clientY - dragRef.current.startY
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true
      setPan({ x: dragRef.current.initX + dx, y: dragRef.current.initY + dy })
    }
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) pinchRef.current.active = false
    if (e.touches.length === 0) setIsDragging(false)
  }

  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || zoom <= 1) {
      e.preventDefault()
      const delta = e.deltaY > 0 ? -0.3 : 0.3
      setZoom((z) => {
        const next = Math.min(4.5, Math.max(1, +(z + delta).toFixed(2)))
        if (next <= 1) setPan({ x: 0, y: 0 })
        return next
      })
    } else {
      e.preventDefault()
      setPan((p) => ({
        x: p.x - (e.shiftKey ? e.deltaY : e.deltaX),
        y: p.y - (e.shiftKey ? 0 : e.deltaY),
      }))
    }
  }

  // Açık Manşetleri (Ulusal + Açık İller) Tek PDF İndir
  const handleDownloadPdf = async () => {
    if (pdfStatus === 'loading' || !data) return
    setPdfStatus('loading')
    setPdfProgress('Toplanıyor...')
    try {
      const allCovers: MansetCoverItem[] = [...(data.national ?? [])]
      const openSlugs = Object.keys(openCities).filter((s) => openCities[s])
      for (const slug of openSlugs) {
        let cData = queryClient.getQueryData<MansetCityResponse>(['mansetler-city', slug])
        if (!cData) {
          try {
            cData = await queryClient.fetchQuery({
              queryKey: ['mansetler-city', slug],
              queryFn: () => fetchJson<MansetCityResponse>(`/api/mansetler?city=${encodeURIComponent(slug)}`),
              staleTime: 10 * 60_000,
            })
          } catch {}
        }
        if (cData?.items?.length) allCovers.push(...cData.items)
      }

      if (allCovers.length === 0) throw new Error('Sayfa bulunamadı')

      const { PDFDocument } = await import('pdf-lib')
      const pdfDoc = await PDFDocument.create()
      const buffers: ArrayBuffer[] = new Array(allCovers.length)
      let done = 0
      const CONCURRENCY = 6

      for (let i = 0; i < allCovers.length; i += CONCURRENCY) {
        const chunk = allCovers.slice(i, i + CONCURRENCY)
        await Promise.all(
          chunk.map(async (item, offset) => {
            const idx = i + offset
            const srcUrl = item.full || item.thumb
            try {
              let ab: ArrayBuffer | null = null
              try {
                const r = await fetch(srcUrl)
                if (r.ok) ab = await r.arrayBuffer()
              } catch {}
              if (!ab && BASE) {
                try {
                  const pr = await fetch(`${BASE}/api/proxy-image?url=${encodeURIComponent(srcUrl)}`)
                  if (pr.ok) ab = await pr.arrayBuffer()
                } catch {}
              }
              if (ab && ab.byteLength > 1000) buffers[idx] = ab
            } catch {}
            finally {
              done++
              setPdfProgress(`${done}/${allCovers.length}`)
            }
          }),
        )
      }

      for (const ab of buffers) {
        if (!ab) continue
        try {
          const img = await embedCoverBuffer(pdfDoc, ab)
          const page = pdfDoc.addPage([img.width, img.height])
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
        } catch {}
      }

      if (pdfDoc.getPageCount() === 0) throw new Error('Hiçbir görsel işlenemedi')

      const bytes = await pdfDoc.save()
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const dateStr = data.date || new Date().toLocaleDateString('tr-TR')
      const a = document.createElement('a')
      a.href = url
      a.download = `ZEN Yerel Manşetler - ${dateStr}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'PDF hazırlanamadı')
    } finally {
      setPdfStatus('idle')
      setPdfProgress('')
    }
  }

  const national = data?.national ?? []
  const cities = data?.cities ?? []
  const currentCover = lightbox ? lightbox.items[lightbox.index] : null

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Üst Başlık + İl Seçimi + Minimal PDF İndir */}
      <div className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-accent uppercase">
            <Newspaper className="size-4" />
            <span>{data?.date || 'Günün Baskıları'}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-black tracking-tight text-fg sm:text-3xl lg:text-4xl">
            Gazete Manşetleri
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Ulusal gazetelerin günün manşetleri ve 81 ilin yerel gazeteleri tek sayfada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cities.length > 0 && (
            <div className="relative flex items-center">
              <MapPin className="pointer-events-none absolute left-3 size-4 text-accent" />
              <select
                value={selectedCitySlug}
                onChange={(e) => handleSelectCity(e.target.value)}
                aria-label="İl seçin"
                className="h-9 rounded-lg border border-line bg-surface pl-9 pr-8 text-xs font-semibold text-fg outline-none transition focus:border-accent"
              >
                <option value="">İl seçin (A'dan Z'ye)...</option>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} Yerel Gazeteleri
                  </option>
                ))}
              </select>
            </div>
          )}

          {national.length > 0 && (
            <button
              type="button"
              disabled={pdfStatus === 'loading'}
              onClick={() => void handleDownloadPdf()}
              title="Sayfada açık olan ulusal ve seçili yerel kapakları tek PDF olarak indir"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent disabled:opacity-60"
            >
              <FileDown className="size-3.5 text-accent" />
              <span>{pdfStatus === 'loading' ? `PDF (${pdfProgress})` : 'PDF İndir'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-fg transition hover:bg-surface-2"
          >
            <RotateCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="mt-4 text-sm font-medium text-muted">Günün manşetleri yükleniyor...</p>
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-6 text-center text-sm text-red-500">
          <p>Manşetler yüklenirken bir sorun oluştu.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-md bg-accent px-4 py-1.5 text-xs font-semibold text-white"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {!isLoading && !isError && (
        <div className="space-y-10">
          {/* 1. ULUSAL GAZETELER (Hepsi Açık) */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold tracking-tight text-fg sm:text-xl">
                Ulusal Gazeteler ({national.length})
              </h2>
              <span className="text-xs text-muted">{data?.date}</span>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {national.map((item, idx) => (
                <button
                  key={`${item.name}-${idx}`}
                  type="button"
                  onClick={() => openCover(national, idx, 'Ulusal Gazeteler')}
                  className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface p-2 text-left shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md"
                >
                  <div className="relative aspect-[1/1.42] w-full overflow-hidden rounded-lg bg-surface-2">
                    <img
                      src={item.thumb}
                      alt={item.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-103"
                    />
                  </div>
                  <span className="mt-2 line-clamp-1 text-center text-xs font-bold text-fg group-hover:text-accent">
                    {item.name}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 2. YEREL GAZETELER (A'dan Z'ye İller — Akordeon) */}
          <section className="space-y-2">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-lg font-extrabold tracking-tight text-fg sm:text-xl">
                Yerel Gazeteler (A'dan Z'ye İller)
              </h2>
              <span className="text-xs text-muted">Başlığa tıklayarak ili açıp kapatabilirsiniz</span>
            </div>

            <div className="space-y-2">
              {cities.map((city) => {
                const isOpen = Boolean(openCities[city.slug])
                return (
                  <div
                    key={city.slug}
                    ref={(el) => {
                      cityRefs.current[city.slug] = el
                    }}
                    className="scroll-mt-20 rounded-xl border border-line bg-surface/60 px-3 py-1 transition"
                  >
                    <button
                      type="button"
                      onClick={() => toggleCity(city.slug)}
                      aria-expanded={isOpen}
                      className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-center transition hover:text-accent"
                    >
                      <span className="h-px flex-1 bg-line" />
                      <span className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wide text-fg uppercase sm:text-sm">
                        <span>{city.name} Yerel Gazeteleri</span>
                        {isOpen ? <ChevronUp className="size-4 text-accent" /> : <ChevronDown className="size-4 text-muted" />}
                      </span>
                      <span className="h-px flex-1 bg-line" />
                    </button>

                    {isOpen && <CityAccordionContent city={city} onOpenCover={openCover} />}
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      )}

      {/* Büyütme Lightbox Modal (Zoom + Tutup Sürükleme + Mobil Pinch Zoom) */}
      {lightbox && currentCover && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-sm"
          onClick={() => {
            setLightbox(null)
            resetZoomPan()
          }}
        >
          {/* Sabit Üst Çubuk */}
          <div
            className="z-20 flex items-center justify-between border-b border-white/10 bg-black/75 px-3 py-2.5 text-white backdrop-blur-md sm:px-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0 pr-2">
              <div className="truncate text-sm font-bold">{currentCover.name}</div>
              <div className="text-[11px] text-white/60">
                {lightbox.groupLabel} · {lightbox.index + 1} / {lightbox.items.length}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={zoomOut}
                className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
                title="Uzaklaştır (-)"
              >
                <Minus className="size-4" />
              </button>
              <button
                type="button"
                onClick={resetZoomPan}
                className="rounded-lg bg-white/10 px-2 py-1 text-xs font-semibold text-white hover:bg-white/20"
                title="Sıfırla (0)"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={zoomIn}
                className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
                title="Yakınlaştır (+)"
              >
                <Plus className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightbox(null)
                  resetZoomPan()
                }}
                className="ml-1 rounded-lg bg-white/20 p-1.5 text-white hover:bg-white/30"
                title="Kapat (Escape)"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Orta Etkileşimli Alan */}
          <div
            className={`relative flex flex-1 touch-none select-none items-center justify-center overflow-hidden p-2 sm:p-4 ${
              zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
            }`}
            onClick={(e) => {
              e.stopPropagation()
              if (dragRef.current.moved) return
              if (e.target === e.currentTarget && zoom <= 1) {
                setLightbox(null)
                resetZoomPan()
              }
            }}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onWheel={onWheel}
          >
            {lightbox.items.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  stepCover(-1)
                }}
                className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/65 p-2.5 text-white shadow-lg transition hover:bg-black/90 sm:left-4"
                aria-label="Önceki Kapak (Sol Ok)"
                title="Önceki (Sol Ok)"
              >
                <ChevronLeft className="size-6" />
              </button>
            )}

            <img
              src={currentCover.full || currentCover.thumb}
              alt={currentCover.name}
              referrerPolicy="no-referrer"
              draggable={false}
              onClick={(e) => {
                e.stopPropagation()
                if (dragRef.current.moved) return
                if (zoom > 1) resetZoomPan()
                else setZoom(2)
              }}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transition: isDragging || pinchRef.current.active ? 'none' : 'transform 160ms ease-out',
              }}
              className="max-h-[86vh] max-w-full rounded-lg object-contain shadow-2xl will-change-transform"
            />

            {lightbox.items.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  stepCover(1)
                }}
                className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/65 p-2.5 text-white shadow-lg transition hover:bg-black/90 sm:right-4"
                aria-label="Sonraki Kapak (Sağ Ok)"
                title="Sonraki (Sağ Ok)"
              >
                <ChevronRight className="size-6" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
