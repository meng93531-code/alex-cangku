import { Link } from 'react-router-dom'
import { creationServices, SITE_CONFIG, services } from '../data/site'

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-ink-800 bg-ink-900/40">
      <div className="page-container grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-3">
            {SITE_CONFIG.logoUrl ? (
              <img
                src={SITE_CONFIG.logoUrl}
                alt={SITE_CONFIG.brand}
                className="h-9 w-9 rounded-lg object-contain"
              />
            ) : (
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent-blue/15">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M5 17V7l7 7 7-7v10"
                    stroke="#4F8CFF"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            )}
            <span className="text-base font-semibold text-ink-50">{SITE_CONFIG.brandShort}</span>
          </div>
          <p className="mt-4 max-w-md text-sm leading-7 text-ink-300">{SITE_CONFIG.description}</p>
          <div className="mt-6 space-y-1.5 text-sm text-ink-300">
            <p>电话：{SITE_CONFIG.contact.phone}</p>
            <p>邮箱：{SITE_CONFIG.contact.email}</p>
            <p>地址：{SITE_CONFIG.contact.address}</p>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-400">
            <Link className="hover:text-accent-blue" to="/projects">案例项目</Link>
            <Link className="hover:text-accent-blue" to="/about">关于我们</Link>
            <Link className="hover:text-accent-blue" to="/team">团队介绍</Link>
            <Link className="hover:text-accent-blue" to="/contact">联系我们</Link>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-ink-50">业务</h2>
          <ul className="mt-4 space-y-3 text-sm text-ink-300">
            {services.map((service) => (
              <li key={service.id}>
                <Link className="transition-colors hover:text-accent-blue" to={`/services/${service.id}`}>
                  {service.title}
                </Link>
              </li>
            ))}
            <li>
              <Link className="transition-colors hover:text-accent-blue" to="/services">
                全部业务
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-ink-50">AI 创作</h2>
          <ul className="mt-4 space-y-3 text-sm text-ink-300">
            {creationServices.slice(0, 4).map((item) => (
              <li key={item.id}>
                <Link className="transition-colors hover:text-accent-blue" to={`/creation/${item.id}`}>
                  {item.shortTitle}
                </Link>
              </li>
            ))}
            <li>
              <Link className="transition-colors hover:text-accent-blue" to="/creation">全部能力</Link>
            </li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-3 text-xs text-ink-400">
            {SITE_CONFIG.social.map((item) => (
              <a key={item.label} href={item.href} aria-label={item.label} className="hover:text-accent-blue">
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-ink-800/80">
        <div className="page-container flex flex-col gap-2 py-5 text-xs text-ink-400 sm:flex-row sm:items-center sm:justify-between">
          <p>{SITE_CONFIG.footer.copyright}</p>
          <p>{SITE_CONFIG.footer.icp}</p>
        </div>
      </div>
    </footer>
  )
}
