import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export default function NotFoundPage() {
  useDocumentMeta('页面未找到', '你访问的页面不存在或已被移动。')

  return (
    <section className="noise-glow relative flex min-h-[70vh] items-center overflow-hidden">
      <div className="grid-bg absolute inset-0" />
      <div className="page-container relative py-20 text-center">
        <p className="font-mono text-6xl font-semibold text-accent-blue/70 sm:text-7xl">404</p>
        <h1 className="mt-6 text-2xl font-semibold text-ink-50 sm:text-3xl">页面未找到</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-ink-300">
          你访问的页面不存在，或者链接已经变更。可以从首页重新进入。
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">
            <ArrowLeft size={16} aria-hidden="true" /> 返回首页
          </Link>
          <Link to="/contact" className="btn-ghost">
            联系我们 <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}
