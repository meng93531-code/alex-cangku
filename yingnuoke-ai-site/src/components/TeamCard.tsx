import type { Member } from '../data/site'

export default function TeamCard({ member }: { member: Member }) {
  return (
    <article className="card card-hover tilt-3d p-6">
      <div
        className={`grid h-16 w-16 place-items-center rounded-card border border-ink-700 bg-gradient-to-br ${member.gradient}`}
        role="img"
        aria-label={`${member.name} 的头像占位`}
      >
        <span className="font-mono text-xl font-semibold text-ink-50">{member.initial}</span>
      </div>
      <h3 className="mt-5 text-base font-semibold text-ink-50">{member.name}</h3>
      <p className="mt-1 text-xs font-medium text-accent-blue">{member.role}</p>
      <p className="mt-4 min-h-[72px] text-sm leading-7 text-ink-300">{member.bio}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {member.tags.map((tag) => (
          <span key={tag} className="rounded-pill border border-ink-700 px-2.5 py-1 text-[11px] text-ink-400">
            {tag}
          </span>
        ))}
      </div>
    </article>
  )
}
