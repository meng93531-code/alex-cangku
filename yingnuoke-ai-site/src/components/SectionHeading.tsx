type SectionHeadingProps = {
  eyebrow?: string
  title: string
  description?: string
  center?: boolean
}

export default function SectionHeading({
  eyebrow,
  title,
  description,
  center = false,
}: SectionHeadingProps) {
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : ''}>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2 className="section-title">{title}</h2>
      {description && <p className="section-lead">{description}</p>}
    </div>
  )
}
