/**
 * 前端配置接口
 *
 * 工作台在启动时调用 GET /api/config，根据返回结果决定是否允许生成。
 * 契约（来自工作台构建产物）：
 *   { configured: boolean, model: string | null, missing: string[] }
 */
import type { FastifyInstance } from 'fastify';
import { db } from '../db/index.js';
import { aiLines, tenants } from '../db/schema.js';
import { eq, and, sql } from 'drizzle-orm';

export async function registerConfigRoutes(app: FastifyInstance) {
  app.get('/api/config', async () => {
    try {
      const [tenant] = await db
        .select()
        .from(tenants)
        .where(eq(tenants.status, 'active'))
        .limit(1);

      if (!tenant) {
        return {
          configured: false,
          model: null,
          missing: ['租户数据（请先执行 pnpm run seed）'],
        };
      }

      // 只有 status=active 的线路才算可用（standby 是还没填 Key 的模板）
      const lines = await db
        .select()
        .from(aiLines)
        .where(and(eq(aiLines.tenantId, tenant.id), eq(aiLines.status, 'active')))
        .orderBy(sql`${aiLines.isPrimary} DESC, ${aiLines.healthScore} DESC`);

      if (lines.length === 0) {
        return {
          configured: false,
          model: null,
          missing: ['已启用的 AI 线路（管理员后台 → 线路管理，填写 API Key 并激活）'],
        };
      }

      return {
        configured: true,
        model: lines[0]!.model,
        missing: [],
      };
    } catch {
      // 数据库不可用时不阻塞前端渲染，只提示未配置
      return {
        configured: false,
        model: null,
        missing: ['数据库连接'],
      };
    }
  });
}
