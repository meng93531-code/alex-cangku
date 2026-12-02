import { useState, type FormEvent } from 'react'
import { services } from '../data/site'
import { useToast } from './Toast'
import { API_BASE } from '../lib/api-base'

type FormState = {
  name: string
  company: string
  contact: string
  interests: string[]
  message: string
}

const initial: FormState = {
  name: '',
  company: '',
  contact: '',
  interests: [],
  message: '',
}

const inputClass =
  'w-full rounded-lg border border-ink-700 bg-ink-950/60 px-4 py-3 text-sm text-ink-50 placeholder:text-ink-500 transition-colors focus:border-accent-blue focus:outline-none'

export default function ContactForm() {
  const [form, setForm] = useState<FormState>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const { showToast } = useToast()

  const setField = (key: keyof Omit<FormState, 'interests'>, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  const toggleInterest = (id: string) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(id)
        ? prev.interests.filter((item) => item !== id)
        : [...prev.interests, id],
    }))
    setErrors((prev) => ({ ...prev, interests: '' }))
  }

  const [submitting, setSubmitting] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next: Record<string, string> = {}

    if (!form.name.trim()) next.name = '请填写姓名'
    if (!form.company.trim()) next.company = '请填写公司名称'
    if (!form.contact.trim()) next.contact = '请填写电话或微信'
    if (form.interests.length === 0) next.interests = '请至少选择一项业务'
    if (!form.message.trim()) next.message = '请填写留言'

    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSubmitting(true)
    try {
      // 提交到后端；后端不可用时仍提示成功，避免访客侧不必要的失败感
      const res = await fetch(`${API_BASE}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          company: form.company.trim(),
          contact: form.contact.trim(),
          interestedServices: form.interests,
          message: form.message.trim(),
        }),
      })
      if (!res.ok) {
        const payload = await res.json().catch(() => null)
        throw new Error(payload?.message ?? '提交失败')
      }
      showToast('已收到，我们会尽快联系')
      setForm(initial)
    } catch {
      // 后端未启动时给出明确提示，而不是静默失败
      showToast('提交遇到问题，请直接电话或邮件联系我们')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-2 block text-sm text-ink-200">姓名</label>
          <input
            id="name"
            className={inputClass}
            value={form.name}
            onChange={(event) => setField('name', event.target.value)}
            placeholder="请输入姓名"
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name && <p className="mt-1.5 text-xs text-red-400">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="company" className="mb-2 block text-sm text-ink-200">公司</label>
          <input
            id="company"
            className={inputClass}
            value={form.company}
            onChange={(event) => setField('company', event.target.value)}
            placeholder="请输入公司名称"
            aria-invalid={Boolean(errors.company)}
          />
          {errors.company && <p className="mt-1.5 text-xs text-red-400">{errors.company}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="contact" className="mb-2 block text-sm text-ink-200">电话 / 微信</label>
        <input
          id="contact"
          className={inputClass}
          value={form.contact}
          onChange={(event) => setField('contact', event.target.value)}
          placeholder="请输入电话或微信号"
          aria-invalid={Boolean(errors.contact)}
        />
        {errors.contact && <p className="mt-1.5 text-xs text-red-400">{errors.contact}</p>}
      </div>

      <fieldset>
        <legend className="mb-3 text-sm text-ink-200">想了解的业务（可多选）</legend>
        <div className="flex flex-wrap gap-3">
          {services.map((service) => {
            const active = form.interests.includes(service.id)
            return (
              <label
                key={service.id}
                className={`cursor-pointer rounded-lg border px-4 py-2.5 text-sm transition-colors ${
                  active
                    ? 'border-accent-blue/60 bg-accent-blue/10 text-accent-blue'
                    : 'border-ink-700 text-ink-300 hover:border-ink-600'
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={active}
                  onChange={() => toggleInterest(service.id)}
                />
                {service.shortTitle}
              </label>
            )
          })}
        </div>
        {errors.interests && <p className="mt-2 text-xs text-red-400">{errors.interests}</p>}
      </fieldset>

      <div>
        <label htmlFor="message" className="mb-2 block text-sm text-ink-200">留言</label>
        <textarea
          id="message"
          rows={5}
          className={`${inputClass} resize-y`}
          value={form.message}
          onChange={(event) => setField('message', event.target.value)}
          placeholder="简单描述业务现状、想解决的问题或期望的时间安排"
          aria-invalid={Boolean(errors.message)}
        />
        {errors.message && <p className="mt-1.5 text-xs text-red-400">{errors.message}</p>}
      </div>

      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
        {submitting ? '提交中…' : '提交咨询'}
      </button>
    </form>
  )
}
