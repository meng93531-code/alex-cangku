/**
 * 画幅预设：按投放平台自动选比例
 *
 * 你选的策略是「不写死，按平台自动选」——
 * 用户没说画幅时，从平台/用途字段里推断；说了就听用户的。
 *
 * 这样前端只要把平台传上来，出图尺寸就不会跑偏；
 * 前端不传也能落到一个稳妥的默认值。
 */

/** 平台关键词 → 画幅（按优先级从上到下匹配，先命中先用） */
const PLATFORM_RATIO: Array<[RegExp, string]> = [
  [/小红书|xiaohongshu|xhs|red\s?book/i, '3:4'],
  [/抖音|douyin|tiktok|快手|kuaishou|视频号|竖版|竖屏|story|reels/i, '9:16'],
  [/公众号|朋友圈|wechat|article|推文/i, '2.35:1'],
  [/淘宝|天猫|京东|拼多多|电商|主图|详情页|商品|shop|product|amazon/i, '1:1'],
  [/官网|网站|banner|广告位|网页|web|hero|横版|横屏/i, '16:9'],
  [/海报|poster|封面|cover|易拉宝|展架/i, '3:4'],
];

/** 节点默认画幅（什么线索都没有时的兜底） */
const CAPABILITY_FALLBACK: Record<string, string> = {
  'cover-template': '3:4',
  'text-to-image': '1:1',
  'text-to-video': '9:16',
};

/** 参与平台识别的字段（不同节点传的字段名不一样） */
const PLATFORM_FIELDS = ['platform', 'type', 'purpose', 'scene', 'usage', 'channel'];

function firstText(vars: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = vars[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

/**
 * 解析本次请求该用的画幅。
 * @returns 形如 '1:1' / '3:4'；无法判断时返回 undefined（交给模型自由决定）
 */
export function resolveRatio(capability: string, vars: Record<string, unknown>): string | undefined {
  // 1. 用户/前端明确指定 → 尊重
  const explicit = firstText(vars, ['ratio', 'aspect_ratio', 'aspectRatio', 'size']);
  if (explicit) return explicit;

  // 2. 从平台线索推断
  const hint = firstText(vars, PLATFORM_FIELDS);
  if (hint) {
    for (const [pattern, ratio] of PLATFORM_RATIO) {
      if (pattern.test(hint)) return ratio;
    }
  }

  // 3. 按节点兜底
  return CAPABILITY_FALLBACK[capability];
}

/** 平台 → 尺寸说明，供封面类节点在提示词里直接引用 */
export function describeRatio(ratio: string | undefined): string {
  if (!ratio) return '';
  const map: Record<string, string> = {
    '1:1': '1:1 方形（1024×1024），主体居中，四边留安全边距',
    '3:4': '3:4 竖版（1024×1365），适合移动端占屏',
    '9:16': '9:16 竖屏（1080×1920），上下各留 10% 安全区避开平台 UI',
    '16:9': '16:9 横版（1920×1080），左右留边，适合网页与视频封面',
    '2.35:1': '2.35:1 宽幅（900×383），公众号首图，标题避开右侧头像区',
  };
  return map[ratio] ?? ratio;
}

/**
 * 画幅 → 厂商能识别的像素尺寸
 *
 * 硅基流动的出图接口要求 image_size 必须是枚举值之一（否则 400：
 * "image_size is required, must be one of ..."），OpenAI 也接受这种写法。
 * 宽度非标准（如公众号 2.35:1）时取最接近的 21:9。
 */
const PIXEL_BY_RATIO: Record<string, string> = {
  '1:1': '1024x1024',
  '2:3': '832x1216',
  '3:2': '1216x832',
  '3:4': '896x1152',
  '4:3': '1152x896',
  '9:16': '768x1344',
  '16:9': '1344x768',
  '21:9': '1568x672',
  '2.35:1': '1568x672',
};

/** 把比例换算成具体像素尺寸；已是 WxH 形式则原样返回 */
export function pixelSizeFor(ratio?: string): string | undefined {
  if (!ratio) return undefined;
  if (/^\d{2,5}x\d{2,5}$/i.test(ratio)) return ratio.toLowerCase();
  return PIXEL_BY_RATIO[ratio];
}
