/**
 * 网站内容
 *
 * 全站文案都在这里改：基本信息、首页、服务、案例、团队、关于、常见问题、AI 创作页。
 *
 * 不做「每个板块一个专属表单」，而是按数据结构自动生成表单：
 * - 字符串 → 输入框 / 大段文本框
 * - 图片地址 → 素材选择器
 * - 字符串数组 → 逗号分隔的标签编辑
 * - 对象数组 → 卡片列表（可增删、可上下移）
 *
 * 这样以后官网加一个字段、一个板块，后台不用改代码就能跟着出现。
 */
import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, ImagePlus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { adminApi } from './api'
import AssetPicker from './AssetPicker'
import { useToast } from '../components/Toast'

const inputClass =
  'w-full rounded-lg border border-ink-700 bg-white px-3 py-2 text-sm text-ink-50 placeholder:text-ink-500 focus:border-accent-blue focus:outline-none'

const BLOCK_LABELS: Record<string, string> = {
  'site.config': '基本信息',
  'site.home': '首页',
  'site.services': '服务',
  'site.projects': '案例',
  'site.team': '团队',
  'site.about': '关于我们',
  'site.faq': '常见问题',
  'site.creation': 'AI 创作页',
}

const FIELD_LABELS: Record<string, string> = {
  brand: '品牌名称',
  brandShort: '短标识（导航与页脚）',
  logoUrl: '企业 Logo',
  positioning: '一句话定位',
  description: '品牌描述',
  nav: '导航菜单',
  label: '名称',
  to: '链接',
  contact: '联系方式',
  phone: '联系电话',
  email: '联系邮箱',
  wechat: '微信号',
  address: '办公地址',
  hours: '工作时间',
  social: '社交媒体',
  href: '链接地址',
  footer: '页脚',
  copyright: '版权信息',
  icp: 'ICP 备案号',
  title: '标题',
  shortTitle: '短标题',
  tagline: '标语',
  summary: '简介',
  icon: '图标名',
  gradient: '渐变色',
  banner: '页面头部',
  eyebrow: '眉标',
  capabilities: '能力项',
  scenarios: '应用场景',
  process: '实施流程',
  delivery: '交付节奏',
  cycle: '周期',
  milestones: '里程碑',
  faqs: '常见问题',
  question: '问题',
  answer: '回答',
  related: '关联服务 ID',
  cta: '行动号召',
  buttonText: '按钮文字',
  step: '步骤',
  client: '客户',
  industry: '行业',
  serviceId: '所属服务 ID',
  tags: '标签',
  background: '背景',
  solution: '解决方案',
  metrics: '成果数据',
  value: '数值',
  testimonial: '客户证言',
  quote: '原文',
  author: '姓名',
  position: '职位',
  name: '姓名',
  role: '角色',
  bio: '简介',
  category: '分类',
  initial: '姓名首字',
  categories: '分类列表',
  items: '条目',
  mission: '使命',
  vision: '愿景',
  values: '价值观',
  story: '我们的故事',
  milestonesTimeline: '发展历程',
  year: '年份',
  event: '事件',
  hero: '首屏',
  sections: '页面区块',
  heading: '标题',
  body: '正文',
  services: '服务列表',
  tiers: '套餐',
  features: '功能点',
  price: '价格',
  unit: '单位',
  highlighted: '推荐',
  home: '首页文案',
  high: '重点',
}

const MULTILINE = /(description|summary|bio|answer|background|solution|positioning|story|body|content|note|quote|event|tagline)/i
const IMAGE_KEY = /(logoUrl|coverUrl|image|imgUrl|bannerUrl|avatarUrl|photoUrl|thumbUrl)/i

const isImageValue = (key: string, value: string) =>
  IMAGE_KEY.test(key) || (/(logo|cover|image|avatar|banner|photo)/i.test(key) && /^(\/|https?:)/.test(value))

function labelOf(key: string): string {
  return FIELD_LABELS[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())
}

