import { Link } from 'react-router-dom'
import { useAudioQueue } from '../lib/audioQueue'
import { Icon } from './Icon'

function fmt(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function MiniPlayer() {
  const {
    tracks,
    index,
    current,
    playing,
    loading,
    rate,
    progress,
    currentTime,
    duration,
    togglePlay,
    next,
    prev,
    cycleRate,
    seek,
    close,
  } = useAudioQueue()

  if (!current) return null

  return (
    <div
      className="fixed bottom-[4.35rem] left-1/2 z-40 w-[min(94vw,640px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface/95 shadow-2xl backdrop-blur-xl lg:bottom-4"
      role="region"
      aria-label="Sürekli Sesli Bülten Oynatıcısı"
    >
      <div
        className="h-1 w-full cursor-pointer bg-surface-2"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          if (rect.width > 0) seek((e.clientX - rect.left) / rect.width)
        }}
      >
        <div
          className="h-full bg-gradient-to-r from-primary to-accent transition-[width] duration-150"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Duraklat' : 'Oynat'}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white shadow-sm transition hover:opacity-90"
        >
          {loading ? (
            <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <Icon name={playing ? 'Pause' : 'Play'} size={16} />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-primary/12 px-1.5 py-0.5 text-[0.625rem] font-bold text-primary">
              {index + 1}/{tracks.length}
            </span>
            {current.href ? (
              <Link to={current.href} className="truncate text-xs font-semibold text-fg hover:underline">
                {current.title}
              </Link>
            ) : (
              <p className="truncate text-xs font-semibold text-fg">{current.title}</p>
            )}
          </div>
          <p className="mt-0.5 truncate text-[0.6875rem] text-muted">
            {current.subtitle || 'Sesli Bülten'}
            {duration > 0 ? ` · ${fmt(currentTime)} / ${fmt(duration)}` : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={prev}
            disabled={index <= 0}
            aria-label="Önceki"
            className="grid size-8 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-fg disabled:opacity-30"
          >
            <Icon name="ChevronLeft" size={16} />
          </button>
          <button
            type="button"
            onClick={next}
            disabled={index + 1 >= tracks.length}
            aria-label="Sonraki"
            className="grid size-8 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-fg disabled:opacity-30"
          >
            <Icon name="ChevronRight" size={16} />
          </button>
          <button
            type="button"
            onClick={cycleRate}
            title="Oynatma Hızı"
            className="rounded-full border border-line px-2 py-1 text-[0.6875rem] font-bold text-muted transition hover:text-fg"
          >
            {rate}x
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Oynatıcıyı kapat"
            className="grid size-8 place-items-center rounded-full text-faint transition hover:bg-surface-2 hover:text-fg"
          >
            <Icon name="X" size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}
