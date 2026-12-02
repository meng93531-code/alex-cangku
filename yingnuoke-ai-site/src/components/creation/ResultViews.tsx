type Values = Record<string, string>

const labelOf = (
  choices: { key: string; items: { id: string; label: string }[] }[] | undefined,
  key: string,
  id: string | undefined,
) => choices?.find((g) => g.key === key)?.items.find((i) => i.id === id)?.label ?? id ?? ''

export function ImageView({ values, choices }: { values: Values; choices?: { key: string; items: { id: string; label: string }[] }[] }) {
  const direction = values.direction ?? 'product'
  const palette =
    direction === 'portrait'
      ? 'from-amber-200 via-rose-100 to-slate-100'
      : direction === 'ad'
        ? 'from-blue-500 via-indigo-300 to-slate-100'
        : 'from-teal-200 via-white to-slate-100'
  return (
    <div>
      <div className={`relative aspect-[4/3] overflow-hidden rounded-card border border-ink-700 bg-gradient-to-br ${palette}`}>
        <div className="grid-bg absolute inset-0 opacity-60" />
        <div className="absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-ink-50/40 bg-white/40" />
        <div className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink-50/50 bg-white/50" />
        <span className="absolute left-4 top-4 rounded-pill bg-white/70 px-3 py-1 text-[11px] font-medium text-ink-200">
          {labelOf(choices, 'direction', direction)}
        </span>
        <span className="absolute bottom-4 right-4 rounded-pill bg-white/70 px-3 py-1 text-[11px] text-ink-200">
          {values.ratio ?? '1:1'}
        </span>
      </div>
      <p className="mt-3 line-clamp-2 text-xs leading-6 text-ink-400">
        {values.prompt || '未填写画面描述'}
      </p>
    </div>
  )
}

export function VideoView({ values, choices }: { values: Values; choices?: { key: string; items: { id: string; label: string }[] }[] }) {
  const duration = labelOf(choices, 'duration', values.duration)
  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-card border border-ink-700 bg-gradient-to-br from-slate-800 to-slate-600">
        <div className="grid-bg absolute inset-0 opacity-30" />
        <div className="absolute inset-0 grid place-items-center">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-white/90 text-slate-800">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </div>
        </div>
        <div className="absolute bottom-4 left-4 right-4 flex items-center gap-3">
          <div className="h-1 flex-1 rounded-full bg-white/30">
            <div className="h-1 w-1/3 rounded-full bg-accent-teal" />
          </div>
          <span className="text-[11px] text-white/80">00:00 / {duration}</span>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-xs leading-6 text-ink-400">
        {values.source || '未填写画面内容'}
      </p>
      {values.upload && <p className="mt-1 text-[11px] text-ink-500">参考图：{values.upload}</p>}
    </div>
  )
}

