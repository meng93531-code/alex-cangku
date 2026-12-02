/**
 * 文章管理（资讯 / 客户案例）
 *
 * 左侧列表、右侧编辑。草稿可以随时改，点「发布」才出现在官网。
 */
import { useEffect, useMemo, useState } from 'react'
import { Eye, FilePlus2, ImagePlus, Save, Send, Trash2, Undo2 } from 'lucide-react'
import { adminApi, type ArticleItem } from './api'
import AssetPicker from './AssetPicker'
import RichTextEditor from './RichTextEditor'
import { useToast } from '../components/Toast'

const inputClass =
  'w-full rounded-lg border border-ink-700 bg-white px-3 py-2 text-sm text-ink-50 placeholder:text-ink-500 focus:border-accent-blue focus:outline-none'

type Draft = {
  id?: string
  type: 'news' | 'case'
  title: string
  slug: string
  summary: string
  coverUrl: string | null
  contentHtml: string
  tagsText: string
  status: 'draft' | 'published'
  client: string
  industry: string
  metrics: { value: string; label: string }[]
}

const emptyDraft = (type: 'news' | 'case'): Draft => ({
  type,
  title: '',
  slug: '',
  summary: '',
  coverUrl: null,
  contentHtml: '',
  tagsText: '',
  status: 'draft',
  client: '',
  industry: '',
  metrics: [],
})

