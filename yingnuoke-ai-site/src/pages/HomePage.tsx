import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import CTASection from '../components/CTASection'
import CreationDemo from '../components/creation/CreationDemo'
import HomeTabs from '../components/HomeTabs'
import Icon from '../components/Icon'
import ProjectCard from '../components/ProjectCard'
import SectionHeading from '../components/SectionHeading'
import ServiceCard from '../components/ServiceCard'
import { about, creationHome, creationServices, home, projects, SITE_CONFIG, services } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export default function HomePage() {
  useDocumentMeta('首页', SITE_CONFIG.description)
  const [activeCreation, setActiveCreation] = useState(creationServices[0]?.id ?? '')
  const current = creationServices.find((item) => item.id === activeCreation) ?? creationServices[0]

  const tabs = [
    {
      id: 'business',
      label: '业务',
      render: () => (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow="我们的业务" title="三条路径，同一个目标" description="从系统开发、团队能力到现场交付，按企业当前阶段选择合适的方式。" />
            <Link to="/services" className="inline-flex items-center gap-1.5 text-sm text-accent-blue hover:text-blue-300">
              业务详情 <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {services.map((service, index) => (
              <ServiceCard key={service.id} service={service} index={index} />
            ))}
          </div>
        </section>
      ),
    },
    {
      id: 'creation',
      label: 'AI 创作',
      render: () => (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow={creationHome.eyebrow} title={creationHome.title} description={creationHome.description} />
            <Link to="/creation" className="inline-flex items-center gap-1.5 text-sm text-accent-blue hover:text-blue-300">
              查看全部 <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="AI 创作能力选择">
            {creationServices.map((item) => {
              const selected = item.id === activeCreation
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCreation(item.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-accent-teal/60 bg-accent-teal/10 text-accent-teal'
                      : 'border-ink-700 text-ink-300 hover:border-ink-500'
                  }`}
                >
                  <Icon name={item.icon} size={15} />
                  {item.shortTitle}
                </button>
              )
            })}
          </div>

          {current && (
            <div key={current.id} className="mt-5 animate-fade-in">
              <div className="rounded-card border border-ink-700 bg-white p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-ink-50">{current.title}</h3>
                    <p className="mt-1 text-xs font-medium text-accent-teal">{current.tagline}</p>
                    <p className="mt-3 max-w-2xl text-sm leading-7 text-ink-300">{current.summary}</p>
                  </div>
                  <Link to={`/creation/${current.id}`} className="btn-ghost shrink-0" aria-label={`查看${current.title}完整说明`}>
                    详情 <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>
              <div className="mt-5">
                <CreationDemo service={current} />
              </div>
            </div>
          )}
        </section>
      ),
    },
    {
      id: 'cases',
      label: '案例',
      render: () => (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow="精选案例" title="在真实业务里跑通过的项目" description="每个项目都从具体场景出发，以可衡量的结果结束。" />
            <Link to="/projects" className="inline-flex items-center gap-1.5 text-sm text-accent-blue hover:text-blue-300">
              全部案例 <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {projects.slice(0, 3).map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        </section>
      ),
    },
    {
      id: 'why',
      label: '关于',
      render: () => (
        <section>
          <SectionHeading eyebrow="为什么是我们" title="把复杂留在我们这边" />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {home.highlights.map((item, index) => (
              <div key={item.title} className="card h-full p-6">
                <span className="font-mono text-xs text-accent-teal">0{index + 1}</span>
                <h3 className="mt-4 text-base font-semibold text-ink-50">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-ink-300">{item.description}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-card border border-ink-700 bg-ink-700 sm:grid-cols-4">
            {about.stats.map((stat) => (
              <div key={stat.label} className="bg-white px-5 py-6">
                <p className="font-mono text-2xl font-semibold text-accent-teal">{stat.value}</p>
                <p className="mt-2 text-xs text-ink-400">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>
      ),
    },
    {
      id: 'cooperate',
      label: '合作',
      render: () => (
        <section>
          <SectionHeading eyebrow="合作方式" title="从理解到移交，四步走完" />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {home.processOverview.map((item) => (
              <div key={item.step} className="relative h-full rounded-card border border-ink-700 bg-white p-6">
                <span className="font-mono text-2xl font-semibold text-accent-blue/70">{item.step}</span>
                <h3 className="mt-4 text-base font-semibold text-ink-50">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-ink-300">{item.description}</p>
              </div>
            ))}
          </div>
        </section>
      ),
    },
  ]

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-16 sm:py-20">
          <div className="max-w-3xl">
            <span className="eyebrow">企业 AI 落地服务</span>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight text-ink-50 sm:text-5xl lg:text-6xl">
              {SITE_CONFIG.positioning}
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-ink-300 sm:text-lg">
              {SITE_CONFIG.description}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/contact" className="btn-primary">
                预约咨询 <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/projects" className="btn-ghost">
                查看案例 <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="page-container">
        <HomeTabs tabs={tabs} />
      </div>

      <div className="page-container pb-16">
        <CTASection
          title="聊聊你正在面对的业务问题"
          description="无论处于探索阶段还是已有明确需求，我们都可以从一次简短的沟通开始。"
        />
      </div>
    </>
  )
}
