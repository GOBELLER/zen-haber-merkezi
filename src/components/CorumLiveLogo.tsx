import { Logo } from './Logo'

export function CorumLiveLogo({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return <Logo compact={compact} className={className} />
}
