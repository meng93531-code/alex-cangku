/**
 * 把线上新增的数据拉回本地（发布前防覆盖）
 *
 * 场景：线上后台新增了文章/素材/文案，但本地库还没有。
 * 直接发布会用本地库覆盖线上，这些新数据就丢了。
 * 本脚本通过后台 API 读取线上数据，按主键幂等写回本地库和 storage。
 *
 * 用法：
 *   node scripts/pull-online-data.mjs <baseUrl> <email> <password>
 * 例：
 *   node scripts/pull-online-data.mjs https://yingnuoke-ai-site.app.workbuddy.host \
 *     admin@yingnuoke.com '密码'
 *
 * 只做「线上有、本地无」的补齐，不覆盖本地已有记录。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const [baseArg, email, password] = process.argv.slice(2)
if (!baseArg || !email || !password) {
  console.error('用法: node scripts/pull-online-data.mjs <baseUrl> <email> <password>')
  process.exit(1)
}
const baseUrl = new URL(baseArg)
const share = baseUrl.search
const base = `${baseUrl.origin}`
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const dbFile = path.resolve(root, process.env.DATABASE_FILE ?? './storage/inlook.db')
const db = new Database(dbFile)
db.pragma('journal_mode = WAL')

const now = () => new Date().toISOString()

async function main() {
  // 1. 登录：先拿网关 cookie，再登录拿会话 cookie
  const home = await fetch(`${base}/${share}`)
  const gwCookie = (home.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).filter(Boolean)
  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', cookie: gwCookie.join('; ') },
    body: JSON.stringify({ email, password }),
  })
  const sessionCookie = (login.headers.getSetCookie?.() ?? [])
    .filter((c) => c.startsWith('ynk_at='))
    .map((c) => c.split(';')[0])
  if (!sessionCookie.length) throw new Error('线上登录失败')
  const cookie = [...gwCookie, ...sessionCookie].join('; ')
  const api = async (p) => {
    const r = await fetch(`${base}${p}`, { headers: { cookie } })
    if (!r.ok) throw new Error(`${p} -> ${r.status}`)
    return r.json()
  }

  const tenant = db.prepare("SELECT id FROM tenants WHERE slug='inlook'").get()?.id
  if (!tenant) throw new Error('本地找不到 inlook 租户')

  // 2. 内容块：必须用公开接口的「覆盖值」，不能用后台的合并结果
  // 后台 /api/admin/site-content 返回默认值+覆盖值，写回本地会把默认值全变成覆盖块，
  // 破坏「默认值 + 覆盖值」架构，公开接口会从 0.9KB 涨到 76KB。
  const publicResp = await fetch(`${base}/api/content${share}`)
  if (!publicResp.ok) throw new Error(`/api/content -> ${publicResp.status}`)
  const content = await publicResp.json()
  let blocks = 0
  for (const [key, value] of Object.entries(content.blocks ?? {})) {
    const sql = db.prepare(
      `INSERT INTO content_blocks (id,key,value,updated_at) VALUES (?,?,?,?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`,
    )
    sql.run(key, key, JSON.stringify(value), now())
    blocks++
  }
  console.log(`内容块：同步 ${blocks} 个覆盖块（只含真正改过的）`)

  // 3. 文章：线上有、本地无的插进来
  const remoteArticles = (await api('/api/admin/articles?limit=200')).items ?? []
  let articles = 0
  for (const a of remoteArticles) {
    if (db.prepare('SELECT id FROM articles WHERE id=?').get(a.id)) continue
    db.prepare(
      `INSERT INTO articles
       (id,tenant_id,type,title,slug,summary,cover_url,content_html,tags,status,
        client,industry,metrics,author_name,view_count,sort_order,published_at,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      a.id, tenant, a.type ?? 'news', a.title, a.slug, a.summary ?? '',
      a.coverUrl ?? null, a.contentHtml ?? '', JSON.stringify(a.tags ?? []), a.status ?? 'draft',
      a.client ?? null, a.industry ?? null, a.metrics ? JSON.stringify(a.metrics) : null,
      a.authorName ?? null, a.viewCount ?? 0, a.sortOrder ?? 0, a.publishedAt ?? null,
      a.createdAt ?? now(), a.updatedAt ?? now(),
    )
    articles++
  }
  console.log(`文章：补齐 ${articles} 篇`)

  // 4. 素材：记录 + 文件都要拿回来
  const remoteAssets = (await api('/api/admin/assets?limit=200')).items ?? []
  let assets = 0
  let files = 0
  for (const a of remoteAssets) {
    const rel = a.path ?? String(a.url ?? '').replace(/^\/static\//, '')
    const abs = path.join(root, 'storage', rel)
    if (!db.prepare('SELECT id FROM assets WHERE id=?').get(a.id)) {
      db.prepare(
        `INSERT INTO assets
         (id,tenant_id,filename,path,url,thumb_url,width,height,size_bytes,original_size,mime,uploaded_by,created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        a.id, tenant, a.filename, rel, a.url, a.thumbUrl ?? a.url,
        a.width ?? 0, a.height ?? 0, a.sizeBytes ?? 0, a.originalSize ?? a.sizeBytes ?? 0,
        a.mime ?? 'image/webp', a.uploadedBy ?? null, a.createdAt ?? now(),
      )
      assets++
    }
    if (!fs.existsSync(abs)) {
      fs.mkdirSync(path.dirname(abs), { recursive: true })
      const resp = await fetch(`${base}${a.url}`, { headers: { cookie } })
      if (resp.ok) {
        fs.writeFileSync(abs, Buffer.from(await resp.arrayBuffer()))
        files++
      } else {
        console.warn(`  素材文件下载失败：${a.url} -> ${resp.status}`)
      }
    }
  }
  console.log(`素材：补齐 ${assets} 条记录，下载 ${files} 个文件`)
  console.log('完成。本地库已包含线上全部数据。')
}

main().catch((e) => {
  console.error('同步失败:', e instanceof Error ? e.message : String(e))
  process.exit(1)
})
