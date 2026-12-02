import { useEffect, useState } from 'react'
import { adminApi, type AlertItem } from './api'
import { useToast } from '../components/Toast'

const levelMap: Record<string, { label: string; cls: string }> = {
  info: { label: '提示', cls: 'bg-blue-50 text-blue-700' },
  warning: { label: '警告', cls: 'bg-amber-50 text-amber-700' },
  critical: { label: '严重', cls: 'bg-red-50 text-red-700' },
}

export default function AdminAlertsPage() {
  const [items, setItems] = useState<AlertItem[]>([])
  const [unread, setUnread] = useState(0)
  const { showToast } = useToast()

  const load = () => {
    adminApi
      .alerts()
      .then((r) => {
        setItems(r.items)
        setUnread(r.unread)
      })
      .catch((e) => showToast(e instanceof Error ? e.message : '加载失败'))
  }

  useEffect(() => {
    load()
  }, [])

  const markRead = async (id: string) => {
    try {
      await adminApi.readAlert(id)
      load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '操作失败')
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-ink-50">
          告警 {unread > 0 && <span className="ml-2 text-sm text-red-600">({unread} 条未读)</span>}
        </h1>
        <p className="mt-1 text-xs text-ink-500">
          线路熔断、全部不可用、线索到达等事件会在这里汇总
        </p>
      </header>

      <div className="space-y-2">
        {items.map((a) => (
          <div
            key={a.id}
            className={`rounded-card border p-4 ${
              a.isRead ? 'border-ink-700 bg-white' : 'border-accent-blue/30 bg-accent-blue/5'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`rounded px-2 py-0.5 text-[11px] ${levelMap[a.level]?.cls ?? ''}`}>
                    {levelMap[a.level]?.label ?? a.level}
                  </span>
                  <p className="text-sm text-ink-50">{a.title}</p>
                </div>
                {a.detail && (
                  <p className="mt-2 whitespace-pre-wrap text-[11px] leading-5 text-ink-500">{a.detail}</p>
                )}
                <p className="mt-2 text-[10px] text-ink-400">
                  {new Date(a.createdAt).toLocaleString('zh-CN')} · 来源 {a.source ?? '系统'}
                </p>
              </div>
              {!a.isRead && (
                <button type="button" onClick={() => markRead(a.id)} className="btn-ghost text-xs">
                  标记已读
                </button>
              )}
            </div>
          </div>
        ))}
        {items.length === 0 && <p className="text-xs text-ink-400">暂无告警</p>}
      </div>
    </div>
  )
}
