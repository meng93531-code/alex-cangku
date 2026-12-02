import { ArrowUpRight, Check } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import CreationDemo from '../components/creation/CreationDemo'
import FAQAccordion from '../components/FAQAccordion'
import Icon from '../components/Icon'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import { creationServices } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import NotFoundPage from './NotFoundPage'

export default function CreationDetailPage() {
  const { id } = useParams()
  const service = creationServices.find((item) => item.id === id)

  useDocumentMeta(service?.title ?? '能力未找到', service?.summary ?? '')

  if (!service) return <NotFoundPage />

  const related = creationServices.filter((item) => item.id !== service.id).slice(0, 3)

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className={`absolute inset-0 bg-gradient-to-br ${service.gradient} opacity-70`} />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: 'AI 创作', to: '/creation' }, { label: service.shortTitle }]} />
            <span className="eyebrow mt-8">{service.banner.eyebrow}</span>
            <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">
              {service.banner.title}
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-ink-300">
              {service.banner.description}
            </p>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <Reveal>
          <SectionHeading eyebrow="交互演示" title="试一下生成流程" description="填写表单并点击生成，右侧会展示结果。注册登录后，这里调用的是真实 AI 线路。" />
        </Reveal>
        <Reveal>
          <div className="mt-10">
            <CreationDemo service={service} />
          </div>
        </Reveal>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/60 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="能力清单" title="具体能做什么" />
          </Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {service.capabilities.map((item, index) => (
              <Reveal key={item.title} delay={index * 50}>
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
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <Reveal>
              <SectionHeading eyebrow="适用场景" title="什么时候用得上" />
            </Reveal>
            <div className="mt-8 space-y-3">
              {service.scenarios.map((item, index) => (
                <Reveal key={item.title} delay={index * 50}>
                  <div className="flex gap-4 rounded-card border border-ink-700 bg-white p-5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent-teal" />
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
              <SectionHeading eyebrow="交付流程" title="工作怎么推进" />
            </Reveal>
            <div className="mt-8 space-y-3">
              {service.process.map((item, index) => (
                <Reveal key={item.step} delay={index * 40}>
                  <div className="flex gap-5 rounded-card border border-ink-700 bg-white p-5">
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
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/60 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="常见问题" title="你可能想问的" />
          </Reveal>
          <Reveal>
            <div className="mt-8"><FAQAccordion items={service.faqs} /></div>
          </Reveal>
        </div>
      </section>

      <div className="page-container space-y-16 py-16 sm:py-20">
        <CTASection title={service.cta.title} description={service.cta.description} buttonText={service.cta.buttonText} />

        <section>
          <Reveal>
            <SectionHeading eyebrow="继续了解" title="其他创作能力" />
          </Reveal>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {related.map((item, index) => (
              <Reveal key={item.id} delay={index * 50}>
                <Link to={`/creation/${item.id}`} className="card card-hover tilt-3d group flex items-start justify-between gap-4 p-6">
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

        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-500">
          <Check size={14} className="text-accent-teal" aria-hidden="true" />
          未登录时为流程演示；注册登录后调用真实模型生成，内容不会用作训练
        </div>
      </div>
    </>
  )
}
