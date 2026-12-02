/**
 * 构建前抓一份后台文案快照
 *
 * 为什么需要：
 * 官网文案存在后端（后台可改、改完即生效），但静态发布出去之后，
 * 访客那边连不到后端，就会退回代码里的默认值——而默认值里还有
 * 「【公司名称】」这类占位符，线上会直接露出来。
 *
 * 所以构建时先把后端当前文案抓成一份快照打进包里：
 * - 后端在线：线上展示的就是最新文案（与后台一致）
 * - 后端离线：线上至少是上次构建时的文案，不是占位符
 * - 运行时后端恢复：页面仍然会拉最新文案覆盖快照
 *
 * 用法：node scripts/snapshot-content.mjs [后端地址]
 * 产物：src/data/content-snapshot.ts
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const outDir = path.join(root, 'src', 'data')
const outFile = path.join(outDir, 'content-snapshot.ts')
const base = (process.argv[2] ?? process.env.CONTENT_API ?? 'http://127.0.0.1:3001').replace(/\/$/, '')

async function fetchContent() {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(`${base}/api/content`, { signal: controller.signal })
    if (!res.ok) return null
    const data = await res.json()
    return data?.blocks ?? null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function fetchJson(pathname) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(`${base}${pathname}`, { signal: controller.signal })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 文章快照：静态发布后连不到后端时，资讯列表与详情页仍能打开
 * 结构：{ news: [...], case: [...], details: { slug: 全文 } }
 */
async function snapshotArticles() {
  const news = (await fetchJson('/api/articles?type=news&limit=30'))?.items ?? []
  const cases = (await fetchJson('/api/articles?type=case&limit=30'))?.items ?? []
  const details = {}
  for (const item of [...news, ...cases]) {
    const full = await fetchJson(`/api/articles/${encodeURIComponent(item.slug)}`)
    if (full?.contentHtml) details[item.slug] = full
  }
  return { news, case: cases, details }
}

const blocks = await fetchContent()

if (!blocks) {
  if (fs.existsSync(outFile)) {
    console.warn(`后端不可达（${base}），沿用已有快照 ${path.relative(root, outFile)}`)
  } else {
    console.warn(`后端不可达（${base}），且没有历史快照——线上文案会退回代码默认值`)
  }
  process.exit(0)
}

const articles = await snapshotArticles()
const articlesFile = path.join(outDir, 'articles-snapshot.ts')
fs.writeFileSync(
  articlesFile,
  `/**
 * 自动生成，请勿手改。
 * 来源：${base}/api/articles
 * 生成时间：${new Date().toISOString()}
 */
export type ArticleSnapshotItem = {
  id: string
  type: 'news' | 'case'
  title: string
  slug: string
  summary: string
  coverUrl: string | null
  tags: string[]
  publishedAt: string | null
  viewCount: number
  client?: string | null
  industry?: string | null
  metrics?: { value: string; label: string }[] | null
  authorName?: string | null
  contentHtml?: string
}

export const ARTICLES_SNAPSHOT = ${JSON.stringify(articles, null, 2)} as {
  news: ArticleSnapshotItem[]
  case: ArticleSnapshotItem[]
  details: Record<string, ArticleSnapshotItem & { contentHtml: string }>
};
`,
  'utf-8',
)
console.log(`文章快照：资讯 ${articles.news.length} 篇，案例 ${articles.case.length} 篇`)

const siteConfig = blocks['site.config'] ?? {}
const body = `/**
 * 自动生成，请勿手改。
 * 来源：${base}/api/content
 * 生成时间：${new Date().toISOString()}
 * 重新生成：npm run content:snapshot（构建时会自动执行）
 */
export const CONTENT_SNAPSHOT: Record<string, unknown> = ${JSON.stringify(blocks, null, 2)}
`
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(outFile, body)

const brand = typeof siteConfig.brand === 'string' ? siteConfig.brand : ''
const filled = Object.entries(siteConfig.contact ?? {}).filter(([, v]) => typeof v === 'string' && v.trim()).length
console.log(`文案快照已更新：品牌「${brand}」，联系方式已填 ${filled} 项`)
if (filled === 0) console.warn('提醒：联系方式还是空的，线上会显示【联系电话】这类占位符')
