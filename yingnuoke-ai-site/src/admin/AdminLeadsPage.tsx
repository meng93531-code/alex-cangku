import { useEffect, useState } from 'react'
import { adminApi, type LeadItem } from './api'
import { useToast } from '../components/Toast'

const statusMap: Record<string, { label: string; cls: string }> = {
  new: { label: '待联系', cls: 'bg-blue-50 text-blue-700' },
  contacted: { label: '已联系', cls: 'bg-amber-50 text-amber-700' },
  converted: { label: '已转化', cls: 'bg-emerald-50 text-emerald-700' },
  lost: { label: '已流失', cls: 'bg-ink-800 text-ink-400' },
}

const filters = [
  { id: '', label: '全部' },
  { id: 'new', label: '待联系' },
  { id: 'contacted', label: '已联系' },
  { id: 'converted', label: '已转化' },
  { id: 'lost', label: '已流失' },
]

export default function AdminLeadsPage() {
  const [items, setItems] = useState<LeadItem[]>([])
  const [filter, setFilter] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const { showToast } = useToast()

  const load = (status = filter) => {
    adminApi
      .leads(status || undefined)
      .then((r) => setItems(r.items))
      .catch((e) => showToast(e instanceof Error ? e.message : '加载失败'))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter])

  const changeStatus = async (id: string, status: string) => {
    try {
      await adminApi.updateLead(id, { status })
      showToast('状态已更新')
      load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '更新失败')
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-ink-50">客户线索</h1>
        <p className="mt-1 text-xs text-ink-500">来自官网咨询表单的客户信息</p>
      </header>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs ${
              filter === f.id
                ? 'border-accent-blue/60 bg-accent-blue/10 text-accent-blue'
                : 'border-ink-700 bg-white text-ink-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-card border border-ink-700 bg-white">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-ink-800 text-xs text-ink-500">
            <tr>
              <th className="px-4 py-3 font-medium">联系人</th>
              <th className="px-4 py-3 font-medium">公司</th>
              <th className="px-4 py-3 font-medium">联系方式</th>
              <th className="px-4 py-3 font-medium">意向</th>
              <th className="px-4 py-3 font-medium">状态</th>
              <th className="px-4 py-3 font-medium">时间</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-800">
            {items.map((lead) => (
              <tr
                key={lead.id}
                className="cursor-pointer hover:bg-ink-950/40"
                onClick={() => setExpanded(expanded === lead.id ? null : lead.id)}
              >
                <td className="px-4 py-3">
                  <p className="text-ink-50">{lead.name}</p>
                  {expanded === lead.id && lead.message && (
                    <p className="mt-2 max-w-sm whitespace-pre-wrap text-[11px] leading-5 text-ink-500">
                      {lead.message}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-ink-300">{lead.company ?? '—'}</td>
                <td className="px-4 py-3 text-xs text-ink-300">{lead.contact}</td>
                <td className="px-4 py-3 text-xs text-ink-300">
                  {lead.interestedServices?.join(' / ') || '—'}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={lead.status}
                    onChange={(e) => changeStatus(lead.id, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className={`rounded border-0 px-2 py-1 text-[11px] ${statusMap[lead.status]?.cls ?? ''}`}
                  >
                    <option value="new">待联系</option>
                    <option value="contacted">已联系</option>
                    <option value="converted">已转化</option>
                    <option value="lost">已流失</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-[11px] text-ink-500">
                  {new Date(lead.createdAt).toLocaleString('zh-CN')}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-ink-400">
                  暂无线索
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
