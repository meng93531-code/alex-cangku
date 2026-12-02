import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../admin/auth'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export default function AdminLoginPage() {
  useDocumentMeta('后台登录', '管理后台登录')
  const { login, user, logout } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    navigate('/admin', { replace: true })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await login(email.trim(), password)
      // 官网注册的访客账号不允许进后台，直接退回，不给「登录成功」的错觉
      if (res.user.role !== 'owner' && res.user.role !== 'admin') {
        logout()
        setError('该账号是访客账号，没有后台权限。请从官网登录页登录。')
        return
      }
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败')
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass =
    'w-full rounded-lg border border-ink-700 bg-white px-4 py-3 text-sm text-ink-50 placeholder:text-ink-500 focus:border-accent-blue focus:outline-none'

  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-5">
      <div className="w-full max-w-sm">
        <div className="rounded-card border border-ink-700 bg-white p-8">
          <h1 className="text-lg font-semibold text-ink-50">管理后台登录</h1>
          <p className="mt-2 text-sm text-ink-400">仅限授权账号访问</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm text-ink-200">邮箱</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                className={inputClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-2 block text-sm text-ink-200">密码</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                className={inputClass}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                required
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                {error}
              </p>
            )}

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? '登录中…' : '登录'}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-[11px] leading-5 text-ink-500">
          没有后台账号？
          <Link to="/login" className="ml-1 text-accent-blue hover:underline">
            去官网注册
          </Link>
        </p>
      </div>
    </div>
  )
}
