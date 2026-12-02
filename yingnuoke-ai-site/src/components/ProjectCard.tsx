import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Project } from '../data/site'

export default function ProjectCard({ project }: { project: Project }) {
  return (
    <Link to={`/projects/${project.id}`} className="card card-hover tilt-3d group flex h-full flex-col overflow-hidden">
      <div className={`relative h-40 overflow-hidden border-b border-ink-700 bg-gradient-to-br ${project.gradient}`}>
        <div className="grid-bg absolute inset-0 opacity-70" />
        <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full border border-ink-50/10" />
        <div className="absolute bottom-4 right-5 h-14 w-14 rounded-lg border border-ink-50/10" />
        <span className="absolute bottom-4 left-5 text-[11px] font-semibold tracking-[0.18em] text-ink-500">
          {project.industry}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold text-ink-50">{project.title}</h3>
          <ArrowUpRight
            size={18}
            className="mt-1 shrink-0 text-ink-500 transition-colors group-hover:text-accent-blue"
            aria-hidden="true"
          />
        </div>
        <p className="mt-2 text-xs text-ink-500">{project.client}</p>
        <p className="mt-4 text-sm leading-7 text-ink-300">{project.summary}</p>
        <div className="mt-auto flex flex-wrap gap-2 pt-6">
          {project.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="rounded-pill border border-ink-700 px-2.5 py-1 text-[11px] text-ink-400">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </Link>
  )
}
