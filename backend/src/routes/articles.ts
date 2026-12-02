/**
 * 文章公开接口（资讯 / 案例）
 *
 * 只返回已发布内容；正文 HTML 在写入时已过滤。
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { articleService, siteTenantId } from '../services/article-service.js';

export async function registerArticleRoutes(app: FastifyInstance) {
  app.get('/api/articles', async (request) => {
    const q = z
      .object({
        type: z.enum(['news', 'case']).default('news'),
        limit: z.coerce.number().min(1).max(50).default(20),
        offset: z.coerce.number().min(0).default(0),
      })
      .parse(request.query ?? {});

    const tenantId = await siteTenantId();
    const { items, total } = await articleService.list(tenantId, {
      type: q.type,
      status: 'published',
      limit: q.limit,
      offset: q.offset,
    });

    return {
      items: items.map((a) => ({
        id: a.id,
        type: a.type,
        title: a.title,
        slug: a.slug,
        summary: a.summary,
        coverUrl: a.coverUrl,
        tags: a.tags,
        client: a.client,
        industry: a.industry,
        metrics: a.metrics,
        authorName: a.authorName,
        viewCount: a.viewCount,
        publishedAt: a.publishedAt,
      })),
      total,
    };
  });

  app.get('/api/articles/:slug', async (request) => {
    const { slug } = z.object({ slug: z.string().min(1).max(120) }).parse(request.params);
    const tenantId = await siteTenantId();
    const row = await articleService.getBySlug(tenantId, slug, { countView: true });
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      slug: row.slug,
      summary: row.summary,
      coverUrl: row.coverUrl,
      contentHtml: row.contentHtml,
      tags: row.tags,
      client: row.client,
      industry: row.industry,
      metrics: row.metrics,
      authorName: row.authorName,
      viewCount: row.viewCount,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
    };
  });
}
