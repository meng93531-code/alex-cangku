/**
 * 素材库
 *
 * 所有图片集中在这里管理：Logo、封面、正文插图。
 * 上传即压缩（后端 sharp 处理），页面只拉缩略图。
 */
import { useEffect, useRef, useState } from 'react'
import { Copy, ImagePlus, Search, Trash2 } from 'lucide-react'
import { adminApi, type AssetItem } from './api'
import { useToast } from '../components/Toast'

export default function AdminAssetsPage() {
  const [items, setItems] = useState<AssetItem[]>([])
  const [total, setTotal] = useState(0)
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const { showToast } = useToast()

  const load = async (kw = keyword) => {
    setLoading(true)
    try {
      const r = await adminApi.assets({ keyword: kw || undefined, limit: 120 })
      setItems(r.items)
      setTotal(r.total)
    } catch (e) {
      showToast(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load('')
  }, [])

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setUploading(true)
    try {
      const r = await adminApi.uploadAssets(Array.from(files))
      showToast(`已上传 ${r.items.length} 张，平均压缩后 ${Math.round(r.items[0].sizeBytes / 1024)}KB`)
      await load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '上传失败')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const remove = async (asset: AssetItem) => {
    if (!window.confirm(`删除「${asset.filename}」？引用它的页面会显示不出来。`)) return
    try {
      await adminApi.deleteAsset(asset.id)
      setItems((prev) => prev.filter((i) => i.id !== asset.id))
      setTotal((t) => Math.max(0, t - 1))
      showToast('已删除')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '删除失败')
    }
  }

  const copy = async (asset: AssetItem) => {
    const url = `${window.location.origin}${asset.url}`
    try {
      await navigator.clipboard.writeText(url)
      showToast('图片地址已复制')
    } catch {
      window.prompt('复制这个地址：', url)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink-50">素材库</h1>
          <p className="mt-1 text-xs text-ink-500">
            共 {total} 张。上传后自动转 WebP、长边压到 1600px，原图 1/10 大小，网页加载更快
          </p>
        </div>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="btn-primary text-xs">
          <ImagePlus size={14} aria-hidden="true" /> {uploading ? '上传中…' : '上传图片'}
        </button>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
      </header>

      <div className="flex items-center gap-2">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-500" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="搜索文件名，回车"
            className="w-56 rounded-lg border border-ink-700 bg-white py-2 pl-8 pr-3 text-xs text-ink-50 placeholder:text-ink-500 focus:border-accent-blue focus:outline-none"
          />
        </div>
        <button type="button" onClick={() => load()} className="btn-ghost text-xs">
          刷新
        </button>
      </div>

      {loading && <p className="text-xs text-ink-500">加载中…</p>}

      {!loading && items.length === 0 && (
        <div className="rounded-card border border-dashed border-ink-700 bg-white p-12 text-center">
          <p className="text-sm text-ink-300">还没有图片</p>
          <p className="mt-1 text-xs text-ink-500">点右上角上传，支持一次选多张</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((asset) => (
          <figure key={asset.id} className="group overflow-hidden rounded-card border border-ink-700 bg-white">
            <div className="relative">
              <img
                src={asset.thumbUrl ?? asset.url}
                alt={asset.filename}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-ink-50/70 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  type="button"
                  onClick={() => copy(asset)}
                  className="rounded bg-white/95 p-1.5 text-ink-300 shadow-sm hover:text-accent-blue"
                  title="复制图片地址"
                  aria-label="复制图片地址"
                >
                  <Copy size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => remove(asset)}
                  className="rounded bg-white/95 p-1.5 text-ink-300 shadow-sm hover:text-red-600"
                  title="删除"
                  aria-label="删除"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            <figcaption className="px-2.5 py-2">
              <p className="truncate text-[11px] text-ink-200" title={asset.filename}>
                {asset.filename}
              </p>
              <p className="mt-0.5 text-[10px] text-ink-500">
                {asset.width}×{asset.height} · {(asset.sizeBytes / 1024).toFixed(0)}KB
                {asset.originalSize > asset.sizeBytes && (
                  <span className="ml-1 text-emerald-600">
                    省 {Math.round((1 - asset.sizeBytes / asset.originalSize) * 100)}%
                  </span>
                )}
              </p>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
