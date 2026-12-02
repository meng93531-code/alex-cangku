import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import ServiceCard from '../components/ServiceCard'
import { home, SITE_CONFIG, services } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export default function ServicesPage() {
  useDocumentMeta('业务中心', 'AI 智能体定制开发、企业 AI 培训与 FDE 驻场交付，覆盖从系统开发到团队能力建设的完整路径。')

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: '业务' }]} />
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">业务中心</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-ink-300">
              三条业务路径可以独立启动，也可以组合推进。我们根据企业现状给出建议，而不是要求客户从固定的套餐里选择。
            </p>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <div className="grid gap-5 md:grid-cols-3">
          {services.map((service, index) => (
            <Reveal key={service.id} delay={index * 80}>
              <ServiceCard service={service} index={index} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/40 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="统一方法" title="无论选择哪条路径，节奏是一致的" description={SITE_CONFIG.positioning} />
          </Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {home.processOverview.map((item, index) => (
              <Reveal key={item.step} delay={index * 70}>
                <div className="card h-full p-6">
                  <span className="font-mono text-xl font-semibold text-accent-teal">{item.step}</span>
                  <h3 className="mt-4 text-base font-semibold text-ink-50">{item.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-ink-300">{item.description}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <div className="page-container py-16 sm:py-20">
        <CTASection
          title="不确定从哪一项开始？"
          description="描述一下当前的问题，我们会帮你判断适合先做系统、先做培训，还是先派人到现场。"
          buttonText="获取建议"
        />
      </div>
    </>
  )
}
