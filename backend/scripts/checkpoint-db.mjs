/**
 * 把 WAL 里的数据合并回主库文件
 *
 * SQLite 默认用 WAL 模式写日志，最新数据可能还在 inlook.db-wal 里。
 * 上传部署时如果只带走主库文件，数据会缺一截。这里做一次 TRUNCATE
 * checkpoint，让 inlook.db 自身就是完整的，顺便把 -wal 清空。
 *
 * 用法：npm run db:checkpoint
 */
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const here = path.dirname(fileURLToPath(import.meta.url))
const backendRoot = path.resolve(here, '..')
const file = path.resolve(backendRoot, process.env.DATABASE_FILE ?? './storage/inlook.db')

if (!fs.existsSync(file)) {
  console.error(`数据库不存在：${file}`)
  process.exit(1)
}

const db = new Database(file)
const before = fs.statSync(file).size
const result = db.pragma('wal_checkpoint(TRUNCATE)')
db.pragma('optimize')
db.close()
const after = fs.statSync(file).size

console.log(`已合并 WAL → ${file}`)
console.log(`  ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`)
console.log(`  wal_checkpoint: ${JSON.stringify(result)}`)

// 顺手报告残留的 wal/shm，正常情况下应该已经清空
for (const suffix of ['-wal', '-shm']) {
  const p = file + suffix
  if (fs.existsSync(p)) console.log(`  ${suffix} 仍有 ${(fs.statSync(p).size / 1024).toFixed(0)} KB`)
}
