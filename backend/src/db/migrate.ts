/**
 * 建表脚本（SQLite）
 *
 * 直接用原生 SQL 建表，避免 drizzle-kit 对 SQLite 的额外配置。
 * 运行：npm run db:push
 * 幂等：使用 IF NOT EXISTS + 补列检查，可重复执行。
 */
import 'dotenv/config';
import Database from 'better-sqlite3';
import path from 'node:path';
import { mkdirSync } from 'node:fs';

const dbFile = process.env.DATABASE_FILE ?? './storage/inlook.db';
const absPath = path.resolve(dbFile);
mkdirSync(path.dirname(absPath), { recursive: true });

const db = new Database(absPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const TS = `TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

const statements = [
  `CREATE TABLE IF NOT EXISTS tenants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    quota_limit INTEGER NOT NULL DEFAULT 20,
    quota_used INTEGER NOT NULL DEFAULT 0,
    plan TEXT NOT NULL DEFAULT 'trial',
    note TEXT,
    created_at ${TS},
    updated_at ${TS}
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS tenants_slug_unique ON tenants(slug)`,

  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    name TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    last_login_at TEXT,
    last_login_ip TEXT,
    quota_limit INTEGER NOT NULL DEFAULT -1,
    quota_used INTEGER NOT NULL DEFAULT 0,
    created_at ${TS},
    updated_at ${TS}
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email)`,
  `CREATE INDEX IF NOT EXISTS users_tenant_idx ON users(tenant_id)`,

  // 邮箱验证码（官网访客注册）
  `CREATE TABLE IF NOT EXISTS email_verifications (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    purpose TEXT NOT NULL DEFAULT 'register',
    attempts INTEGER NOT NULL DEFAULT 0,
    consumed_at TEXT,
    expires_at TEXT NOT NULL,
    request_ip TEXT,
    created_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS email_verifications_email_idx ON email_verifications(email, created_at)`,

  `CREATE TABLE IF NOT EXISTS ai_lines (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    provider TEXT NOT NULL,
    base_url TEXT NOT NULL,
    port INTEGER,
    api_path TEXT,
    protocol TEXT NOT NULL DEFAULT 'openai',
    extra_headers TEXT,
    api_key_enc TEXT NOT NULL,
    model TEXT NOT NULL,
    capability TEXT NOT NULL DEFAULT 'image',
    is_primary INTEGER NOT NULL DEFAULT 0,
    weight INTEGER NOT NULL DEFAULT 100,
    status TEXT NOT NULL DEFAULT 'active',
    health_score INTEGER NOT NULL DEFAULT 100,
    last_success_at TEXT,
    last_error_at TEXT,
    consecutive_failures INTEGER NOT NULL DEFAULT 0,
    config TEXT,
    created_at ${TS},
    updated_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS ai_lines_tenant_idx ON ai_lines(tenant_id)`,
  `CREATE INDEX IF NOT EXISTS ai_lines_status_idx ON ai_lines(status)`,

  `CREATE TABLE IF NOT EXISTS prompt_templates (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    node_type TEXT NOT NULL,
    system_prompt TEXT NOT NULL,
    user_template TEXT,
    variables TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    version INTEGER NOT NULL DEFAULT 1,
    parent_version_id TEXT,
    traffic_weight INTEGER NOT NULL DEFAULT 0,
    call_count INTEGER NOT NULL DEFAULT 0,
    success_count INTEGER NOT NULL DEFAULT 0,
    created_by TEXT,
    created_at ${TS},
    updated_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS prompt_templates_tenant_idx ON prompt_templates(tenant_id)`,
  `CREATE INDEX IF NOT EXISTS prompt_templates_node_type_idx ON prompt_templates(node_type)`,

  `CREATE TABLE IF NOT EXISTS active_prompts (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    node_type TEXT NOT NULL,
    prompt_id TEXT NOT NULL REFERENCES prompt_templates(id) ON DELETE CASCADE,
    ai_line_id TEXT,
    created_at ${TS}
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS active_prompts_tenant_node_unique ON active_prompts(tenant_id, node_type)`,

  `CREATE TABLE IF NOT EXISTS generations (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id TEXT,
    capability TEXT NOT NULL,
    input_json TEXT,
    prompt_text TEXT,
    result_json TEXT,
    result_asset_path TEXT,
    ai_line_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    error_message TEXT,
    duration_ms INTEGER,
    created_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS generations_tenant_idx ON generations(tenant_id)`,
  `CREATE INDEX IF NOT EXISTS generations_cap_idx ON generations(capability)`,
  `CREATE INDEX IF NOT EXISTS generations_status_idx ON generations(status)`,
  `CREATE INDEX IF NOT EXISTS generations_created_idx ON generations(created_at)`,

  `CREATE TABLE IF NOT EXISTS leads (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    company TEXT,
    contact TEXT NOT NULL,
    email TEXT,
    interested_services TEXT,
    message TEXT,
    source TEXT NOT NULL DEFAULT 'website_contact',
    status TEXT NOT NULL DEFAULT 'new',
    assigned_to TEXT,
    note TEXT,
    created_at ${TS},
    updated_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS leads_tenant_idx ON leads(tenant_id)`,
  `CREATE INDEX IF NOT EXISTS leads_status_idx ON leads(status)`,
  `CREATE INDEX IF NOT EXISTS leads_created_idx ON leads(created_at)`,

  `CREATE TABLE IF NOT EXISTS ai_call_logs (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    ai_line_id TEXT NOT NULL,
    generation_id TEXT,
    user_id TEXT,
    prompt_id TEXT,
    prompt_version INTEGER,
    node_type TEXT,
    call_type TEXT NOT NULL DEFAULT 'image_generation',
    model TEXT NOT NULL DEFAULT '',
    is_success INTEGER NOT NULL,
    fallback_from TEXT,
    error_message TEXT,
    response_time_ms INTEGER NOT NULL DEFAULT 0,
    provider_response_code INTEGER,
    attempt_index INTEGER NOT NULL DEFAULT 1,
    created_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS ai_call_logs_tenant_idx ON ai_call_logs(tenant_id)`,
  `CREATE INDEX IF NOT EXISTS ai_call_logs_line_idx ON ai_call_logs(ai_line_id)`,
  `CREATE INDEX IF NOT EXISTS ai_call_logs_success_idx ON ai_call_logs(is_success)`,
  `CREATE INDEX IF NOT EXISTS ai_call_logs_created_idx ON ai_call_logs(created_at)`,

  `CREATE TABLE IF NOT EXISTS line_events (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    ai_line_id TEXT,
    event_type TEXT NOT NULL,
    from_line_id TEXT,
    to_line_id TEXT,
    message TEXT,
    created_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS line_events_tenant_idx ON line_events(tenant_id)`,
  `CREATE INDEX IF NOT EXISTS line_events_created_idx ON line_events(created_at)`,

  `CREATE TABLE IF NOT EXISTS system_config (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    updated_at ${TS}
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS system_config_key_unique ON system_config(key)`,

  `CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY,
    tenant_id TEXT,
    level TEXT NOT NULL DEFAULT 'warning',
    title TEXT NOT NULL,
    detail TEXT,
    source TEXT,
    event_key TEXT,
    is_read INTEGER NOT NULL DEFAULT 0,
    notified_via TEXT,
    created_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS alerts_level_idx ON alerts(level)`,
  `CREATE INDEX IF NOT EXISTS alerts_read_idx ON alerts(is_read)`,
  `CREATE INDEX IF NOT EXISTS alerts_created_idx ON alerts(created_at)`,

  `CREATE TABLE IF NOT EXISTS circuit_states (
    key TEXT PRIMARY KEY,
    state TEXT NOT NULL DEFAULT 'closed',
    failures INTEGER NOT NULL DEFAULT 0,
    half_open_attempts INTEGER NOT NULL DEFAULT 0,
    opened_at TEXT,
    cooldown_until TEXT,
    last_failure_at TEXT,
    last_success_at TEXT,
    updated_at ${TS}
  )`,

  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    tenant_id TEXT,
    user_id TEXT,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    ip TEXT,
    user_agent TEXT,
    detail TEXT,
    created_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS audit_logs_tenant_idx ON audit_logs(tenant_id)`,
  `CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs(created_at)`,
  `CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs(action)`,

  `CREATE TABLE IF NOT EXISTS content_blocks (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_by TEXT,
    updated_at ${TS}
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS content_blocks_key_unique ON content_blocks(key)`,

  `CREATE TABLE IF NOT EXISTS backups (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    table_count INTEGER NOT NULL DEFAULT 0,
    row_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'creating',
    cloud_url TEXT,
    error_message TEXT,
    created_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS backups_created_idx ON backups(created_at)`,

  // 素材库
  `CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    path TEXT NOT NULL,
    url TEXT NOT NULL,
    thumb_url TEXT,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    original_size INTEGER NOT NULL DEFAULT 0,
    mime TEXT NOT NULL DEFAULT 'image/webp',
    uploaded_by TEXT,
    created_at ${TS}
  )`,
  `CREATE INDEX IF NOT EXISTS assets_tenant_idx ON assets(tenant_id, created_at)`,

  // 文章（资讯 / 案例）
  `CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'news',
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    cover_url TEXT,
    content_html TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'draft',
    client TEXT,
    industry TEXT,
    metrics TEXT,
    author_name TEXT,
    view_count INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    published_at TEXT,
    created_at ${TS},
    updated_at ${TS}
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS articles_tenant_slug_unique ON articles(tenant_id, slug)`,
  `CREATE INDEX IF NOT EXISTS articles_list_idx ON articles(tenant_id, status, type, published_at)`,
];

db.exec('BEGIN');
try {
  for (const sql of statements) db.exec(sql);

  // 兼容旧库：补齐后加的列（幂等）
  const addColumnIfMissing = (table: string, column: string, definition: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      console.log(`  已补充字段 ${table}.${column}`);
    }
  };

  addColumnIfMissing('ai_lines', 'port', 'INTEGER');
  addColumnIfMissing('ai_lines', 'api_path', 'TEXT');
  addColumnIfMissing('ai_lines', 'protocol', "TEXT NOT NULL DEFAULT 'openai'");
  addColumnIfMissing('ai_lines', 'extra_headers', 'TEXT');
  addColumnIfMissing('ai_lines', 'weight', 'INTEGER NOT NULL DEFAULT 100');

  addColumnIfMissing('tenants', 'quota_limit', 'INTEGER NOT NULL DEFAULT 20');
  addColumnIfMissing('tenants', 'quota_used', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing('tenants', 'plan', "TEXT NOT NULL DEFAULT 'trial'");
  addColumnIfMissing('tenants', 'note', 'TEXT');

  addColumnIfMissing('users', 'last_login_ip', 'TEXT');
  // 访客账号的个人额度：-1 表示跟随租户额度，>=0 表示按人计
  addColumnIfMissing('users', 'quota_limit', 'INTEGER NOT NULL DEFAULT -1');
  addColumnIfMissing('users', 'quota_used', 'INTEGER NOT NULL DEFAULT 0');

  addColumnIfMissing('prompt_templates', 'traffic_weight', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing('prompt_templates', 'call_count', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing('prompt_templates', 'success_count', 'INTEGER NOT NULL DEFAULT 0');

  addColumnIfMissing('ai_call_logs', 'prompt_id', 'TEXT');
  addColumnIfMissing('ai_call_logs', 'prompt_version', 'INTEGER');
  addColumnIfMissing('ai_call_logs', 'node_type', 'TEXT');
  addColumnIfMissing('ai_call_logs', 'fallback_from', 'TEXT');

  addColumnIfMissing('alerts', 'event_key', 'TEXT');

  // 依赖新增列的索引，放在补列之后创建
  db.exec(`CREATE INDEX IF NOT EXISTS ai_call_logs_prompt_idx ON ai_call_logs(prompt_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS alerts_event_key_idx ON alerts(event_key)`);

  db.exec('COMMIT');
  console.log(`✓ 建表完成：${absPath}`);
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all() as { name: string }[];
  console.log(`  共 ${tables.length} 张表：${tables.map((t) => t.name).join(', ')}`);
} catch (err) {
  db.exec('ROLLBACK');
  console.error('✗ 建表失败：', err);
  process.exit(1);
} finally {
  db.close();
}
