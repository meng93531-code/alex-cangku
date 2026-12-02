import { useEffect, useState } from 'react'
import { adminApi, type CallLogItem, type LineEventItem } from './api'
import { useToast } from '../components/Toast'

export default function AdminLogsPage() {
  const [tab, setTab] = useState<'calls' | 'events'>('calls')
  const [calls, setCalls] = useState<CallLogItem[]>([])
  const [events, setEvents] = useState<LineEventItem[]>([])
  const { showToast } = useToast()

  useEffect(() => {
    adminApi
      .logs(80)
      .then((r) => setCalls(r.items))
      .catch((e) => showToast(e instanceof Error ? e.message : '加载失败'))
    adminApi
      .events(80)
      .then((r) => setEvents(r.items))
      .catch(() => {})
  }, [])

  const eventLabel: Record<string, string> = {
    circuit_open: '熔断',
    half_open: '回探',
    recover: '恢复',
    dead: '失效',
    failover: '线路切换',
    manual_reset: '手动复位',
    probe_fail: '回探失败',
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-ink-50">调用日志</h1>
        <p className="mt-1 text-xs text-ink-500">记录每次请求的线路、结果、耗时与重试次数</p>
      </header>

      <div className="flex gap-2">
        {[
          { id: 'calls' as const, label: '调用记录' },
          { id: 'events' as const, label: '线路事件' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs ${
              tab === t.id ? 'bg-accent-blue text-white' : 'bg-white text-ink-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'calls' ? (
        <div className="overflow-x-auto rounded-card border border-ink-700 bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-ink-800 text-xs text-ink-500">
              <tr>
                <th className="px-4 py-3 font-medium">时间</th>
                <th className="px-4 py-3 font-medium">结果</th>
                <th className="px-4 py-3 font-medium">尝试</th>
                <th className="px-4 py-3 font-medium">耗时</th>
                <th className="px-4 py-3 font-medium">模型</th>
                <th className="px-4 py-3 font-medium">错误</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {calls.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-[11px] text-ink-500">
                    {new Date(log.createdAt).toLocaleString('zh-CN')}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] ${
                        log.isSuccess ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {log.isSuccess ? '成功' : '失败'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-ink-300">第 {log.attemptIndex} 次</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-ink-400">{log.responseTimeMs}ms</td>
                  <td className="px-4 py-2.5 text-[11px] text-ink-400">{log.model || '—'}</td>
                  <td className="max-w-[240px] truncate px-4 py-2.5 text-[11px] text-ink-500">
                    {log.errorMessage ?? '—'}
                  </td>
                </tr>
              ))}
              {calls.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-ink-400">
                    暂无调用记录
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-2">
          {events.map((e) => (
            <div key={e.id} className="flex gap-3 rounded-card border border-ink-700 bg-white px-4 py-3">
              <span className="rounded bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300">
                {eventLabel[e.eventType] ?? e.eventType}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-ink-50">{e.message ?? '—'}</p>
                <p className="mt-0.5 text-[10px] text-ink-500">
                  {new Date(e.createdAt).toLocaleString('zh-CN')}
                </p>
              </div>
            </div>
          ))}
          {events.length === 0 && <p className="text-xs text-ink-400">暂无线路事件</p>}
        </div>
      )}
    </div>
  )
}