export default function AdminArticlesPage() {
  const [items, setItems] = useState<ArticleItem[]>([])
  const [filter, setFilter] = useState<'all' | 'news' | 'case'>('all')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const { showToast } = useToast()

  const load = async () => {
    try {
      const r = await adminApi.articles({ limit: 100 })
      setItems(r.items)
    } catch (e) {
      showToast(e instanceof Error ? e.message : '加载失败')
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const shown = useMemo(
    () => (filter === 'all' ? items : items.filter((i) => i.type === filter)),
    [items, filter],
  )

  const openNew = (type: 'news' | 'case') => setDraft(emptyDraft(type))

  const openEdit = async (id: string) => {
    try {
      const a = await adminApi.article(id)
      setDraft({
        id: a.id,
        type: a.type,
        title: a.title,
        slug: a.slug,
        summary: a.summary,
        coverUrl: a.coverUrl,
        contentHtml: a.contentHtml,
        tagsText: (a.tags ?? []).join('，'),
        status: a.status,
        client: a.client ?? '',
        industry: a.industry ?? '',
        metrics: a.metrics ?? [],
      })
    } catch (e) {
      showToast(e instanceof Error ? e.message : '打不开这篇文章')
    }
  }

  const save = async (status?: 'draft' | 'published') => {
    if (!draft) return
    if (!draft.title.trim()) {
      showToast('标题不能为空')
      return
    }
    setSaving(true)
    try {
      const body = {
        type: draft.type,
        title: draft.title.trim(),
        slug: draft.slug.trim() || undefined,
        summary: draft.summary.trim(),
        coverUrl: draft.coverUrl,
        contentHtml: draft.contentHtml,
        tags: draft.tagsText
          .split(/[,，、]/)
          .map((t) => t.trim())
          .filter(Boolean),
        status: status ?? draft.status,
        client: draft.client.trim() || null,
        industry: draft.industry.trim() || null,
        metrics: draft.metrics.filter((m) => m.value.trim() || m.label.trim()),
      }
      if (draft.id) {
        await adminApi.updateArticle(draft.id, body)
        setDraft({ ...draft, status: status ?? draft.status })
        showToast(status === 'published' ? '已发布' : '已保存')
      } else {
        const created = await adminApi.createArticle(body)
        setDraft({ ...draft, id: created.id, slug: created.slug, status: created.status as 'draft' | 'published' })
        showToast(status === 'published' ? '已发布' : '草稿已保存')
      }
      await load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: string, title: string) => {
    if (!window.confirm(`删除「${title}」？删除后不可恢复。`)) return
    try {
      await adminApi.deleteArticle(id)
      if (draft?.id === id) setDraft(null)
      await load()
      showToast('已删除')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '删除失败')
    }
  }

  const previewUrl = draft?.slug
    ? `${window.location.origin}/#/${draft.type === 'news' ? 'news' : 'case'}/${draft.slug}`
    : ''

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink-50">文章</h1>
          <p className="mt-1 text-xs text-ink-500">
            资讯出现在官网「资讯」栏目；客户案例会展示在「案例」页。草稿不会对外可见。
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => openNew('news')} className="btn-primary text-xs">
            <FilePlus2 size={14} aria-hidden="true" /> 写资讯
          </button>
          <button type="button" onClick={() => openNew('case')} className="btn-ghost text-xs">
            <FilePlus2 size={14} aria-hidden="true" /> 写案例
          </button>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        {/* 列表 */}
        <section className="rounded-card border border-ink-700 bg-white">
          <div className="flex gap-1 border-b border-ink-800 p-2 text-xs">
            {(['all', 'news', 'case'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded px-2.5 py-1.5 ${filter === k ? 'bg-accent-blue/10 text-accent-blue' : 'text-ink-400 hover:bg-ink-800'}`}
              >
                {k === 'all' ? '全部' : k === 'news' ? '资讯' : '案例'}
              </button>
            ))}
          </div>
          <ul className="max-h-[70vh] divide-y divide-ink-800 overflow-y-auto">
            {shown.length === 0 && <li className="p-6 text-center text-xs text-ink-500">还没有文章</li>}
            {shown.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => openEdit(a.id)}
                  className={`flex w-full items-start gap-2 px-3 py-3 text-left hover:bg-ink-950 ${draft?.id === a.id ? 'bg-accent-blue/5' : ''}`}
                >
                  <span
                    className={`mt-1 shrink-0 rounded px-1.5 py-0.5 text-[10px] ${
                      a.type === 'news' ? 'bg-accent-blue/10 text-accent-blue' : 'bg-accent-teal/10 text-accent-teal'
                    }`}
                  >
                    {a.type === 'news' ? '资讯' : '案例'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-ink-100">{a.title}</span>
                    <span className="mt-0.5 block text-[10px] text-ink-500">
                      {a.status === 'published' ? `已发布 · ${a.publishedAt?.slice(0, 10) ?? ''}` : '草稿'} · {a.viewCount} 次浏览
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* 编辑器 */}
        {draft ? (
          <section className="space-y-4 rounded-card border border-ink-700 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-50">
                {draft.id ? '编辑文章' : '新文章'}
                <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] ${draft.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-ink-800 text-ink-400'}`}>
                  {draft.status === 'published' ? '已发布' : '草稿'}
                </span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {previewUrl && (
                  <a href={previewUrl} target="_blank" rel="noreferrer" className="btn-ghost text-xs">
                    <Eye size={14} aria-hidden="true" /> 预览
                  </a>
                )}
                <button type="button" onClick={() => save('draft')} disabled={saving} className="btn-ghost text-xs">
                  <Save size={14} aria-hidden="true" /> 存草稿
                </button>
                <button type="button" onClick={() => save('published')} disabled={saving} className="btn-primary text-xs">
                  <Send size={14} aria-hidden="true" /> {draft.status === 'published' ? '更新发布' : '发布'}
                </button>
                {draft.id && draft.status === 'published' && (
                  <button type="button" onClick={() => save('draft')} disabled={saving} className="btn-ghost text-xs">
                    <Undo2 size={14} aria-hidden="true" /> 下线
                  </button>
                )}
                <button type="button" onClick={() => setDraft(null)} className="btn-ghost text-xs">
                  关闭
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs text-ink-500">标题</span>
                <input
                  className={inputClass}
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder="一句话说清楚这篇讲什么"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs text-ink-500">类型</span>
                <select
                  className={inputClass}
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value as 'news' | 'case' })}
                >
                  <option value="news">资讯 / 行业洞察</option>
                  <option value="case">客户案例</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs text-ink-500">
                  链接名 <span className="text-ink-400">（留空自动生成，发布后尽量别改）</span>
                </span>
                <input
                  className={inputClass}
                  value={draft.slug}
                  onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                  placeholder="ai-landing-last-mile"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs text-ink-500">
                  摘要 <span className="text-ink-400">（列表页显示；留空自动取正文前 120 字）</span>
                </span>
                <textarea
                  className={`${inputClass} h-16 resize-none`}
                  value={draft.summary}
                  onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                />
              </label>

              <div className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs text-ink-500">封面图</span>
                <div className="flex items-center gap-3">
                  {draft.coverUrl ? (
                    <img src={draft.coverUrl} alt="封面" className="h-20 w-32 rounded-lg border border-ink-700 object-cover" />
                  ) : (
                    <div className="flex h-20 w-32 items-center justify-center rounded-lg border border-dashed border-ink-700 text-[10px] text-ink-500">
                      未选择
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5">
                    <button type="button" onClick={() => setPickerOpen(true)} className="btn-ghost text-xs">
                      <ImagePlus size={14} aria-hidden="true" /> 选择图片
                    </button>
                    {draft.coverUrl && (
                      <button type="button" onClick={() => setDraft({ ...draft, coverUrl: null })} className="text-[11px] text-ink-400 hover:text-red-600">
                        移除封面
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs text-ink-500">标签 <span className="text-ink-400">（逗号分隔）</span></span>
                <input
                  className={inputClass}
                  value={draft.tagsText}
                  onChange={(e) => setDraft({ ...draft, tagsText: e.target.value })}
                  placeholder="落地实施，方法论"
                />
              </label>

              {draft.type === 'case' && (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-ink-500">客户名称</span>
                    <input
                      className={inputClass}
                      value={draft.client}
                      onChange={(e) => setDraft({ ...draft, client: e.target.value })}
                      placeholder="某智能制造企业"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-ink-500">所属行业</span>
                    <input
                      className={inputClass}
                      value={draft.industry}
                      onChange={(e) => setDraft({ ...draft, industry: e.target.value })}
                      placeholder="智能制造"
                    />
                  </label>
                  <div className="block sm:col-span-2">
                    <span className="mb-1.5 block text-xs text-ink-500">成果数据 <span className="text-ink-400">（列表卡片上展示，最多 4 组）</span></span>
                    <div className="space-y-2">
                      {draft.metrics.map((m, i) => (
                        <div key={i} className="flex gap-2">
                          <input
                            className={`${inputClass} w-32`}
                            value={m.value}
                            onChange={(e) => {
                              const next = [...draft.metrics]
                              next[i] = { ...m, value: e.target.value }
                              setDraft({ ...draft, metrics: next })
                            }}
                            placeholder="3 周"
                          />
                          <input
                            className={inputClass}
                            value={m.label}
                            onChange={(e) => {
                              const next = [...draft.metrics]
                              next[i] = { ...m, label: e.target.value }
                              setDraft({ ...draft, metrics: next })
                            }}
                            placeholder="完成场景验证"
                          />
                          <button
                            type="button"
                            onClick={() => setDraft({ ...draft, metrics: draft.metrics.filter((_, j) => j !== i) })}
                            className="rounded border border-ink-700 px-2 text-ink-400 hover:text-red-600"
                            aria-label="删除这组数据"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                      {draft.metrics.length < 4 && (
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, metrics: [...draft.metrics, { value: '', label: '' }] })}
                          className="text-[11px] text-accent-blue hover:underline"
                        >
                          + 加一组数据
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div>
              <span className="mb-1.5 block text-xs text-ink-500">正文</span>
              <RichTextEditor
                value={draft.contentHtml}
                onChange={(html) => setDraft({ ...draft, contentHtml: html })}
              />
            </div>

            {draft.id && (
              <button
                type="button"
                onClick={() => remove(draft.id!, draft.title)}
                className="text-[11px] text-ink-400 hover:text-red-600"
              >
                删除这篇文章
              </button>
            )}
          </section>
        ) : (
          <section className="flex min-h-[300px] items-center justify-center rounded-card border border-dashed border-ink-700 bg-white p-10 text-center">
            <div>
              <p className="text-sm text-ink-300">左边选一篇，或者新建</p>
              <p className="mt-1 text-xs text-ink-500">正文支持加粗、标题、列表、引用、插图，粘贴公众号内容也能保留格式</p>
            </div>
          </section>
        )}
      </div>

      <AssetPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset) => {
          if (draft) setDraft({ ...draft, coverUrl: asset.url })
          setPickerOpen(false)
        }}
      />
    </div>
  )
}
