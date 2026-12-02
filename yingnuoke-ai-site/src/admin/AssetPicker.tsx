/**
 * 素材选择器
 *
 * 后台所有「要放图片」的地方都走这一个弹层：Logo、文章封面、正文插图。
 * 支持直接上传，上传即压缩（后端处理），选完回传 URL。
 */
import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Search, Trash2, X } from 'lucide-react'
import { adminApi, type AssetItem } from './api'
import { useToast } from '../components/Toast'

type Props = {
  open: boolean
  onClose: () => void
  onSelect: (asset: AssetItem) => void
  /** 多选时点一次选一张，选完不关闭 */
  keepOpen?: boolean
}

export default function AssetPicker({ open, onClose, onSelect, keepOpen = false }: Props) {
  const [items, setItems] = useState<AssetItem[]>([])
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const { showToast } = useToast()

  const load = async (kw = '') => {
    setLoading(true)
    try {
      const r = await adminApi.assets({ keyword: kw || undefined, limit: 100 })
      setItems(r.items)
    } catch (e) {
      showToast(e instanceof Error ? e.message : '加载素材失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open) void load()
  }, [open])

  if (!open) return null

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setUploading(true)
    try {
      const r = await adminApi.uploadAssets(Array.from(files))
      showToast(r.items.length > 1 ? `已上传 ${r.items.length} 张` : '上传成功')
      await load(keyword)
      if (r.items[0]) onSelect(r.items[0])
    } catch (e) {
      showToast(e instanceof Error ? e.message : '上传失败')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const remove = async (asset: AssetItem) => {
    if (!window.confirm(`删除素材「${asset.filename}」？引用它的页面会显示不出来。`)) return
    try {
      await adminApi.deleteAsset(asset.id)
      setItems((prev) => prev.filter((i) => i.id !== asset.id))
      showToast('已删除')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '删除失败')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-50/40 p-4" role="dialog" aria-modal="true">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-card border border-ink-700 bg-white shadow-card">
        <header className="flex items-center justify-between border-b border-ink-800 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink-50">选择图片</h2>
            <p className="mt-0.5 text-[11px] text-ink-500">上传后自动压缩为 WebP，长边不超过 1600px</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-ink-400 hover:text-ink-50" aria-label="关闭">
            <X size={18} />
          </button>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-ink-800 px-5 py-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="btn-primary text-xs"
          >
            <ImagePlus size={14} aria-hidden="true" /> {uploading ? '上传中…' : '上传图片'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => upload(e.target.files)}
          />
          <div className="relative ml-auto">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-500" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load(keyword)}
              placeholder="搜索文件名"
              className="w-44 rounded-lg border border-ink-700 bg-white py-1.5 pl-8 pr-2 text-xs text-ink-50 placeholder:text-ink-500 focus:border-accent-blue focus:outline-none"
            />
          </div>
        </div>

        <div className="min-h-[220px] flex-1 overflow-y-auto p-5">
          {loading && <p className="text-xs text-ink-500">加载中…</p>}
          {!loading && items.length === 0 && (
            <div className="rounded-lg border border-dashed border-ink-700 p-10 text-center">
              <p className="text-xs text-ink-500">还没有素材，点上面「上传图片」传一张</p>
            </div>
          )}
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {items.map((asset) => (
              <div key={asset.id} className="group relative overflow-hidden rounded-lg border border-ink-700">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(asset)
                    if (!keepOpen) onClose()
                  }}
                  className="block w-full"
                  title={asset.filename}
                >
                  <img
                    src={asset.thumbUrl ?? asset.url}
                    alt={asset.filename}
                    loading="lazy"
                    className="aspect-square w-full object-cover transition-transform group-hover:scale-[1.02]"
                  />
                </button>
                <p className="truncate px-2 py-1 text-[10px] text-ink-500">
                  {asset.width}×{asset.height} · {(asset.sizeBytes / 1024).toFixed(0)}KB
                </p>
                <button
                  type="button"
                  onClick={() => remove(asset)}
                  className="absolute right-1 top-1 rounded bg-white/90 p-1 text-ink-400 opacity-0 shadow-sm transition-opacity hover:text-red-600 group-hover:opacity-100"
                  aria-label="删除素材"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
