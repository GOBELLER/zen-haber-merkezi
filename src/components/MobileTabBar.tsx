import { NavLink, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import { Icon } from './Icon'
import { useStore } from '../lib/store'
import { bus, EVENTS } from '../lib/bus'

const TABS = [
  { to: '/', label: 'Vitrin', icon: 'Sparkles' as const, end: true },
  { to: '/feed', label: 'Akış', icon: 'TrendingUp' as const, end: false },
  { to: '/gazete', label: 'eGazete', icon: 'Newspaper' as const, end: false },
  { to: '/kategoriler', label: 'Kategoriler', icon: 'Compass' as const, end: false },
]

export function MobileTabBar() {
  const { pathname } = useLocation()
  const { signedIn, user } = useStore()

  if (pathname.startsWith('/hikaye')) return null

  return (
    <nav
      aria-label="Alt gezinme"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/92 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex w-full max-w-md items-stretch justify-between px-1.5 py-1.5">
        {TABS.map((tab) => (
          <li key={tab.to} className="min-w-0 flex-1">
            <NavLink
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                clsx(
                  'flex flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[0.625rem] font-medium transition',
                  isActive ? 'text-primary font-semibold' : 'text-faint hover:text-muted',
                )
              }
            >
              <Icon name={tab.icon} size={18} />
              <span className="max-w-full truncate">{tab.label}</span>
            </NavLink>
          </li>
        ))}

        <li className="min-w-0 flex-1">
          {signedIn ? (
            <NavLink
              to="/profil"
              className={({ isActive }) =>
                clsx(
                  'flex flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[0.625rem] font-medium transition',
                  isActive ? 'text-primary font-semibold' : 'text-faint hover:text-muted',
                )
              }
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt=""
                  className="size-[18px] rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[0.5625rem] font-bold text-primary-fg">
                  {(user?.name || user?.email || '?').trim().charAt(0).toLocaleUpperCase('tr')}
                </span>
              )}
              <span className="max-w-full truncate">Profil</span>
            </NavLink>
          ) : (
            <button
              type="button"
              onClick={() => bus.emit(EVENTS.openLogin)}
              className="flex w-full flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[0.625rem] font-medium text-faint transition hover:text-muted"
            >
              <Icon name="User" size={18} />
              <span className="max-w-full truncate">Giriş</span>
            </button>
          )}
        </li>
      </ul>
    </nav>
  )
}
