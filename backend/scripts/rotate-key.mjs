/**
 * 更换 ENCRYPTION_KEY：把库里已加密的 API Key 用新密钥重新加密
 *
 * 场景：上线前把开发用的密钥换成正式密钥。如果直接换 .env 而不动库，
 * 之前填过的线路 API Key 会全部解不开（GCM 校验失败），线路直接不可用。
 *
 * 用法：
 *   OLD_ENCRYPTION_KEY=<旧密钥> NEW_ENCRYPTION_KEY=<新密钥> node scripts/rotate-key.mjs
 *
 * 说明：只处理 ai_lines.api_key_enc 与 system_config 里的敏感值；
 * 明文不会打印出来。
 */
import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const here = path.dirname(fileURLToPath(import.meta.url))
const backendRoot = path.resolve(here, '..')
const file = path.resolve(backendRoot, process.env.DATABASE_FILE ?? './storage/inlook.db')

const OLD = process.env.OLD_ENCRYPTION_KEY
const NEW = process.env.NEW_ENCRYPTION_KEY
if (!OLD || !NEW) {
  console.error('需要同时提供 OLD_ENCRYPTION_KEY 与 NEW_ENCRYPTION_KEY')
  process.exit(1)
}

const keyOf = (raw) => {
  if (raw.length === 64 && /^[0-9a-fA-F]+$/.test(raw)) return Buffer.from(raw, 'hex')
  return Buffer.from(raw.slice(0, 32), 'utf-8')
}
const ALGO = 'aes-256-gcm'

function decryptWith(buf, raw) {
  const data = Buffer.from(buf, 'hex')
  const d = crypto.createDecipheriv(ALGO, keyOf(raw), data.subarray(0, 12))
  d.setAuthTag(data.subarray(12, 28))
  return Buffer.concat([d.update(data.subarray(28)), d.final()]).toString('utf-8')
}

function encryptWith(plain, raw) {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv(ALGO, keyOf(raw), iv)
  const enc = Buffer.concat([c.update(plain, 'utf-8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('hex')
}

const db = new Database(file)
for (const t of ['ai_lines', 'prompt_templates', 'system_config']) {
  const has = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(t)
  if (!has) continue
  const cols = db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name)
  const target = ['api_key_enc', 'secret_enc', 'value_enc'].find((c) => cols.includes(c))
  if (!target) continue

  const rows = db.prepare(`SELECT id, ${target} AS v FROM ${t} WHERE ${target} IS NOT NULL AND ${target} <> ''`).all()
  const update = db.prepare(`UPDATE ${t} SET ${target} = ? WHERE id = ?`)
  let ok = 0
  let skipped = 0
  for (const row of rows) {
    try {
      update.run(encryptWith(decryptWith(row.v, OLD), NEW), row.id)
      ok++
    } catch {
      skipped++
    }
  }
  console.log(`${t}.${target}: 重新加密 ${ok} 条${skipped ? `，跳过 ${skipped} 条（旧密钥解不开）` : ''}`)
}
db.close()
console.log('完成')
