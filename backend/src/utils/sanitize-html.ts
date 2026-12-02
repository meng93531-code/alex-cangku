/**
 * 富文本过滤（白名单）
 *
 * 后台编辑器产出的 HTML 会直接渲染到官网，必须过滤掉可执行内容：
 * - 只保留排版类标签（p/h/ul/table/img/a 等）
 * - 属性只留 href/src/alt/title/width/height/text-align
 * - javascript:、data:text/html、on* 事件一律丢弃
 *
 * 不做「黑名单替换」——黑名单永远漏，白名单才是可证明安全的。
 */

const ALLOWED_TAGS = new Set([
  'p', 'br', 'hr', 'div', 'span',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'sub', 'sup',
  'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
  'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

const ALLOWED_ATTRS: Record<string, string[]> = {
  a: ['href', 'title', 'target', 'rel'],
  img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
  th: ['colspan', 'rowspan'],
  td: ['colspan', 'rowspan'],
};

const SAFE_STYLE = /^\s*text-align\s*:\s*(left|right|center|justify)\s*;?\s*$/i;

function safeUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (/^(https?:)?\/\//i.test(v)) return v;
  if (/^\/(?!\/)/.test(v)) return v;
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(v)) return v;
  if (/^(mailto:|tel:)/i.test(v)) return v;
  if (/^#/.test(v)) return v;
  return null;
}

function parseAttrs(raw: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    out.push([m[1].toLowerCase(), m[3] ?? m[4] ?? m[5] ?? '']);
  }
  return out;
}

function buildTag(tag: string, rawAttrs: string): string {
  const allowed = ALLOWED_ATTRS[tag] ?? [];
  const kept: string[] = [];

  for (const [name, value] of parseAttrs(rawAttrs)) {
    if (name.startsWith('on')) continue;

    if (name === 'style') {
      if (SAFE_STYLE.test(value)) kept.push(`style="text-align:${value.replace(/[^a-z]/gi, '').toLowerCase()}"`);
      continue;
    }
    if (!allowed.includes(name)) continue;

    if (name === 'href' || name === 'src') {
      const url = safeUrl(value);
      if (!url) continue;
      const escaped = url.replace(/"/g, '&quot;');
      kept.push(`${name}="${escaped}"`);
      if (tag === 'a' && name === 'href') kept.push('rel="noopener noreferrer"');
      continue;
    }

    kept.push(`${name}="${value.replace(/"/g, '&quot;')}"`);
  }

  if (tag === 'img' && !kept.some((k) => k.startsWith('src='))) return '';

  const attrs = kept.length > 0 ? ` ${kept.join(' ')}` : '';
  return VOID_TAGS.has(tag) ? `<${tag}${attrs}>` : `<${tag}${attrs}>`;
}

export function sanitizeHtml(input: string): string {
  if (!input) return '';

  // 先整段干掉脚本/样式/框架，连内容一起丢
  let html = input
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '');

  html = html.replace(/<\s*\/?\s*([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (full, name: string, attrs: string) => {
    const tag = name.toLowerCase();

    if (!ALLOWED_TAGS.has(tag)) return ''; // 未知标签丢弃，内容文字保留

    if (full.startsWith('</')) return `</${tag}>`;
    if (full.endsWith('/>')) return VOID_TAGS.has(tag) ? buildTag(tag, attrs) : `<${tag}>`;
    return buildTag(tag, attrs);
  });

  // 残留的单独尖括号做转义，避免拼出畸形标签
  return html.replace(/<(?![a-zA-Z/!])/g, '&lt;');
}

/** 从 HTML 抽纯文本，用于自动摘要与字数统计 */
export function htmlToText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
