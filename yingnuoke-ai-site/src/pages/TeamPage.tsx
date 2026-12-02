import { useState } from 'react'
import Breadcrumbs from '../components/Breadcrumbs'
import CTASection from '../components/CTASection'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import TeamCard from '../components/TeamCard'
import { team, teamCategories } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export default function TeamPage() {
  const [category, setCategory] = useState('全部')

  useDocumentMeta('团队介绍', '认识我们的核心成员：覆盖战略、算法、工程、驻场交付与培训的专业团队。')

  const filtered = category === '全部' ? team : team.filter((member) => member.category === category)

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: '团队介绍' }]} />
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">团队介绍</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-ink-300">
              我们保持小规模，确保每个项目都由核心成员直接参与。你看到的人，就是实际做事的人。
            </p>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-12 sm:py-16">
        <Reveal>
          <SectionHeading eyebrow="核心成员" title="跨职能的小团队" description="按角色查看成员。每位成员都参与过至少一个完整交付周期。" />
        </Reveal>

        <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="按角色筛选团队成员">
          {teamCategories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={`rounded-pill border px-4 py-2 text-xs transition-colors ${
                category === item
                  ? 'border-accent-blue/60 bg-accent-blue/10 text-accent-blue'
                  : 'border-ink-700 text-ink-300 hover:border-ink-600'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((member, index) => (
            <Reveal key={member.id} delay={index * 50}>
              <TeamCard member={member} />
            </Reveal>
          ))}
        </div>
      </section>

      <div className="page-container pb-8">
        <CTASection
          title="想和我们一起做点什么？"
          description="无论是项目合作还是加入团队，都欢迎直接联系我们。"
          buttonText="取得联系"
        />
      </div>
    </>
  )
}
