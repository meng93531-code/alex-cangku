import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { adminApi, type AdminOverview } from './api'
import { useToast } from '../components/Toast'

const circuitLabel: Record<string, { text: string; cls: string }> = {
  closed: { text: '正常', cls: 'bg-emerald-50 text-emerald-700' },
  half_open: { text: '回探中', cls: 'bg-amber-50 text-amber-700' },
  open: { text: '熔断', cls: 'bg-red-50 text-red-700' },
  dead: { text: '已失效', cls: 'bg-red-100 text-red-800' },
}

function fmtBytes(n: number) {
  if (!n) return '0 KB'
  if (n >= 1024 * 1024 * 1024) return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${Math.round(n / 1024)} KB`
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const { showToast } = useToast()

  const load = () => {
    setLoading(true)
    adminApi
      .overview()
      .then(setData)
      .catch((e) => showToast(e instanceof Error ? e.message : '加载失败'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    const timer = window.setInterval(load, 15000)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading && !data) {
    return <p className="text-sm text-ink-400">加载中…</p>
  }
  if (!data) return <p className="text-sm text-ink-400">暂无数据</p>

  const { metrics, service, lines, recentAlerts, recentLeads, storage, policy } = data
  const abnormal = lines.filter((l) => l.circuit !== 'closed' || l.healthScore < 60)
  const quotaText =
    metrics.quotaLimit < 0 ? `不限量（已用 ${metrics.quotaUsed}）` : `${metrics.quotaUsed} / ${metrics.quotaLimit}`

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink-50">总览</h1>
          <p className="mt-1 text-xs text-ink-500">
            服务运行 {Math.floor(service.uptimeSeconds / 60)} 分钟 · 版本 {service.version} · 每 15 秒自动刷新
            · 失败 {policy.failureThreshold} 次即切备用，{Math.round(policy.recoveryIntervalMs / 1000)} 秒回试
          </p>
        </div>
        <button type="button" onClick={load} className="btn-ghost text-xs">
          <RefreshCw size={14} aria-hidden="true" /> 刷新
        </button>
      </header>

      {/* 关键指标 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: '24h 调用次数', value: metrics.calls24h },
          {
            label: '24h 成功率',
            value: metrics.successRate24h === null ? '—' : `${metrics.successRate24h}%`,
          },
          { label: '24h 失败次数', value: metrics.failed24h },
          { label: '平均响应', value: metrics.calls24h > 0 ? `${metrics.avgLatencyMs24h} ms` : '—' },
          { label: '试用额度', value: quotaText },
          { label: '存储占用', value: fmtBytes(storage.storageBytes) },
          { label: '数据库', value: fmtBytes(storage.dbBytes) },
          {
            label: '近期备份',
            value: storage.lastBackupAt ? new Date(storage.lastBackupAt).toLocaleDateString('zh-CN') : '尚未备份',
          },
        ].map((item) => (
          <div key={item.label} className="rounded-card border border-ink-700 bg-white p-4">
            <p className="text-xs text-ink-500">{item.label}</p>
            <p className="mt-2 font-mono text-xl font-semibold text-ink-50">{item.value}</p>
          </div>
        ))}
      </div>

      {/* 异常提示 */}
      {abnormal.length > 0 && (
        <div className="rounded-card border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-semibold text-red-700">
            有 {abnormal.length} 条线路状态异常，请及时处理
          </p>
          <ul className="mt-2 space-y-1 text-xs text-red-600">
            {abnormal.map((l) => (
              <li key={l.id}>
                {l.name}：{circuitLabel[l.circuit]?.text ?? l.circuit}
                {l.circuit === 'open' && l.msUntilRetry > 0
                  ? `（${Math.ceil(l.msUntilRetry / 1000)} 秒后回探）`
                  : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 线路状态 */}
      <section className="rounded-card border border-ink-700 bg-white">
        <div className="border-b border-ink-800 px-5 py-4">
          <h2 className="text-sm font-semibold text-ink-50">AI 线路状态</h2>
        </div>
        <div className="divide-y divide-ink-800">
          {lines.map((line) => (
            <div key={line.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink-50">
                  {line.name}
                  {line.isPrimary && (
                    <span className="ml-2 rounded bg-accent-blue/10 px-1.5 py-0.5 text-[10px] text-accent-blue">
                      主线路
                    </span>
                  )}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-ink-500">
                  {line.provider} · {line.model} · {line.capability}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-ink-500">健康 {line.healthScore}</span>
                <span className={`rounded px-2 py-0.5 ${circuitLabel[line.circuit]?.cls ?? 'bg-ink-800'}`}>
                  {circuitLabel[line.circuit]?.text ?? line.circuit}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 最近告警 */}
        <section className="rounded-card border border-ink-700 bg-white">
          <div className="border-b border-ink-800 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink-50">最近告警</h2>
          </div>
          <div className="divide-y divide-ink-800">
            {recentAlerts.length === 0 && (
              <p className="px-5 py-6 text-xs text-ink-400">暂无告警</p>
            )}
            {recentAlerts.map((a) => (
              <div key={a.id} className="px-5 py-3">
                <p className="text-sm text-ink-50">{a.title}</p>
                <p className="mt-1 line-clamp-2 text-[11px] text-ink-500">{a.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 最近线索 */}
        <section className="rounded-card border border-ink-700 bg-white">
          <div className="border-b border-ink-800 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink-50">最近咨询</h2>
          </div>
          <div className="divide-y divide-ink-800">
            {recentLeads.length === 0 && (
              <p className="px-5 py-6 text-xs text-ink-400">暂无咨询</p>
            )}
            {recentLeads.map((l) => (
              <div key={l.id} className="px-5 py-3">
                <p className="text-sm text-ink-50">
                  {l.name}
                  {l.company ? ` · ${l.company}` : ''}
                </p>
                <p className="mt-1 text-[11px] text-ink-500">{l.contact}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
