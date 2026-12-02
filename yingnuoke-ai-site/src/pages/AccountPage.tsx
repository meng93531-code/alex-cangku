import { ArrowUpRight, Loader2, LogOut, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi, creationApi, type MyGeneration } from '../admin/api'
import { useAuth } from '../admin/auth'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

const CAPABILITY_LABEL: Record<string, string> = {
  'text-to-image': '文生图',
  'text-to-video': '文生视频',
  'marketing-plan': '营销方案',
  'video-editing': '智能剪辑',
  'background-music': '背景音乐',
  'cover-template': '封面模板',
  'auto-subtitle': '自动字幕',
}

const inputClass =
  'w-full rounded-lg border border-ink-700 bg-white px-4 py-3 text-sm text-ink-50 placeholder:text-ink-500 transition-colors focus:border-accent-blue focus:outline-none'

function formatTime(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('zh-CN', { hour12: false })
}

export default function AccountPage() {
  useDocumentMeta('个人中心', '查看剩余生成额度、历史记录与账号设置。')
  const { user, quota, logout, refreshUser } = useAuth()
  const navigate = useNavigate()

  const [items, setItems] = useState<MyGeneration[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState(user?.name ?? '')
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setName(user?.name ?? '')
  }, [user?.name])

  const loadHistory = useCallback(async () => {
    try {
      const res = await creationApi.history(12)
      setItems(res.items)
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const saveName = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await authApi.updateProfile(name.trim())
      await refreshUser()
      setNotice('称呼已更新')
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
    } finally {
      setBusy(false)
    }
  }

  const savePassword = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (newPassword.length < 8) {
      setError('新密码至少 8 位')
      return
    }
    setBusy(true)
    try {
      await authApi.changePassword(oldPassword, newPassword)
      setOldPassword('')
      setNewPassword('')
      setNotice('密码已修改，下次登录请用新密码')
    } catch (err) {
      setError(err instanceof Error ? err.message : '修改失败')
    } finally {
      setBusy(false)
    }
  }

  const remaining = quota?.remaining ?? 0
  const limit = quota?.limit ?? 0
  const unlimited = remaining < 0

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-12 sm:py-16">
          <span className="eyebrow">Personal Center</span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">个人中心</h1>
          <p className="mt-3 text-sm leading-7 text-ink-300">
            {user?.email}
            {user?.name ? ` · ${user.name}` : ''}
          </p>
        </div>
      </section>

      <section className="page-container py-10 sm:py-14">
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="card p-6">
            <p className="text-xs tracking-wider text-ink-500">剩余生成次数</p>
            <p className="mt-2 text-3xl font-semibold text-accent-blue">
              {unlimited ? '不限' : remaining}
              {!unlimited && <span className="ml-1 text-sm font-normal text-ink-400">/ {limit}</span>}
            </p>
            <Link to="/creation" className="mt-4 inline-flex items-center gap-1 text-xs text-accent-blue hover:underline">
              去创作 <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
          </div>
          <div className="card p-6">
            <p className="text-xs tracking-wider text-ink-500">已使用</p>
            <p className="mt-2 text-3xl font-semibold text-ink-50">{quota?.used ?? 0}</p>
            <p className="mt-4 text-xs text-ink-400">每成功生成一次扣 1 次</p>
          </div>
          <div className="card p-6">
            <p className="text-xs tracking-wider text-ink-500">账号类型</p>
            <p className="mt-2 text-lg font-semibold text-ink-50">
              {quota?.plan === 'visitor' ? '官网注册账号' : '内部账号'}
            </p>
            <p className="mt-4 text-xs text-ink-400">需要更多额度请联系我们开通</p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-50">最近生成</h2>
              <button
                type="button"
                onClick={() => {
                  setLoading(true)
                  void loadHistory()
                }}
                className="text-xs text-ink-400 hover:text-accent-blue"
              >
                刷新
              </button>
            </div>

            {loading ? (
              <p className="mt-8 flex items-center gap-2 text-xs text-ink-400">
                <Loader2 size={14} className="animate-spin" aria-hidden="true" /> 正在读取…
              </p>
            ) : items.length === 0 ? (
              <div className="mt-8 rounded-card border border-dashed border-ink-700 p-8 text-center">
                <Sparkles size={20} className="mx-auto text-ink-500" aria-hidden="true" />
                <p className="mt-3 text-xs leading-6 text-ink-500">
                  还没有生成记录，
                  <Link to="/creation" className="text-accent-blue hover:underline">
                    去创作一次
                  </Link>
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-ink-800">
                {items.map((item) => {
                  const image = item.result?.content && item.result.mimeType?.startsWith('image/')
                  return (
                    <li key={item.id} className="flex gap-4 py-4">
                      {image ? (
                        <img
                          src={item.result?.content}
                          alt="生成结果"
                          className="h-16 w-16 shrink-0 rounded-lg border border-ink-700 object-cover"
                        />
                      ) : (
                        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg border border-ink-700 bg-ink-950 text-ink-500">
                          <Sparkles size={18} aria-hidden="true" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded-pill bg-accent-blue/10 px-2 py-0.5 text-[11px] text-accent-blue">
                            {CAPABILITY_LABEL[item.capability] ?? item.capability}
                          </span>
                          <span
                            className={`text-[11px] ${
                              item.status === 'completed'
                                ? 'text-emerald-600'
                                : item.status === 'failed'
                                  ? 'text-red-600'
                                  : 'text-ink-400'
                            }`}
                          >
                            {item.status === 'completed' ? '已完成' : item.status === 'failed' ? '失败' : '生成中'}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-ink-300">{item.prompt || '—'}</p>
                        <p className="mt-1 text-[11px] text-ink-500">
                          {formatTime(item.createdAt)}
                          {item.durationMs ? ` · ${(item.durationMs / 1000).toFixed(1)} 秒` : ''}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="space-y-6">
            <form onSubmit={saveName} className="card p-6">
              <h2 className="text-sm font-semibold text-ink-50">账号信息</h2>
              <label htmlFor="name" className="mt-4 mb-2 block text-xs text-ink-300">
                称呼
              </label>
              <input id="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="怎么称呼你" />
              <button type="submit" className="btn-primary mt-4 w-full" disabled={busy}>
                保存称呼
              </button>
            </form>

            <form onSubmit={savePassword} className="card p-6">
              <h2 className="text-sm font-semibold text-ink-50">修改密码</h2>
              <label htmlFor="old-password" className="mt-4 mb-2 block text-xs text-ink-300">
                当前密码
              </label>
              <input
                id="old-password"
                type="password"
                autoComplete="current-password"
                className={inputClass}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                required
              />
              <label htmlFor="new-password" className="mt-3 mb-2 block text-xs text-ink-300">
                新密码
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                className={inputClass}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="至少 8 位"
                required
              />
              <button type="submit" className="btn-ghost mt-4 w-full" disabled={busy}>
                修改密码
              </button>
            </form>

            {(notice || error) && (
              <p
                className={`rounded-lg px-3 py-2 text-xs leading-5 ${
                  error ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {error || notice}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                logout()
                navigate('/', { replace: true })
              }}
              className="inline-flex items-center gap-2 text-xs text-ink-400 hover:text-red-600"
            >
              <LogOut size={14} aria-hidden="true" /> 退出登录
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
