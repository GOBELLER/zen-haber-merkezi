import { NavLink, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { categories } from '../data/categories'
import { useStore } from '../lib/store'
import { Icon } from './Icon'
import { Logo } from './Logo'
import { bus, EVENTS } from '../lib/bus'

const PRIMARY_LINKS = [
  { to: '/', label: 'Vitrin', icon: 'Sparkles', end: true },
  { to: '/feed', label: 'Akış', icon: 'ListFilter', end: false },
  { to: '/gazete', label: 'eGazete', icon: 'Newspaper', end: false },
  { to: '/mansetler', label: 'Manşetler', icon: 'BookOpen', end: false },
  { to: '/kose', label: 'Köşe', icon: 'Feather', end: false },
  { to: '/podcast', label: 'Podcast', icon: 'Mic', end: false },
] as const

export function TopBar({
  onOpenDrawer,
  onOpenLogin,
  onOpenSearch,
}: {
  onOpenDrawer: () => void
  onOpenLogin: () => void
  onOpenSearch: () => void
}) {
  const { t } = useTranslation()
  const { resolvedTheme, setTheme, hiddenCategories, signedIn, user } = useStore()

  const visible = categories.filter((c) => !hiddenCategories.includes(c.slug))
  const todayLabel = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  }).format(new Date())

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/92 backdrop-blur-xl">
      {/* Üst Masthead Katmanı */}
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-3 sm:px-5">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label={t('nav.menu')}
          className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition hover:text-fg lg:hidden"
        >
          <Icon name="Menu" size={18} />
        </button>

        {/* Saf Görsel Logo (yazısız) */}
        <Logo />

        {/* Ana Editoryal Gezinme */}
        <nav
          aria-label="Ana gezinme"
          className="ml-3 hidden items-center gap-0.5 rounded-full border border-line bg-surface/80 p-1 lg:flex"
        >
          {PRIMARY_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.8rem] font-semibold tracking-tight whitespace-nowrap transition-all',
                  isActive
                    ? 'bg-primary text-primary-fg shadow-sm'
                    : 'text-muted hover:bg-surface-2 hover:text-fg',
                )
              }
            >
              <Icon name={item.icon} size={14} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Sağ Araç Çubuğu */}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenSearch}
            title="Ara (Ctrl+K)"
            aria-label={t('common.search')}
            className="flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-muted transition hover:border-primary/40 hover:text-fg"
          >
            <Icon name="Search" size={15} />
            <span className="hidden text-[0.78rem] sm:inline">Ara</span>
            <kbd className="hidden rounded bg-surface-2 px-1.5 py-0.5 text-[0.625rem] font-semibold text-faint xl:inline-block">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => bus.emit(EVENTS.openStories)}
            title="Hikâyeler"
            aria-label="Hikâyeler"
            className="hidden size-9 place-items-center rounded-full border border-transparent text-muted transition hover:border-line hover:bg-surface hover:text-fg md:grid"
          >
            <Icon name="Play" size={16} />
          </button>

          <button
            type="button"
            onClick={() => {
              if (resolvedTheme === 'light') setTheme('sepia')
              else if (resolvedTheme === 'sepia') setTheme('dark')
              else setTheme('light')
            }}
            title={
              resolvedTheme === 'light'
                ? 'Aydınlık mod (Sepya için tıkla)'
                : resolvedTheme === 'sepia'
                  ? 'Sepya mod (Karanlık için tıkla)'
                  : 'Karanlık mod (Aydınlık için tıkla)'
            }
            aria-label="Tema değiştir"
            className="grid size-9 place-items-center rounded-full border border-transparent text-muted transition hover:border-line hover:bg-surface hover:text-fg"
          >
            <Icon
              name={
                resolvedTheme === 'light'
                  ? 'Sun'
                  : resolvedTheme === 'sepia'
                    ? 'BookOpen'
                    : 'Moon'
              }
              size={16}
            />
          </button>

          <Link
            to="/kaydedilenler"
            aria-label="Kaydedilenler"
            title="Kaydedilenler"
            className="hidden size-9 place-items-center rounded-full border border-transparent text-muted transition hover:border-line hover:bg-surface hover:text-fg xl:grid"
          >
            <Icon name="Bookmark" size={16} />
          </Link>

          <Link
            to="/ayarlar"
            aria-label="Ayarlar"
            title="Ayarlar"
            className="hidden size-9 place-items-center rounded-full border border-transparent text-muted transition hover:border-line hover:bg-surface hover:text-fg xl:grid"
          >
            <Icon name="Settings" size={16} />
          </Link>

          {signedIn ? (
            <Link
              to="/profil"
              className="ml-1 flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 transition hover:border-primary/40 hover:bg-surface-2 max-lg:size-9 max-lg:border-0 max-lg:p-0"
              title={user?.name ? `${user.name} · ${user.email}` : 'Profil'}
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt=""
                  className="size-7 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="grid size-7 place-items-center rounded-full bg-primary text-[0.6875rem] font-bold text-primary-fg">
                  {(user?.name || user?.email || '?').trim().charAt(0).toLocaleUpperCase('tr')}
                </span>
              )}
              <span className="hidden max-w-[105px] truncate text-[0.78rem] font-semibold text-fg lg:inline">
                {user?.name || user?.email || 'Profil'}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              aria-label={t('nav.signIn')}
              className="ml-1 rounded-full bg-fg px-4 py-1.5 text-[0.78rem] font-semibold text-bg transition hover:opacity-90 max-lg:grid max-lg:size-9 max-lg:place-items-center max-lg:p-0"
            >
              <span className="max-lg:hidden">{t('nav.signIn')}</span>
              <span className="hidden max-lg:inline max-lg:text-[0.6875rem] max-lg:font-bold">G</span>
            </button>
          )}
        </div>
      </div>

      {/* Alt Kategori Şeridi (Editoryal Ribon) */}
      <div className="border-t border-line-soft bg-surface/65">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-3 py-1.5 sm:px-5">
          <nav
            aria-label="Kategoriler"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto"
          >
            {visible.map((c) => (
              <NavLink
                key={c.slug}
                to={`/kategori/${c.slug}`}
                className={({ isActive }) =>
                  clsx(
                    'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[0.76rem] font-medium whitespace-nowrap transition-all',
                    isActive
                      ? 'bg-fg font-semibold text-bg'
                      : 'text-muted hover:bg-surface-2 hover:text-fg',
                  )
                }
              >
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: c.color }}
                />
                {c.name}
              </NavLink>
            ))}
            <NavLink
              to="/kategoriler"
              className={({ isActive }) =>
                clsx(
                  'flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[0.75rem] font-medium whitespace-nowrap transition',
                  isActive ? 'bg-fg text-bg' : 'text-faint hover:bg-surface-2 hover:text-fg',
                )
              }
            >
              Tümü
              <Icon name="ArrowRight" size={12} />
            </NavLink>
          </nav>

          <div className="hidden shrink-0 items-center gap-2 text-[0.7rem] font-medium text-faint xl:flex">
            <span className="inline-block size-1.5 rounded-full bg-primary" />
            <span className="capitalize">{todayLabel}</span>
          </div>
        </div>
      </div>
    </header>
  )
}
