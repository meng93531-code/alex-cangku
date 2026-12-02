import { useState, type ReactNode } from 'react'

export type HomeTab = {
  id: string
  label: string
  icon?: string
  render: () => ReactNode
}

export default function HomeTabs({ tabs }: { tabs: HomeTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id ?? '')

  return (
    <div>
      <div
        className="sticky top-16 z-30 -mx-5 border-b border-ink-800 bg-ink-950/95 px-5 backdrop-blur-lg sm:-mx-8 sm:px-8"
        role="tablist"
        aria-label="首页内容切换"
      >
        <div className="flex gap-1 overflow-x-auto py-3">
          {tabs.map((tab) => {
            const selected = active === tab.id
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setActive(tab.id)}
                className={`shrink-0 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                  selected
                    ? 'bg-accent-blue text-white'
                    : 'text-ink-300 hover:bg-ink-800 hover:text-ink-50'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab.id}`}
          hidden={active !== tab.id}
          className={active === tab.id ? 'animate-fade-in py-14 sm:py-16' : ''}
        >
          {active === tab.id && tab.render()}
        </div>
      ))}
    </div>
  )
}