function titleOfItem(item: unknown, index: number): string {
  if (item && typeof item === 'object') {
    const o = item as Record<string, unknown>
    for (const k of ['title', 'name', 'label', 'question', 'step', 'year', 'heading']) {
      const v = o[k]
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
  }
  if (typeof item === 'string' && item.trim()) return item.trim();
  return `第 ${index + 1} 项`;
}

type Picker = { onPick: (url: string) => void } | null

// ---------------- 字段渲染 ----------------

function StringField({
  fieldKey,
  value,
  onChange,
  openPicker,
}: {
  fieldKey: string
  value: string
  onChange: (v: string) => void
  openPicker: (onPick: (url: string) => void) => void
}) {
  if (isImageValue(fieldKey, value)) {
    return (
      <div className="flex items-center gap-3">
        {value ? (
          <img src={value} alt="" className="h-14 w-14 rounded-lg border border-ink-700 object-contain bg-white" />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-ink-700 text-[10px] text-ink-500">
            无
          </div>
        )}
        <div className="flex-1 space-y-1.5">
          <input
            className={inputClass}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="留空则用文字标识"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => openPicker(onChange)} className="btn-ghost text-[11px]">
              <ImagePlus size={12} aria-hidden="true" /> 选择图片
            </button>
            {value && (
              <button type="button" onClick={() => onChange('')} className="text-[11px] text-ink-400 hover:text-red-600">
                清除
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (MULTILINE.test(fieldKey) || value.length > 60) {
    return (
      <textarea
        className={`${inputClass} min-h-[76px] resize-y`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    )
  }

  return <input className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
}

function ValueEditor({
  fieldKey,
  value,
  onChange,
  openPicker,
  depth,
}: {
  fieldKey: string
  value: unknown
  onChange: (v: unknown) => void
  openPicker: (onPick: (url: string) => void) => void
  depth: number
}) {
  if (typeof value === 'string') {
    return (
      <div>
        <span className="mb-1.5 block text-xs text-ink-500">{labelOf(fieldKey)}</span>
        <StringField fieldKey={fieldKey} value={value} onChange={onChange} openPicker={openPicker} />
      </div>
    )
  }

  if (typeof value === 'number') {
    return (
      <div>
        <span className="mb-1.5 block text-xs text-ink-500">{labelOf(fieldKey)}</span>
        <input
          type="number"
          className={inputClass}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </div>
    )
  }

  if (typeof value === 'boolean') {
    return (
      <label className="flex items-center gap-2 text-xs text-ink-300">
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
        {labelOf(fieldKey)}
      </label>
    )
  }

  // 字符串数组：一行逗号分隔
  if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
    return (
      <div>
        <span className="mb-1.5 block text-xs text-ink-500">
          {labelOf(fieldKey)} <span className="text-ink-400">（逗号分隔）</span>
        </span>
        <input
          className={inputClass}
          value={(value as string[]).join('，')}
          onChange={(e) =>
            onChange(
              e.target.value
                .split(/[,，、]/)
                .map((s) => s.trim())
                .filter(Boolean),
            )
          }
        />
      </div>
    )
  }

  // 对象数组：卡片列表
  if (Array.isArray(value)) {
    return (
      <div className={depth > 1 ? 'rounded-lg border border-ink-800 p-3' : ''}>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs text-ink-500">{labelOf(fieldKey)}（{value.length} 项）</span>
          <button
            type="button"
            onClick={() => {
              const template = value.length > 0 ? JSON.parse(JSON.stringify(value[0])) : {}
              if (template && typeof template === 'object' && !Array.isArray(template)) {
                for (const k of Object.keys(template)) {
                  if (typeof template[k] === 'string') template[k] = ''
                  else if (typeof template[k] === 'number') template[k] = 0
                  else if (Array.isArray(template[k])) template[k] = []
                }
              }
              onChange([...value, template])
            }}
            className="text-[11px] text-accent-blue hover:underline"
          >
            + 新增一项
          </button>
        </div>

        <div className="space-y-2">
          {value.map((item, index) => (
            <div key={index} className="rounded-lg border border-ink-700 bg-ink-950/40">
              <div className="flex items-center justify-between border-b border-ink-800 px-3 py-2">
                <span className="truncate text-[11px] font-medium text-ink-200">{titleOfItem(item, index)}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...value]
                      ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
                      onChange(next)
                    }}
                    className="rounded p-1 text-ink-400 hover:text-ink-50 disabled:opacity-30"
                    aria-label="上移"
                  >
                    <ChevronUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={index === value.length - 1}
                    onClick={() => {
                      const next = [...value]
                      ;[next[index + 1], next[index]] = [next[index], next[index + 1]]
                      onChange(next)
                    }}
                    className="rounded p-1 text-ink-400 hover:text-ink-50 disabled:opacity-30"
                    aria-label="下移"
                  >
                    <ChevronDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!window.confirm(`删除「${titleOfItem(item, index)}」？`)) return
                      onChange(value.filter((_, i) => i !== index))
                    }}
                    className="rounded p-1 text-ink-400 hover:text-red-600"
                    aria-label="删除"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              <div className="p-3">
                <ValueEditor
                  fieldKey={fieldKey}
                  value={item}
                  onChange={(v) => {
                    const next = [...value]
                    next[index] = v
                    onChange(next)
                  }}
                  openPicker={openPicker}
                  depth={depth + 1}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // 普通对象：分组
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    return (
      <fieldset className={depth === 0 ? '' : 'rounded-lg border border-ink-800 p-3'}>
        {depth > 0 && (
          <legend className="px-1 text-[11px] text-ink-500">{labelOf(fieldKey)}</legend>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {entries.map(([k, v]) => (
            <div key={k} className={typeof v === 'object' && v !== null && !Array.isArray(v) ? 'sm:col-span-2' : ''}>
              <ValueEditor
                fieldKey={k}
                value={v}
                onChange={(next) => onChange({ ...(value as Record<string, unknown>), [k]: next })}
                openPicker={openPicker}
                depth={depth + 1}
              />
            </div>
          ))}
        </div>
      </fieldset>
    )
  }

  return <p className="text-[11px] text-ink-500">（这个字段暂不支持编辑：{fieldKey}）</p>
}

// ---------------- 页面 ----------------

export default function AdminContentPage() {
  const [blocks, setBlocks] = useState<Record<string, unknown>>({})
  const [active, setActive] = useState('site.config')
  const [draft, setDraft] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [picker, setPicker] = useState<Picker>(null)
  const { showToast } = useToast()

  const keys = useMemo(() => Object.keys(blocks), [blocks])

  const load = async () => {
    setLoading(true)
    try {
      const r = await adminApi.siteContent()
      setBlocks(r.blocks)
      setDraft(JSON.parse(JSON.stringify(r.blocks[active] ?? {})))
    } catch (e) {
      showToast(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const switchTo = (key: string) => {
    setActive(key)
    setDraft(JSON.parse(JSON.stringify(blocks[key] ?? {})))
  }

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(blocks[active] ?? {}),
    [draft, blocks, active],
  )

  const save = async () => {
    setSaving(true)
    try {
      await adminApi.saveSiteContent(active, draft)
      setBlocks((prev) => ({ ...prev, [active]: JSON.parse(JSON.stringify(draft)) }))
      showToast('已保存，官网刷新即生效（前台有缓存，最多 60 秒）')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const reset = async () => {
    if (!window.confirm(`把「${BLOCK_LABELS[active] ?? active}」恢复成出厂文案？当前修改会丢失。`)) return
    try {
      await adminApi.resetSiteContent(active)
      await load()
      showToast('已恢复默认')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '恢复失败')
    }
  }

  if (loading) return <p className="text-xs text-ink-500">加载中…</p>

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink-50">网站内容</h1>
          <p className="mt-1 text-xs text-ink-500">
            改完保存，官网刷新就生效（最多 60 秒），不用重新发布。发布静态站时会自动生成一份快照兜底。
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={reset} className="btn-ghost text-xs">
            <RotateCcw size={14} aria-hidden="true" /> 恢复默认
          </button>
          <button type="button" onClick={save} disabled={!dirty || saving} className="btn-primary text-xs">
            <Save size={14} aria-hidden="true" /> {saving ? '保存中…' : dirty ? '保存修改' : '已保存'}
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5">
        {keys.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => switchTo(key)}
            className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${
              active === key
                ? 'bg-accent-blue/10 text-accent-blue'
                : 'border border-ink-700 bg-white text-ink-400 hover:text-ink-50'
            }`}
          >
            {BLOCK_LABELS[key] ?? key}
          </button>
        ))}
      </div>

      <section className="rounded-card border border-ink-700 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-50">{BLOCK_LABELS[active] ?? active}</h2>
          {dirty && <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] text-amber-700">有未保存的修改</span>}
        </div>

        <ValueEditor
          fieldKey={active}
          value={draft}
          onChange={setDraft}
          openPicker={(onPick) => setPicker({ onPick })}
          depth={0}
        />
      </section>

      <p className="text-[11px] text-ink-500">
        提示：列表里每一项都能单独删、单独调顺序；改标题这类字段不会影响链接地址。带「选择图片」的字段会打开素材库。
      </p>

      <AssetPicker
        open={Boolean(picker)}
        onClose={() => setPicker(null)}
        onSelect={(asset) => {
          picker?.onPick(asset.url)
          setPicker(null)
        }}
      />
    </div>
  )
}
