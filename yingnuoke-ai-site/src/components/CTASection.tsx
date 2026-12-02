import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import Reveal from './Reveal'

type CTASectionProps = {
  title: string
  description: string
  buttonText?: string
}

export default function CTASection({
  title,
  description,
  buttonText = '预约咨询',
}: CTASectionProps) {
  return (
    <Reveal>
      <section className="relative overflow-hidden rounded-card border border-accent-blue/25 bg-ink-900 px-6 py-12 sm:px-10">
        <div className="grid-bg absolute inset-0 opacity-60" />
        <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent-blue/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-ink-50 sm:text-2xl">{title}</h2>
            <p className="mt-2 max-w-xl text-sm leading-7 text-ink-300">{description}</p>
          </div>
          <Link to="/contact" className="btn-primary shrink-0">
            {buttonText} <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </Reveal>
  )
}
