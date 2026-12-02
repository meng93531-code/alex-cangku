import { ArrowLeft, CheckCircle2, Loader2, Sparkles } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { authApi } from '../admin/api'
import { useAuth } from '../admin/auth'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

type Tab = 'login' | 'register'

const inputClass =
  'w-full rounded-lg border border-ink-700 bg-white px-4 py-3 text-sm text-ink-50 placeholder:text-ink-500 transition-colors focus:border-accent-blue focus:outline-none'

export default function LoginPage() {
  useDocumentMeta('登录 / 注册', '登录英诺克 AI 创作账号，或使用邮箱注册新账号。')
  const { login, signup, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [tab, setTab] = useState<Tab>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [hint, setHint] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sending, setSending] = useState(false)
  const [countdown, setCountdown] = useState(0)

  const redirectTo = (location.state as { from?: string } | null)?.from || '/creation'

  useEffect(() => {
    if (user) navigate(redirectTo, { replace: true })
  }, [user, navigate, redirectTo])

  useEffect(() => {
    if (countdown <= 0) return
    const timer = window.setTimeout(() => setCountdown((n) => n - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [countdown])

  const switchTab = (next: Tab) => {
    setTab(next)
    setError('')
    setHint('')
  }

  const sendCode = async () => {
    setError('')
    setHint('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('请先填写正确的邮箱地址')
      return
    }
    setSending(true)
    try {
      const res = await authApi.sendCode(email.trim())
      setCountdown(60)
      if (res.devCode) {
        // 未配 SMTP 的过渡期：验证码直接回显并自动填入，保证注册流程可用
        setCode(res.devCode)
        setHint(`测试模式：验证码 ${res.devCode} 已自动填入。配好邮件服务后会改为发送到邮箱。`)
      } else {
        setHint(`验证码已发送到 ${email.trim()}，10 分钟内有效`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '验证码发送失败')
    } finally {
      setSending(false)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      if (tab === 'login') {
        await login(email.trim(), password)
      } else {
        if (code.trim().length !== 6) throw new Error('请输入 6 位验证码')
        if (password.length < 8) throw new Error('密码至少 8 位')
        if (password !== confirm) throw new Error('两次输入的密码不一致')
        await signup({ email: email.trim(), code: code.trim(), password, name: name.trim() || undefined })
      }
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请稍后再试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950">
      <div className="grid-bg absolute inset-0 opacity-60" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-[1200px] flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3" aria-label="返回首页">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent-blue/15">
              <Sparkles size={18} className="text-accent-blue" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-ink-50">英诺克 AI 创作</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-ink-400 hover:text-accent-blue">
            <ArrowLeft size={13} aria-hidden="true" />
            返回官网
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">
            <div className="rounded-card border border-ink-700 bg-white p-7 shadow-card sm:p-8">
              <div className="flex rounded-lg bg-ink-950 p-1">
                {(['login', 'register'] as Tab[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => switchTab(item)}
                    className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                      tab === item ? 'bg-white text-accent-blue shadow-sm' : 'text-ink-400 hover:text-ink-200'
                    }`}
                    aria-pressed={tab === item}
                  >
                    {item === 'login' ? '登录' : '注册'}
                  </button>
                ))}
              </div>

              <h1 className="mt-6 text-lg font-semibold text-ink-50">
                {tab === 'login' ? '登录账号' : '用邮箱注册'}
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-ink-400">
                {tab === 'login'
                  ? '登录后可使用真实 AI 生成，未注册请先切换到「注册」。'
                  : '注册后赠送 3 次 AI 生成，验证码会发到你的邮箱。'}
              </p>

              <form onSubmit={submit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="email" className="mb-2 block text-sm text-ink-200">
                    邮箱
                  </label>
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

                {tab === 'register' && (
                  <div>
                    <label htmlFor="code" className="mb-2 block text-sm text-ink-200">
                      邮箱验证码
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="code"
                        inputMode="numeric"
                        maxLength={6}
                        className={inputClass}
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="6 位数字"
                        required
                      />
                      <button
                        type="button"
                        onClick={sendCode}
                        disabled={sending || countdown > 0}
                        className="shrink-0 rounded-lg border border-ink-700 px-4 text-sm font-medium text-accent-blue transition-colors hover:border-accent-blue/60 disabled:cursor-not-allowed disabled:text-ink-500"
                      >
                        {sending ? '发送中…' : countdown > 0 ? `${countdown}s` : '发送验证码'}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="password" className="mb-2 block text-sm text-ink-200">
                    密码
                  </label>
                  <input
                    id="password"
                    type="password"
                    autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                    className={inputClass}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === 'login' ? '请输入密码' : '至少 8 位'}
                    required
                  />
                </div>

                {tab === 'register' && (
                  <>
                    <div>
                      <label htmlFor="confirm" className="mb-2 block text-sm text-ink-200">
                        确认密码
                      </label>
                      <input
                        id="confirm"
                        type="password"
                        autoComplete="new-password"
                        className={inputClass}
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        placeholder="再输入一次"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="name" className="mb-2 block text-sm text-ink-200">
                        称呼 <span className="text-ink-500">（可选）</span>
                      </label>
                      <input
                        id="name"
                        className={inputClass}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="怎么称呼你"
                      />
                    </div>
                  </>
                )}

                {error && (
                  <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs leading-5 text-red-600">
                    {error}
                  </p>
                )}
                {hint && !error && (
                  <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-700">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{hint}</span>
                  </p>
                )}

                <button type="submit" className="btn-primary w-full" disabled={submitting || sending}>
                  {submitting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                      {tab === 'login' ? '登录中…' : '注册中…'}
                    </>
                  ) : tab === 'login' ? (
                    '登录'
                  ) : (
                    '注册并开始创作'
                  )}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-ink-500">
                {tab === 'login' ? (
                  <>
                    还没有账号？
                    <button type="button" onClick={() => switchTab('register')} className="ml-1 text-accent-blue hover:underline">
                      用邮箱注册
                    </button>
                  </>
                ) : (
                  <>
                    已有账号？
                    <button type="button" onClick={() => switchTab('login')} className="ml-1 text-accent-blue hover:underline">
                      直接登录
                    </button>
                  </>
                )}
              </p>
            </div>

            <p className="mt-4 text-center text-[11px] leading-5 text-ink-500">
              需要企业账号或更多生成额度？
              <Link to="/contact" className="ml-1 text-accent-blue hover:underline">
                联系我们
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
