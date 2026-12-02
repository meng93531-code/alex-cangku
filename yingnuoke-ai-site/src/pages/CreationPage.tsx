import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import Icon from '../components/Icon'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import { creationHome, creationServices } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export default function CreationPage() {
  useDocumentMeta('AI 创作', '文生图、图生视频、营销方案、智能剪辑、背景音乐、封面模板与自动字幕，覆盖内容生产的完整流程。')

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: 'AI 创作' }]} />
            <span className="eyebrow mt-8">{creationHome.eyebrow}</span>
            <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">
              {creationHome.title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-ink-300">
              {creationHome.description}
            </p>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {creationServices.map((item, index) => (
            <Reveal key={item.id} delay={index * 50}>
              <Link
                to={`/creation/${item.id}`}
                className="card card-hover tilt-3d group flex h-full flex-col p-6"
              >
                <div className="flex items-start justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-lg border border-accent-blue/25 bg-accent-blue/10 text-accent-blue">
                    <Icon name={item.icon} size={22} />
                  </span>
                  <ArrowUpRight size={18} className="text-ink-500 transition-colors group-hover:text-accent-blue" aria-hidden="true" />
                </div>
                <h2 className="mt-6 text-lg font-semibold text-ink-50">{item.title}</h2>
                <p className="mt-1 text-xs font-medium text-accent-teal">{item.tagline}</p>
                <p className="mt-4 text-sm leading-7 text-ink-300">{item.summary}</p>
                <div className="mt-auto pt-6 text-xs tracking-wider text-ink-500">
                  0{index + 1} / 查看演示
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/60 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="为什么这样设计" title="七项能力，一条流水线" />
          </Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {creationHome.highlights.map((item, index) => (
              <Reveal key={item.title} delay={index * 60}>
                <div className="card h-full p-6">
                  <span className="font-mono text-xs text-accent-teal">0{index + 1}</span>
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
          title="想把这些能力接进你的流程？"
          description="我们可以单独交付一项能力，也可以把它们串成从创意到成品的完整生产线。"
          buttonText="预约咨询"
        />
      </div>
    </>
  )
}
