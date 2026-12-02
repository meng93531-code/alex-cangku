import { ArrowUpRight, Menu, UserRound, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../admin/auth'
import { SITE_CONFIG } from '../data/site'

export default function Header() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const { user, isStaff, loading } = useAuth()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <header className="sticky top-0 z-50 border-b border-ink-800/80 bg-ink-950/90 backdrop-blur-lg">
      <div className="page-container flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex shrink-0 items-center gap-3" aria-label={`${SITE_CONFIG.brand} 首页`}>
          {SITE_CONFIG.logoUrl ? (
            <img
              src={SITE_CONFIG.logoUrl}
              alt={SITE_CONFIG.brand}
              className="h-9 w-9 rounded-lg object-contain"
            />
          ) : (
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent-blue/15">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 17V7l7 7 7-7v10"
                  stroke="#4F8CFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          )}
          <span className="text-sm font-semibold tracking-tight text-ink-50 sm:text-base">
            {SITE_CONFIG.brandShort}
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
          {SITE_CONFIG.nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive ? 'text-accent-blue' : 'text-ink-300 hover:text-ink-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {!loading &&
            (user ? (
              <Link
                to={isStaff ? '/admin' : '/account'}
                className="hidden items-center gap-2 rounded-lg border border-ink-700 px-3 py-2 text-sm text-ink-200 transition-colors hover:border-accent-blue/60 hover:text-accent-blue sm:inline-flex"
                title={isStaff ? '进入管理后台' : '个人中心'}
              >
                <UserRound size={15} aria-hidden="true" />
                <span className="max-w-[7rem] truncate">{user.name || user.email}</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="hidden rounded-lg px-3 py-2 text-sm text-ink-300 transition-colors hover:text-accent-blue sm:inline-block"
              >
                登录 / 注册
              </Link>
            ))}
          <Link to="/contact" className="btn-primary hidden sm:inline-flex">
            联系我们 <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-lg border border-ink-700 text-ink-100 md:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? '关闭菜单' : '打开菜单'}
            aria-expanded={open}
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-ink-800 bg-ink-950 md:hidden">
          <nav className="page-container flex flex-col gap-1 py-4" aria-label="移动端导航">
            {SITE_CONFIG.nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-4 py-3 text-sm ${
                    isActive ? 'bg-accent-blue/10 text-accent-blue' : 'text-ink-200'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Link to="/contact" className="btn-primary mt-2">
              联系我们 <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link
              to={user ? (isStaff ? '/admin' : '/account') : '/login'}
              className="rounded-lg border border-ink-700 px-4 py-3 text-center text-sm text-ink-200"
            >
              {user ? (isStaff ? '进入管理后台' : '个人中心') : '登录 / 注册'}
            </Link>
          </nav>
        </div>
      )}
    </header>
  )
}
