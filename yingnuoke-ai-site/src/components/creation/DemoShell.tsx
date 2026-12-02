import { AlertCircle, Check, LogIn, Sparkles } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { creationApi, type CreationCapability, type GenerateJob } from '../../admin/api'
import { useAuth } from '../../admin/auth'
import { useToast } from '../Toast'

type FieldValue = Record<string, string>

type DemoShellProps = {
  capability: CreationCapability
  intro: string
  fields: {
    key: string
    label: string
    type: 'text' | 'textarea' | 'select' | 'upload'
    placeholder?: string
    example?: string
    options?: string[]
  }[]
  choices?: {
    key: string
    label: string
    items: { id: string; label: string; desc?: string }[]
  }[]
  resultLabel: string
  requiredKey?: string
  /** 未登录时的演示渲染 */
  renderResult: (values: FieldValue) => ReactNode
}

const inputClass =
  'w-full rounded-lg border border-ink-700 bg-white px-4 py-3 text-sm text-ink-50 placeholder:text-ink-500 transition-colors focus:border-accent-blue focus:outline-none'

const chipClass = (active: boolean) =>
  `rounded-lg border px-3.5 py-2 text-xs transition-colors ${
    active
      ? 'border-accent-blue/60 bg-accent-blue/10 text-accent-blue'
      : 'border-ink-700 text-ink-300 hover:border-ink-500'
  }`

