import { ChevronDown } from 'lucide-react'
import type { Faq } from '../data/site'

export default function FAQAccordion({ items }: { items: Faq[] }) {
  return (
    <div className="divide-y divide-ink-700 rounded-card border border-ink-700 bg-ink-900/60">
      {items.map((item) => (
        <details key={item.question} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-ink-50 marker:content-none">
            {item.question}
            <ChevronDown
              size={16}
              className="shrink-0 text-ink-400 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-ink-300">{item.answer}</p>
        </details>
      ))}
    </div>
  )
}
