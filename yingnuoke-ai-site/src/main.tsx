import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from './components/Toast'
import {
  SITE_CONFIG,
  about,
  contactFaqs,
  creationHome,
  creationServices,
  home,
  projects,
  services,
  team,
  teamCategories,
} from './data/site'
import { CONTENT_SNAPSHOT } from './data/content-snapshot'
import { API_BASE } from './lib/api-base'
import './index.css'

/**
 * 合并后台可编辑的内容
 *
 * 两条原则：
 * 1. 对象逐字段合并，空值跳过 —— 避免把页面文案改空
 * 2. 数组原地替换 —— 页面模块在 import 时就拿走了数组引用，必须换内容不能换引用，
 *    否则后台删掉一条服务，页面上还在。允许替换成空数组（管理员确实可以清空）。
 */
function mergeObject(target: Record<string, unknown>, patch: Record<string, unknown>) {
  for (const [key, value] of Object.entries(patch)) {
    if (value === '' || value === null || value === undefined) continue
    if (Array.isArray(value)) {
      target[key] = value
    } else if (typeof value === 'object') {
      const current = (target[key] as Record<string, unknown>) ?? {}
      target[key] = current
      mergeObject(current, value as Record<string, unknown>)
    } else {
      target[key] = value
    }
  }
}

/** 原地替换数组内容，保持引用不变 */
function replaceArray<T>(target: T[], next: unknown) {
  if (!Array.isArray(next)) return
  target.splice(0, target.length, ...(next as T[]))
}

function applyBlocks(blocks: Record<string, unknown> | undefined) {
  if (!blocks) return

  const config = blocks['site.config']
  if (config && typeof config === 'object') {
    mergeObject(SITE_CONFIG as unknown as Record<string, unknown>, config as Record<string, unknown>)
  }

  const homeBlock = blocks['site.home']
  if (homeBlock && typeof homeBlock === 'object') {
    mergeObject(home as unknown as Record<string, unknown>, homeBlock as Record<string, unknown>)
  }

  replaceArray(services, blocks['site.services'])
  replaceArray(projects, blocks['site.projects'])

  const teamBlock = blocks['site.team'] as { categories?: unknown; items?: unknown } | undefined
  if (teamBlock) {
    replaceArray(teamCategories, teamBlock.categories)
    replaceArray(team, teamBlock.items)
  }

  const aboutBlock = blocks['site.about']
  if (aboutBlock && typeof aboutBlock === 'object') {
    mergeObject(about as unknown as Record<string, unknown>, aboutBlock as Record<string, unknown>)
  }

  const faqBlock = blocks['site.faq'] as { contact?: unknown } | undefined
  if (faqBlock) replaceArray(contactFaqs, faqBlock.contact)

  const creation = blocks['site.creation'] as { home?: unknown; services?: unknown } | undefined
  if (creation) {
    if (creation.home && typeof creation.home === 'object') {
      mergeObject(creationHome as unknown as Record<string, unknown>, creation.home as Record<string, unknown>)
    }
    replaceArray(creationServices, creation.services)
  }
}

async function bootstrap() {
  // 1. 先套用构建时抓的快照（静态发布后连不到后端也不会露占位符）
  applyBlocks(CONTENT_SNAPSHOT as Record<string, unknown>)

  // 2. 后端在线时拉最新内容覆盖快照（后台改完立即生效）
  try {
    const res = await fetch(`${API_BASE}/api/content`)
    if (res.ok) {
      const data = (await res.json()) as { blocks?: Record<string, unknown> }
      applyBlocks(data.blocks)
    }
  } catch {
    // 后端不可用时用快照 + 本地默认配置，不影响官网展示
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </HashRouter>
    </StrictMode>,
  )
}

bootstrap()
