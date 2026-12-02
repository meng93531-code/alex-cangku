import { useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { adminApi, type PromptItem } from './api'
import { useToast } from '../components/Toast'

export default function AdminPromptsPage() {
  const [items, setItems] = useState<PromptItem[]>([])
  const [selected, setSelected] = useState<PromptItem | null>(null)
  const [draft, setDraft] = useState('')
  const [weight, setWeight] = useState(0)
  const { showToast } = useToast()

  const load = () => {
    adminApi
      .prompts()
      .then((r) => {
        setItems(r.items)
        if (!selected && r.items.length > 0) {
          setSelected(r.items[0])
          setDraft(r.items[0].systemPrompt)
        }
      })
      .catch((e) => showToast(e instanceof Error ? e.message : '加载失败'))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pick = (item: PromptItem) => {
    setSelected(item)
    setDraft(item.systemPrompt)
    setWeight(item.trafficWeight)
  }

  const save = async () => {
    if (!selected) return
    try {
      await adminApi.updatePrompt(selected.id, { systemPrompt: draft, trafficWeight: weight })
      showToast('已保存（热更新，无需重启；灰度比例立即生效）')
      load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败')
    }
  }

  const activate = async (item: PromptItem) => {
    if (!window.confirm(`将「${item.name} v${item.version}」设为生效版本？`)) return
    try {
      await adminApi.activatePrompt(item.id)
      showToast('已切换生效版本')
      load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '切换失败')
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-ink-50">提示词管理</h1>
        <p className="mt-1 text-xs text-ink-500">
          修改后立即生效，支持版本留档与灰度切换；无需重启服务
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="space-y-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => pick(item)}
              className={`w-full rounded-card border p-3 text-left transition-colors ${
                selected?.id === item.id ? 'border-accent-blue/50 bg-accent-blue/5' : 'border-ink-700 bg-white hover:border-ink-600'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-ink-50">{item.name}</p>
                {item.isActive && <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />}
              </div>
              <p className="mt-1 text-[11px] text-ink-500">
                {item.nodeType} · v{item.version} · {item.status}
                {!item.isActive && item.trafficWeight > 0 ? ` · 灰度 ${item.trafficWeight}%` : ''}
                {item.callCount > 0 ? ` · 调用 ${item.callCount}` : ''}
              </p>
            </button>
          ))}
          {items.length === 0 && <p className="text-xs text-ink-400">暂无提示词</p>}
        </div>

        {selected && (
          <div className="space-y-4">
            <div className="rounded-card border border-ink-700 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink-50">
                  {selected.name} <span className="text-xs text-ink-400">v{selected.version}</span>
                </h2>
                <div className="flex gap-2">
                  {!selected.isActive && (
                    <button type="button" onClick={() => activate(selected)} className="btn-ghost text-xs">
                      设为生效
                    </button>
                  )}
                  <button type="button" onClick={save} className="btn-primary text-xs">
                    保存修改
                  </button>
                </div>
              </div>
              <label htmlFor="sys" className="mt-4 block text-xs text-ink-500">
                系统提示词
              </label>
              <textarea
                id="sys"
                rows={14}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="mt-2 w-full resize-y rounded-lg border border-ink-700 bg-ink-950/40 p-3 font-mono text-xs leading-6 text-ink-50 focus:border-accent-blue focus:outline-none"
              />
              {selected.userTemplate && (
                <>
                  <p className="mt-4 text-xs text-ink-500">用户输入模板</p>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-ink-950/40 p-3 font-mono text-[11px] text-ink-300">
                    {selected.userTemplate}
                  </pre>
                </>
              )}

              <div className="mt-4 rounded-lg border border-ink-800 bg-ink-950/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="weight" className="text-xs text-ink-500">
                    灰度比例：<span className="font-mono text-ink-50">{weight}%</span>
                    <span className="ml-2 text-[11px] text-ink-400">非生效版本按此比例接真实流量</span>
                  </label>
                  <input
                    id="weight"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                    className="w-40 accent-accent-blue"
                  />
                </div>
                <p className="mt-2 text-[11px] text-ink-400">
                  累计调用 {selected.callCount} 次 · 成功 {selected.successCount} 次
                  {selected.callCount > 0
                    ? ` · 成功率 ${Math.round((selected.successCount / selected.callCount) * 100)}%`
                    : ''}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
