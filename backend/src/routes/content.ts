/**
 * 站内内容公开接口
 *
 * GET /api/content  官网启动时拉取，用于文案热切换。
 * 加 60 秒缓存；后台写入后版本号变化，立即重取。
 */
import type { FastifyInstance } from 'fastify';
import { contentService } from '../services/content-service.js';

let cache: { value: Record<string, unknown>; expiresAt: number; version: number } | null = null;

export async function registerContentRoutes(app: FastifyInstance) {
  app.get('/api/content', async (request) => {
    // 默认只回「后台改过的部分」，前端用自带默认值兜底；?full=1 时返回完整内容
    const full = (request.query as { full?: string } | undefined)?.full === '1';
    if (!full && cache && cache.expiresAt > Date.now() && cache.version === contentService.version) {
      return { blocks: cache.value, cached: true };
    }
    const blocks = full ? await contentService.getAll() : await contentService.getOverrides();
    cache = {
      value: blocks,
      expiresAt: Date.now() + 60_000,
      version: contentService.version,
    };
    return { blocks, cached: false };
  });

  /** 手动让缓存失效（一般不需要，后台写入会自动失效） */
  app.post('/api/content/invalidate', async () => {
    cache = null;
    return { ok: true };
  });
}
