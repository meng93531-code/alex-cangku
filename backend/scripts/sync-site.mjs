/**
 * 把前端构建产物同步到 backend/public
 *
 * 为什么需要这一步：
 * 发布时上传的是 backend 目录本身，兄弟目录 yingnuoke-ai-site/dist 不会被带上。
 * 所以先把 dist 拷进 backend/public，后端就能在根路径同时托管官网和后台，
 * 一个域名搞定，不用处理跨域，上传的图片也能正常显示。
 *
 * 用法（在前端目录 build 之后）：
 *   npm run sync:site
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const backendRoot = path.resolve(here, '..')
const siteRoot = path.resolve(backendRoot, '..', 'yingnuoke-ai-site')
const src = path.join(siteRoot, 'dist')
const dest = path.join(backendRoot, 'public')

if (!fs.existsSync(path.join(src, 'index.html'))) {
  console.error(`找不到 ${src}/index.html，请先在前端目录执行 npm run build`)
  process.exit(1)
}

// 逐个文件覆盖，不整目录删除：某些运行环境会拦截递归删除
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true })
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, entry.name)
    const d = path.join(to, entry.name)
    if (entry.isDirectory()) copyDir(s, d)
    else if (entry.isFile()) fs.copyFileSync(s, d)
  }
}

copyDir(src, dest)

const size = fs.statSync(path.join(dest, 'index.html')).size
const inline = !/src="\/assets\//.test(fs.readFileSync(path.join(dest, 'index.html'), 'utf8'))

console.log(`已同步前端产物 → ${dest}`)
console.log(`  index.html ${(size / 1024).toFixed(0)} KB${inline ? '（单文件内联版）' : ''}`)
if (!inline) {
  console.warn('  注意：不是内联版，若线上拿不到 /assets/* 会白屏，建议用 npm run build（含 --prod）')
}
