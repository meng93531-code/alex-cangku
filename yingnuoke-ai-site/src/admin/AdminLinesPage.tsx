import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ExternalLink, Pencil, Plus, RefreshCw, RotateCcw, ShieldCheck, Trash2, Zap } from 'lucide-react'
import { adminApi, type AdminLine, type VendorMeta } from './api'
import { useToast } from '../components/Toast'

const circuitLabel: Record<string, { text: string; cls: string }> = {
  closed: { text: '正常', cls: 'bg-emerald-50 text-emerald-700' },
  half_open: { text: '回探中', cls: 'bg-amber-50 text-amber-700' },
  open: { text: '熔断', cls: 'bg-red-50 text-red-700' },
}

const capabilityLabel: Record<string, string> = {
  image: '图像',
  text: '文本',
  video: '视频',
  audio: '音频',
}

const inputClass =
  'w-full rounded-lg border border-ink-700 bg-white px-3 py-2 text-sm text-ink-50 placeholder:text-ink-500 focus:border-accent-blue focus:outline-none disabled:bg-ink-800 disabled:text-ink-400'

type FormState = {
  name: string
  provider: string
  baseUrl: string
  port: string
  apiPath: string
  protocol: string
  model: string
  capability: string
  apiKey: string
  isPrimary: boolean
}

const emptyForm: FormState = {
  name: '',
  provider: 'openai',
  baseUrl: '',
  port: '',
  apiPath: '',
  protocol: 'openai',
  model: '',
  capability: 'image',
  apiKey: '',
  isPrimary: false,
}

