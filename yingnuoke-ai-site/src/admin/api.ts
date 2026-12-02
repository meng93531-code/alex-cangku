/**
 * 后端 API 客户端
 *
 * 统一处理：baseURL、JWT 注入、401 自动清 token、错误消息提取
 */

const TOKEN_KEY = 'inlook_admin_token'
const REFRESH_KEY = 'inlook_admin_refresh'
/** 本机是否登录过：用于启动时决定要不要向服务端确认会话，避免陌生人每次打开都打一次 401 */
const SESSION_KEY = 'inlook_admin_session'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

/** 本机登录过（真正是否有效以服务端 /auth/me 为准） */
export function hasSessionFlag(): boolean {
  return localStorage.getItem(SESSION_KEY) === '1'
}

export function setTokens(access: string, refresh?: string) {
  localStorage.setItem(TOKEN_KEY, access)
  localStorage.setItem(SESSION_KEY, '1')
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh)
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(SESSION_KEY)
}

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly details?: unknown

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  auth?: boolean
  query?: Record<string, string | number | undefined>
}

/** 后端地址：本地留空走 Vite 代理；发布静态站时设 VITE_API_BASE_URL 指向后端 */
export { API_BASE } from '../lib/api-base'
import { API_BASE } from '../lib/api-base'

const BASE = `${API_BASE}/api`