/** 极简 Markdown：标题、加粗、列表、段落。先转义再替换，避免把模型输出当 HTML 执行 */
function mdToHtml(md: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  let html = esc(md.trim())

  html = html
    .replace(/^#### (.+)$/gm, '<h5>$1</h5>')
    .replace(/^### (.+)$/gm, '<h4>$1</h4>')
    .replace(/^## (.+)$/gm, '<h3>$1</h3>')
    .replace(/^# (.+)$/gm, '<h2>$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^\s*[-*] (.+)$/gm, '<li>$1</li>')
    .replace(/^\s*(\d+)[.、]\s+(.+)$/gm, '<li>$2</li>')

  const blocks = html.split(/\n{2,}/).map((block) => {
    const t = block.trim()
    if (!t) return ''
    if (/^<(h2|h3|h4|h5|li)/.test(t)) return t
    return `<p>${t.replace(/\n/g, '<br/>')}</p>`
  })

  // 连续的 li 包进 ul
  return blocks
    .join('\n')
    .replace(/(?:<li>[\s\S]*?<\/li>\s*)+/g, (m) => `<ul class="my-2 space-y-1">${m}</ul>`)
}

function RealResult({ job }: { job: GenerateJob }) {
  const isImage = job.mimeType === 'image/url' || Boolean(job.mimeType?.startsWith('image/'))
  const meta = [
    job.model,
    job.lineName,
    job.durationMs ? `${(job.durationMs / 1000).toFixed(1)} 秒` : null,
  ].filter(Boolean)

  if (isImage && job.content) {
    return (
      <div>
        <img
          src={job.content}
          alt="生成结果"
          className="w-full rounded-card border border-ink-700 bg-white"
        />
        <p className="mt-3 text-[11px] text-ink-500">{meta.join(' · ')}</p>
      </div>
    )
  }

  return (
    <div>
      <div
        className="max-h-[520px] overflow-auto rounded-card border border-ink-700 bg-white p-5 text-sm leading-7 text-ink-200 [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-ink-50 [&_h3]:mt-4 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-ink-50 [&_h4]:mt-3 [&_h4]:text-sm [&_h4]:font-semibold [&_h4]:text-ink-100 [&_h5]:mt-3 [&_h5]:font-semibold [&_strong]:text-ink-50 [&_p]:mt-2"
        dangerouslySetInnerHTML={{ __html: mdToHtml(job.content ?? '') }}
      />
      <p className="mt-3 text-[11px] text-ink-500">{meta.join(' · ')}</p>
    </div>
  )
}

export default function DemoShell({
  capability,
  intro,
  fields,
  choices = [],
  resultLabel,
  requiredKey = fields[0]?.key,
  renderResult,
}: DemoShellProps) {
  const [values, setValues] = useState<FieldValue>({})
  const [generated, setGenerated] = useState<FieldValue | null>(null)
  const [loading, setLoading] = useState(false)
  const [job, setJob] = useState<GenerateJob | null>(null)
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const { showToast } = useToast()
  const { user, quota, refreshUser, isStaff } = useAuth()

  // 有没有登录决定走真实接口还是演示
  const real = Boolean(user)

  const setValue = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  // 选项默认值：取每组第一项，保证预览始终有内容
  const resolvedChoices = choices.reduce<FieldValue>((acc, group) => {
    if (!values[group.key]) acc[group.key] = group.items[0]?.id ?? ''
    return acc
  }, {})

  useEffect(() => {
    if (!loading) return
    const timer = window.setInterval(() => setElapsed((n) => n + 1), 1000)
    return () => window.clearInterval(timer)
  }, [loading])

  // 轮询：每 2.5 秒问一次，最多 160 秒
  const poll = async (id: string) => {
    for (let i = 0; i < 64; i += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 2500))
      try {
        const result = await creationApi.job(id)
        if (result.status === 'completed') {
          setJob(result)
          setLoading(false)
          void refreshUser()
          return
        }
        if (result.status === 'failed') {
          setError(result.error || '生成失败，请稍后再试')
          setLoading(false)
          return
        }
      } catch {
        // 网络抖动继续等，超过次数再看兜底
      }
    }
    setError('等待超时。任务可能仍在后台执行，稍后可在后台「调用日志」里看到结果。')
    setLoading(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const merged = { ...resolvedChoices, ...values }
    if (requiredKey && !merged[requiredKey]?.trim()) {
      showToast('请先填写必要内容再生成')
      return
    }

    setError('')
    setJob(null)
    setGenerated(null)

    if (!real) {
      setLoading(true)
      window.setTimeout(() => {
        setGenerated(merged)
        setLoading(false)
      }, 900)
      return
    }

    setLoading(true)
    setElapsed(0)
    try {
      const prompt = merged[fields[0]?.key ?? requiredKey] ?? ''
      const { id } = await creationApi.generate({ capability, prompt, input: merged })
      void poll(id)
    } catch (err) {
      setError(err instanceof Error ? err.message : '提交失败')
      setLoading(false)
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
      <form onSubmit={submit} className="rounded-card border border-ink-700 bg-white p-6">
        <p className="text-sm leading-7 text-ink-300">{intro}</p>
        <div className="mt-6 space-y-5">
          {fields.map((field) => (
            <div key={field.key}>
              <label htmlFor={`f-${field.key}`} className="mb-2 block text-sm text-ink-200">
                {field.label}
              </label>
              {field.type === 'textarea' ? (
                <textarea
                  id={`f-${field.key}`}
                  rows={3}
                  className={`${inputClass} resize-y`}
                  placeholder={field.placeholder}
                  value={values[field.key] ?? ''}
                  onChange={(event) => setValue(field.key, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Tab' || event.shiftKey) return
                    const current = values[field.key] ?? ''
                    const example = field.example ?? field.placeholder?.replace(/^例如[：:]\s*/, '') ?? ''
                    if (current.trim() || !example) return
                    event.preventDefault()
                    setValue(field.key, example)
                  }}
                />
              ) : field.type === 'upload' ? (
                <label
                  htmlFor={`f-${field.key}`}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-ink-600 bg-ink-950/40 px-4 py-4 text-sm text-ink-400 transition-colors hover:border-accent-blue/60"
                >
                  <input
                    id={`f-${field.key}`}
                    type="file"
                    className="sr-only"
                    onChange={(event) => setValue(field.key, event.target.files?.[0]?.name ?? '')}
                  />
                  <span className="text-accent-blue">＋</span>
                  {values[field.key] || field.placeholder}
                </label>
              ) : field.type === 'select' ? (
                <select
                  id={`f-${field.key}`}
                  className={inputClass}
                  value={values[field.key] ?? ''}
                  onChange={(event) => setValue(field.key, event.target.value)}
                >
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              ) : (
                <input
                  id={`f-${field.key}`}
                  className={inputClass}
                  placeholder={field.placeholder}
                  value={values[field.key] ?? ''}
                  onChange={(event) => setValue(field.key, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Tab' || event.shiftKey) return
                    const current = values[field.key] ?? ''
                    const example = field.example ?? field.placeholder?.replace(/^例如[：:]\s*/, '') ?? ''
                    if (current.trim() || !example) return
                    event.preventDefault()
                    setValue(field.key, example)
                  }}
                />
              )}
            </div>
          ))}

          {choices.map((group) => (
            <fieldset key={group.key}>
              <legend className="mb-2 block text-sm text-ink-200">{group.label}</legend>
              <div className="flex flex-wrap gap-2">
                {group.items.map((item) => {
                  const active = (values[group.key] ?? group.items[0]?.id) === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={chipClass(active)}
                      onClick={() => setValue(group.key, item.id)}
                      aria-pressed={active}
                      title={item.desc}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <button type="submit" className="btn-primary mt-7 w-full" disabled={loading}>
          {loading ? `生成中… ${elapsed}s` : real ? '生成' : '生成预览'}
        </button>
        <p className="mt-3 text-center text-[11px] leading-5 text-ink-500">
          输入框为空时按 Tab 可填入示例内容
          <br />
          {real ? (
            <span className="inline-flex items-center gap-1 text-accent-teal">
              <Check size={11} aria-hidden="true" />
              已登录：调用真实 AI 线路，通常 20–40 秒
              {quota && quota.remaining >= 0 ? `　剩余 ${quota.remaining} 次` : ''}
            </span>
          ) : (
            <span className="inline-flex flex-wrap items-center justify-center gap-1">
              当前为流程演示（未登录）
              <Link to="/login" className="inline-flex items-center gap-1 text-accent-blue hover:underline">
                <LogIn size={11} aria-hidden="true" />
                登录 / 注册后可使用真实 AI 生成
              </Link>
            </span>
          )}
        </p>
      </form>

      <div className="rounded-card border border-ink-700 bg-ink-950/40 p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink-50">{resultLabel}</h3>
          <Sparkles size={16} className="text-accent-teal" aria-hidden="true" />
        </div>
        <div className="mt-5">
          {loading ? (
            <div className="grid h-64 place-items-center rounded-card border border-dashed border-ink-700">
              <div className="text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent-blue/30 border-t-accent-blue" />
                <p className="mt-3 text-xs text-ink-400">
                  {real ? `正在调用模型生成…已等待 ${elapsed} 秒` : '正在根据输入生成…'}
                </p>
                {real && elapsed > 20 ? (
                  <p className="mt-1 text-[11px] text-ink-500">图片生成较慢，请再等一会儿</p>
                ) : null}
              </div>
            </div>
          ) : job?.content ? (
            <RealResult job={job} />
          ) : error ? (
            <div className="rounded-card border border-rose-300 bg-rose-50 p-4">
              <p className="flex items-start gap-2 text-xs leading-6 text-rose-700">
                <AlertCircle size={14} className="mt-1 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </p>
              <p className="mt-2 text-[11px] leading-5 text-rose-500">
                {isStaff
                  ? '线路问题可在后台「AI 线路」里单条测试；提示词问题可在「提示词」里调整。'
                  : '可以稍等片刻重试；如果一直失败，请联系我们处理。'}
              </p>
            </div>
          ) : generated ? (
            renderResult(generated)
          ) : (
            <div className="grid h-64 place-items-center rounded-card border border-dashed border-ink-700 text-center">
              <div>
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-card bg-accent-blue/10 text-accent-blue">
                  <Sparkles size={20} aria-hidden="true" />
                </div>
                <p className="mt-3 text-xs leading-6 text-ink-500">
                  填写左侧信息并点击生成，
                  <br />
                  结果会显示在这里
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