export default function AdminLinesPage() {
  const [lines, setLines] = useState<AdminLine[]>([])
  const [vendors, setVendors] = useState<VendorMeta[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [models, setModels] = useState<string[]>([])
  const [modelHint, setModelHint] = useState('')
  const [loadingModels, setLoadingModels] = useState(false)
  /** 完整地址框的显示值：用户粘贴完整链接时从这里拆出端口与路径 */
  const [endpointText, setEndpointText] = useState('')
  /** 拉取不到模型时允许手动输入（正常情况用下拉选） */
  const [manualModel, setManualModel] = useState(false)
  const { showToast } = useToast()

  const currentVendor = useMemo(
    () => vendors.find((v) => v.id === form.provider),
    [vendors, form.provider],
  )

  /** 模型下拉选项：优先用在线拉取到的真实列表，否则用供应商预设 */
  const modelOptions = models.length > 0 ? models : (currentVendor?.models ?? [])

  /**
   * 把「接入地址」里粘贴的完整链接拆成 baseUrl / port / apiPath
   * 例：http://localhost:8000/v1/chat/completions
   *     → baseUrl=http://localhost  port=8000  apiPath=/v1/chat/completions
   * 只填了主机名时也成立，端口留空（HTTPS 默认 443）。
   */
  const splitEndpoint = (raw: string, prev: FormState): FormState => {
    const s = raw.trim()
    if (!s) return { ...prev, baseUrl: '', port: '', apiPath: '' }
    try {
      const withProtocol = /^https?:\/\//i.test(s) ? s : `https://${s}`
      const u = new URL(withProtocol)
      const baseUrl = `${u.protocol}//${u.hostname}`
      const port = u.port || (u.protocol === 'https:' ? '' : '')
      let apiPath = `${u.pathname}${u.search}`
      if (apiPath === '/') apiPath = ''
      // 用户可能只粘了主机名，此时保留供应商预设的路径
      if (!apiPath) apiPath = prev.apiPath
      return { ...prev, baseUrl, port, apiPath }
    } catch {
      return { ...prev, baseUrl: s }
    }
  }

  /** 高级设置里改了任一字段，回头同步完整地址框的显示 */
  const syncEndpointText = (next: FormState) => {
    setEndpointText(previewEndpoint(next.baseUrl, next.port, next.apiPath))
  }

  const load = () => {
    adminApi
      .lines()
      .then((r) => setLines(r.items))
      .catch((e) => showToast(e instanceof Error ? e.message : '加载失败'))
  }

  useEffect(() => {
    load()
    adminApi
      .vendors()
      .then((r) => setVendors(r.items))
      .catch(() => {})
  }, [])

  /** 切换供应商时，自动带出默认地址 / 端口 / 路径 / 协议 */
  const pickVendor = (vendorId: string) => {
    const vendor = vendors.find((v) => v.id === vendorId)
    if (!vendor) return
    setForm((prev) => {
      const next = {
        ...prev,
        provider: vendorId,
        baseUrl: vendor.defaultBaseUrl,
        port: vendor.defaultPort ? String(vendor.defaultPort) : '',
        apiPath: vendor.defaultApiPath,
        protocol: vendor.protocol,
        capability: vendor.capabilities[0] ?? 'image',
        model: vendor.models[0] ?? '',
        name: prev.name || `${vendor.label} 线路`,
      }
      syncEndpointText(next)
      return next
    })
    setModels([])
    setModelHint('')
  }

  const resetForm = () => {
    setForm(emptyForm)
    setEndpointText('')
    setEditingId(null)
    setModels([])
    setModelHint('')
    setManualModel(false)
    lastProbe.current = ''
  }

  /** 进入编辑：Key 留空表示不修改，避免每次都重填 */
  const startEdit = (line: AdminLine) => {
    setEditingId(line.id)
    const next = {
      name: line.name,
      provider: line.provider,
      baseUrl: line.baseUrl,
      port: line.port ? String(line.port) : '',
      apiPath: line.apiPath ?? '',
      protocol: line.protocol ?? 'openai',
      model: line.model,
      capability: line.capability,
      apiKey: '',
      isPrimary: line.isPrimary,
    }
    setForm(next)
    syncEndpointText(next)
    setModels([])
    setModelHint('留空则保留原 Key，可点「拉取可用模型」重新选')
    setShowForm(true)
  }

  /** 切换能力类型时同步接口路径，避免"文本线路填了出图路径" */
  const pickCapability = (capability: string) => {
    setForm((prev) => {
      const paths = currentVendor?.paths ?? {}
      const known = Object.values(paths)
      const isUntouched = !prev.apiPath || known.includes(prev.apiPath) || prev.apiPath === currentVendor?.defaultApiPath
      const nextPath = paths[capability]
      return { ...prev, capability, apiPath: nextPath && isUntouched ? nextPath : prev.apiPath }
    })
  }

  /** 直接问厂商要模型清单（不消耗额度），省得模型名写错一路排错 */
  const fetchModels = async (silent = false) => {
    if (!form.baseUrl.trim()) {
      if (!silent) showToast('请先填写接入地址')
      return
    }
    setLoadingModels(true)
    try {
      const r = await adminApi.probeModels({
        lineId: editingId ?? undefined,
        provider: form.provider,
        baseUrl: form.baseUrl.trim(),
        port: form.port ? Number(form.port) : null,
        apiKey: form.apiKey.trim() || undefined,
        capability: form.capability,
        current: form.model,
      })
      setModels(r.models)
      setModelHint(r.hint ?? '')
      // 拉到的列表里没有当前选中的模型，就自动选第一个，避免保存一个不存在的名字
      if (r.models.length > 0 && !r.models.includes(form.model)) {
        const pick = r.current && r.models.includes(r.current) ? r.current : r.models[0]
        setForm((p) => ({ ...p, model: pick }))
      }
      if (!silent) {
        if (!r.ok) showToast(r.hint ?? '拉取失败')
        else showToast(r.models.length > 0 ? `拉到 ${r.models.length} 个可用模型` : '厂商未返回模型，请手动填写')
      }
    } catch (e) {
      if (!silent) showToast(e instanceof Error ? e.message : '拉取失败')
    } finally {
      setLoadingModels(false)
    }
  }

  /**
   * 填好地址 + Key 后自动拉取模型列表（防抖 700ms）
   * 用 key 拼签名避免重复请求；地址或能力变了才重新拉。
   */
  const lastProbe = useRef('')
  useEffect(() => {
    if (!showForm) return
    if (!form.baseUrl.trim() || !form.apiKey.trim()) return
    const signature = [form.provider, form.baseUrl, form.port, form.capability, form.apiKey].join('|')
    if (signature === lastProbe.current) return
    const timer = window.setTimeout(() => {
      lastProbe.current = signature
      void fetchModels(true)
    }, 700)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm, form.provider, form.baseUrl, form.port, form.capability, form.apiKey])

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.baseUrl.trim() || !form.model.trim()) {
      showToast('请填写接入地址并选择模型')
      return
    }
    if (!editingId && !form.apiKey.trim() && form.provider !== 'ollama') {
      showToast('请填写 API Key')
      return
    }
    // 名称留空时自动生成，省得非填一个名字才能保存
    const finalName =
      form.name.trim() ||
      `${currentVendor?.label ?? '自定义'} · ${capabilityLabel[form.capability] ?? form.capability}线路`
    setSaving(true)
    try {
      if (editingId) {
        await adminApi.updateLine(editingId, {
          name: finalName,
          baseUrl: form.baseUrl.trim(),
          port: form.port ? Number(form.port) : null,
          apiPath: form.apiPath.trim(),
          protocol: form.protocol,
          model: form.model.trim(),
          capability: form.capability,
          isPrimary: form.isPrimary,
          ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}),
        })
        // 改完配置顺手复位熔断，否则新配置要等冷却结束才生效
        await adminApi.resetLine(editingId).catch(() => {})
        showToast('线路已更新')
      } else {
        await adminApi.createLine({
          name: finalName,
          provider: form.provider,
          baseUrl: form.baseUrl.trim(),
          port: form.port ? Number(form.port) : null,
          apiPath: form.apiPath.trim() || undefined,
          protocol: form.protocol,
          model: form.model.trim(),
          capability: form.capability,
          apiKey: form.apiKey.trim(),
          isPrimary: form.isPrimary,
        })
        showToast('线路已创建')
      }
      setShowForm(false)
      resetForm()
      load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async (id: string) => {
    setBusyId(id)
    try {
      await adminApi.resetLine(id)
      showToast('已复位该线路熔断状态')
      load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '操作失败')
    } finally {
      setBusyId(null)
    }
  }

  const [testResult, setTestResult] = useState<{
    title: string
    ok: boolean
    steps: { step: string; ok: boolean; detail: string }[]
    hint?: string
  } | null>(null)

  const handleTest = async (line: AdminLine, mode: 'config' | 'live') => {
    setBusyId(line.id)
    try {
      const r = await adminApi.testLine(line.id, mode)
      setTestResult({
        title: `${line.name} · ${mode === 'live' ? '真实调用测试' : '配置检查'}`,
        ok: r.ok,
        steps: r.steps,
        hint: r.hint,
      })
    } catch (e) {
      showToast(e instanceof Error ? e.message : '测试失败')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`确定删除线路「${name}」？此操作不可恢复。`)) return
    setBusyId(id)
    try {
      await adminApi.deleteLine(id)
      showToast('已删除')
      load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink-50">AI 线路</h1>
          <p className="mt-1 text-xs text-ink-500">
            失败 1 次即切备用线路并熔断，30 秒后自动回探；连续失败会转「停用」并降低回探频率
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm()
            setShowForm((v) => !v)
          }}
          className="btn-primary text-xs"
        >
          <Plus size={14} aria-hidden="true" /> 新增线路
        </button>
      </header>

      {showForm && (
        <form onSubmit={save} className="rounded-card border border-ink-700 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-50">{editingId ? '编辑线路' : '新增 API 接入'}</h2>
          <p className="mt-1 text-xs text-ink-500">
            {editingId
              ? 'API Key 留空则保留原密钥；保存后会自动复位该线路的熔断状态'
              : '选供应商 → 粘接入地址 → 选模型、填 Key，三步即可。端口/接口路径会自动拆出来，特殊需求可展开高级设置。'}
          </p>

          <div className="mt-4 space-y-4">
            {/* 供应商 */}
            <div>
              <span className="mb-2 block text-xs text-ink-500">模型供应商</span>
              <div className="flex flex-wrap gap-2">
                {vendors.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => pickVendor(v.id)}
                    className={`rounded-lg border px-3 py-2 text-xs transition-colors ${
                      form.provider === v.id
                        ? 'border-accent-blue/60 bg-accent-blue/10 text-accent-blue'
                        : 'border-ink-700 text-ink-300 hover:border-ink-600'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              {currentVendor?.note && (
                <p className="mt-2 text-[11px] text-ink-500">{currentVendor.note}</p>
              )}
              {currentVendor?.consoleUrl && (
                <a
                  href={currentVendor.consoleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-accent-blue hover:underline"
                >
                  去获取 API Key <ExternalLink size={11} aria-hidden="true" />
                </a>
              )}
            </div>

            {/* ===== 三个必填项 ===== */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs text-ink-500">
                  接入地址 <span className="text-ink-400">（可直接粘贴完整链接，端口和路径会自动拆出来）</span>
                </span>
                <input
                  className={`${inputClass} font-mono text-xs`}
                  value={endpointText}
                  onChange={(e) => {
                    const raw = e.target.value
                    setEndpointText(raw)
                    setForm((p) => splitEndpoint(raw, p))
                  }}
                  onBlur={() => syncEndpointText(form)}
                  placeholder="https://api.siliconflow.cn/v1/images/generations"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 flex items-center justify-between text-xs text-ink-500">
                  模型
                  <button
                    type="button"
                    onClick={() => void fetchModels()}
                    disabled={loadingModels}
                    className="inline-flex items-center gap-1 text-[11px] text-accent-blue hover:underline disabled:opacity-50"
                  >
                    <RefreshCw size={11} className={loadingModels ? 'animate-spin' : ''} aria-hidden="true" />
                    {loadingModels ? '拉取中…' : '重新拉取'}
                  </button>
                </span>
                {manualModel || modelOptions.length === 0 ? (
                  <input
                    className={inputClass}
                    value={form.model}
                    onChange={(e) => setForm((p) => ({ ...p, model: e.target.value }))}
                    placeholder="输入模型名，如 gpt-4o"
                  />
                ) : (
                  <select
                    className={inputClass}
                    value={form.model}
                    onChange={(e) => setForm((p) => ({ ...p, model: e.target.value }))}
                  >
                    <option value="">请选择模型</option>
                    {modelOptions.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                )}
                <div className="mt-1 flex items-start justify-between gap-2">
                  <span className={`text-[10px] ${models.length > 0 ? 'text-emerald-600' : 'text-ink-500'}`}>
                    {models.length > 0
                      ? `已拉取线上真实模型 ${models.length} 个`
                      : modelOptions.length > 0
                        ? '常用模型；填好 Key 后会自动拉取你账号可用的'
                        : modelHint || '填好地址和 Key 后会自动拉取'}
                  </span>
                  {modelOptions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setManualModel((v) => !v)}
                      className="shrink-0 text-[10px] text-accent-blue hover:underline"
                    >
                      {manualModel ? '改回下拉选择' : '手动输入'}
                    </button>
                  )}
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs text-ink-500">API Key</span>
                <input
                  type="password"
                  className={inputClass}
                  value={form.apiKey}
                  onChange={(e) => setForm((p) => ({ ...p, apiKey: e.target.value }))}
                  placeholder={editingId ? '留空则不修改' : 'sk-...'}
                  autoComplete="new-password"
                />
              </label>
            </div>

            {/* ===== 高级设置（折叠） ===== */}
            <details className="rounded-lg border border-ink-700 bg-ink-950/30">
              <summary className="cursor-pointer px-3 py-2 text-xs text-ink-400 hover:text-ink-200">
                高级设置：线路名称 / 能力类型 / 端口 / 接口路径 / 协议 / 主线路
              </summary>
              <div className="space-y-3 border-t border-ink-800 p-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-ink-500">线路名称</span>
                    <input
                      className={inputClass}
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="留空自动生成"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs text-ink-500">能力类型</span>
                    <select
                      className={inputClass}
                      value={form.capability}
                      onChange={(e) => pickCapability(e.target.value)}
                    >
                      {(currentVendor?.capabilities ?? ['image', 'text']).map((c) => (
                        <option key={c} value={c}>{capabilityLabel[c] ?? c}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs text-ink-500">协议类型</span>
                    <select
                      className={inputClass}
                      value={form.protocol}
                      onChange={(e) => setForm((p) => ({ ...p, protocol: e.target.value }))}
                    >
                      <option value="openai">OpenAI 兼容</option>
                      <option value="anthropic">Anthropic</option>
                      <option value="gemini">Gemini</option>
                      <option value="custom">自定义</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs text-ink-500">端口</span>
                    <input
                      className={inputClass}
                      value={form.port}
                      onChange={(e) => {
                        const next = { ...form, port: e.target.value.replace(/[^\d]/g, '') }
                        setForm(next)
                        syncEndpointText(next)
                      }}
                      placeholder="443"
                      inputMode="numeric"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-xs text-ink-500">接口路径</span>
                    <input
                      className={`${inputClass} font-mono text-xs`}
                      value={form.apiPath}
                      onChange={(e) => {
                        const next = { ...form, apiPath: e.target.value }
                        setForm(next)
                        syncEndpointText(next)
                      }}
                      placeholder="/v1/images/generations"
                    />
                  </label>
                </div>

                <div className="rounded-lg bg-ink-950/60 px-3 py-2.5">
                  <p className="text-[11px] text-ink-500">实际请求地址</p>
                  <p className="mt-1 break-all font-mono text-[11px] text-ink-200">
                    {previewEndpoint(form.baseUrl, form.port, form.apiPath)}
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs text-ink-300">
                  <input
                    type="checkbox"
                    checked={form.isPrimary}
                    onChange={(e) => setForm((p) => ({ ...p, isPrimary: e.target.checked }))}
                  />
                  设为主线路
                </label>
              </div>
            </details>
          </div>

          <div className="mt-4 flex gap-2">
            <button type="submit" className="btn-primary text-xs" disabled={saving}>
              {saving ? '保存中…' : editingId ? '保存修改' : '保存'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                resetForm()
              }}
              className="btn-ghost text-xs"
            >
              取消
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-card border border-ink-700 bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-ink-800 text-xs text-ink-500">
            <tr>
              <th className="px-4 py-3 font-medium">线路</th>
              <th className="px-4 py-3 font-medium">供应商</th>
              <th className="px-4 py-3 font-medium">接入地址</th>
              <th className="px-4 py-3 font-medium">密钥</th>
              <th className="px-4 py-3 font-medium">健康分</th>
              <th className="px-4 py-3 font-medium">状态</th>
              <th className="px-4 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-800">
            {lines.map((line) => (
              <tr key={line.id}>
                <td className="px-4 py-3">
                  <p className="text-ink-50">
                    {line.name}
                    {line.isPrimary && (
                      <span className="ml-2 rounded bg-accent-blue/10 px-1.5 py-0.5 text-[10px] text-accent-blue">
                        主
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-500">
                    {line.model} · {capabilityLabel[line.capability] ?? line.capability}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs text-ink-300">{line.provider}</td>
                <td className="px-4 py-3">
                  <p className="max-w-[240px] truncate font-mono text-[11px] text-ink-400" title={line.baseUrl}>
                    {line.baseUrl}
                    {line.port ? `:${line.port}` : ''}
                  </p>
                  <p className="max-w-[240px] truncate text-[10px] text-ink-500" title={line.apiPath ?? ''}>
                    {line.apiPath ?? '—'}
                  </p>
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-ink-400">{line.apiKeyMasked}</td>
                <td className="px-4 py-3 text-xs text-ink-300">{line.healthScore}</td>
                <td className="px-4 py-3">
                  <span className={`rounded px-2 py-0.5 text-[11px] ${circuitLabel[line.circuit]?.cls ?? 'bg-ink-800'}`}>
                    {circuitLabel[line.circuit]?.text ?? line.circuit}
                  </span>
                  {line.circuit === 'open' && line.msUntilRetry > 0 && (
                    <p className="mt-1 text-[10px] text-ink-500">
                      {Math.ceil(line.msUntilRetry / 1000)}s 后回探
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleTest(line, 'config')}
                      disabled={busyId === line.id}
                      className="rounded border border-ink-700 p-1.5 text-ink-400 hover:text-accent-blue"
                      aria-label="检查配置"
                      title="检查配置（不发真实请求）"
                    >
                      <ShieldCheck size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTest(line, 'live')}
                      disabled={busyId === line.id}
                      className="rounded border border-ink-700 p-1.5 text-ink-400 hover:text-amber-600"
                      aria-label="真实调用测试"
                      title="真实调用测试（会消耗少量额度）"
                    >
                      <Zap size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(line)}
                      disabled={busyId === line.id}
                      className="rounded border border-ink-700 p-1.5 text-ink-400 hover:text-accent-blue"
                      aria-label="编辑线路"
                      title="编辑"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReset(line.id)}
                      disabled={busyId === line.id}
                      className="rounded border border-ink-700 p-1.5 text-ink-400 hover:text-emerald-600"
                      aria-label="复位熔断"
                      title="复位"
                    >
                      <RotateCcw size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(line.id, line.name)}
                      disabled={busyId === line.id}
                      className="rounded border border-ink-700 p-1.5 text-ink-400 hover:text-red-600"
                      aria-label="删除线路"
                      title="删除"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {lines.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-ink-400">
                  暂无线路，请先新增
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {testResult && (
        <div
          className="fixed inset-0 z-[90] grid place-items-center bg-ink-950/50 p-5"
          role="dialog"
          aria-modal="true"
          aria-label="线路测试结果"
          onClick={() => setTestResult(null)}
        >
          <div
            className="w-full max-w-lg rounded-card border border-ink-700 bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-ink-50">{testResult.title}</h2>
                <p className="mt-1 text-xs text-ink-500">
                  {testResult.ok ? '全部检查通过' : '存在问题，请按提示修正'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTestResult(null)}
                className="text-xs text-ink-500 hover:text-ink-50"
              >
                关闭
              </button>
            </div>

            <ul className="mt-5 space-y-2.5">
              {testResult.steps.map((step, index) => (
                <li key={`${step.step}-${index}`} className="flex gap-3">
                  <span
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] ${
                      step.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {step.ok ? '✓' : '✕'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink-100">{step.step}</p>
                    <p className="mt-0.5 break-all font-mono text-[11px] leading-5 text-ink-500">
                      {step.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            {testResult.hint && (
              <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-700">
                {testResult.hint}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** 与后端 buildEndpoint 行为一致的地址预览 */
function previewEndpoint(baseUrl: string, port: string, apiPath: string): string {
  const url = (baseUrl || '').trim().replace(/\/+$/, '')
  if (!url) return '填写接入地址后显示'
  const withPort = port && !/:\d+(\/|$)/.test(url) ? `${url}:${port}` : url
  const path = (apiPath || '').trim()
  if (!path) return withPort
  const normalized = path.startsWith('/') ? path : `/${path}`
  if (withPort.includes(normalized.split('?')[0])) return withPort
  return `${withPort}${normalized}`
}
