/**
 * 把 dist 构建产物内联成「一个 HTML 文件」
 *
 * 两种用法：
 *
 * 1. 发布上线（--prod）
 *    产物：dist/index.html（替换掉原来的外链版）
 *    为什么要这样：分享链接的域名对子资源（/assets/*.js）会做二次校验，
 *    浏览器拿不到 cookie 时资源直接 403，页面就是白屏。内联之后整个站点
 *    只有一次请求，不再依赖任何子资源，链接一定能打开。
 *
 * 2. 本地离线自检（默认）
 *    产物：preview/standalone.html，额外带一条「离线自检页」提示条，
 *    方便发给客户或断网演示，不至于误以为接口坏了。
 *
 * 用法：
 *   node scripts/build-standalone.mjs          # 本地自检版
 *   node scripts/build-standalone.mjs --prod   # 上线内联版
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const dist = path.join(root, 'dist')
const prod = process.argv.includes('--prod')
const outDir = prod ? dist : path.join(root, 'preview')

const htmlPath = path.join(dist, 'index.html')
if (!fs.existsSync(htmlPath)) {
  console.error('找不到 dist/index.html，请先执行 npm run build')
  process.exit(1)
}

let html = fs.readFileSync(htmlPath, 'utf8')

// 已经是内联版就不重复处理（避免第二次跑时把自身当外链）
if (html.includes('<script type="module">\n') && !/src="\/assets\//.test(html)) {
  console.log('dist/index.html 已经是内联版，无需处理')
  process.exit(0)
}

// 1. 内联样式表
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_m, href) => {
  const file = path.join(dist, href.replace(/^\//, ''))
  if (!fs.existsSync(file)) {
    console.warn(`样式缺失：${href}`)
    return ''
  }
  return `<style>\n${fs.readFileSync(file, 'utf8')}\n</style>`
})

// 2. 内联脚本
html = html.replace(/<script[^>]*src="([^"]+)"[^>]*><\/script>/g, (_m, src) => {
  const file = path.join(dist, src.replace(/^\//, ''))
  if (!fs.existsSync(file)) {
    console.warn(`脚本缺失：${src}`)
    return ''
  }
  // 防止脚本内容里出现 </script 提前闭合标签
  const js = fs.readFileSync(file, 'utf8').replace(/<\/script/gi, '<\\/script')
  return `<script type="module">\n${js}\n</script>`
})

// 3. 本地自检版才加提示条（上线版不能有）
if (!prod) {
  const banner = `
<div id="standalone-tip" style="position:fixed;left:12px;bottom:12px;z-index:99999;max-width:320px;
  background:rgba(15,23,42,.92);color:#E2E8F0;font:12px/1.6 -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;
  padding:10px 12px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.25)">
  <b style="color:#fff">离线自检页</b> · 页面内容是站点内嵌的默认文案<br>
  后端接口（表单提交 / 后台登录）在此页面不可用，属正常现象。<br>
  <span style="opacity:.6">点右侧 × 关闭</span>
  <button onclick="this.parentNode.remove()" style="position:absolute;right:6px;top:4px;background:none;border:0;
    color:#94A3B8;font-size:14px;cursor:pointer;line-height:1">×</button>
</div>`
  html = html.replace('</body>', `${banner}\n</body>`)
}

fs.mkdirSync(outDir, { recursive: true })
const outFile = path.join(outDir, 'index.html')
fs.writeFileSync(outFile, html)

const kb = (fs.statSync(outFile).size / 1024).toFixed(0)
console.log(`已生成 ${path.relative(root, outFile)}（${kb} KB，单文件）${prod ? ' · 上线内联版' : ' · 本地自检版'}`)
