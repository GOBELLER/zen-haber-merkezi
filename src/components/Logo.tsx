import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { useStore } from '../lib/store'

/**
 * ZEN Haber Merkezi optimize edilmiş ana logosu (logo.png → 466×180 WebP, ~48 KB).
 * Karanlık temada orijinal ışıklı beyaz "HABER MERKEZİ" sürümünü (/logo.webp),
 * aydınlık ve sepya temalarda koyu lacivert-mürekkep sürümünü (/logo-light.webp) gösterir.
 */
export function Logo({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  const { resolvedTheme } = useStore()
  const src = resolvedTheme === 'dark' ? '/logo.webp' : '/logo-light.webp'

  return (
    <Link
      to="/"
      aria-label="ZEN Haber Merkezi"
      className={clsx(
        'group inline-flex shrink-0 items-center select-none rounded-xl transition-all duration-200 hover:scale-[1.03] hover:brightness-110 active:scale-[0.97]',
        className,
      )}
    >
      <img
        src={src}
        alt="ZEN Haber Merkezi"
        draggable={false}
        className={clsx(
          'w-auto object-contain transition-all duration-200 group-hover:drop-shadow-[0_4px_14px_rgba(0,180,216,0.28)]',
          compact ? 'h-9 sm:h-10' : 'h-10 sm:h-11 md:h-12',
        )}
      />
    </Link>
  )
}