export function PlanView({ values, choices }: { values: Values; choices?: { key: string; items: { id: string; label: string }[] }[] }) {
  const audience = labelOf(choices, 'audience', values.audience)
  const platform = labelOf(choices, 'platform', values.platform)
  const sections = [
    { title: '定位', body: `面向${audience}，在${platform}建立清晰的产品认知。` },
    { title: '卖点', body: values.selling || '待补充核心卖点' },
    { title: '内容结构', body: `首屏抓注意 → 场景化展示 → 卖点罗列 → 行动引导，适配${platform}阅读习惯。` },
    { title: '渠道节奏', body: '第 1 周预热铺垫，第 2 周集中投放，第 3 周复盘迭代。' },
  ]
  return (
    <div className="space-y-3">
      <div className="rounded-card border border-ink-700 bg-white p-4">
        <p className="text-sm font-semibold text-ink-50">{values.product || '未填写产品名称'}</p>
        <p className="mt-1 text-[11px] text-ink-500">{audience} · {platform}</p>
      </div>
      {sections.map((s, i) => (
        <div key={s.title} className="flex gap-3 rounded-card border border-ink-700 bg-white p-4">
          <span className="font-mono text-xs text-accent-blue">0{i + 1}</span>
          <div>
            <p className="text-xs font-semibold text-ink-50">{s.title}</p>
            <p className="mt-1 text-xs leading-6 text-ink-400">{s.body}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export function EditView({ values, choices }: { values: Values; choices?: { key: string; items: { id: string; label: string }[] }[] }) {
  const purpose = labelOf(choices, 'purpose', values.purpose)
  const shots = [
    { t: '00:00–00:03', name: '开场主体', match: '产品实拍 01', note: '前 3 秒抓注意' },
    { t: '00:03–00:08', name: '细节展示', match: '产品实拍 02', note: '匹配卖点节奏' },
    { t: '00:08–00:14', name: '使用场景', match: '用户场景 01', note: '建立代入感' },
    { t: '00:14–00:20', name: '产线背书', match: '工厂产线', note: '增强可信度' },
  ]
  return (
    <div>
      <div className="mb-3 flex items-center justify-between rounded-card border border-accent-teal/30 bg-accent-teal/5 px-4 py-3">
        <span className="text-xs text-ink-200">成片定位：{purpose}</span>
        <span className="text-[11px] text-accent-teal">已匹配 4 / 6 段素材</span>
      </div>
      <div className="space-y-2">
        {shots.map((shot) => (
          <div key={shot.t} className="flex gap-3 rounded-card border border-ink-700 bg-white p-3">
            <span className="font-mono text-[11px] text-accent-blue">{shot.t}</span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-50">{shot.name} <span className="ml-1 font-normal text-ink-400">← {shot.match}</span></p>
              <p className="mt-1 text-[11px] text-ink-500">{shot.note}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function MusicView({ values, choices }: { values: Values; choices?: { key: string; items: { id: string; label: string; desc?: string }[] }[] }) {
  const mood = labelOf(choices, 'mood', values.mood)
  const tracks = [
    { name: 'Quiet Horizon', style: '氛围电子 · 72 BPM', len: '01:12' },
    { name: 'Morning Light', style: '轻钢琴 · 88 BPM', len: '00:58' },
    { name: 'Steady Frame', style: '极简弦乐 · 80 BPM', len: '01:24' },
  ]
  return (
    <div>
      <div className="mb-3 rounded-card border border-ink-700 bg-white px-4 py-3 text-xs text-ink-300">
        气质匹配：<span className="font-semibold text-ink-50">{mood}</span>
      </div>
      <div className="space-y-2">
        {tracks.map((track, i) => (
          <div key={track.name} className="flex items-center gap-3 rounded-card border border-ink-700 bg-white p-4">
            <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${i === 0 ? 'bg-accent-blue text-white' : 'bg-ink-800 text-ink-400'}`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink-50">{track.name}</p>
              <p className="mt-0.5 text-[11px] text-ink-500">{track.style}</p>
            </div>
            <span className="font-mono text-[11px] text-ink-500">{track.len}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-ink-500">均为可商用授权曲目，交付时附授权说明</p>
    </div>
  )
}

export function CoverView({ values, choices }: { values: Values; choices?: { key: string; items: { id: string; label: string }[] }[] }) {
  const platform = labelOf(choices, 'platform', values.platform)
  return (
    <div>
      <div className="relative flex aspect-video items-center overflow-hidden rounded-card border border-ink-700 bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 p-8">
        <div className="grid-bg absolute inset-0 opacity-20" />
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full border border-white/10" />
        <div className="relative">
          <p className="max-w-[80%] text-2xl font-semibold leading-snug text-white">
            {values.title || '在此输入封面标题'}
          </p>
          <div className="mt-4 h-1 w-16 rounded-full bg-accent-teal" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-[11px] text-ink-500">
        <span>模板：现代简约</span>
        <span>适配：{platform}</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {['from-blue-300 to-slate-100', 'from-teal-300 to-slate-100', 'from-rose-300 to-slate-100'].map((g, i) => (
          <div key={g} className={`h-10 rounded-lg border ${i === 0 ? 'border-accent-blue' : 'border-ink-700'} bg-gradient-to-br ${g}`} />
        ))}
      </div>
    </div>
  )
}

export function SubtitleView({ values, choices }: { values: Values; choices?: { key: string; items: { id: string; label: string }[] }[] }) {
  const language = labelOf(choices, 'language', values.language)
  const lines = [
    { t: '00:00.0 → 00:03.2', text: '欢迎来到本期分享' },
    { t: '00:03.2 → 00:07.8', text: '我们聊聊 AI 如何进入真实业务' },
    { t: '00:07.8 → 00:12.4', text: '从场景验证开始，而不是从模型开始' },
    { t: '00:12.4 → 00:16.0', text: '让技术真正服务于交付结果' },
  ]
  return (
    <div>
      <div className="mb-3 flex items-center justify-between rounded-card border border-ink-700 bg-white px-4 py-3 text-xs">
        <span className="text-ink-300">识别语言：<span className="font-semibold text-ink-50">{language}</span></span>
        <span className="text-accent-teal">4 句 · 16 秒</span>
      </div>
      <div className="space-y-2">
        {lines.map((line) => (
          <div key={line.t} className="rounded-card border border-ink-700 bg-white p-3">
            <p className="font-mono text-[11px] text-accent-blue">{line.t}</p>
            <p className="mt-1.5 text-xs leading-6 text-ink-50">{line.text}</p>
          </div>
        ))}
      </div>
      {values.upload && <p className="mt-3 text-[11px] text-ink-500">源文件：{values.upload}</p>}
    </div>
  )
}
