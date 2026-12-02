/**
 * 资讯列表页
 *
 * 数据来自后端文章接口；没有发布内容时给一个得体的空状态，不白屏。
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import Reveal from '../components/Reveal'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { API_BASE } from '../lib/api-base'
import { ARTICLES_SNAPSHOT } from '../data/articles-snapshot'

export type ArticleSummary = {
  id: string
  type: 'news' | 'case'
  title: string
  slug: string
  summary: string
  coverUrl: string | null
  tags: string[]
  publishedAt: string | null
  viewCount: number
}

export default function NewsPage() {
  const [items, setItems] = useState<ArticleSummary[]>([])
  const [loading, setLoading] = useState(true)

  useDocumentMeta('资讯与洞察', '英诺克关于企业 AI 落地、智能体开发与组织变革的实践观察。')

  useEffect(() => {
    let alive = true
    fetch(`${API_BASE}/api/articles?type=news&limit=30`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('offline'))))
      .then((data: { items?: ArticleSummary[] }) => {
        if (alive) setItems(data.items ?? [])
      })
      .catch(() => {
        // 后端不可达（静态站公开访问）：用构建时的文章快照，页面不会空着
        if (alive) setItems(ARTICLES_SNAPSHOT.news)
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: '资讯' }]} />
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">资讯与洞察</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-ink-300">
              我们把这些年做企业 AI 项目踩过的坑、验证过的做法写下来。不吹概念，只讲能落地的那部分。
            </p>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-12 sm:py-16">
        {loading && <p className="text-sm text-ink-400">加载中…</p>}

        {!loading && items.length === 0 && (
          <div className="rounded-card border border-dashed border-ink-700 p-12 text-center">
            <p className="text-sm text-ink-300">还没有发布的内容</p>
            <p className="mt-2 text-xs text-ink-500">后台「文章」里写一篇并点发布，这里就会出现。</p>
          </div>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((article) => (
            <Reveal key={article.id}>
              <Link
                to={`/news/${article.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-card border border-ink-700 bg-white transition-colors hover:border-ink-600"
              >
                {article.coverUrl ? (
                  <img
                    src={article.coverUrl}
                    alt=""
                    loading="lazy"
                    className="aspect-[16/9] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="aspect-[16/9] w-full bg-gradient-to-br from-accent-blue/20 via-ink-800 to-accent-teal/20" />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap gap-1.5">
                    {(article.tags ?? []).slice(0, 3).map((tag) => (
                      <span key={tag} className="rounded bg-ink-800 px-2 py-0.5 text-[10px] text-ink-300">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <h2 className="mt-3 text-base font-semibold leading-7 text-ink-50 group-hover:text-accent-blue">
                    {article.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-7 text-ink-400">{article.summary}</p>
                  <p className="mt-4 text-[11px] text-ink-500">
                    {article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('zh-CN') : ''}
                  </p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <CTASection
        title="你们行业的场景，能不能这样落地？"
        description="把业务场景和目标告诉我们，我们先给一个可验证的最小方案，再谈投入。"
        buttonText="聊聊你的场景"
      />
    </>
  )
}
