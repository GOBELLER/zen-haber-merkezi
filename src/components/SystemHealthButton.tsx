import { useCallback, useState } from 'react'
import { Activity, RefreshCw, X } from 'lucide-react'

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

interface HealthData {
  latestNewsAt: string | null
  shortBodyCount: number
  podcastCount: number
  audioCount: number
  audioMb: number
  imageCount: number
  imageMb: number
  lastAudioRun?: {
    produced?: number
    failed?: number
    remaining?: number
    at?: string
  } | null
}

/** Admin panelde canlı sistem sağlığı ve tek tıkla GitHub Actions tetikleme. */
export function SystemHealthButton({ token }: { token: string }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<HealthData | null>(null)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setMsg('')
    try {
      const res = await fetch(`${BASE}/api/admin/system-health`, {
        headers: { 'x-admin-token': token },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setData((await res.json()) as HealthData)
    } catch (err) {
      setMsg(`Hata: ${err instanceof Error ? err.message : 'okunamadı'}`)
    } finally {
      setLoading(false)
    }
  }, [token])

  const trigger = async (workflow: 'collect' | 'columns') => {
    setMsg('Tetikleniyor...')
    try {
      const res = await fetch(`${BASE}/api/admin/trigger`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-token': token },
        body: JSON.stringify({ workflow }),
      })
      const json = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !json.ok) {
        setMsg(
          json.error === 'gh_token_missing'
            ? 'Worker üzerinde GH_TOKEN tanımlı değil (Actions sekmesinden çalıştırın).'
            : `Tetiklenemedi: ${json.error || res.status}`,
        )
        return
      }
      setMsg(`${workflow === 'collect' ? 'Haber topla' : 'Köşe yazıları'} iş akışı başlatıldı.`)
    } catch (err) {
      setMsg(`Hata: ${err instanceof Error ? err.message : 'bilinmiyor'}`)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          void load()
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-[12px] font-semibold text-ink transition hover:border-accent hover:text-accent"
      >
        <Activity className="size-3.5" />
        Sistem Sağlığı
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-hairline bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="size-4 text-accent" />
                <h3 className="text-base font-bold text-ink">Canlı Sistem Sağlığı</h3>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void load()}
                  disabled={loading}
                  className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink"
                  title="Yenile"
                >
                  <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {data ? (
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-hairline bg-bg p-3">
                  <div className="text-[11px] font-semibold text-ink-3 uppercase">Son Haber</div>
                  <div className="mt-1 font-bold text-ink">
                    {data.latestNewsAt
                      ? new Date(data.latestNewsAt).toLocaleString('tr-TR')
                      : '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-hairline bg-bg p-3">
                  <div className="text-[11px] font-semibold text-ink-3 uppercase">Eksik Metin</div>
                  <div className="mt-1 font-bold text-ink">{data.shortBodyCount} haber</div>
                </div>
                <div className="rounded-xl border border-hairline bg-bg p-3">
                  <div className="text-[11px] font-semibold text-ink-3 uppercase">Ses Deposu (Ahenk)</div>
                  <div className="mt-1 font-bold text-ink">
                    {data.audioCount} dosya · {data.audioMb} MB
                  </div>
                </div>
                <div className="rounded-xl border border-hairline bg-bg p-3">
                  <div className="text-[11px] font-semibold text-ink-3 uppercase">Görsel Deposu</div>
                  <div className="mt-1 font-bold text-ink">
                    {data.imageCount} dosya · {data.imageMb} MB
                  </div>
                </div>
                <div className="col-span-2 rounded-xl border border-hairline bg-bg p-3">
                  <div className="text-[11px] font-semibold text-ink-3 uppercase">ZENPod Podcast</div>
                  <div className="mt-1 font-bold text-ink">{data.podcastCount} bölüm kayıtlı</div>
                </div>
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-ink-3">
                {loading ? 'Yükleniyor...' : 'Veri alınamadı.'}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
              <button
                type="button"
                onClick={() => void trigger('collect')}
                className="rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-90"
              >
                Haber Topla Tetikle
              </button>
              <button
                type="button"
                onClick={() => void trigger('columns')}
                className="rounded-lg border border-hairline bg-surface-2 px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-accent"
              >
                Köşe Yazıları Tetikle
              </button>
            </div>

            {msg && <p className="mt-3 text-xs text-ink-2">{msg}</p>}
          </div>
        </div>
      )}
    </>
  )
}
