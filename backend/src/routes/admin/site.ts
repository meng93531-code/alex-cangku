/**
 * 后台：网站内容 / 素材库 / 文章
 *
 * 这三块是「运营自己就能改」的部分，和 AI 线路那套基础设施分开维护。
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { articles } from '../../db/schema.js';
import { assetService } from '../../services/asset-service.js';
import { articleService, siteTenantId, type ArticleType } from '../../services/article-service.js';
import { contentService } from '../../services/content-service.js';
import { Errors } from '../../utils/errors.js';
import { audit } from '../../utils/audit.js';

const ArticleBody = z.object({
  type: z.enum(['news', 'case']).optional(),
  title: z.string().min(1).max(200).optional(),
  slug: z.string().max(80).optional(),
  summary: z.string().max(500).optional(),
  coverUrl: z.string().max(500).nullable().optional(),
  contentHtml: z.string().max(200_000).optional(),
  tags: z.array(z.string().max(30)).max(20).optional(),
  status: z.enum(['draft', 'published']).optional(),
  client: z.string().max(100).nullable().optional(),
  industry: z.string().max(100).nullable().optional(),
  metrics: z.array(z.object({ value: z.string(), label: z.string() })).max(8).nullable().optional(),
  authorName: z.string().max(60).nullable().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  publishedAt: z.string().nullable().optional(),
});

export async function registerSiteAdminRoutes(app: FastifyInstance) {
  const guard = { preHandler: [app.requireAuth, app.requireRole('admin')] };

  // ==================== 素材库 ====================

  app.post('/assets', guard, async (request) => {
    if (!request.isMultipart()) {
      throw Errors.VALIDATION_ERROR([{ message: '请使用 multipart/form-data 上传，字段名 image' }]);
    }
    const tenantId = request.auth!.tenantId;
    const saved: Awaited<ReturnType<typeof assetService.save>>[] = [];

    try {
      for await (const part of request.files()) {
        if (!part.mimetype.startsWith('image/')) {
          part.file.resume(); // 丢掉非图片流，避免请求挂住
          continue;
        }
        const buffer = await part.toBuffer();
        if (buffer.length === 0) continue;
        saved.push(
          await assetService.save(tenantId, buffer, part.filename || 'image', part.mimetype, request.auth!.userId),
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/reach file size limit|File too large/i.test(msg)) {
        throw Errors.VALIDATION_ERROR([{ message: '图片超过大小上限，请压缩后再传' }]);
      }
      throw err;
    }

    if (saved.length === 0) throw Errors.VALIDATION_ERROR([{ message: '没有收到有效图片' }]);
    await audit(db, request, {
      action: 'asset.upload',
      targetType: 'asset',
      targetId: saved[0].id,
      detail: { count: saved.length },
    });
    return { items: saved };
  });

  app.get('/assets', guard, async (request) => {
    const q = z
      .object({
        keyword: z.string().max(100).optional(),
        limit: z.coerce.number().min(1).max(200).default(60),
        offset: z.coerce.number().min(0).default(0),
      })
      .parse(request.query ?? {});
    return assetService.list(request.auth!.tenantId, q);
  });

  app.delete('/assets/:id', guard, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const res = await assetService.remove(request.auth!.tenantId, id);
    await audit(db, request, { action: 'asset.delete', targetType: 'asset', targetId: id });
    return res;
  });

  // ==================== 文章 ====================

  app.get('/articles', guard, async (request) => {
    const q = z
      .object({
        type: z.enum(['news', 'case']).optional(),
        status: z.enum(['draft', 'published']).optional(),
        limit: z.coerce.number().min(1).max(200).default(50),
        offset: z.coerce.number().min(0).default(0),
      })
      .parse(request.query ?? {});
    return articleService.list(request.auth!.tenantId, q);
  });

  app.get('/articles/:id', guard, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const rows = await db
      .select()
      .from(articles)
      .where(and(eq(articles.id, id), eq(articles.tenantId, request.auth!.tenantId)))
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('文章不存在');
    return rows[0];
  });

  app.post('/articles', guard, async (request) => {
    const body = ArticleBody.parse(request.body ?? {});
    const row = await articleService.create(request.auth!.tenantId, body, request.auth!.userId);
    await audit(db, request, {
      action: 'article.create',
      targetType: 'article',
      targetId: row.id,
      detail: { title: row.title, type: row.type },
    });
    return row;
  });

  app.patch('/articles/:id', guard, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = ArticleBody.parse(request.body ?? {});
    const res = await articleService.update(request.auth!.tenantId, id, body);
    await audit(db, request, { action: 'article.update', targetType: 'article', targetId: id });
    return res;
  });

  app.delete('/articles/:id', guard, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const res = await articleService.remove(request.auth!.tenantId, id);
    await audit(db, request, { action: 'article.delete', targetType: 'article', targetId: id });
    return res;
  });

  // ==================== 网站内容 ====================

  /** 完整内容（默认值 + 覆盖值），后台表单据此渲染 */
  app.get('/site-content', guard, async () => {
    const blocks = await contentService.getAllMerged();
    return { blocks, keys: Object.keys(blocks) };
  });

  app.put('/site-content/:key', guard, async (request) => {
    const { key } = z.object({ key: z.string().min(1).max(128) }).parse(request.params);
    const body = z.object({ value: z.unknown() }).parse(request.body ?? {});
    if (body.value === undefined) throw Errors.VALIDATION_ERROR([{ message: '缺少 value' }]);
    await contentService.set(key, body.value, request.auth!.userId);
    await audit(db, request, { action: 'content.update', targetType: 'content', targetId: key });
    return { ok: true as const };
  });

  app.post('/site-content/:key/reset', guard, async (request) => {
    const { key } = z.object({ key: z.string().min(1).max(128) }).parse(request.params);
    await contentService.reset(key);
    await audit(db, request, { action: 'content.reset', targetType: 'content', targetId: key });
    return { ok: true as const };
  });

  /**
   * 保存内容的「网关安全」版本
   *
   * 线上反代的 WAF 会拦截 URL 里带 site.config 字样的请求（连 GET 都拦），
   * 返回一张 WAF 拦截页 HTML，前端误把它当错误显示出来。
   * 改成把 key 放进请求体、路径不带具体块名，就能正常通过。
   * 旧路由保留，本地开发仍然可用。
   */
  app.put('/site-content-save', guard, async (request) => {
    const body = z.object({ key: z.string().min(1).max(128), value: z.unknown() }).parse(request.body ?? {});
    if (body.value === undefined) throw Errors.VALIDATION_ERROR([{ message: '缺少 value' }]);
    await contentService.set(body.key, body.value, request.auth!.userId);
    await audit(db, request, { action: 'content.update', targetType: 'content', targetId: body.key });
    return { ok: true as const };
  });

  app.post('/site-content-reset', guard, async (request) => {
    const body = z.object({ key: z.string().min(1).max(128) }).parse(request.body ?? {});
    await contentService.reset(body.key);
    await audit(db, request, { action: 'content.reset', targetType: 'content', targetId: body.key });
    return { ok: true as const };
  });

  /** 该文章归属的官网租户（公开接口用同一口径） */
  app.get('/site-tenant', guard, async () => ({ tenantId: await siteTenantId() }));
}

export type { ArticleType };
