import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import Breadcrumbs from '../components/Breadcrumbs'
import ContactForm from '../components/ContactForm'
import FAQAccordion from '../components/FAQAccordion'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import { contactFaqs, SITE_CONFIG } from '../data/site'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

const contactItems = [
  { icon: Phone, label: '电话', value: SITE_CONFIG.contact.phone },
  { icon: Mail, label: '邮箱', value: SITE_CONFIG.contact.email },
  { icon: MessageCircle, label: '微信', value: SITE_CONFIG.contact.wechat },
  { icon: MapPin, label: '地址', value: SITE_CONFIG.contact.address },
  { icon: Clock, label: '工作时间', value: SITE_CONFIG.contact.hours },
]

export default function ContactPage() {
  useDocumentMeta('联系我们', '通过表单、电话或邮箱联系我们，获取 AI 智能体、企业培训与 FDE 驻场交付的咨询与方案建议。')

  return (
    <>
      <section className="noise-glow relative overflow-hidden border-b border-ink-800">
        <div className="grid-bg absolute inset-0" />
        <div className="page-container relative py-14 sm:py-20">
          <Reveal>
            <Breadcrumbs items={[{ label: '联系我们' }]} />
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink-50 sm:text-4xl">联系我们</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-ink-300">
              告诉我们你正在面对的问题。首次沟通通常 30 分钟，我们会判断能否帮上忙，并给出下一步建议。
            </p>
          </Reveal>
        </div>
      </section>

      <section className="page-container py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <Reveal>
            <div>
              <SectionHeading eyebrow="联系方式" title="直接找到我们" />
              <div className="mt-8 space-y-3">
                {contactItems.map((item) => {
                  const IconComponent = item.icon
                  return (
                    <div key={item.label} className="flex items-start gap-4 rounded-card border border-ink-700 bg-ink-900/60 p-5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-blue/10 text-accent-blue">
                        <IconComponent size={18} aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs text-ink-500">{item.label}</p>
                        <p className="mt-1 text-sm text-ink-100">{item.value}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="mt-6 rounded-card border border-accent-teal/25 bg-accent-teal/5 p-5 text-sm leading-7 text-ink-300">
                所有咨询由项目团队直接回复，不经过自动客服。工作日通常在 24 小时内响应。
              </div>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="rounded-card border border-ink-700 bg-ink-900/60 p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-ink-50">提交咨询</h2>
              <p className="mt-2 text-sm leading-7 text-ink-300">
                填写以下信息，我们会根据你的业务情况准备首次沟通。
              </p>
              <div className="mt-8">
                <ContactForm />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-t border-ink-800 bg-ink-900/40 py-16 sm:py-20">
        <div className="page-container">
          <Reveal>
            <SectionHeading eyebrow="常见问题" title="联系之前可能想知道的" />
          </Reveal>
          <Reveal>
            <div className="mt-8">
              <FAQAccordion items={contactFaqs} />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
