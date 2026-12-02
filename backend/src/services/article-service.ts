/**
 * 文章服务（资讯 / 客户案例）
 *
 * 一篇稿子的生命周期：草稿 → 发布 → 下线。
 * 正文是富文本，写入前统一过滤；摘要留空时自动从正文取前 120 字。
 */
import { randomUUID } from 'node:crypto';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.js';
import { articles, tenants } from '../db/schema.js';
import { Errors } from '../utils/errors.js';
import { sanitizeHtml, htmlToText } from '../utils/sanitize-html.js';

export type ArticleRow = typeof articles.$inferSelect;
export type ArticleType = 'news' | 'case';

/** 官网内容归属的租户：优先 plan=internal 的自用租户 */
export async function siteTenantId(): Promise<string> {
  const internal = await db.select().from(tenants).where(eq(tenants.plan, 'internal')).limit(1);
  if (internal.length > 0) return internal[0].id;
  const first = await db.select().from(tenants).orderBy(tenants.createdAt).limit(1);
  if (first.length === 0) throw Errors.INTERNAL('还没有租户，请先执行 npm run seed');
  return first[0].id;
}

/** 标题 → URL 片段；纯中文标题退化成带时间戳的短码，保证可读且唯一 */
export function makeSlug(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
  // 纯中文标题抽不出有意义的英文，用日期 + 随机码，避免全是 "ai" 这种短 slug
  if (ascii.length >= 4) return ascii;
  const d = new Date();
  const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `post-${day}-${randomUUID().slice(0, 4)}`;
}

async function uniqueSlug(tenantId: string, desired: string, excludeId?: string): Promise<string> {
  let candidate = desired;
  for (let i = 2; i < 100; i += 1) {
    const rows = await db
      .select({ id: articles.id })
      .from(articles)
      .where(
        excludeId
          ? and(eq(articles.tenantId, tenantId), eq(articles.slug, candidate), ne(articles.id, excludeId))
          : and(eq(articles.tenantId, tenantId), eq(articles.slug, candidate)),
      )
      .limit(1);
    if (rows.length === 0) return candidate;
    candidate = `${desired}-${i}`;
  }
  return `${desired}-${randomUUID().slice(0, 6)}`;
}

export interface ArticleInput {
  type?: ArticleType;
  title?: string;
  slug?: string;
  summary?: string;
  coverUrl?: string | null;
  contentHtml?: string;
  tags?: string[];
  status?: 'draft' | 'published';
  client?: string | null;
  industry?: string | null;
  metrics?: { value: string; label: string }[] | null;
  authorName?: string | null;
  sortOrder?: number;
  publishedAt?: string | null;
}

export const articleService = {
  async list(
    tenantId: string,
    opts: { type?: ArticleType; status?: string; limit?: number; offset?: number } = {},
  ) {
    const conds = [eq(articles.tenantId, tenantId)];
    if (opts.type) conds.push(eq(articles.type, opts.type));
    if (opts.status) conds.push(eq(articles.status, opts.status));

    const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
    const offset = Math.max(opts.offset ?? 0, 0);

    const items = await db
      .select()
      .from(articles)
      .where(and(...conds))
      .orderBy(desc(articles.sortOrder), desc(articles.publishedAt), desc(articles.createdAt))
      .limit(limit)
      .offset(offset);

    const total = (await db.select({ id: articles.id }).from(articles).where(and(...conds))).length;
    return { items, total };
  },

  async create(tenantId: string, input: ArticleInput, userId?: string) {
    if (!input.title?.trim()) throw Errors.VALIDATION_ERROR([{ message: '标题不能为空' }]);

    const contentHtml = sanitizeHtml(input.contentHtml ?? '');
    const summary = (input.summary?.trim() || htmlToText(contentHtml).slice(0, 120)).trim();
    const slug = await uniqueSlug(tenantId, input.slug?.trim() || makeSlug(input.title));
    const published = input.status === 'published';

    const row = {
      id: randomUUID(),
      tenantId,
      type: input.type ?? 'news',
      title: input.title.trim(),
      slug,
      summary,
      coverUrl: input.coverUrl ?? null,
      contentHtml,
      tags: input.tags ?? [],
      status: input.status ?? 'draft',
      client: input.client ?? null,
      industry: input.industry ?? null,
      metrics: input.metrics ?? null,
      authorName: input.authorName ?? null,
      sortOrder: input.sortOrder ?? 0,
      publishedAt: published ? (input.publishedAt ?? new Date().toISOString()) : (input.publishedAt ?? null),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.insert(articles).values(row);
    void userId;
    return row;
  },

  async update(tenantId: string, id: string, input: ArticleInput) {
    const rows = await db
      .select()
      .from(articles)
      .where(and(eq(articles.id, id), eq(articles.tenantId, tenantId)))
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('文章不存在');
    const current = rows[0];

    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };

    if (input.title !== undefined) {
      if (!input.title.trim()) throw Errors.VALIDATION_ERROR([{ message: '标题不能为空' }]);
      patch.title = input.title.trim();
    }
    if (input.slug !== undefined && input.slug.trim() && input.slug.trim() !== current.slug) {
      patch.slug = await uniqueSlug(tenantId, input.slug.trim(), id);
    }
    if (input.contentHtml !== undefined) patch.contentHtml = sanitizeHtml(input.contentHtml);
    if (input.summary !== undefined) patch.summary = input.summary.trim();
    if (input.coverUrl !== undefined) patch.coverUrl = input.coverUrl;
    if (input.tags !== undefined) patch.tags = input.tags;
    if (input.type !== undefined) patch.type = input.type;
    if (input.client !== undefined) patch.client = input.client;
    if (input.industry !== undefined) patch.industry = input.industry;
    if (input.metrics !== undefined) patch.metrics = input.metrics;
    if (input.authorName !== undefined) patch.authorName = input.authorName;
    if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;

    if (input.status !== undefined) {
      patch.status = input.status;
      if (input.status === 'published' && !current.publishedAt) {
        patch.publishedAt = input.publishedAt ?? new Date().toISOString();
      }
      if (input.status === 'draft') patch.publishedAt = null;
    } else if (input.publishedAt !== undefined) {
      patch.publishedAt = input.publishedAt;
    }

    // 摘要没填就按正文重算，避免详情页顶部空一块
    if (input.summary === undefined && input.contentHtml !== undefined && !current.summary) {
      patch.summary = htmlToText(String(patch.contentHtml ?? current.contentHtml)).slice(0, 120);
    }

    await db.update(articles).set(patch).where(eq(articles.id, id));
    return { ok: true as const };
  },

  async remove(tenantId: string, id: string) {
    const res = await db
      .delete(articles)
      .where(and(eq(articles.id, id), eq(articles.tenantId, tenantId)));
    if (res.changes === 0) throw Errors.NOT_FOUND('文章不存在');
    return { ok: true as const };
  },

  async getBySlug(tenantId: string, slug: string, opts: { includeDraft?: boolean; countView?: boolean } = {}) {
    const conds = [eq(articles.tenantId, tenantId), eq(articles.slug, slug)];
    if (!opts.includeDraft) conds.push(eq(articles.status, 'published'));
    const rows = await db
      .select()
      .from(articles)
      .where(and(...conds))
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('文章不存在或尚未发布');

    if (opts.countView) {
      await db
        .update(articles)
        .set({ viewCount: rows[0].viewCount + 1 })
        .where(eq(articles.id, rows[0].id));
    }
    return rows[0];
  },
};
