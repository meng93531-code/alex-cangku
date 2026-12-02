/**
 * AI 创作接口
 *
 * 面向官网 7 项能力（文生图 / 文生视频 / 营销方案 / 剪辑 / BGM / 封面 / 字幕）
 * 统一入口，按 capability 路由到对应提示词节点。
 *
 * 设计要点：
 * 1. 全部需要登录（租户隔离），防止被公开滥用消耗额度
 * 2. 试用额度：新租户默认 20 次，管理员可在后台放量；-1 表示不限
 * 3. 生成记录落库，便于后台统计与审计
 * 4. 提示词先经 PromptGuard 审查，再进 AI 网关（热切换 + 灰度 + 快切降级）
 * 5. mock=true 不消耗额度，供本地演示与自检
 * 6. **默认异步**：公网网关 60 秒就掐断连接，而真实出图要 20–40 秒，
 *    碰上冷启动或切线路必然超时。所以提交后立刻返回 id（202），
 *    任务在进程内继续跑，前端轮询 /api/generations/:id 拿结果。
 *    后台自检等场景可以传 async:false 走同步返回。
 * 7. 模型返回的 base64 图片会落盘成素材（WebP），只把 URL 回给前端，
 *    避免几 MB 的 base64 在轮询里反复传输
 */
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { db } from '../db/index.js';
import { generations, aiLines } from '../db/schema.js';
import { and, eq, desc } from 'drizzle-orm';
import { Errors } from '../utils/errors.js';
import { assertQuota, consumeQuota, getQuota } from '../utils/quota.js';
import { assetService } from '../services/asset-service.js';

const CapabilityEnum = z.enum([
  'text-to-image',
  'text-to-video',
  'marketing-plan',
  'video-editing',
  'background-music',
  'cover-template',
  'auto-subtitle',
]);

const GenerateSchema = z.object({
  capability: CapabilityEnum,
  prompt: z.string().min(1, '请填写描述内容').max(4000),
  input: z.record(z.unknown()).optional().default({}),
  mock: z.boolean().optional().default(false),
  /** false = 同步等待结果（自检、脚本）；默认异步 */
  async: z.boolean().optional().default(true),
});

type GenerateBody = z.infer<typeof GenerateSchema>;
type Auth = { userId: string; tenantId: string; role: string; email: string };

type StoredResult = {
  content: string;
  mimeType: string;
  model: string;
  lineName: string;
  lineId: string;
  ratio?: string;
  promptVersion?: number;
  promptSource?: string;
  attempts: number;
};

