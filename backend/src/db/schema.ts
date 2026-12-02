/**
 * 数据库 Schema（SQLite 版本）
 *
 * 多租户隔离：所有业务表都带 tenantId
 * 所有日期字段存 ISO 8601 字符串，便于跨库迁移。
 *
 * 原 PostgreSQL 版保留在 src/db/_legacy/schema.postgres.ts，
 * 需要切回 PG 时替换本文件与 src/db/index.ts 即可，上层业务代码无需改动。
 */
import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

// ============================================================
// 租户 & 用户
// ============================================================

export const tenants = sqliteTable('tenants', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  status: text('status').notNull().default('active'),
  /** 试用额度：-1 表示不限量；新注册默认 20 次 */
  quotaLimit: integer('quota_limit').notNull().default(20),
  quotaUsed: integer('quota_used').notNull().default(0),
  /** trial | paid | internal */
  plan: text('plan').notNull().default('trial'),
  note: text('note'),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
}, (t) => ({
  slugUnique: uniqueIndex('tenants_slug_unique').on(t.slug),
}));

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('member'),
  name: text('name'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  lastLoginAt: text('last_login_at'),
  lastLoginIp: text('last_login_ip'),
  /** 个人生成额度：-1 跟随租户额度；>=0 表示按人计（官网注册的访客用这个） */
  quotaLimit: integer('quota_limit').notNull().default(-1),
  quotaUsed: integer('quota_used').notNull().default(0),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
}, (t) => ({
  emailUnique: uniqueIndex('users_email_unique').on(t.email),
  tenantIdx: index('users_tenant_idx').on(t.tenantId),
}));

/**
 * 邮箱验证码
 *
 * 只存哈希不存明文；同一邮箱 60 秒内只能发一次，1 小时最多 5 次。
 * 注册成功后立刻标记 consumedAt，验证码不可复用。
 */
export const emailVerifications = sqliteTable('email_verifications', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  codeHash: text('code_hash').notNull(),
  /** register | reset_password */
  purpose: text('purpose').notNull().default('register'),
  attempts: integer('attempts').notNull().default(0),
  consumedAt: text('consumed_at'),
  expiresAt: text('expires_at').notNull(),
  requestIp: text('request_ip'),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  emailIdx: index('email_verifications_email_idx').on(t.email, t.createdAt),
}));

// ============================================================
// AI 线路
// ============================================================

export const aiLines = sqliteTable('ai_lines', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  provider: text('provider').notNull(),
  baseUrl: text('base_url').notNull(),
  port: integer('port'),
  apiPath: text('api_path'),
  protocol: text('protocol').notNull().default('openai'),
  extraHeaders: text('extra_headers', { mode: 'json' }),
  apiKeyEnc: text('api_key_enc').notNull(),
  model: text('model').notNull(),
  capability: text('capability').notNull().default('image'),
  isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
  /** 同级线路的灰度权重：0 表示不接新流量，100 表示全量 */
  weight: integer('weight').notNull().default(100),
  status: text('status').notNull().default('active'),
  healthScore: integer('health_score').notNull().default(100),
  lastSuccessAt: text('last_success_at'),
  lastErrorAt: text('last_error_at'),
  consecutiveFailures: integer('consecutive_failures').notNull().default(0),
  config: text('config', { mode: 'json' }),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
}, (t) => ({
  tenantIdx: index('ai_lines_tenant_idx').on(t.tenantId),
  statusIdx: index('ai_lines_status_idx').on(t.status),
}));

// ============================================================
// 系统提示词（热切换 / 灰度）
// ============================================================

export const promptTemplates = sqliteTable('prompt_templates', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  nodeType: text('node_type').notNull(),
  systemPrompt: text('system_prompt').notNull(),
  userTemplate: text('user_template'),
  variables: text('variables', { mode: 'json' }),
  status: text('status').notNull().default('draft'),
  version: integer('version').notNull().default(1),
  parentVersionId: text('parent_version_id'),
  /** 灰度比例：同一节点下 active 之外的版本，按此权重接流量 */
  trafficWeight: integer('traffic_weight').notNull().default(0),
  /** AB 归因：被调用次数 / 成功次数 */
  callCount: integer('call_count').notNull().default(0),
  successCount: integer('success_count').notNull().default(0),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
}, (t) => ({
  tenantIdx: index('prompt_templates_tenant_idx').on(t.tenantId),
  nodeTypeIdx: index('prompt_templates_node_type_idx').on(t.nodeType),
}));

