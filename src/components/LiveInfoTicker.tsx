import { useEffect, useMemo, useState } from 'react'
import { Calendar, Cloud, Clock } from 'lucide-react'

const WEATHER_CACHE_KEY = 'zen_corum_weather_v1'
const PRAYER_CACHE_KEY = 'zen_corum_prayer_v1'

interface WeatherData {
  temp: number
  label: string
  at: number
}

interface PrayerData {
  day: string
  timings: Record<string, string>
}

function wmoToTr(code: number): string {
  if (code === 0) return 'Açık'
  if (code === 1 || code === 2) return 'Parçalı Bulutlu'
  if (code === 3) return 'Çok Bulutlu'
  if (code === 45 || code === 48) return 'Sisli'
  if (code >= 51 && code <= 67) return 'Yağmurlu'
  if (code >= 71 && code <= 77) return 'Karlı'
  if (code >= 80 && code <= 82) return 'Sağanak'
  if (code >= 85 && code <= 86) return 'Kar Sağanağı'
  if (code >= 95) return 'Fırtına'
  return 'Değişken'
}

function nextPrayerInfo(timings: Record<string, string> | null): string {
  if (!timings) return 'Çorum Namaz Vakitleri'
  const order: Array<[string, string]> = [
    ['Fajr', 'İmsak'],
    ['Sunrise', 'Güneş'],
    ['Dhuhr', 'Öğle'],
    ['Asr', 'İkindi'],
    ['Maghrib', 'Akşam'],
    ['Isha', 'Yatsı'],
  ]
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()

  for (const [key, label] of order) {
    const raw = (timings[key] || '').split(' ')[0]
    const [hh, mm] = raw.split(':').map(Number)
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue
    const tMin = hh * 60 + mm
    if (tMin > nowMin) {
      const diff = tMin - nowMin
      const h = Math.floor(diff / 60)
      const m = diff % 60
      const remain = h > 0 ? `${h} sa ${m} dk` : `${m} dk`
      return `${label} ${raw} · ${remain}`
    }
  }
  const fajr = (timings.Fajr || '').split(' ')[0]
  return fajr ? `İmsak ${fajr}` : 'Çorum Namaz Vakitleri'
}

/**
 * Sağ üst canlı bilgi kartı:
 * Her 2 saniyede bir yukarı kayarak (dikey swipe) Tarih → Çorum Hava Durumu → Çorum Namaz Vakitleri
 * arasında pürüzsüz geçiş yapar. Üzerine gelince duraklatır, tıklayınca sonraki bilgiye geçer.
 */
export function LiveInfoTicker() {
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const [weather, setWeather] = useState<WeatherData | null>(() => {
    try {
      const raw = localStorage.getItem(WEATHER_CACHE_KEY)
      return raw ? (JSON.parse(raw) as WeatherData) : null
    } catch {
      return null
    }
  })
  const [prayer, setPrayer] = useState<PrayerData | null>(() => {
    try {
      const raw = localStorage.getItem(PRAYER_CACHE_KEY)
      return raw ? (JSON.parse(raw) as PrayerData) : null
    } catch {
      return null
    }
  })

  // Çorum Hava Durumu (Open-Meteo, 30 dk önbellek)
  useEffect(() => {
    if (weather && Date.now() - weather.at < 30 * 60_000) return
    const ctrl = new AbortController()
    void fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=40.5489&longitude=34.9533&current=temperature_2m,weather_code&timezone=Europe%2FIstanbul',
      { signal: ctrl.signal },
    )
      .then((r) => r.json())
      .then((d: { current?: { temperature_2m?: number; weather_code?: number } }) => {
        if (typeof d?.current?.temperature_2m !== 'number') return
        const next: WeatherData = {
          temp: Math.round(d.current.temperature_2m),
          label: wmoToTr(Number(d.current.weather_code ?? 0)),
          at: Date.now(),
        }
        setWeather(next)
        try { localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(next)) } catch {}
      })
      .catch(() => {})
    return () => ctrl.abort()
  }, [weather])

  // Çorum Namaz Vakitleri (Aladhan Diyanet Method 13, günlük önbellek)
  useEffect(() => {
    const todayKey = new Date().toISOString().slice(0, 10)
    if (prayer && prayer.day === todayKey) return
    const ctrl = new AbortController()
    void fetch(
      'https://api.aladhan.com/v1/timingsByCity?city=Corum&country=Turkey&method=13',
      { signal: ctrl.signal },
    )
      .then((r) => r.json())
      .then((d: { data?: { timings?: Record<string, string> } }) => {
        const timings = d?.data?.timings
        if (!timings) return
        const next: PrayerData = { day: todayKey, timings }
        setPrayer(next)
        try { localStorage.setItem(PRAYER_CACHE_KEY, JSON.stringify(next)) } catch {}
      })
      .catch(() => {})
    return () => ctrl.abort()
  }, [prayer])

  // Her 2 saniyede bir yukarı doğru dikey otomatik swipe
  useEffect(() => {
    if (paused) return
    const id = window.setInterval(() => {
      setIdx((v) => (v + 1) % 3)
    }, 2200)
    return () => window.clearInterval(id)
  }, [paused])

  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        weekday: 'long',
      }).format(new Date()),
    [],
  )

  const slides = [
    {
      key: 'date',
      icon: Calendar,
      color: 'text-primary',
      text: todayLabel,
      capitalize: true,
    },
    {
      key: 'weather',
      icon: Cloud,
      color: 'text-accent',
      text: weather ? `Çorum ${weather.temp}°C · ${weather.label}` : 'Çorum Hava Durumu…',
      capitalize: false,
    },
    {
      key: 'prayer',
      icon: Clock,
      color: 'text-primary',
      text: `Çorum · ${nextPrayerInfo(prayer?.timings ?? null)}`,
      capitalize: false,
    },
  ]

  return (
    <button
      type="button"
      onClick={() => setIdx((v) => (v + 1) % 3)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      title="Sonraki canlı bilgi (Tarih · Hava Durumu · Namaz Vakitleri)"
      className="relative hidden h-7 w-[225px] shrink-0 overflow-hidden rounded-full border border-line-soft bg-surface px-3 text-left text-[0.7rem] font-medium text-muted shadow-2xs transition hover:border-primary/40 hover:text-fg md:flex"
    >
      <div
        className="w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translateY(-${idx * 28}px)` }}
      >
        {slides.map((s) => {
          const IconComp = s.icon
          return (
            <div
              key={s.key}
              className="flex h-7 w-full items-center gap-1.5 whitespace-nowrap"
            >
              <IconComp size={12} className={`shrink-0 ${s.color}`} />
              <span className={`truncate ${s.capitalize ? 'capitalize' : ''}`}>
                {s.text}
              </span>
            </div>
          )
        })}
      </div>
    </button>
  )
}