/** 从文件头识别图片格式；识别不出返回 null */
function sniffImageMime(buffer: Buffer, contentType: string | null): string | null {
  const ct = (contentType ?? '').split(';')[0].trim().toLowerCase();
  if (ct.startsWith('image/')) return ct;

  if (buffer.length < 12) return null;
  const hex = buffer.subarray(0, 12).toString('hex');
  if (hex.startsWith('89504e47')) return 'image/png';
  if (hex.startsWith('ffd8ff')) return 'image/jpeg';
  if (hex.startsWith('52494646') && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (hex.startsWith('47494638')) return 'image/gif';
  return null;
}

/**
 * 把模型返回的图片转存到自己的存储
 *
 * 两种来源都要处理：
 * 1. data URI（base64 内联）
 * 2. 厂商给的临时 URL（硅基流动给的是 S3 预签名地址，24 小时就失效）
 *
 * 不转存的话，用户第二天再看这张图就是坏的。转存后统一走 /static/。
 */
async function persistImage(
  content: string,
  mimeType: string,
  tenantId: string,
  userId: string,
  generationId: string,
): Promise<{ content: string; mimeType: string }> {
  const isImage = mimeType.startsWith('image/') || mimeType === 'image/url';
  if (!isImage) return { content, mimeType };

  const filename = `ai-${generationId.slice(0, 8)}`;

  // 情况一：base64 内联
  if (content.startsWith('data:')) {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(content);
    if (!match) return { content, mimeType };
    try {
      const buffer = Buffer.from(match[2], 'base64');
      const ext = match[1].split('/')[1]?.replace('jpeg', 'jpg') ?? 'png';
      const saved = await assetService.save(tenantId, buffer, `${filename}.${ext}`, match[1], userId);
      return { content: saved.url, mimeType: 'image/url' };
    } catch {
      return { content, mimeType };
    }
  }

  // 情况二：厂商临时链接，下载后转存
  if (/^https?:\/\//i.test(content)) {
    try {
      const resp = await fetch(content, { signal: AbortSignal.timeout(30_000) });
      if (!resp.ok) return { content, mimeType };
      const buffer = Buffer.from(await resp.arrayBuffer());
      // 厂商常返回 application/octet-stream，靠文件头判断真实格式
      const mime = sniffImageMime(buffer, resp.headers.get('content-type'));
      if (!mime) return { content, mimeType };
      const ext = mime.split('/')[1]?.replace('jpeg', 'jpg') ?? 'png';
      const saved = await assetService.save(tenantId, buffer, `${filename}.${ext}`, mime, userId);
      return { content: saved.url, mimeType: 'image/url' };
    } catch {
      // 下载失败就先给原链接（至少 24 小时内能看）
      return { content, mimeType };
    }
  }

  return { content, mimeType };
}

/** 真正执行一次生成：跑网关、落库、记账 */
async function executeGeneration(
  app: FastifyInstance,
  generationId: string,
  auth: Auth,
  body: GenerateBody,
): Promise<{ content: string; mimeType: string; result: StoredResult; durationMs: number }> {
  const started = Date.now();
  try {
    const result = await app.aiGateway.generate({
      tenantId: auth.tenantId,
      userId: auth.userId,
      generationId,
      capability: body.capability,
      prompt: body.prompt,
      vars: body.input as Record<string, unknown>,
      mock: body.mock,
    });

    const persisted = await persistImage(
      result.content,
      result.mimeType,
      auth.tenantId,
      auth.userId,
      generationId,
    );

    const stored: StoredResult = {
      content: persisted.content,
      mimeType: persisted.mimeType,
      model: result.model,
      lineName: result.lineName,
      lineId: result.lineId,
      ratio: result.ratio,
      promptVersion: result.promptVersion,
      promptSource: result.promptSource,
      attempts: result.attempts,
    };

    const duration = Date.now() - started;
    await db
      .update(generations)
      .set({
        status: 'completed',
        resultJson: stored,
        aiLineId: result.lineId,
        durationMs: duration,
      })
      .where(and(eq(generations.id, generationId), eq(generations.tenantId, auth.tenantId)));

    // 记账（mock 不计）：访客扣个人额度，内部账号扣租户额度
    if (!body.mock) {
      await consumeQuota(auth).catch(() => {});
    }

    return { content: persisted.content, mimeType: persisted.mimeType, result: stored, durationMs: duration };
  } catch (err) {
    const duration = Date.now() - started;
    const message = err instanceof Error ? err.message : String(err);

    await db
      .update(generations)
      .set({ status: 'failed', errorMessage: message, durationMs: duration })
      .where(and(eq(generations.id, generationId), eq(generations.tenantId, auth.tenantId)))
      .catch(() => {});

    throw err;
  }
}

export async function registerGenerateRoutes(app: FastifyInstance) {
  /** 发起一次生成（默认异步，返回 202 + id） */
  app.post(
    '/api/generate',
    {
      preHandler: [app.requireAuth],
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const body = GenerateSchema.parse(request.body);
      const auth = request.auth! as Auth;

      // 额度检查（mock 不消耗额度，方便演示）
      if (!body.mock) {
        await assertQuota(auth);
      }

      const generationId = randomUUID();

      await db.insert(generations).values({
        id: generationId,
        tenantId: auth.tenantId,
        userId: auth.userId,
        capability: body.capability,
        inputJson: body.input,
        promptText: body.prompt,
        status: 'running',
      });

      if (!body.async) {
        const done = await executeGeneration(app, generationId, auth, body);
        return reply.send({
          id: generationId,
          status: 'completed',
          content: done.content,
          mimeType: done.mimeType,
          meta: {
            lineId: done.result.lineId,
            lineName: done.result.lineName,
            model: done.result.model,
            durationMs: done.durationMs,
            attempts: done.result.attempts,
            promptVersion: done.result.promptVersion,
            promptSource: done.result.promptSource,
            ratio: done.result.ratio,
            mock: body.mock,
          },
        });
      }

      // 异步：先回执，任务在进程内继续
      void executeGeneration(app, generationId, auth, body).catch((err) => {
        app.log.warn({ err, generationId }, '异步生成失败');
      });

      return reply.status(202).send({ id: generationId, status: 'running' });
    },
  );

  /** 查询单次生成结果（前端轮询用） */
  app.get('/api/generations/:id', { preHandler: [app.requireAuth] }, async (request) => {
    const auth = request.auth! as Auth;
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);

    const rows = await db
      .select()
      .from(generations)
      .where(
        auth.role === 'member'
          ? and(eq(generations.id, id), eq(generations.tenantId, auth.tenantId), eq(generations.userId, auth.userId))
          : and(eq(generations.id, id), eq(generations.tenantId, auth.tenantId)),
      )
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('生成记录不存在');

    const row = rows[0];
    const stored = row.resultJson as StoredResult | null;

    return {
      id: row.id,
      capability: row.capability,
      status: row.status,
      prompt: row.promptText,
      content: stored?.content ?? null,
      mimeType: stored?.mimeType ?? null,
      model: stored?.model ?? null,
      lineName: stored?.lineName ?? null,
      ratio: stored?.ratio ?? null,
      error: row.errorMessage ?? null,
      durationMs: row.durationMs,
      createdAt: row.createdAt,
    };
  });

  /** 平台自检：验证线路切换链路（不调用真实 provider） */
  app.post('/api/generate/selftest', { preHandler: [app.requireAuth] }, async (request) => {
    const auth = request.auth! as Auth;
    const lines = await db
      .select()
      .from(aiLines)
      .where(and(eq(aiLines.tenantId, auth.tenantId), eq(aiLines.capability, 'image')))
      .limit(10);

    if (lines.length === 0) {
      throw Errors.NOT_FOUND('尚未配置图像生成线路');
    }

    const result = await app.aiGateway.generate({
      tenantId: auth.tenantId,
      userId: auth.userId,
      capability: 'image',
      prompt: '连通性自检：生成一张纯色测试图',
      mock: true,
    });
    return {
      ok: true,
      usingLine: result.lineName,
      attempts: result.attempts,
      promptVersion: result.promptVersion,
    };
  });

  /** 生成历史（本租户，最近的在前） */
  app.get('/api/generations', { preHandler: [app.requireAuth] }, async (request) => {
    const auth = request.auth! as Auth;
    const query = z
      .object({
        capability: CapabilityEnum.optional(),
        limit: z.coerce.number().min(1).max(100).default(20),
      })
      .parse(request.query);

    // 访客只看自己的记录；内部账号按租户看全量
    const base = auth.role === 'member'
      ? and(eq(generations.tenantId, auth.tenantId), eq(generations.userId, auth.userId))
      : eq(generations.tenantId, auth.tenantId);

    const rows = await db
      .select()
      .from(generations)
      .where(
        query.capability
          ? and(base, eq(generations.capability, query.capability))
          : base,
      )
      .orderBy(desc(generations.createdAt))
      .limit(query.limit);

    return {
      items: rows.map((r) => ({
        id: r.id,
        capability: r.capability,
        status: r.status,
        prompt: r.promptText,
        result: r.resultJson,
        durationMs: r.durationMs,
        createdAt: r.createdAt,
      })),
    };
  });

  /** 当前账号额度与用量（访客按人，内部按租户） */
  app.get('/api/usage', { preHandler: [app.requireAuth] }, async (request) => {
    const auth = request.auth! as Auth;
    const quota = await getQuota(auth);
    return {
      scope: quota.scope,
      plan: quota.plan,
      limit: quota.limit,
      used: quota.used,
      remaining: quota.remaining,
    };
  });
}