export const activePrompts = sqliteTable('active_prompts', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  nodeType: text('node_type').notNull(),
  promptId: text('prompt_id').notNull().references(() => promptTemplates.id, { onDelete: 'cascade' }),
  aiLineId: text('ai_line_id'),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  tenantNodeUnique: uniqueIndex('active_prompts_tenant_node_unique').on(t.tenantId, t.nodeType),
}));

// ============================================================
// 生成记录（各能力通用）
// ============================================================

export const generations = sqliteTable('generations', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: text('user_id'),
  capability: text('capability').notNull(),
  inputJson: text('input_json', { mode: 'json' }),
  promptText: text('prompt_text'),
  resultJson: text('result_json', { mode: 'json' }),
  resultAssetPath: text('result_asset_path'),
  aiLineId: text('ai_line_id'),
  status: text('status').notNull().default('pending'),
  errorMessage: text('error_message'),
  durationMs: integer('duration_ms'),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  tenantIdx: index('generations_tenant_idx').on(t.tenantId),
  capIdx: index('generations_cap_idx').on(t.capability),
  statusIdx: index('generations_status_idx').on(t.status),
  createdIdx: index('generations_created_idx').on(t.createdAt),
}));

// ============================================================
// 线索
// ============================================================

export const leads = sqliteTable('leads', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  company: text('company'),
  contact: text('contact').notNull(),
  email: text('email'),
  interestedServices: text('interested_services', { mode: 'json' }),
  message: text('message'),
  source: text('source').notNull().default('website_contact'),
  status: text('status').notNull().default('new'),
  assignedTo: text('assigned_to'),
  note: text('note'),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
}, (t) => ({
  tenantIdx: index('leads_tenant_idx').on(t.tenantId),
  statusIdx: index('leads_status_idx').on(t.status),
  createdIdx: index('leads_created_idx').on(t.createdAt),
}));

// ============================================================
// AI 调用日志
// ============================================================

export const aiCallLogs = sqliteTable('ai_call_logs', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  aiLineId: text('ai_line_id').notNull(),
  generationId: text('generation_id'),
  userId: text('user_id'),
  /** 本次调用实际使用的提示词版本，用于 AB 归因 */
  promptId: text('prompt_id'),
  promptVersion: integer('prompt_version'),
  nodeType: text('node_type'),
  callType: text('call_type').notNull().default('image_generation'),
  model: text('model').notNull().default(''),
  isSuccess: integer('is_success', { mode: 'boolean' }).notNull(),
  /** 由哪条线路降级过来 */
  fallbackFrom: text('fallback_from'),
  errorMessage: text('error_message'),
  responseTimeMs: integer('response_time_ms').notNull().default(0),
  providerResponseCode: integer('provider_response_code'),
  attemptIndex: integer('attempt_index').notNull().default(1),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  tenantIdx: index('ai_call_logs_tenant_idx').on(t.tenantId),
  lineIdx: index('ai_call_logs_line_idx').on(t.aiLineId),
  successIdx: index('ai_call_logs_success_idx').on(t.isSuccess),
  createdIdx: index('ai_call_logs_created_idx').on(t.createdAt),
  promptIdx: index('ai_call_logs_prompt_idx').on(t.promptId),
}));

// ============================================================
// 线路切换事件
// ============================================================

export const lineEvents = sqliteTable('line_events', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  aiLineId: text('ai_line_id'),
  eventType: text('event_type').notNull(),
  fromLineId: text('from_line_id'),
  toLineId: text('to_line_id'),
  message: text('message'),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  tenantIdx: index('line_events_tenant_idx').on(t.tenantId),
  createdIdx: index('line_events_created_idx').on(t.createdAt),
}));

// ============================================================
// 系统配置
// ============================================================

export const systemConfig = sqliteTable('system_config', {
  id: text('id').primaryKey(),
  key: text('key').notNull(),
  value: text('value', { mode: 'json' }).notNull(),
  description: text('description'),
  updatedAt: text('updated_at').notNull().default(now),
}, (t) => ({
  keyUnique: uniqueIndex('system_config_key_unique').on(t.key),
}));

// ============================================================
// 管理员告警
// ============================================================

export const alerts = sqliteTable('alerts', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id'),
  level: text('level').notNull().default('warning'),
  title: text('title').notNull(),
  detail: text('detail'),
  source: text('source'),
  /** 去重键：同一事件在抑制窗口内只外发一次 */
  eventKey: text('event_key'),
  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
  notifiedVia: text('notified_via'),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  levelIdx: index('alerts_level_idx').on(t.level),
  readIdx: index('alerts_read_idx').on(t.isRead),
  createdIdx: index('alerts_created_idx').on(t.createdAt),
  eventKeyIdx: index('alerts_event_key_idx').on(t.eventKey),
}));

