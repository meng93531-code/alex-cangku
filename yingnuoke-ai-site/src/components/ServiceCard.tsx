import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Service } from '../data/site'
import Icon from './Icon'

export default function ServiceCard({ service, index = 0 }: { service: Service; index?: number }) {
  return (
    <Link to={`/services/${service.id}`} className="card card-hover tilt-3d group flex h-full flex-col p-6">
      <div className="flex items-start justify-between">
        <span className="grid h-11 w-11 place-items-center rounded-lg border border-accent-blue/25 bg-accent-blue/10 text-accent-blue">
          <Icon name={service.icon} size={22} />
        </span>
        <ArrowUpRight
          size={18}
          className="text-ink-500 transition-colors group-hover:text-accent-blue"
          aria-hidden="true"
        />
      </div>
      <h3 className="mt-6 text-lg font-semibold text-ink-50">{service.title}</h3>
      <p className="mt-1 text-xs font-medium text-accent-teal">{service.tagline}</p>
      <p className="mt-4 text-sm leading-7 text-ink-300">{service.summary}</p>
      <div className="mt-auto pt-6 text-xs tracking-wider text-ink-500">
        0{index + 1} / 了解详情
      </div>
    </Link>
  )
}
