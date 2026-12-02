/**
 * 文章详情页
 *
 * 资讯和案例共用这一个页面（/news/:slug 与 /case/:slug），
 * 正文 HTML 已在后端做白名单过滤，这里只负责排版。
 */
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { API_BASE } from '../lib/api-base'
import { ARTICLES_SNAPSHOT } from '../data/articles-snapshot'

type Article = {
  id: string
  type: 'news' | 'case'
  title: string
  slug: string
  summary: string
  coverUrl: string | null
  contentHtml: string
  tags: string[]
  client: string | null
  industry: string | null
  metrics: { value: string; label: string }[] | null
  authorName: string | null
  viewCount: number
  publishedAt: string | null
}

export default function ArticleDetailPage({ kind = 'news' }: { kind?: 'news' | 'case' }) {
  const { slug = '' } = useParams()
  const [article, setArticle] = useState<Article | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')

  useDocumentMeta(article?.title ?? '文章', article?.summary ?? '')

  useEffect(() => {
    let alive = true
    setState('loading')
    fetch(`${API_BASE}/api/articles/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error('not found')
        return (await r.json()) as Article
      })
      .then((data) => {
        if (!alive) return
        setArticle(data)
        setState('ok')
      })
      .catch(() => {
        if (!alive) return
        // 后端不可达时用构建快照，静态站也能读文章
        const cached = (ARTICLES_SNAPSHOT.details as Record<string, Article | undefined>)[slug]
        if (cached) {
          setArticle(cached)
          setState('ok')
        } else {
          setState('missing')
        }
      })
    return () => {
      alive = false
    }
  }, [slug])

  const backTo = kind === 'news' ? '/news' : '/projects'
  const backLabel = kind === 'news' ? '资讯' : '案例项目'

  if (state === 'loading') {
    return (
      <section className="page-container py-20">
        <p className="text-sm text-ink-400">加载中…</p>
      </section>
    )
  }

  if (state === 'missing' || !article) {
    return (
      <section className="page-container py-20">
        <Breadcrumbs items={[{ label: backLabel, to: backTo }, { label: '未找到' }]} />
        <h1 className="mt-6 text-2xl font-semibold text-ink-50">这篇文章不存在或还没发布</h1>
        <p className="mt-3 text-sm text-ink-400">可能是链接过期，或者作者把它改回了草稿。</p>
        <Link to={backTo} className="btn-primary mt-6 inline-flex text-xs">
          返回{backLabel}
        </Link>
      </section>
    )
  }

  return (
    <>
      <article>
        <header className="noise-glow relative overflow-hidden border-b border-ink-800">
          <div className="grid-bg absolute inset-0" />
          <div className="page-container relative py-12 sm:py-16">
            <Breadcrumbs
              items={[{ label: backLabel, to: backTo }, { label: article.title }]}
            />
            <div className="mt-6 flex flex-wrap gap-1.5">
              {(article.tags ?? []).map((tag) => (
                <span key={tag} className="rounded bg-accent-blue/10 px-2 py-0.5 text-[11px] text-accent-blue">
                  {tag}
                </span>
              ))}
            </div>
            <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-ink-50 sm:text-4xl">
              {article.title}
            </h1>
            <p className="mt-4 flex flex-wrap items-center gap-3 text-xs text-ink-500">
              {article.publishedAt && <span>{new Date(article.publishedAt).toLocaleDateString('zh-CN')}</span>}
              {article.authorName && <span>· {article.authorName}</span>}
              {article.client && <span>· {article.client}</span>}
              {article.industry && <span>· {article.industry}</span>}
              <span>· {article.viewCount} 次阅读</span>
            </p>
          </div>
        </header>

        {article.coverUrl && (
          <div className="page-container -mt-px">
            <img
              src={article.coverUrl}
              alt=""
              className="mt-8 aspect-[16/8] w-full rounded-card border border-ink-700 object-cover"
            />
          </div>
        )}

        {article.metrics && article.metrics.length > 0 && (
          <div className="page-container mt-8">
            <div className="grid gap-3 sm:grid-cols-4">
              {article.metrics.map((m) => (
                <div key={`${m.value}-${m.label}`} className="rounded-card border border-ink-700 bg-white p-4">
                  <p className="text-xl font-semibold text-accent-blue">{m.value}</p>
                  <p className="mt-1 text-xs text-ink-400">{m.label}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="page-container py-10">
          <div
            className="article-body mx-auto max-w-3xl text-base leading-8 text-ink-200 [&_a]:text-accent-blue [&_a]:underline [&_blockquote]:my-5 [&_blockquote]:border-l-2 [&_blockquote]:border-accent-blue/40 [&_blockquote]:pl-4 [&_blockquote]:text-ink-300 [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figcaption]:text-ink-500 [&_figure]:my-6 [&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink-50 [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-ink-50 [&_hr]:my-8 [&_hr]:border-ink-800 [&_img]:my-6 [&_img]:rounded-card [&_img]:border [&_img]:border-ink-700 [&_li]:my-1.5 [&_li]:ml-6 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:my-4 [&_table]:my-6 [&_table]:w-full [&_td]:border [&_td]:border-ink-700 [&_td]:px-3 [&_td]:py-2 [&_td]:text-sm [&_th]:border [&_th]:border-ink-700 [&_th]:bg-ink-900 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-sm"
            dangerouslySetInnerHTML={{ __html: article.contentHtml }}
          />
        </div>
      </article>

      <CTASection
        title="想在自己公司复制这套做法？"
        description="我们可以按你的业务流程做一次场景验证，先看到效果再决定投入多少。"
        buttonText="联系我们"
      />
    </>
  )
}