// ============================================================
// 熔断状态持久化（重启不丢）
// ============================================================

export const circuitStates = sqliteTable('circuit_states', {
  key: text('key').primaryKey(),
  state: text('state').notNull().default('closed'),
  failures: integer('failures').notNull().default(0),
  halfOpenAttempts: integer('half_open_attempts').notNull().default(0),
  openedAt: text('opened_at'),
  cooldownUntil: text('cooldown_until'),
  lastFailureAt: text('last_failure_at'),
  lastSuccessAt: text('last_success_at'),
  updatedAt: text('updated_at').notNull().default(now),
});

// ============================================================
// 审计日志
// ============================================================

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id'),
  userId: text('user_id'),
  action: text('action').notNull(),
  targetType: text('target_type'),
  targetId: text('target_id'),
  ip: text('ip'),
  userAgent: text('user_agent'),
  detail: text('detail', { mode: 'json' }),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  tenantIdx: index('audit_logs_tenant_idx').on(t.tenantId),
  createdIdx: index('audit_logs_created_idx').on(t.createdAt),
  actionIdx: index('audit_logs_action_idx').on(t.action),
}));

// ============================================================
// 站内内容块（官网文案热切换）
// ============================================================

export const contentBlocks = sqliteTable('content_blocks', {
  id: text('id').primaryKey(),
  key: text('key').notNull(),
  value: text('value', { mode: 'json' }).notNull(),
  updatedBy: text('updated_by'),
  updatedAt: text('updated_at').notNull().default(now),
}, (t) => ({
  keyUnique: uniqueIndex('content_blocks_key_unique').on(t.key),
}));

// ============================================================
// 素材库（图片上传）
// ============================================================

export const assets = sqliteTable('assets', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  /** 原始文件名，方便人认 */
  filename: text('filename').notNull(),
  /** 相对 storageDir 的路径，如 uploads/2026-12-02/xxx.webp */
  path: text('path').notNull(),
  /** 对外访问地址，如 /static/uploads/2026-12-02/xxx.webp */
  url: text('url').notNull(),
  thumbUrl: text('thumb_url'),
  width: integer('width').notNull().default(0),
  height: integer('height').notNull().default(0),
  sizeBytes: integer('size_bytes').notNull().default(0),
  originalSize: integer('original_size').notNull().default(0),
  mime: text('mime').notNull().default('image/webp'),
  uploadedBy: text('uploaded_by'),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  tenantIdx: index('assets_tenant_idx').on(t.tenantId, t.createdAt),
}));

// ============================================================
// 文章（资讯 / 客户案例）
// ============================================================

export const articles = sqliteTable('articles', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  /** news=资讯洞察；case=客户案例 */
  type: text('type').notNull().default('news'),
  title: text('title').notNull(),
  /** 对外链接用，同一租户内唯一 */
  slug: text('slug').notNull(),
  summary: text('summary').notNull().default(''),
  coverUrl: text('cover_url'),
  /** 富文本正文（已服务端过滤） */
  contentHtml: text('content_html').notNull().default(''),
  tags: text('tags', { mode: 'json' }).$type<string[]>().notNull().default([]),
  status: text('status').notNull().default('draft'),
  /** 案例卡片上的信息（可选）：客户、行业、成果 */
  client: text('client'),
  industry: text('industry'),
  metrics: text('metrics', { mode: 'json' }).$type<{ value: string; label: string }[]>(),
  authorName: text('author_name'),
  viewCount: integer('view_count').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
  publishedAt: text('published_at'),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
}, (t) => ({
  slugUnique: uniqueIndex('articles_tenant_slug_unique').on(t.tenantId, t.slug),
  listIdx: index('articles_list_idx').on(t.tenantId, t.status, t.type, t.publishedAt),
}));

// ============================================================
// 备份记录
// ============================================================

export const backups = sqliteTable('backups', {
  id: text('id').primaryKey(),
  filename: text('filename').notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  tableCount: integer('table_count').notNull().default(0),
  rowCount: integer('row_count').notNull().default(0),
  status: text('status').notNull().default('creating'),
  cloudUrl: text('cloud_url'),
  errorMessage: text('error_message'),
  createdAt: text('created_at').notNull().default(now),
}, (t) => ({
  createdIdx: index('backups_created_idx').on(t.createdAt),
}));
