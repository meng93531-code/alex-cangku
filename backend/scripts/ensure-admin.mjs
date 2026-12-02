/**
 * 设置线上管理员账号
 *
 * 用法：
 *   node scripts/ensure-admin.mjs admin@yingnuoke.com '密码'
 *
 * 做的事：
 * 1. 确保租户 inlook 存在（不存在就建）
 * 2. 目标邮箱不存在 → 创建 owner；已存在 → 重置密码并提权
 * 3. 停用开发默认账号 admin@inlook.local（默认密码是公开的，不能留在线上）
 */
import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const [, , email, password] = process.argv
if (!email || !password) {
  console.error("用法: node scripts/ensure-admin.mjs <email> <password>")
  process.exit(1)
}
if (password.length < 8) {
  console.error('密码至少 8 位')
  process.exit(1)
}

const here = path.dirname(fileURLToPath(import.meta.url))
const backendRoot = path.resolve(here, '..')
const file = path.resolve(backendRoot, process.env.DATABASE_FILE ?? './storage/inlook.db')
const db = new Database(file)
db.pragma('journal_mode = WAL')

const now = new Date().toISOString()

let tenant = db.prepare('SELECT id, name FROM tenants WHERE slug = ?').get('inlook')
if (!tenant) {
  const id = crypto.randomUUID()
  db.prepare(
    'INSERT INTO tenants (id, name, slug, status, quota_limit, quota_used, plan, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
  ).run(id, '英诺克', 'inlook', 'active', -1, 0, 'internal', now, now)
  tenant = { id, name: '英诺克' }
  console.log('已创建租户：英诺克')
}

const hash = bcrypt.hashSync(password, 10)
const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
if (existing) {
  db.prepare('UPDATE users SET password_hash = ?, role = ?, is_active = 1, updated_at = ? WHERE id = ?').run(
    hash,
    'owner',
    now,
    existing.id,
  )
  console.log(`已重置密码并提权：${email}`)
} else {
  db.prepare(
    'INSERT INTO users (id, tenant_id, email, password_hash, role, name, is_active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
  ).run(crypto.randomUUID(), tenant.id, email, hash, 'owner', '管理员', 1, now, now)
  console.log(`已创建管理员：${email}`)
}

const dis = db.prepare("UPDATE users SET is_active = 0, updated_at = ? WHERE email = 'admin@inlook.local' AND is_active = 1").run(now)
if (dis.changes > 0) console.log('已停用开发默认账号 admin@inlook.local')

const list = db.prepare('SELECT email, role, is_active FROM users ORDER BY created_at').all()
console.log('当前账号：')
for (const u of list) console.log(`  ${u.email}  ${u.role}  ${u.is_active ? '启用' : '停用'}`)
db.close()
