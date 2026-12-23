import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { useStore } from '../lib/store'
import { Icon } from './Icon'

export type ReaderComfortFont = 'normal' | 'large' | 'huge'

const FONT_KEY = 'eh.reader.fontSize'

function loadFontSize(): ReaderComfortFont {
  try {
    const v = localStorage.getItem(FONT_KEY)
    if (v === 'normal' || v === 'large' || v === 'huge') return v
  } catch {}
  return 'normal'
}

export function useReaderComfort(storageKey?: string) {
  const [fontSize, setFontSizeState] = useState<ReaderComfortFont>(loadFontSize)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [resumeY, setResumeY] = useState<number | null>(null)

  const setFontSize = (next: ReaderComfortFont) => {
    setFontSizeState(next)
    try {
      localStorage.setItem(FONT_KEY, next)
    } catch {}
  }

  useEffect(() => {
    if (!storageKey) {
      setResumeY(null)
      return
    }
    try {
      const saved = Number(localStorage.getItem(`eh.scroll.${storageKey}`) || 0)
      if (Number.isFinite(saved) && saved > 260) {
        setResumeY(saved)
      } else {
        setResumeY(null)
      }
    } catch {
      setResumeY(null)
    }
  }, [storageKey])

  useEffect(() => {
    let lastSavedAt = 0
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight
      const y = window.scrollY
      const ratio = total > 0 ? Math.min(1, Math.max(0, y / total)) : 0
      setScrollProgress(ratio)

      if (storageKey) {
        const now = Date.now()
        if (now - lastSavedAt > 400) {
          lastSavedAt = now
          try {
            if (ratio > 0.12 && ratio < 0.92 && y > 260) {
              localStorage.setItem(`eh.scroll.${storageKey}`, String(Math.round(y)))
            } else if (ratio >= 0.92) {
              localStorage.removeItem(`eh.scroll.${storageKey}`)
            }
          } catch {}
        }
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [storageKey])

  const jumpToSaved = () => {
    if (resumeY && resumeY > 0) {
      window.scrollTo({ top: resumeY, behavior: 'smooth' })
    }
    setResumeY(null)
  }

  const dismissResume = () => {
    setResumeY(null)
    if (storageKey) {
      try {
        localStorage.removeItem(`eh.scroll.${storageKey}`)
      } catch {}
    }
  }

  return {
    fontSize,
    setFontSize,
    scrollProgress,
    resumeY,
    jumpToSaved,
    dismissResume,
  }
}

export function ReadingComfortBar({
  fontSize,
  onFontSizeChange,
  progress,
}: {
  fontSize: ReaderComfortFont
  onFontSizeChange: (f: ReaderComfortFont) => void
  progress: number
}) {
  const { resolvedTheme, setTheme } = useStore()
  const pct = Math.round(progress * 100)

  const stepFont = (dir: -1 | 1) => {
    const order: ReaderComfortFont[] = ['normal', 'large', 'huge']
    const idx = order.indexOf(fontSize)
    const next = order[Math.max(0, Math.min(order.length - 1, idx + dir))]
    onFontSizeChange(next)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs">
      <div className="flex items-center gap-1">
        <span className="mr-1 text-[0.6875rem] font-medium text-muted">Yazı:</span>
        <button
          type="button"
          onClick={() => stepFont(-1)}
          disabled={fontSize === 'normal'}
          className="rounded-md border border-line px-2 py-1 font-semibold text-fg transition hover:bg-surface-2 disabled:opacity-35"
        >
          A-
        </button>
        <button
          type="button"
          onClick={() => stepFont(1)}
          disabled={fontSize === 'huge'}
          className="rounded-md border border-line px-2 py-1 font-bold text-fg transition hover:bg-surface-2 disabled:opacity-35"
        >
          A+
        </button>
      </div>

      <div className="h-4 w-px bg-line" />

      <div className="flex items-center gap-1">
        {(
          [
            { key: 'light', label: 'Açık' },
            { key: 'sepia', label: 'Sepya' },
            { key: 'dark', label: 'Koyu' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setTheme(opt.key)}
            className={clsx(
              'rounded-md px-2 py-1 text-[0.6875rem] font-medium transition',
              resolvedTheme === opt.key
                ? 'bg-fg text-bg'
                : 'text-muted hover:bg-surface-2 hover:text-fg',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <span className="ml-auto font-mono text-[0.6875rem] font-semibold text-muted">
        %{pct} okundu
      </span>
    </div>
  )
}

export function ResumeScrollBanner({
  resumeY,
  onJump,
  onDismiss,
}: {
  resumeY: number | null
  onJump: () => void
  onDismiss: () => void
}) {
  if (!resumeY) return null
  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs">
      <div className="flex items-center gap-2 text-fg">
        <Icon name="Bookmark" size={15} className="shrink-0 text-primary" />
        <span>Bu yazıda kaldığınız yer kayıtlı.</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onJump}
          className="rounded-full bg-primary px-3 py-1 font-semibold text-white transition hover:opacity-90"
        >
          Kaldığın yerden devam et
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Kapat"
          className="text-muted hover:text-fg"
        >
          <Icon name="X" size={14} />
        </button>
      </div>
    </div>
  )
}
