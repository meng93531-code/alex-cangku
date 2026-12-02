import { ArrowUpRight, Quote } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import GradientBlock from '../components/GradientBlock'
import ProjectCard from '../components/ProjectCard'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import { projects, services } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import NotFoundPage from './NotFoundPage'

export default function ProjectDetailPage() {
  const { id } = useParams()
  const project = projects.find((item) => item.id === id)

  useDocumentMeta(project?.title ?? '案例未找到', project?.summary ?? '')

  if (!project) return <NotFoundPage />

  const service = services.find((item) => item.id === project.serviceId)
  const related = projects
    .filter((item) => item.id !== project.id && item.serviceId === project.serviceId)
    .slice(0, 3)

  return (
    <>
      <section className="border-b border-ink-800">
        <div className="page-container py-12 sm:py-16">
          <Reveal>
            <Breadcrumbs
              items={[
                { label: '案例项目', to: '/projects' },
                { label: project.title },
              ]}
            />
            <div className="mt-8 flex flex-wrap items-center gap-3 text-xs text-ink-400">
              <span className="rounded-pill border border-ink-700 px-2.5 py-1">{project.industry}</span>
              {service && (
                <Link to={`/services/${service.id}`} className="rounded-pill border border-accent-blue/30 px-2.5 py-1 text-accent-blue hover:border-accent-blue">
                  {service.shortTitle}
                </Link>
              )}
              <span>{project.client}</span>
            </div>
            <h1 className="mt-5 max-w-3xl text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">
              {project.title}
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-ink-300">{project.summary}</p>
          </Reveal>
          <Reveal>
            <GradientBlock
              gradient={project.gradient}
              label={project.industry}
              className="mt-10 h-56 sm:h-72"
            />
          </Reveal>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-2">
          <Reveal>
            <div>
              <span className="eyebrow">01 / 背景挑战</span>
              <h2 className="mt-3 text-xl font-semibold text-ink-50">问题出在哪里</h2>
              <p className="mt-5 text-sm leading-8 text-ink-300">{project.background}</p>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <div>
              <span className="eyebrow">02 / 解决方案</span>
              <h2 className="mt-3 text-xl font-semibold text-ink-50">我们做了什么</h2>
              <p className="mt-5 text-sm leading-8 text-ink-300">{project.solution}</p>
            </div>
          </Reveal>
        </div>

        <div className="mt-12 flex flex-wrap gap-2">
          {project.tags.map((tag) => (
            <span key={tag} className="rounded-pill border border-ink-700 px-3 py-1.5 text-xs text-ink-400">
              {tag}
            </span>
          ))}
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/40 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="03 / 落地过程" title="分阶段推进，逐项校准" />
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {project.process.map((item, index) => (
              <Reveal key={item.step} delay={index * 60}>
                <div className="h-full rounded-card border border-ink-700 bg-ink-950/40 p-6">
                  <span className="font-mono text-sm font-semibold text-accent-teal">{item.step}</span>
                  <h3 className="mt-4 text-sm font-semibold text-ink-50">{item.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-ink-300">{item.description}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <Reveal>
          <SectionHeading eyebrow="04 / 量化成果" title="上线之后的变化" />
        </Reveal>
        <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-card border border-ink-700 bg-ink-700 lg:grid-cols-4">
          {project.metrics.map((metric) => (
            <div key={metric.label} className="bg-ink-900 px-5 py-8">
              <p className="font-mono text-2xl font-semibold text-accent-teal sm:text-3xl">{metric.value}</p>
              <p className="mt-3 text-xs text-ink-400">{metric.label}</p>
            </div>
          ))}
        </div>

        <Reveal>
          <figure className="relative mt-10 overflow-hidden rounded-card border border-ink-700 bg-ink-900/60 p-8 sm:p-10">
            <Quote size={28} className="text-accent-blue/60" aria-hidden="true" />
            <blockquote className="mt-5 max-w-3xl text-lg leading-9 text-ink-100">
              {project.testimonial.quote}
            </blockquote>
            <figcaption className="mt-6 text-sm text-ink-400">
              {project.testimonial.author} · {project.testimonial.position}
            </figcaption>
          </figure>
        </Reveal>
      </section>

      <div className="page-container space-y-16 pb-8">
        {related.length > 0 && (
          <section>
            <Reveal>
              <SectionHeading eyebrow="继续阅读" title="同类案例" />
            </Reveal>
            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {related.map((item, index) => (
                <Reveal key={item.id} delay={index * 60}>
                  <ProjectCard project={item} />
                </Reveal>
              ))}
            </div>
          </section>
        )}
        <CTASection
          title="有类似的问题需要解决？"
          description="我们可以基于同类项目的经验，帮你少走一些弯路。"
          buttonText="预约沟通"
        />
        <div>
          <Link to="/projects" className="inline-flex items-center gap-1.5 text-sm text-accent-blue hover:text-blue-300">
            返回案例列表 <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </>
  )
}
