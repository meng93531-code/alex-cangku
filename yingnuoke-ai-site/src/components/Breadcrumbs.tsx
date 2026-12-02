import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export type Crumb = { label: string; to?: string }

export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="面包屑导航">
      <ol className="flex flex-wrap items-center gap-2 text-xs text-ink-400">
        <li>
          <Link to="/" className="transition-colors hover:text-accent-blue">
            首页
          </Link>
        </li>
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2">
            <ChevronRight size={12} aria-hidden="true" />
            {item.to ? (
              <Link to={item.to} className="transition-colors hover:text-accent-blue">
                {item.label}
              </Link>
            ) : (
              <span className="text-ink-200">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
