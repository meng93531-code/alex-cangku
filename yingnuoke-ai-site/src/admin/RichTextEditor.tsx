/**
 * 富文本编辑器
 *
 * 用浏览器原生 contentEditable + execCommand：
 * - 不引第三方编辑器包，体积小、没有版本风险
 * - 粘贴公众号内容基本能保留加粗/标题/列表
 * - 真正的安全过滤在后端（白名单），前端只负责好写
 */
import { useEffect, useRef, useState } from 'react'
import {
  Bold,
  Code2,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Undo2,
} from 'lucide-react'
import AssetPicker from './AssetPicker'

type Props = {
  value: string
  onChange: (html: string) => void
  placeholder?: string
}

const btn =
  'inline-flex items-center justify-center rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-50'

export default function RichTextEditor({ value, onChange, placeholder }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [source, setSource] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)

  // 外部值变化（切换文章、加载详情）时同步，避免打断正在输入的光标
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (document.activeElement === el) return
    if (el.innerHTML !== value) el.innerHTML = value
  }, [value, source])

  const sync = () => onChange(ref.current?.innerHTML ?? '')

  const exec = (command: string, arg?: string) => {
    ref.current?.focus()
    document.execCommand(command, false, arg)
    sync()
  }

  const insertImage = (url: string) => {
    exec('insertHTML', `<img src="${url}" alt="" style="max-width:100%">`)
  }

  const insertLink = () => {
    const url = window.prompt('链接地址（https:// 开头）')
    if (!url) return
    exec('createLink', url)
  }

  return (
    <div className="rounded-lg border border-ink-700 bg-white">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-ink-800 px-2 py-1.5">
        <button type="button" className={btn} onClick={() => exec('bold')} title="加粗">
          <Bold size={15} />
        </button>
        <button type="button" className={btn} onClick={() => exec('italic')} title="斜体">
          <Italic size={15} />
        </button>
        <span className="mx-1 h-4 w-px bg-ink-700" />
        <button type="button" className={btn} onClick={() => exec('formatBlock', '<h2>')} title="大标题">
          <Heading2 size={15} />
        </button>
        <button type="button" className={btn} onClick={() => exec('formatBlock', '<h3>')} title="小标题">
          <Heading3 size={15} />
        </button>
        <button type="button" className={btn} onClick={() => exec('formatBlock', '<p>')} title="正文段落">
          <span className="px-0.5 text-[11px] font-medium">正文</span>
        </button>
        <span className="mx-1 h-4 w-px bg-ink-700" />
        <button type="button" className={btn} onClick={() => exec('insertUnorderedList')} title="无序列表">
          <List size={15} />
        </button>
        <button type="button" className={btn} onClick={() => exec('insertOrderedList')} title="有序列表">
          <ListOrdered size={15} />
        </button>
        <button type="button" className={btn} onClick={() => exec('formatBlock', '<blockquote>')} title="引用">
          <Quote size={15} />
        </button>
        <span className="mx-1 h-4 w-px bg-ink-700" />
        <button type="button" className={btn} onClick={insertLink} title="插入链接">
          <Link2 size={15} />
        </button>
        <button type="button" className={btn} onClick={() => setPickerOpen(true)} title="插入图片">
          <ImagePlus size={15} />
        </button>
        <button type="button" className={btn} onClick={() => exec('undo')} title="撤销">
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          className={`${btn} ml-auto ${source ? 'bg-accent-blue/10 text-accent-blue' : ''}`}
          onClick={() => setSource((v) => !v)}
          title="查看/编辑 HTML 源码"
        >
          <Code2 size={15} />
        </button>
      </div>

      {source ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-72 w-full resize-y rounded-b-lg bg-ink-950 p-3 font-mono text-[12px] text-ink-100 focus:outline-none"
          spellCheck={false}
        />
      ) : (
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          onInput={sync}
          onBlur={sync}
          data-placeholder={placeholder ?? '在这里写正文…'}
          className="min-h-[280px] w-full px-4 py-3 text-sm leading-7 text-ink-50 focus:outline-none [&_a]:text-accent-blue [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-ink-600 [&_blockquote]:pl-3 [&_blockquote]:text-ink-300 [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-1.5 [&_h3]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_img]:my-3 [&_img]:rounded-lg [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:my-2 [&_table]:w-full [&_td]:border [&_td]:border-ink-700 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-ink-700 [&_th]:bg-ink-900 [&_th]:px-2 [&_th]:py-1"
        />
      )}

      <AssetPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset) => {
          insertImage(asset.url)
          setPickerOpen(false)
        }}
      />
    </div>
  )
}
