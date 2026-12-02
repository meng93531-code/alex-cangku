/**
 * 清理测试残留数据（可反复执行）
 *
 * 只删「明显是测试造出来的」记录，不碰真实业务数据：
 * - 名称以「灰度测试」开头的提示词草稿版本
 * - 名称含「连通性验证」的线路
 * - 名为「张三」「冒烟测试客户」的官网线索
 * - 测试期间产生的 critical 告警
 *
 * 用法：node scripts/cleanup-test-data.mjs [--dry]
 */
import Database from 'better-sqlite3'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const file = process.env.DATABASE_FILE
  ? path.resolve(root, process.env.DATABASE_FILE)
  : path.join(root, 'storage', 'inlook.db')

const dry = process.argv.includes('--dry')
const db = new Database(file)
const tx = db.transaction(() => {
  const rules = [
    ['提示词草稿（灰度测试）', `DELETE FROM prompt_templates WHERE name LIKE '灰度测试%'`],
    ['线路（连通性验证）', `DELETE FROM ai_lines WHERE name LIKE '%连通性验证%'`],
    ['线路事件（孤立）', `DELETE FROM line_events WHERE ai_line_id NOT IN (SELECT id FROM ai_lines)`],
    ['线索（测试）', `DELETE FROM leads WHERE name IN ('张三','冒烟测试客户')`],
    ['告警（测试 critical）', `DELETE FROM alerts WHERE title IN ('没有可用的 AI 线路','所有 AI 线路均不可用')`],
  ]
  for (const [label, sql] of rules) {
    const info = db.prepare(sql).run()
    console.log(`${dry ? '[dry] ' : ''}${label}：${info.changes} 条`)
  }
  if (dry) throw new Error('__DRY__')
})
try {
  tx()
  console.log('\n清理完成。')
} catch (e) {
  if (e.message === '__DRY__') console.log('\n（演练模式，未实际删除）')
  else throw e
}
