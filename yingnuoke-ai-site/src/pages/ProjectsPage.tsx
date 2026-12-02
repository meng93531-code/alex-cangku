import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import ProjectCard from '../components/ProjectCard'
import Reveal from '../components/Reveal'
import { projects, services } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { API_BASE } from '../lib/api-base'
import { ARTICLES_SNAPSHOT } from '../data/articles-snapshot'

type CaseArticle = {
  id: string
  title: string
  slug: string
  summary: string
  coverUrl: string | null
  tags: string[]
  client: string | null
  industry: string | null
  metrics: { value: string; label: string }[] | null
}

export default function ProjectsPage() {
  // 放在组件内计算：后台改完服务名称/行业后，筛选条能跟着变
  const serviceFilters = useMemo(() => [{ id: 'all', shortTitle: '全部业务' }, ...services], [])
  const industries = useMemo(() => Array.from(new Set(projects.map((p) => p.industry))), [])
  const [serviceId, setServiceId] = useState('all')
  const [industry, setIndustry] = useState('全部行业')
  const [caseArticles, setCaseArticles] = useState<CaseArticle[]>([])

  useEffect(() => {
    let alive = true
    fetch(`${API_BASE}/api/articles?type=case&limit=12`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('offline'))))
      .then((data: { items?: CaseArticle[] }) => {
        if (alive) setCaseArticles(data.items ?? [])
      })
      .catch(() => {
        if (alive) setCaseArticles(ARTICLES_SNAPSHOT.case as CaseArticle[])
      })
    return () => {
      alive = false
    }
  }, [])

  useDocumentMeta('案例项目', '查看我们在智能体开发、企业培训与 FDE 驻场交付中的真实落地案例与量化成果。')

  const filtered = projects.filter((project) => {
    const serviceMatch = serviceId === 'all' || project.serviceId === serviceId
    const industryMatch = industry === '全部行业' || project.industry === industry
    return serviceMatch && industryMatch
  })

  const chipClass = (active: boolean) =>
    `rounded-pill border px-3.5 py-2 text-xs transition-colors ${
      active
        ? 'border-accent-blue/60 bg-accent-blue/10 text-accent-blue'
        : 'border-ink-700 text-ink-300 hover:border-ink-600'
    }`

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: '案例项目' }]} />
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">案例项目</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-ink-300">
              我们只展示已经上线运行的项目。每个案例都记录背景挑战、解决方案、落地过程与可核对的结果。
            </p>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-12 sm:py-16">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-2 text-xs text-ink-500">业务</span>
            {serviceFilters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setServiceId(item.id)}
                className={chipClass(serviceId === item.id)}
                aria-pressed={serviceId === item.id}
              >
                {item.shortTitle}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-2 text-xs text-ink-500">行业</span>
            {['全部行业', ...industries].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setIndustry(item)}
                className={chipClass(industry === item)}
                aria-pressed={industry === item}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-xs text-ink-500">共 {filtered.length} 个案例</p>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project, index) => (
            <Reveal key={project.id} delay={index * 60}>
              <ProjectCard project={project} />
            </Reveal>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="rounded-card border border-dashed border-ink-700 px-6 py-16 text-center text-sm text-ink-400">
            当前筛选条件下暂无案例，换一个组合试试。
          </div>
        )}
      </section>

      {caseArticles.length > 0 && (
        <section className="page-container pb-4">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink-50">客户案例详解</h2>
            <p className="text-xs text-ink-500">完整记录了背景、方案与结果</p>
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {caseArticles.map((article) => (
              <Link
                key={article.id}
                to={`/case/${article.slug}`}
                className="group flex flex-col overflow-hidden rounded-card border border-ink-700 bg-white transition-colors hover:border-ink-600"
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
                  <p className="text-[11px] text-ink-500">
                    {[article.client, article.industry].filter(Boolean).join(' · ') || '客户案例'}
                  </p>
                  <h3 className="mt-2 text-base font-semibold leading-7 text-ink-50 group-hover:text-accent-blue">
                    {article.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 flex-1 text-sm leading-7 text-ink-400">{article.summary}</p>
                  {article.metrics && article.metrics.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {article.metrics.slice(0, 2).map((m) => (
                        <span key={`${m.value}-${m.label}`} className="text-[11px] text-ink-500">
                          <strong className="text-accent-blue">{m.value}</strong> {m.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="page-container pb-8">
        <CTASection
          title="想看与你行业相近的案例？"
          description="告诉我们所在行业与关心的场景，我们可以提供更有针对性的项目说明。"
          buttonText="联系我们"
        />
      </div>
    </>
  )
}
