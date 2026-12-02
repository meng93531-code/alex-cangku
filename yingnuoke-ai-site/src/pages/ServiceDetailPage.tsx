import { ArrowUpRight, Check } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import FAQAccordion from '../components/FAQAccordion'
import Icon from '../components/Icon'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import { services } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import NotFoundPage from './NotFoundPage'

export default function ServiceDetailPage() {
  const { id } = useParams()
  const service = services.find((item) => item.id === id)

  useDocumentMeta(service?.title ?? '业务未找到', service?.summary ?? '')

  if (!service) return <NotFoundPage />

  const related = services.filter((item) => service.related.includes(item.id))

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className={`absolute inset-0 bg-gradient-to-br ${service.gradient} opacity-60`} />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: '业务', to: '/services' }, { label: service.shortTitle }]} />
            <span className="eyebrow mt-8">{service.banner.eyebrow}</span>
            <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl lg:text-5xl">
              {service.banner.title}
            </h1>
            <p className="mt-6 max-w-3xl text-base leading-8 text-ink-300">{service.banner.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/contact" className="btn-primary">
                {service.cta.buttonText} <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/projects" className="btn-ghost">
                查看相关案例
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <Reveal>
          <SectionHeading eyebrow="能力清单" title="具体交付什么" />
        </Reveal>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {service.capabilities.map((item, index) => (
            <Reveal key={item.title} delay={index * 60}>
              <div className="card h-full p-6">
                <span className="grid h-10 w-10 place-items-center rounded-lg border border-accent-blue/25 bg-accent-blue/10 text-accent-blue">
                  <Icon name={item.icon} size={19} />
                </span>
                <h3 className="mt-5 text-base font-semibold text-ink-50">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-ink-300">{item.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/40 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="适用场景" title="什么时候适合用它" />
          </Reveal>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {service.scenarios.map((item, index) => (
              <Reveal key={item.title} delay={index * 60}>
                <div className="flex h-full gap-4 rounded-card border border-ink-700 bg-ink-950/40 p-5">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent-teal" />
                  <div>
                    <h3 className="text-sm font-semibold text-ink-50">{item.title}</h3>
                    <p className="mt-2 text-sm leading-7 text-ink-300">{item.description}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <Reveal>
              <SectionHeading eyebrow="交付流程" title="工作怎么推进" />
            </Reveal>
            <div className="mt-8 space-y-3">
              {service.process.map((item, index) => (
                <Reveal key={item.step} delay={index * 50}>
                  <div className="flex gap-5 rounded-card border border-ink-700 bg-ink-900/50 p-5">
                    <span className="font-mono text-sm font-semibold text-accent-blue">{item.step}</span>
                    <div>
                      <h3 className="text-sm font-semibold text-ink-50">{item.title}</h3>
                      <p className="mt-1.5 text-sm leading-7 text-ink-300">{item.description}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>

          <div>
            <Reveal>
              <SectionHeading eyebrow="交付周期" title={service.delivery.cycle} />
            </Reveal>
            <div className="mt-8 rounded-card border border-accent-teal/25 bg-accent-teal/5 p-6">
              <ul className="space-y-4">
                {service.delivery.milestones.map((milestone) => (
                  <li key={milestone} className="flex items-start gap-3 text-sm leading-7 text-ink-200">
                    <Check size={16} className="mt-1.5 shrink-0 text-accent-teal" aria-hidden="true" />
                    {milestone}
                  </li>
                ))}
              </ul>
              <p className="mt-6 border-t border-ink-700 pt-5 text-xs leading-6 text-ink-400">
                周期为常规项目的参考区间。实际安排以场景确认后的范围说明书为准。
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/40 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="常见问题" title="你可能想问的" />
          </Reveal>
          <Reveal>
            <div className="mt-8">
              <FAQAccordion items={service.faqs} />
            </div>
          </Reveal>
        </div>
      </section>

      <div className="page-container space-y-16 py-16 sm:py-20">
        <CTASection title={service.cta.title} description={service.cta.description} buttonText={service.cta.buttonText} />

        <section>
          <Reveal>
            <SectionHeading eyebrow="继续了解" title="相关业务" />
          </Reveal>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {related.map((item) => (
              <Reveal key={item.id}>
                <Link to={`/services/${item.id}`} className="card card-hover group flex items-start justify-between gap-4 p-6">
                  <div>
                    <h3 className="text-base font-semibold text-ink-50">{item.title}</h3>
                    <p className="mt-2 text-sm leading-7 text-ink-300">{item.tagline}</p>
                  </div>
                  <ArrowUpRight size={18} className="mt-1 shrink-0 text-ink-500 group-hover:text-accent-blue" aria-hidden="true" />
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
