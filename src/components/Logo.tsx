import type { SVGProps } from 'react'
import { Link } from 'react-router-dom'

interface LogoProps extends SVGProps<SVGSVGElement> {
  compact?: boolean
}

export function LogoSvg({ compact = false, className = '', ...props }: LogoProps) {
  return (
    <svg
      viewBox={compact ? '0 0 260 52' : '0 0 360 52'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <defs>
        <linearGradient id="zen-prism-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--eh-grad-1, #8b5cf6)" />
          <stop offset="55%" stopColor="var(--eh-grad-2, #22d3ee)" />
          <stop offset="100%" stopColor="#f43f5e" />
        </linearGradient>
      </defs>

      {/* Geometrik prizma Z amblemi */}
      <rect x="2" y="4" width="44" height="44" rx="12" fill="url(#zen-prism-grad)" />
      <path
        d="M14 16H34L17 36H34"
        stroke="#FFFFFF"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="16" r="2.2" fill="#fde047" />

      {/* ZEN */}
      <text
        x="58"
        y="30"
        fill="var(--eh-logo-title, var(--color-fg))"
        fontFamily="'Space Grotesk', var(--font-sans), sans-serif"
        fontWeight="700"
        fontSize="24"
        letterSpacing="-0.03em"
      >
        ZEN
      </text>

      {/* HABER MERKEZİ */}
      <text
        x="112"
        y="30"
        fill="var(--eh-logo-cyan, #22d3ee)"
        fontFamily="'Space Grotesk', var(--font-sans), sans-serif"
        fontWeight="600"
        fontSize={compact ? '17' : '19'}
        letterSpacing="0.01em"
      >
        {compact ? 'HABER' : 'HABER MERKEZİ'}
      </text>

      {/* Alt şerit */}
      {!compact && (
        <text
          x="59"
          y="45"
          fill="var(--eh-logo-sub, var(--color-muted))"
          fontFamily="var(--font-mono), monospace"
          fontSize="8.8"
          letterSpacing="0.14em"
        >
          YAPAY ZEKA · BİLİM · SİNEMA · KÜLTÜR
        </text>
      )}
    </svg>
  )
}

export function Logo({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return (
    <Link
      to="/"
      onClick={() => {
        if (window.location.pathname === '/') {
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }
      }}
      className={`group flex shrink-0 items-center transition-opacity hover:opacity-90 ${className}`}
      aria-label="ZEN Haber Merkezi"
    >
      <LogoSvg
        compact={compact}
        className={compact ? 'h-8 w-auto' : 'h-9 sm:h-10 w-auto'}
      />
    </Link>
  )
}

export const CHROMA = ['#8b5cf6', '#06b6d4', '#10b981', '#f43f5e']
