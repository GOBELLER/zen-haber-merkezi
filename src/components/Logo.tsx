import { Link } from 'react-router-dom'
import clsx from 'clsx'

/**
 * ZEN Haber Merkezi ana görsel logosu (public/logo.png).
 * Aydınlık ve sepya temalarda sıcak kağıt dokusuyla bütünleşir;
 * karanlık temada zarif sıcak fildişi bir çerçeve içinde net okunur.
 */
export function Logo({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return (
    <Link
      to="/"
      aria-label="ZEN Haber Merkezi"
      className={clsx(
        'group inline-flex shrink-0 items-center select-none rounded-xl transition-transform duration-200 hover:opacity-95 active:scale-[0.98]',
        'dark:bg-[#f7f4ee] dark:px-2 dark:py-0.5 dark:ring-1 dark:ring-[#e06d44]/35 dark:shadow-sm',
        className,
      )}
    >
      <img
        src="/logo.png"
        alt="ZEN Haber Merkezi"
        draggable={false}
        className={clsx(
          'w-auto object-contain',
          compact ? 'h-9 sm:h-10' : 'h-11 sm:h-12',
        )}
      />
    </Link>
  )
}
