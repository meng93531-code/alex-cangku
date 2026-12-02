import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AuthProvider, useAuth } from './admin/auth'
import AdminLayout from './admin/AdminLayout'
import AdminLoginPage from './admin/AdminLoginPage'
import AdminOverviewPage from './admin/AdminOverviewPage'
import AdminLinesPage from './admin/AdminLinesPage'
import AdminPromptsPage from './admin/AdminPromptsPage'
import AdminLeadsPage from './admin/AdminLeadsPage'
import AdminLogsPage from './admin/AdminLogsPage'
import AdminAlertsPage from './admin/AdminAlertsPage'
import AdminSettingsPage from './admin/AdminSettingsPage'
import AdminContentPage from './admin/AdminContentPage'
import AdminArticlesPage from './admin/AdminArticlesPage'
import AdminAssetsPage from './admin/AdminAssetsPage'
import RootLayout from './layouts/RootLayout'
import AboutPage from './pages/AboutPage'
import ContactPage from './pages/ContactPage'
import CreationDetailPage from './pages/CreationDetailPage'
import CreationPage from './pages/CreationPage'
import HomePage from './pages/HomePage'
import NotFoundPage from './pages/NotFoundPage'
import ProjectDetailPage from './pages/ProjectDetailPage'
import ProjectsPage from './pages/ProjectsPage'
import ServiceDetailPage from './pages/ServiceDetailPage'
import ServicesPage from './pages/ServicesPage'
import TeamPage from './pages/TeamPage'
import NewsPage from './pages/NewsPage'
import ArticleDetailPage from './pages/ArticleDetailPage'
import AccountPage from './pages/AccountPage'
import LoginPage from './pages/LoginPage'

/** 未登录访问后台页 → 跳登录；官网注册的成员账号 → 跳个人中心 */
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, isStaff } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-ink-950">
        <p className="text-sm text-ink-400">正在验证登录状态…</p>
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />
  }
  if (!isStaff) {
    return <Navigate to="/account" replace />
  }
  return <>{children}</>
}

/** 个人中心：必须登录，但不要求管理权限 */
function RequireUser({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-ink-950">
        <p className="text-sm text-ink-400">正在验证登录状态…</p>
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* 官网 */}
        <Route element={<RootLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/services/:id" element={<ServiceDetailPage />} />
          <Route path="/creation" element={<CreationPage />} />
          <Route path="/creation/:id" element={<CreationDetailPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:slug" element={<ArticleDetailPage kind="news" />} />
          <Route path="/case/:slug" element={<ArticleDetailPage kind="case" />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route
            path="/account"
            element={
              <RequireUser>
                <AccountPage />
              </RequireUser>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* 官网登录 / 注册（不含顶部导航，独立版式） */}
        <Route path="/login" element={<LoginPage />} />

        {/* 后台 */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<AdminOverviewPage />} />
          <Route path="lines" element={<AdminLinesPage />} />
          <Route path="prompts" element={<AdminPromptsPage />} />
          <Route path="content" element={<AdminContentPage />} />
          <Route path="articles" element={<AdminArticlesPage />} />
          <Route path="assets" element={<AdminAssetsPage />} />
          <Route path="leads" element={<AdminLeadsPage />} />
          <Route path="logs" element={<AdminLogsPage />} />
          <Route path="alerts" element={<AdminAlertsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
