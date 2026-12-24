import { Link } from 'react-router-dom'
import clsx from 'clsx'

/**
 * Kurumsal vektör SVG logo.
 * Gereksiz suluboya/grid arka planlarından arındırılmış minimalist Enso halkası
 * ve keskin tipografik "ZEN HABER MERKEZİ" logotipi.
 * Aydınlık, sepya ve karanlık temalara currentColor ile doğal uyum sağlar.
 */
export function Logo({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return (
    <Link
      to="/"
      aria-label="ZEN Haber Merkezi"
      className={clsx(
        'group inline-flex shrink-0 items-center gap-2.5 select-none rounded-lg transition-opacity duration-200 hover:opacity-90 active:scale-[0.98]',
        className,
      )}
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className={clsx('shrink-0', compact ? 'size-8' : 'size-9 sm:size-10')}
      >
        <circle
          cx="24"
          cy="24"
          r="19"
          stroke="#E06D44"
          strokeWidth="3.5"
          strokeDasharray="93 27"
          strokeLinecap="round"
          transform="rotate(-118 24 24)"
          className="transition-transform duration-500 ease-out origin-center group-hover:rotate-[10deg]"
        />
        <circle cx="39" cy="11.2" r="2.75" fill="#E06D44" />
        <path
          d="M16 17H32L16.5 31H32.5"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-fg"
        />
      </svg>

      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-sans text-[1.18rem] font-black tracking-[0.14em] text-fg sm:text-[1.28rem]">
            ZEN
          </span>
          <span className="mt-0.5 flex items-center gap-1.5">
            <span className="h-[1.5px] w-2.5 rounded-full bg-primary" />
            <span className="text-[0.58rem] font-bold tracking-[0.22em] text-muted uppercase sm:text-[0.6rem]">
              Haber Merkezi
            </span>
          </span>
        </span>
      )}
    </Link>
  )
}
