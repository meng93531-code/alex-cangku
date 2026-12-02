import {
  Activity,
  Bell,
  FileText,
  Images,
  Inbox,
  LayoutDashboard,
  LogOut,
  Newspaper,
  Settings,
  Waypoints,
  LayoutTemplate,
} from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from './auth'

const navItems = [
  { to: '/admin', label: '总览', icon: LayoutDashboard, end: true },
  { to: '/admin/lines', label: 'AI 线路', icon: Waypoints },
  { to: '/admin/prompts', label: '提示词', icon: FileText },
  { to: '/admin/content', label: '网站内容', icon: LayoutTemplate },
  { to: '/admin/articles', label: '文章', icon: Newspaper },
  { to: '/admin/assets', label: '素材库', icon: Images },
  { to: '/admin/leads', label: '线索', icon: Inbox },
  { to: '/admin/logs', label: '调用日志', icon: Activity },
  { to: '/admin/alerts', label: '告警', icon: Bell },
  { to: '/admin/settings', label: '设置', icon: Settings },
]

export default function AdminLayout() {
  const { user, tenant, logout } = useAuth()

  return (
    <div className="min-h-screen bg-ink-950">
      <div className="mx-auto flex max-w-[1400px]">
        {/* 侧边栏 */}
        <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-ink-800 bg-white px-4 py-6 lg:flex">
          <div className="px-2">
            <p className="text-sm font-semibold text-ink-50">管理后台</p>
            <p className="mt-1 truncate text-xs text-ink-500">{tenant?.name ?? '—'}</p>
          </div>

          <nav className="mt-8 flex-1 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                      isActive
                        ? 'bg-accent-blue/10 text-accent-blue'
                        : 'text-ink-300 hover:bg-ink-800 hover:text-ink-50'
                    }`
                  }
                >
                  <Icon size={17} aria-hidden="true" />
                  {item.label}
                </NavLink>
              )
            })}
          </nav>

          <div className="border-t border-ink-800 pt-4">
            <p className="truncate px-3 text-xs text-ink-500">{user?.email}</p>
            <p className="mt-0.5 px-3 text-[11px] text-ink-400">{user?.role}</p>
            <button
              type="button"
              onClick={logout}
              className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-300 hover:bg-ink-800 hover:text-ink-50"
            >
              <LogOut size={16} aria-hidden="true" />
              退出登录
            </button>
          </div>
        </aside>

        {/* 主区域 */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8">
          {/* 移动端顶部导航 */}
          <div className="mb-5 flex gap-1.5 overflow-x-auto lg:hidden">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `shrink-0 rounded-lg px-3 py-2 text-xs whitespace-nowrap ${
                    isActive ? 'bg-accent-blue text-white' : 'bg-white text-ink-300'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
