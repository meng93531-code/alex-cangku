/**
 * 数据库 Schema
 * 多租户隔离：所有业务表都带 tenant_id
 *
 * 约定：SQL 层列名使用 snake_case，Drizzle 类型层列名和表导出名统一 camelCase。
 */
import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  jsonb,
  timestamp,
  uniqueIndex,
  index,
  pgEnum,
} from 'drizzle-orm/pg-core';

// ============================================================
// 租户 & 用户
// ============================================================

export const tenantStatus = pgEnum('tenant_status', ['active', 'suspended', 'trial']);
export const userRole = pgEnum('user_role', ['owner', 'admin', 'member']);

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 128 }).notNull(),
  slug: varchar('slug', { length: 64 }).notNull(),
  status: tenantStatus('status').default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  slugUnique: uniqueIndex('tenants_slug_unique').on(t.slug),
}));

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  email: varchar('email', { length: 255 }).notNull(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: userRole('role').default('member').notNull(),
  name: varchar('name', { length: 128 }),
  isActive: boolean('is_active').default(true).notNull(),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  emailUnique: uniqueIndex('users_email_unique').on(t.email),
  tenantIdx: index('users_tenant_idx').on(t.tenantId),
}));

// ============================================================
// AI 线路（多租户独立配置）
// ============================================================

export const providerType = pgEnum('provider_type', ['openai', 'doubao', 'tongyi', 'zhipu', 'custom']);
export const lineStatus = pgEnum('line_status', ['active', 'circuit_open', 'dead', 'standby']);

export const aiLines = pgTable('ai_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 128 }).notNull(),
  provider: providerType('provider').notNull(),
  baseUrl: varchar('base_url', { length: 512 }).notNull(),
  apiKeyEnc: text('api_key_enc').notNull(), // AES-256 加密存储
  model: varchar('model', { length: 128 }).notNull(),
  isPrimary: boolean('is_primary').default(false).notNull(),
  status: lineStatus('status').default('active').notNull(),
  healthScore: integer('health_score').default(100).notNull(), // 0-100 动态健康分
  lastSuccessAt: timestamp('last_success_at'),
  lastErrorAt: timestamp('last_error_at'),
  consecutiveFailures: integer('consecutive_failures').default(0).notNull(),
  config: jsonb('config'), // provider 特有配置
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  tenantIdx: index('ai_lines_tenant_idx').on(t.tenantId),
  statusIdx: index('ai_lines_status_idx').on(t.status),
}));

// ============================================================
// 系统提示词 & 工作流（热切换）
// ============================================================

export const promptStatus = pgEnum('prompt_status', ['draft', 'active', 'archived']);

export const promptTemplates = pgTable('prompt_templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  nodeType: varchar('node_type', { length: 64 }).notNull(), // e.g. 'image_generation', 'prompt_guard'
  systemPrompt: text('system_prompt').notNull(),
  userTemplate: text('user_template'),
  variables: jsonb('variables'), // 模板变量定义
  status: promptStatus('status').default('draft').notNull(),
  version: integer('version').default(1).notNull(),
  parentVersionId: uuid('parent_version_id'), // 指向旧版本，用于回滚
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  tenantIdx: index('prompt_templates_tenant_idx').on(t.tenantId),
  nodeTypeIdx: index('prompt_templates_node_type_idx').on(t.nodeType),
}));

// 当前生效版本（active 状态）
export const activePrompts = pgTable('active_prompts', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  nodeType: varchar('node_type', { length: 64 }).notNull(),
  promptId: uuid('prompt_id').notNull().references(() => promptTemplates.id, { onDelete: 'cascade' }),
  aiLineId: uuid('ai_line_id').references(() => aiLines.id, { onDelete: 'set null' }), // 可指定专用线路
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  tenantNodeUnique: uniqueIndex('active_prompts_tenant_node_unique').on(t.tenantId, t.nodeType),
}));

// ============================================================
// Poster 快照
// ============================================================

export const snapshotStatus = pgEnum('snapshot_status', ['pending', 'generating', 'completed', 'failed']);

export const snapshots = pgTable('snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: varchar('name', { length: 255 }),
  sceneJson: jsonb('scene_json').notNull(), // scene.json 原文
  translationJson: jsonb('translation_json'),
  promptSpecJson: jsonb('prompt_spec_json'),
  promptText: text('prompt_text'),
  aiLineId: uuid('ai_line_id').references(() => aiLines.id, { onDelete: 'set null' }),
  requestJson: jsonb('request_json'),
  status: snapshotStatus('status').default('pending').notNull(),
  resultImagePath: varchar('result_image_path', { length: 512 }),
  referenceImagePath: varchar('reference_image_path', { length: 512 }),
  errorMessage: text('error_message'),
  generationTimeMs: integer('generation_time_ms'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  tenantIdx: index('snapshots_tenant_idx').on(t.tenantId),
  userIdx: index('snapshots_user_idx').on(t.userId),
  statusIdx: index('snapshots_status_idx').on(t.status),
  createdIdx: index('snapshots_created_idx').on(t.createdAt),
}));

// ============================================================
// 官网联系表单（线索）
// ============================================================

export const leadStatus = pgEnum('lead_status', ['new', 'contacted', 'converted', 'lost']);
export const leadSource = pgEnum('lead_source', ['website_contact', 'poster_workbench', 'manual']);

export const leads = pgTable('leads', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 128 }).notNull(),
  company: varchar('company', { length: 255 }),
  contact: varchar('contact', { length: 255 }).notNull(), // 电话或微信
  email: varchar('email', { length: 255 }),
  interestedServices: jsonb('interested_services'), // ['agent', 'training', 'fde']
  message: text('message'),
  source: leadSource('source').default('website_contact').notNull(),
  status: leadStatus('status').default('new').notNull(),
  assignedTo: uuid('assigned_to').references(() => users.id, { onDelete: 'set null' }),
  note: text('note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  tenantIdx: index('leads_tenant_idx').on(t.tenantId),
  statusIdx: index('leads_status_idx').on(t.status),
  createdIdx: index('leads_created_idx').on(t.createdAt),
}));

// ============================================================
// AI 调用日志（用量统计）
// ============================================================

export const callLogType = pgEnum('call_log_type', ['image_generation', 'prompt_guard', 'other']);

export const aiCallLogs = pgTable('ai_call_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  aiLineId: uuid('ai_line_id').notNull().references(() => aiLines.id, { onDelete: 'cascade' }),
  snapshotId: uuid('snapshot_id').references(() => snapshots.id, { onDelete: 'set null' }),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  callType: callLogType('call_type').default('image_generation').notNull(),
  model: varchar('model', { length: 128 }).notNull(),
  isSuccess: boolean('is_success').notNull(),
  errorMessage: text('error_message'),
  responseTimeMs: integer('response_time_ms').notNull(),
  providerResponseCode: integer('provider_response_code'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  tenantIdx: index('ai_call_logs_tenant_idx').on(t.tenantId),
  lineIdx: index('ai_call_logs_line_idx').on(t.aiLineId),
  successIdx: index('ai_call_logs_success_idx').on(t.isSuccess),
  createdIdx: index('ai_call_logs_created_idx').on(t.createdAt),
}));

// ============================================================
// 配置：系统级
// ============================================================

export const systemConfig = pgTable('system_config', {
  id: uuid('id').primaryKey().defaultRandom(),
  key: varchar('key', { length: 128 }).notNull(),
  value: jsonb('value').notNull(),
  description: text('description'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  keyUnique: uniqueIndex('system_config_key_unique').on(t.key),
}));
