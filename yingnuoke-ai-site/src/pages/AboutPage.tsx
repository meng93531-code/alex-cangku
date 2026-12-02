import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import Icon from '../components/Icon'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import { about, SITE_CONFIG } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export default function AboutPage() {
  useDocumentMeta('关于我们', `${SITE_CONFIG.description} 了解我们的使命、发展历程与核心能力。`)

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: '关于我们' }]} />
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">关于我们</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-ink-300">{SITE_CONFIG.positioning}</p>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-2">
          <Reveal>
            <div>
              <span className="eyebrow">公司简介</span>
              <h2 className="mt-3 text-2xl font-semibold text-ink-50">{about.intro.title}</h2>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <div className="space-y-5 text-sm leading-8 text-ink-300">
              {about.intro.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </Reveal>
        </div>

        <Reveal>
          <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-card border border-ink-700 bg-ink-700 lg:grid-cols-4">
            {about.stats.map((stat) => (
              <div key={stat.label} className="bg-ink-900 px-5 py-7">
                <p className="font-mono text-2xl font-semibold text-accent-teal">{stat.value}</p>
                <p className="mt-2 text-xs text-ink-400">{stat.label}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/40 py-16 sm:py-20">
        <div className="page-container grid gap-5 md:grid-cols-2">
          {[about.mission, about.vision].map((item, index) => (
            <Reveal key={item.title} delay={index * 80}>
              <div className="h-full rounded-card border border-ink-700 bg-ink-950/40 p-8">
                <span className="eyebrow">{item.title}</span>
                <p className="mt-5 text-lg leading-9 text-ink-100">{item.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <Reveal>
          <SectionHeading eyebrow="发展历程" title="一步一步走过来" />
        </Reveal>
        <div className="mt-10 space-y-4">
          {about.timeline.map((item, index) => (
            <Reveal key={item.year} delay={index * 50}>
              <div className="grid gap-4 rounded-card border border-ink-700 bg-ink-900/50 p-6 sm:grid-cols-[90px_1fr]">
                <span className="font-mono text-lg font-semibold text-accent-blue">{item.year}</span>
                <div>
                  <h3 className="text-sm font-semibold text-ink-50">{item.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-ink-300">{item.description}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/40 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="核心能力" title="我们靠什么把项目做成" />
          </Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {about.capabilities.map((item, index) => (
              <Reveal key={item.title} delay={index * 60}>
                <div className="card h-full p-6">
                  <span className="grid h-10 w-10 place-items-center rounded-lg border border-accent-teal/25 bg-accent-teal/10 text-accent-teal">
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

      <div className="page-container py-16 sm:py-20">
        <CTASection
          title="想进一步了解我们？"
          description="欢迎聊聊你的业务，也欢迎直接问我们做过什么、没做过什么。"
          buttonText="联系团队"
        />
      </div>
    </>
  )
}
