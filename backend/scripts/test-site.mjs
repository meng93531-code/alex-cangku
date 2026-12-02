/**
 * 网站内容模块测试：素材上传、文章发布流、富文本过滤、内容热改
 *
 * 运行：node scripts/test-site.mjs
 * 需要后端在 3001 运行。测试数据会自动清理。
 */
import sharp from 'sharp';

const BASE = (process.env.API_BASE ?? 'http://127.0.0.1:3001').replace(/\/$/, '') + '/api';
const SMOKE_PASSWORD = process.env.SMOKE_PASSWORD;
if (!SMOKE_PASSWORD) {
  console.error('缺少 SMOKE_PASSWORD：请用环境变量传入管理员密码，例如');
  console.error('  SMOKE_PASSWORD=你的密码 node scripts/test-site.mjs');
  process.exit(1);
}
let pass = 0;
let fail = 0;

function check(name, ok, detail = '') {
  if (ok) {
    pass += 1;
    console.log(`PASS  ${name}${detail ? `  — ${detail}` : ''}`);
  } else {
    fail += 1;
    console.log(`FAIL  ${name}${detail ? `  — ${detail}` : ''}`);
  }
}

const login = await (
  await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.SMOKE_EMAIL ?? 'admin@yingnuoke.com',
      password: SMOKE_PASSWORD,
    }),
  })
).json();
const H = { Authorization: `Bearer ${login.accessToken}` };
const HJ = { ...H, 'Content-Type': 'application/json' };

// ---------- 1. 素材上传与压缩 ----------
const big = await sharp({
  create: { width: 2400, height: 1600, channels: 3, background: '#2F6FE4' },
})
  .png()
  .toBuffer();

const form = new FormData();
form.append('image', new Blob([big], { type: 'image/png' }), 'test-big.png');
const uploaded = await fetch(`${BASE}/admin/assets`, { method: 'POST', headers: H, body: form });
const upJson = await uploaded.json();
const asset = upJson.items?.[0];

check('上传图片成功', uploaded.status === 200 && Boolean(asset?.url), asset?.url);
check('长边压到 1600', asset?.width === 1600 && asset?.height === 1067, `${asset?.width}x${asset?.height}`);
check('转成 WebP', asset?.mime === 'image/webp', asset?.mime);
check('体积明显变小', asset?.sizeBytes < asset?.originalSize, `${asset?.originalSize}→${asset?.sizeBytes}`);

const thumb = await fetch(`${BASE.replace(/\/api$/, '')}${asset?.thumbUrl}`);
check('缩略图可访问', thumb.status === 200 && (thumb.headers.get('content-type') ?? '').includes('image'));

const rejected = await fetch(`${BASE}/admin/assets`, {
  method: 'POST',
  headers: H,
  body: (() => {
    const f = new FormData();
    f.append('image', new Blob(['not an image'], { type: 'text/plain' }), 'a.txt');
    return f;
  })(),
});
check('非图片被拒绝', rejected.status === 400);

// ---------- 2. 文章草稿 / 发布 ----------
const draft = await (
  await fetch(`${BASE}/admin/articles`, {
    method: 'POST',
    headers: HJ,
    body: JSON.stringify({
      type: 'news',
      title: '测试文章：草稿不该被看到',
      contentHtml: '<p>草稿正文</p>',
    }),
  })
).json();
check('创建草稿', Boolean(draft.id) && draft.status === 'draft', draft.slug);

const beforePublish = await (await fetch(`${BASE}/articles?type=news&limit=50`)).json();
check(
  '草稿不出现在公开列表',
  !(beforePublish.items ?? []).some((i) => i.id === draft.id),
  `公开 ${beforePublish.total} 篇`,
);

const draftDetail = await fetch(`${BASE}/articles/${draft.slug}`);
check('草稿详情页 404', draftDetail.status === 404);

const published = await fetch(`${BASE}/admin/articles/${draft.id}`, {
  method: 'PATCH',
  headers: HJ,
  body: JSON.stringify({
    status: 'published',
    title: '测试文章：发布后可见',
    contentHtml:
      '<h2>小标题</h2><p>正文<strong>加粗</strong></p><script>alert(1)</script><img src="javascript:alert(1)"><a href="javascript:x()">bad</a>',
  }),
});
check('发布成功', published.status === 200);

const afterPublish = await (await fetch(`${BASE}/articles?type=news&limit=50`)).json();
check(
  '发布后出现在公开列表',
  (afterPublish.items ?? []).some((i) => i.id === draft.id),
  `公开 ${afterPublish.total} 篇`,
);

const detail = await (await fetch(`${BASE}/articles/${draft.slug}`)).json();
check('正文保留排版标签', detail.contentHtml?.includes('<h2>') && detail.contentHtml?.includes('<strong>'));
check(
  '脚本与事件被过滤',
  !/script|javascript:|onclick/i.test(detail.contentHtml ?? ''),
  (detail.contentHtml ?? '').slice(0, 80),
);
check('自动生成摘要', Boolean(detail.summary), detail.summary);

const viewAgain = await (await fetch(`${BASE}/articles/${draft.slug}`)).json();
check('浏览量累加', viewAgain.viewCount > detail.viewCount, `${detail.viewCount}→${viewAgain.viewCount}`);

// ---------- 3. 网站内容覆盖与恢复 ----------
const admin = await (await fetch(`${BASE}/admin/content`, { headers: H })).json();
check('内容块齐全', ['site.config', 'site.home', 'site.services', 'site.team'].every((k) => k in admin.blocks));
check('服务列表有内容', Array.isArray(admin.blocks['site.services']) && admin.blocks['site.services'].length > 0);

const originalBrand = admin.blocks['site.config'].brand;
await fetch(`${BASE}/admin/site-content/site.config`, {
  method: 'PUT',
  headers: HJ,
  body: JSON.stringify({ value: { ...admin.blocks['site.config'], brand: '测试品牌X' } }),
});
const overridden = await (await fetch(`${BASE}/content`)).json();
check('覆盖值即时生效', overridden.blocks?.['site.config']?.brand === '测试品牌X');
check('公开接口只回覆盖块', Object.keys(overridden.blocks ?? {}).length === 1);

await fetch(`${BASE}/admin/site-content/site.config/reset`, { method: 'POST', headers: H });
const reset = await (await fetch(`${BASE}/content`)).json();
check('恢复默认后不再返回覆盖', !reset.blocks?.['site.config'], `品牌回到「${originalBrand}」`);

// ---------- 清理 ----------
await fetch(`${BASE}/admin/articles/${draft.id}`, { method: 'DELETE', headers: H });
await fetch(`${BASE}/admin/assets/${asset.id}`, { method: 'DELETE', headers: H });
const gone = await (await fetch(`${BASE}/articles?type=news&limit=50`)).json();
check('删除后公开列表干净', !(gone.items ?? []).some((i) => i.id === draft.id));

console.log(`\n共 ${pass + fail} 项，通过 ${pass}，失败 ${fail}`);
process.exit(fail === 0 ? 0 : 1);
