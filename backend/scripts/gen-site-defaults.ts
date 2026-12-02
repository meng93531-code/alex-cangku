/**
 * 生成后台「网站内容」的默认值
 *
 * 官网的初始文案写在 yingnuoke-ai-site/src/data/site.ts，
 * 后台需要一份同结构的默认值，才能做到「第一次打开就有内容可改」。
 * 运行：npm run content:defaults
 */
import fs from 'node:fs';
import path from 'node:path';
import * as site from '../../yingnuoke-ai-site/src/data/site';

const blocks: Record<string, unknown> = {
  'site.config': site.SITE_CONFIG,
  'site.home': site.home,
  'site.services': site.services,
  'site.projects': site.projects,
  'site.team': { categories: site.teamCategories, items: site.team },
  'site.about': site.about,
  'site.faq': { contact: site.contactFaqs },
  'site.creation': { home: site.creationHome, services: site.creationServices },
};

const out = path.resolve('src/content/defaults.ts');
fs.mkdirSync(path.dirname(out), { recursive: true });

const body = `/**
 * 官网内容默认值（自动生成，请勿手改）
 *
 * 来源：yingnuoke-ai-site/src/data/site.ts
 * 重新生成：npm run content:defaults
 *
 * 后台保存的是「覆盖值」，前端把覆盖值深合并到这些默认值上，
 * 所以即使某个板块没填过，官网也不会白屏。
 */
export const SITE_DEFAULTS: Record<string, unknown> = ${JSON.stringify(blocks, null, 2)};
`;

fs.writeFileSync(out, body, 'utf-8');
const kb = (Buffer.byteLength(body) / 1024).toFixed(1);
console.log(`✓ 已生成 ${out}（${kb} KB，${Object.keys(blocks).length} 个内容块）`);