function buildUrl(path: string, query?: Record<string, string | number | undefined>) {
  const url = `${BASE}${path}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== '') params.set(k, String(v))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, query } = options

  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  if (auth) {
    const token = getToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
      // 线上反向代理会改写 Authorization，自定义头才是原样透传的
      headers['x-access-token'] = token
    }
  }

  const res = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (res.status === 401 && auth) {
    clearTokens()
    // 交给上层跳转登录，避免这里直接改路由
    window.dispatchEvent(new CustomEvent('inlook:unauthorized'))
  }

  const text = await res.text()
  let payload: unknown = null
  if (text) {
    // 反代的 WAF 拦截时返回的是整页 HTML，不能原样弹给用户
    const looksLikeHtml = /^\s*<!doctype\s+html/i.test(text) || /^\s*<html[\s>]/i.test(text)
    if (looksLikeHtml) {
      throw new ApiError(
        'GATEWAY_BLOCKED',
        res.status === 403
          ? '请求被网站安全网关拦截（403），内容未保存。请稍后重试；若一直如此，把要保存的文字先粘贴到记事本再复制到输入框。'
          : `服务器返回了网页而不是数据（${res.status}），内容未保存。请稍后重试。`,
        res.status,
      )
    }
    try {
      payload = JSON.parse(text)
    } catch {
      payload = { message: text.slice(0, 200) }
    }
  }

  if (!res.ok) {
    const p = payload as { error?: string; message?: string; details?: unknown } | null
    throw new ApiError(p?.error ?? 'UNKNOWN', p?.message ?? `请求失败（${res.status}）`, res.status, p?.details)
  }

  return payload as T
}

// ---------------- 业务接口 ----------------

export type Quota = {
  scope: 'user' | 'tenant'
  plan: string
  limit: number
  used: number
  /** -1 表示不限量 */
  remaining: number
}

export type LoginResult = {
  accessToken: string
  refreshToken: string
  user: { id: string; email: string; name: string | null; role: string }
  tenant: { id: string; name: string; slug: string; status?: string }
  quota?: Quota
}

export const authApi = {
  login: (email: string, password: string) =>
    api<LoginResult>('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  me: () =>
    api<{ user: LoginResult['user']; tenant: LoginResult['tenant']; quota: Quota }>('/auth/me'),
  /** 官网注册：先发验证码 */
  sendCode: (email: string) =>
    api<{ ok: boolean; expiresIn: number; mailConfigured: boolean; devCode?: string }>(
      '/auth/send-code',
      { method: 'POST', body: { email }, auth: false },
    ),
  /** 官网注册：验证码 + 密码 */
  signup: (body: { email: string; code: string; password: string; name?: string }) =>
    api<LoginResult>('/auth/signup', { method: 'POST', body, auth: false }),
  updateProfile: (name: string) => api<{ ok: boolean; name: string }>('/auth/profile', { method: 'PATCH', body: { name } }),
  changePassword: (oldPassword: string, newPassword: string) =>
    api<{ ok: boolean }>('/auth/change-password', { method: 'POST', body: { oldPassword, newPassword } }),
}

// ---------------- AI 创作（真实生成）----------------

export type CreationCapability =
  | 'text-to-image'
  | 'text-to-video'
  | 'marketing-plan'
  | 'video-editing'
  | 'background-music'
  | 'cover-template'
  | 'auto-subtitle'

export type GenerateJob = {
  id: string
  capability?: string
  status: 'running' | 'completed' | 'failed'
  content?: string | null
  mimeType?: string | null
  model?: string | null
  lineName?: string | null
  ratio?: string | null
  error?: string | null
  durationMs?: number | null
  createdAt?: string
}

export type MyGeneration = {
  id: string
  capability: string
  status: string
  prompt: string | null
  result: { content?: string; mimeType?: string; model?: string; lineName?: string } | null
  durationMs: number | null
  createdAt: string
}

export const creationApi = {
  /** 提交生成任务：立即返回 id，任务在后台跑 */
  generate: (body: {
    capability: CreationCapability
    prompt: string
    input?: Record<string, string>
  }) => api<{ id: string; status: string }>('/generate', { method: 'POST', body }),
  /** 轮询单次结果 */
  job: (id: string) => api<GenerateJob>(`/generations/${encodeURIComponent(id)}`),
  usage: () => api<{ scope: string; plan: string; limit: number; used: number; remaining: number }>('/usage'),
  /** 个人生成记录（访客只看自己的） */
  history: (limit = 12) => api<{ items: MyGeneration[] }>('/generations', { query: { limit } }),
}

export type AdminLine = {
  id: string
  name: string
  provider: string
  baseUrl: string
  port: number | null
  apiPath: string | null
  protocol: string
  model: string
  capability: string
  isPrimary: boolean
  status: string
  healthScore: number
  consecutiveFailures: number
  lastSuccessAt: string | null
  lastErrorAt: string | null
  apiKeyMasked: string
  circuit: 'closed' | 'open' | 'half_open'
  msUntilRetry: number
}

export type VendorMeta = {
  id: string
  label: string
  protocol: string
  defaultBaseUrl: string
  defaultPort: number | null
  defaultApiPath: string
  paths?: Record<string, string>
  capabilities: string[]
  models: string[]
  consoleUrl: string | null
  note: string | null
}

export type AdminOverview = {
  service: { status: string; uptimeSeconds: number; version: string }
  metrics: {
    calls24h: number
    successRate24h: number | null
    avgLatencyMs24h: number
    generations24h: number
    leadsTotal: number
    leadsNew: number
    failed24h: number
    quotaLimit: number
    quotaUsed: number
  }
  storage: {
    dbBytes: number
    storageBytes: number
    backupCount: number
    lastBackupAt: string | null
  }
  policy: {
    failureThreshold: number
    retryTimes: number
    retryDelayMs: number
    recoveryIntervalMs: number
    deadThresholdMs: number
    deadProbeIntervalMs: number
    maxBackoffMs: number
  }
  lines: AdminLine[]
  recentAlerts: AlertItem[]
  recentLeads: LeadItem[]
}

export type AlertItem = {
  id: string
  level: string
  title: string
  detail: string | null
  source: string | null
  isRead: boolean
  createdAt: string
}

export type LeadItem = {
  id: string
  name: string
  company: string | null
  contact: string
  email: string | null
  interestedServices: string[] | null
  message: string | null
  status: string
  note: string | null
  createdAt: string
}

export type PromptItem = {
  id: string
  name: string
  nodeType: string
  systemPrompt: string
  userTemplate: string | null
  status: string
  version: number
  trafficWeight: number
  callCount: number
  successCount: number
  isActive: boolean
  updatedAt: string
}

export type BackupItem = {
  id: string
  filename: string
  sizeBytes: number
  tableCount: number
  rowCount: number
  status: string
  cloudUrl: string | null
  errorMessage: string | null
  createdAt: string
}

export type TenantItem = {
  id: string
  name: string
  slug: string
  status: string
  plan: string
  quotaLimit: number
  quotaUsed: number
  note: string | null
  createdAt: string
}

export type AuditItem = {
  id: string
  action: string
  targetType: string | null
  targetId: string | null
  ip: string | null
  detail: unknown
  createdAt: string
}

export type CallLogItem = {
  id: string
  aiLineId: string
  model: string
  isSuccess: boolean
  errorMessage: string | null
  responseTimeMs: number
  attemptIndex: number
  createdAt: string
}

export type LineEventItem = {
  id: string
  aiLineId: string | null
  eventType: string
  message: string | null
  createdAt: string
}

// ---------------- 网站内容 / 素材 / 文章 ----------------

export type AssetItem = {
  id: string
  filename: string
  url: string
  thumbUrl: string | null
  width: number
  height: number
  sizeBytes: number
  originalSize: number
  mime: string
  createdAt: string
}

export type ArticleItem = {
  id: string
  type: 'news' | 'case'
  title: string
  slug: string
  summary: string
  coverUrl: string | null
  contentHtml: string
  tags: string[]
  status: 'draft' | 'published'
  client: string | null
  industry: string | null
  metrics: { value: string; label: string }[] | null
  authorName: string | null
  viewCount: number
  sortOrder: number
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

export const adminApi = {
  overview: () => api<AdminOverview>('/admin/overview'),
  vendors: () => api<{ items: VendorMeta[] }>('/admin/vendors'),
  lines: () => api<{ items: AdminLine[] }>('/admin/lines'),
  createLine: (body: unknown) => api<{ id: string }>('/admin/lines', { method: 'POST', body }),
  updateLine: (id: string, body: unknown) => api<{ ok: true }>(`/admin/lines/${id}`, { method: 'PATCH', body }),
  deleteLine: (id: string) => api<{ ok: true }>(`/admin/lines/${id}`, { method: 'DELETE' }),
  resetLine: (id: string) => api<{ ok: true }>(`/admin/lines/${id}/reset`, { method: 'POST' }),
  lineModels: (id: string) =>
    api<{ ok: boolean; models: string[]; current?: string; hint?: string }>(
      `/admin/lines/${id}/models`,
    ),
  probeModels: (body: {
    lineId?: string
    provider: string
    baseUrl?: string
    port?: number | null
    apiKey?: string
    capability?: string
    current?: string
  }) =>
    api<{ ok: boolean; models: string[]; current?: string; hint?: string }>(
      '/admin/models/probe',
      { method: 'POST', body },
    ),
  testLine: (id: string, mode: 'config' | 'live' = 'config') =>
    api<{
      ok: boolean
      mode: string
      ms: number
      steps: { step: string; ok: boolean; detail: string }[]
      hint?: string
    }>(`/admin/lines/${id}/test`, { method: 'POST', body: { mode } }),

  prompts: () => api<{ items: PromptItem[] }>('/admin/prompts'),
  createPrompt: (body: unknown) => api<{ id: string; version: number }>('/admin/prompts', { method: 'POST', body }),
  updatePrompt: (id: string, body: unknown) => api<{ ok: true }>(`/admin/prompts/${id}`, { method: 'PATCH', body }),
  activatePrompt: (id: string) =>
    api<{ ok: true; nodeType: string; version: number }>(`/admin/prompts/${id}/activate`, { method: 'POST' }),

  leads: (status?: string) => api<{ items: LeadItem[] }>('/admin/leads', { query: { status } }),
  updateLead: (id: string, body: unknown) => api<{ ok: true }>(`/admin/leads/${id}`, { method: 'PATCH', body }),

  logs: (limit = 50) => api<{ items: CallLogItem[] }>('/admin/logs', { query: { limit } }),
  events: (limit = 50) => api<{ items: LineEventItem[] }>('/admin/events', { query: { limit } }),

  alerts: () => api<{ items: AlertItem[]; unread: number }>('/admin/alerts'),
  readAlert: (id: string) => api<{ ok: true }>(`/admin/alerts/${id}/read`, { method: 'PATCH' }),

  settings: () => api<{ system: { key: string; value: unknown; description: string | null }[]; members: unknown[] }>('/admin/settings'),
  updateSetting: (key: string, value: unknown) =>
    api<{ ok: true }>('/admin/settings', { method: 'PATCH', body: { key, value } }),

  policy: () => api<{ policy: AdminOverview['policy']; defaults: AdminOverview['policy'] }>('/admin/policy'),
  updatePolicy: (body: Partial<AdminOverview['policy']>) =>
    api<{ ok: true; policy: AdminOverview['policy'] }>('/admin/policy', { method: 'PATCH', body }),

  testAlert: () => api<{ ok: true; message: string }>('/admin/test-alert', { method: 'POST' }),

  mailSettings: () =>
    api<{
      configured: boolean
      host: string
      port: number
      user: string
      from: string
      secure: boolean
      hasPassword: boolean
      source: string
    }>('/admin/settings/mail'),
  saveMailSettings: (body: {
    host: string
    port: number
    user: string
    pass?: string
    from?: string
    secure?: boolean
  }) => api<{ ok: true; configured: boolean }>('/admin/settings/mail', { method: 'POST', body }),
  testMail: (to: string) => api<{ ok: true }>('/admin/settings/mail/test', { method: 'POST', body: { to } }),

  backups: () => api<{ items: BackupItem[] }>('/admin/backups'),
  createBackup: () =>
    api<{ id: string; filename: string; sizeBytes: number; tableCount: number; rowCount: number; cloudUrl?: string }>(
      '/admin/backups',
      { method: 'POST' },
    ),
  restoreBackup: (id: string) =>
    api<{ ok: true; message: string }>(`/admin/backups/${id}/restore`, { method: 'POST' }),


  content: () => api<{ blocks: Record<string, unknown> }>('/admin/content'),
  updateContent: (key: string, value: unknown) =>
    api<{ ok: true }>(`/admin/content/${key}`, { method: 'PUT', body: { value } }),

  siteContent: () => api<{ blocks: Record<string, unknown>; keys: string[] }>('/admin/site-content'),
  saveSiteContent: (key: string, value: unknown) =>
    api<{ ok: true }>('/admin/site-content-save', { method: 'PUT', body: { key, value } }),
  resetSiteContent: (key: string) =>
    api<{ ok: true }>('/admin/site-content-reset', { method: 'POST', body: { key } }),

  assets: (query?: { keyword?: string; limit?: number; offset?: number }) =>
    api<{ items: AssetItem[]; total: number }>('/admin/assets', { query }),
  deleteAsset: (id: string) => api<{ ok: true }>(`/admin/assets/${id}`, { method: 'DELETE' }),

  articles: (query?: { type?: 'news' | 'case'; status?: 'draft' | 'published'; limit?: number }) =>
    api<{ items: ArticleItem[]; total: number }>('/admin/articles', { query }),
  article: (id: string) => api<ArticleItem>(`/admin/articles/${id}`),
  createArticle: (body: Partial<ArticleItem>) =>
    api<ArticleItem>('/admin/articles', { method: 'POST', body }),
  updateArticle: (id: string, body: Partial<ArticleItem>) =>
    api<{ ok: true }>(`/admin/articles/${id}`, { method: 'PATCH', body }),
  deleteArticle: (id: string) => api<{ ok: true }>(`/admin/articles/${id}`, { method: 'DELETE' }),

  uploadAssets: async (files: File[]) => {
    const form = new FormData()
    for (const f of files) form.append('image', f, f.name)
    const token = getToken()
    const res = await fetch(`${BASE}/admin/assets`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}`, 'x-access-token': token } : {},
      body: form,
    })
    const text = await res.text()
    const payload = text ? JSON.parse(text) : null
    if (!res.ok) {
      throw new ApiError(payload?.error ?? 'UPLOAD_FAILED', payload?.message ?? `上传失败（${res.status}）`, res.status)
    }
    return payload as { items: AssetItem[] }
  },

  audit: (limit = 50) => api<{ items: AuditItem[] }>('/admin/audit', { query: { limit } }),

  tenants: () => api<{ items: TenantItem[] }>('/admin/tenants'),
  updateTenant: (id: string, body: Partial<Pick<TenantItem, 'quotaLimit' | 'status' | 'plan' | 'note'>>) =>
    api<{ ok: true }>(`/admin/tenants/${id}`, { method: 'PATCH', body }),
}
