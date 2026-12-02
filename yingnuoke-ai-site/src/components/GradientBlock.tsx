type GradientBlockProps = {
  gradient: string
  label?: string
  className?: string
}

export default function GradientBlock({ gradient, label, className = '' }: GradientBlockProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-card border border-ink-700/70 bg-gradient-to-br ${gradient} ${className}`}
    >
      <div className="grid-bg absolute inset-0 opacity-70" />
      <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full border border-ink-50/10" />
      <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full border border-ink-50/10" />
      <div className="absolute bottom-5 right-6 h-16 w-16 rounded-xl border border-ink-50/10" />
      {label && (
        <span className="absolute bottom-4 left-5 text-[11px] font-semibold tracking-[0.22em] text-ink-500">
          {label}
        </span>
      )}
    </div>
  )
}
