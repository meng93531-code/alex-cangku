/**
 * 管理员后台 API
 *
 * 全部需要登录 + role >= admin，且严格按 tenantId 隔离。
 *
 * 模块：
 *  - 总览   GET  /api/admin/overview
 *  - 线路   GET/POST/PATCH/DELETE /api/admin/lines
 *  - 线路   POST /api/admin/lines/:id/reset   手动复位熔断
 *  - 线路   POST /api/admin/lines/:id/test    连通性测试
 *  - 提示词 GET/POST/PATCH /api/admin/prompts
 *  - 提示词 POST /api/admin/prompts/:id/activate  热切换生效版本
 *  - 线索   GET/PATCH /api/admin/leads
 *  - 日志   GET  /api/admin/logs
 *  - 事件   GET  /api/admin/events
 *  - 告警   GET/PATCH /api/admin/alerts
 *  - 设置   GET/PATCH /api/admin/settings
 */
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { db } from '../../db/index.js';
import {
  aiLines,
  activePrompts,
  promptTemplates,
  leads,
  aiCallLogs,
  lineEvents,
  alerts,
  generations,
  users,
  systemConfig,
  tenants,
  auditLogs,
  backups as backupsTable,
} from '../../db/schema.js';
import { eq, and, desc, sql, gte } from 'drizzle-orm';
import { Errors } from '../../utils/errors.js';
import { encrypt, decrypt, maskSecret } from '../../utils/crypto.js';
import { audit } from '../../utils/audit.js';
import { VENDORS, getVendor as getVendorMeta, buildEndpoint } from '../../services/ai-gateway/vendors.js';
import { FAST_SWITCH_POLICY } from '../../services/ai-gateway/circuit-breaker.js';
import { backupService } from '../../services/backup-service.js';
import { contentService } from '../../services/content-service.js';
import { getMailSettings, mailService, invalidateMailCache } from '../../services/mail-service.js';
import { config } from '../../config/index.js';

const IdParam = z.object({ id: z.string().min(1) });

/** 平台管理员：可以跨租户看客户、放量 */
function isPlatformAdmin(email?: string) {
  const list = (process.env.PLATFORM_ADMIN_EMAILS ?? 'admin@yingnuoke.com')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return !!email && list.includes(email.toLowerCase());
}

/** 安全取文件大小，取不到按 0 处理 */
function safeFileSize(file: string): number {
  try {
    return fs.statSync(file).size;
  } catch {
    return 0;
  }
}

/**
 * 递归统计目录大小
 *
 * 必须容错：线上沙箱里可能有只读挂载、失效软链或正在被写入的文件，
 * 任意一层 readdir 抛错都会让整个「概览」接口 500（见 2026-12-02 线上故障）。
 * 统计体积只是展示信息，永远不该拖垮接口。
 */
function dirSize(dir: string, depth = 0): number {
  if (depth > 6) return 0;
  let total = 0;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    try {
      // 软链不跟随，避免环形链接导致无限递归
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) total += dirSize(full, depth + 1);
      else total += fs.statSync(full).size;
    } catch {
      /* 文件可能已被清理或无权限，跳过 */
    }
  }
  return total;
}

/** 问厂商要模型清单：只认 OpenAI 兼容的 /v1/models */
async function probeModels(input: {
  provider: string;
  baseUrl: string;
  port: number | null;
  apiKey: string;
  capability: string;
  current?: string;
}): Promise<{ ok: boolean; models: string[]; current?: string; hint?: string }> {
  const vendor = getVendorMeta(input.provider);
  if (vendor.protocol !== 'openai') {
    return { ok: false, models: [], hint: '该厂商没有标准的模型列表接口，请按控制台里的模型名手动填写' };
  }

  const type =
    input.capability === 'image'
      ? 'image'
      : input.capability === 'audio'
        ? 'audio'
        : input.capability === 'video'
          ? 'video'
          : 'text';
  const endpoint = `${buildEndpoint(input.baseUrl, input.port, '/v1/models')}?type=${type}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${input.apiKey}` },
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = await resp.text();

    if (!resp.ok) {
      return { ok: false, models: [], hint: `厂商返回 HTTP ${resp.status}：${text.slice(0, 200)}` };
    }

    const data = JSON.parse(text) as {
      data?: { id?: string }[];
      models?: { id?: string; name?: string }[];
    };
    const models = [...(data.data ?? []).map((m) => m.id), ...(data.models ?? []).map((m) => m.id ?? m.name)]
      .filter((m): m is string => typeof m === 'string' && m.length > 0)
      .sort();

    return {
      ok: true,
      models,
      current: input.current,
      hint: models.length === 0 ? '厂商未返回模型列表，请手动填写' : `共 ${models.length} 个可用模型`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, models: [], hint: msg.includes('abort') ? '拉取超时（8 秒）' : `拉取失败：${msg}` };
  }
}

export async function registerAdminRoutes(app: FastifyInstance) {
  const guard = { preHandler: [app.requireAuth, app.requireRole('admin')] };

  // ==================== 供应商目录 ====================
  app.get('/vendors', guard, async () => ({
    items: VENDORS.map((v) => ({
      id: v.id,
      label: v.label,
      protocol: v.protocol,
      defaultBaseUrl: v.defaultBaseUrl,
      defaultPort: v.defaultPort,
      defaultApiPath: v.defaultApiPath,
      capabilities: v.capabilities,
      models: v.models,
      consoleUrl: v.consoleUrl ?? null,
      note: v.note ?? null,
    })),
  }));

  // ==================== 总览 ====================
  app.get('/overview', guard, async (request, reply) => {
    // 概览聚合了 7 张表 + 运行时状态 + 目录统计，任何一段出错都会整页 500。
    // 用 stage 标出出错位置，线上排障时能一眼定位（只对已登录管理员可见）。
    let stage = 'queries';
    try {
    const tenantId = request.auth!.tenantId;
    const since24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();

    const [lineRows, leadRows, logRows, alertRows, genRows, tenantRows, backupRows] = await Promise.all([
      db.select().from(aiLines).where(eq(aiLines.tenantId, tenantId)),
      db.select().from(leads).where(eq(leads.tenantId, tenantId)),
      db
        .select()
        .from(aiCallLogs)
        .where(and(eq(aiCallLogs.tenantId, tenantId), gte(aiCallLogs.createdAt, since24h))),
      db
        .select()
        .from(alerts)
        .where(eq(alerts.tenantId, tenantId))
        .orderBy(desc(alerts.createdAt))
        .limit(10),
      db
        .select()
        .from(generations)
        .where(and(eq(generations.tenantId, tenantId), gte(generations.createdAt, since24h))),
      db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1),
      db.select().from(backupsTable).limit(50),
    ]);

    const tenantRow = tenantRows[0];

    stage = 'runtime';
    const runtime = app.aiGateway.runtimeState(lineRows);
    const runtimeMap = new Map(runtime.map((r) => [r.lineId, r]));
    stage = 'metrics';

    const totalCalls = logRows.length;
    const successCalls = logRows.filter((l) => l.isSuccess).length;
    const avgMs =
      totalCalls > 0
        ? Math.round(logRows.reduce((acc, l) => acc + (l.responseTimeMs ?? 0), 0) / totalCalls)
        : 0;

    stage = 'storage';
    const storageStats = {
      dbBytes: safeFileSize(`${config.storageDir}/inlook.db`),
      storageBytes: dirSize(path.resolve(config.storageDir)),
      backupCount: backupRows.length,
      lastBackupAt: backupRows[0]?.createdAt ?? null,
    };

    stage = 'build';
    return {
      tenant: { id: tenantId },
      service: {
        status: 'running',
        uptimeSeconds: Math.round(process.uptime()),
        version: '0.1.0',
      },
      metrics: {
        calls24h: totalCalls,
        successRate24h: totalCalls > 0 ? Math.round((successCalls / totalCalls) * 1000) / 10 : null,
        avgLatencyMs24h: avgMs,
        generations24h: genRows.length,
        leadsTotal: leadRows.length,
        leadsNew: leadRows.filter((l) => l.status === 'new').length,
        failed24h: totalCalls - successCalls,
        quotaLimit: tenantRow?.quotaLimit ?? 0,
        quotaUsed: tenantRow?.quotaUsed ?? 0,
      },
      storage: storageStats,
      policy: app.aiGateway.circuitBreaker.getPolicy(),
      lines: lineRows.map((l) => ({
        id: l.id,
        name: l.name,
        provider: l.provider,
        model: l.model,
        capability: l.capability,
        isPrimary: l.isPrimary,
        status: l.status,
        healthScore: l.healthScore,
        consecutiveFailures: l.consecutiveFailures,
        lastSuccessAt: l.lastSuccessAt,
        lastErrorAt: l.lastErrorAt,
        circuit: runtimeMap.get(l.id)?.circuit ?? 'closed',
        msUntilRetry: runtimeMap.get(l.id)?.msUntilRetry ?? 0,
      })),
      recentAlerts: alertRows,
      recentLeads: leadRows
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .slice(0, 5),
    };
    } catch (err) {
      request.log.error({ err, stage }, 'overview 聚合失败');
      return reply.status(500).send({
        error: 'OVERVIEW_FAILED',
        stage,
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // ==================== 线路 ====================
  app.get('/lines', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const rows = await db
      .select()
      .from(aiLines)
      .where(eq(aiLines.tenantId, tenantId))
      .orderBy(desc(aiLines.isPrimary), desc(aiLines.healthScore));

    const runtime = app.aiGateway.runtimeState(rows);
    const runtimeMap = new Map(runtime.map((r) => [r.lineId, r]));

    return {
      items: rows.map((l) => ({
        ...l,
        apiKeyEnc: undefined,
        apiKeyMasked: safeMask(l.apiKeyEnc),
        circuit: runtimeMap.get(l.id)?.circuit ?? 'closed',
        msUntilRetry: runtimeMap.get(l.id)?.msUntilRetry ?? 0,
      })),
    };
  });

  app.post('/lines', guard, async (request, reply) => {
    const body = z
      .object({
        name: z.string().min(1).max(128),
        provider: z.string().min(1).max(64),
        baseUrl: z.string().min(1),
        port: z.number().int().min(1).max(65535).nullable().optional(),
        apiPath: z.string().max(512).optional(),
        protocol: z.enum(['openai', 'anthropic', 'gemini', 'custom']).optional(),
        extraHeaders: z.record(z.string()).nullable().optional(),
        model: z.string().min(1).max(128),
        apiKey: z.string().min(1),
        capability: z.enum(['image', 'text', 'video', 'audio']).default('image'),
        isPrimary: z.boolean().default(false),
      })
      .parse(request.body);

    const tenantId = request.auth!.tenantId;
    const id = randomUUID();
    const vendor = getVendorMeta(body.provider);

    await db.insert(aiLines).values({
      id,
      tenantId,
      name: body.name,
      provider: body.provider,
      baseUrl: body.baseUrl,
      port: body.port ?? vendor.defaultPort,
      apiPath: body.apiPath ?? vendor.defaultApiPath,
      protocol: body.protocol ?? vendor.protocol,
      extraHeaders: body.extraHeaders ?? null,
      apiKeyEnc: encrypt(body.apiKey),
      model: body.model,
      capability: body.capability,
      isPrimary: body.isPrimary,
      status: 'active',
      healthScore: 100,
    });

    return reply.status(201).send({ id });
  });

  app.patch('/lines/:id', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const body = z
      .object({
        name: z.string().min(1).max(128).optional(),
        baseUrl: z.string().min(1).optional(),
        port: z.number().int().min(1).max(65535).nullable().optional(),
        apiPath: z.string().max(512).optional(),
        protocol: z.enum(['openai', 'anthropic', 'gemini', 'custom']).optional(),
        extraHeaders: z.record(z.string()).nullable().optional(),
        model: z.string().min(1).max(128).optional(),
        apiKey: z.string().min(1).optional(),
        capability: z.enum(['image', 'text', 'video', 'audio']).optional(),
        isPrimary: z.boolean().optional(),
        status: z.enum(['active', 'standby', 'dead']).optional(),
      })
      .parse(request.body);

    const tenantId = request.auth!.tenantId;
    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    for (const key of ['name', 'baseUrl', 'port', 'apiPath', 'protocol', 'extraHeaders', 'model', 'capability', 'isPrimary', 'status'] as const) {
      if (body[key] !== undefined) patch[key] = body[key];
    }
    if (body.apiKey !== undefined) patch.apiKeyEnc = encrypt(body.apiKey);

    const result = await db
      .update(aiLines)
      .set(patch)
      .where(and(eq(aiLines.id, id), eq(aiLines.tenantId, tenantId)));

    if (result.changes === 0) throw Errors.NOT_FOUND('线路不存在');
    audit(db, request, { action: 'line.update', targetType: 'line', targetId: id });
    return { ok: true };
  });

  app.delete('/lines/:id', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const tenantId = request.auth!.tenantId;
    const result = await db
      .delete(aiLines)
      .where(and(eq(aiLines.id, id), eq(aiLines.tenantId, tenantId)));
    if (result.changes === 0) throw Errors.NOT_FOUND('线路不存在');
    app.aiGateway.dropLine(id);
    audit(db, request, { action: 'line.delete', targetType: 'line', targetId: id });
    return { ok: true };
  });

  app.post('/lines/:id/reset', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const tenantId = request.auth!.tenantId;

    const rows = await db
      .select()
      .from(aiLines)
      .where(and(eq(aiLines.id, id), eq(aiLines.tenantId, tenantId)))
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('线路不存在');

    app.aiGateway.resetLine(id);
    await db
      .update(aiLines)
      .set({ status: 'active', consecutiveFailures: 0, healthScore: 100, updatedAt: new Date().toISOString() })
      .where(and(eq(aiLines.id, id), eq(aiLines.tenantId, tenantId)));

    await db.insert(lineEvents).values({
      id: randomUUID(),
      tenantId,
      aiLineId: id,
      eventType: 'manual_reset',
      message: `管理员手动复位线路 ${rows[0].name}`,
    });

    audit(db, request, { action: 'line.reset', targetType: 'line', targetId: id });
    return { ok: true };
  });

  /**
   * 线路连通性测试
   *
   * mode=config（默认）：只校验配置完整性 + 地址可达性，不发真实请求、不消耗额度
   * mode=live：发一次最小的真实请求，验证 Key 是否有效（会消耗极少量额度）
   */
  app.post('/lines/:id/test', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const tenantId = request.auth!.tenantId;
    const body = z
      .object({ mode: z.enum(['config', 'live']).default('config') })
      .parse(request.body ?? {});

    const rows = await db
      .select()
      .from(aiLines)
      .where(and(eq(aiLines.id, id), eq(aiLines.tenantId, tenantId)))
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('线路不存在');
    const line = rows[0];

    const started = Date.now();
    const steps: { step: string; ok: boolean; detail: string }[] = [];

    // 1. 配置完整性
    const missing: string[] = [];
    if (!line.baseUrl?.trim()) missing.push('接入地址');
    if (!line.model?.trim()) missing.push('模型');
    if (!line.apiKeyEnc?.trim()) missing.push('API Key');
    steps.push({
      step: '配置完整性',
      ok: missing.length === 0,
      detail: missing.length === 0 ? '必填项齐全' : `缺少：${missing.join('、')}`,
    });
    if (missing.length > 0) {
      return { ok: false, mode: body.mode, ms: Date.now() - started, steps };
    }

    // 2. 密钥可解密（占位 Key 会在这里暴露）
    let apiKey = '';
    try {
      apiKey = decrypt(line.apiKeyEnc);
      const isPlaceholder = /REPLACE_WITH|YOUR_|^none$/i.test(apiKey);
      steps.push({
        step: '密钥有效性',
        ok: !isPlaceholder,
        detail: isPlaceholder
          ? '当前为占位 Key，需替换为真实密钥才能调用'
          : `已加密存储（末四位 ${apiKey.slice(-4)}）`,
      });
      if (isPlaceholder && body.mode === 'live') {
        return {
          ok: false,
          mode: body.mode,
          ms: Date.now() - started,
          steps,
          hint: '请先在编辑线路中填入真实 API Key',
        };
      }
    } catch {
      steps.push({ step: '密钥有效性', ok: false, detail: '密钥解密失败，可能是 ENCRYPTION_KEY 变更过' });
      return { ok: false, mode: body.mode, ms: Date.now() - started, steps };
    }

    // 3. 请求地址拼装
    const vendor = getVendorMeta(line.provider);
    const apiPath = line.apiPath || vendor.defaultApiPath;
    const endpoint = buildEndpoint(line.baseUrl, line.port, apiPath);
    steps.push({ step: '请求地址', ok: Boolean(endpoint), detail: endpoint });

    // 3.5 路径与能力是否匹配（把"文本线路却填了出图路径"这类配置错误提前暴露）
    const looksImagePath = /images?\/(generations|edits|synthesis)|image_generation/i.test(endpoint);
    const looksTextPath = /\/(chat\/completions|messages|responses)$/i.test(endpoint.split('?')[0]);
    const pathMismatch =
      (line.capability !== 'image' && looksImagePath) || (line.capability === 'image' && looksTextPath);
    if (pathMismatch) {
      steps.push({
        step: '路径匹配',
        ok: false,
        detail:
          line.capability === 'image'
            ? '能力是「图像」，但接口路径像文本对话接口，请改成出图路径'
            : `能力是「${line.capability}」，但接口路径像出图接口，请改成对应的文本/音频路径`,
      });
    } else {
      steps.push({ step: '路径匹配', ok: true, detail: '与当前能力类型一致' });
    }

    // 4. 可达性探测（HEAD/GET，不发业务请求）
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      // 用不带凭据的轻量请求判断域名/端口是否通
      const probe = await fetch(endpoint, {
        method: 'GET',
        signal: controller.signal,
      }).catch((e) => {
        throw e;
      });
      clearTimeout(timer);
      steps.push({
        step: '网络可达',
        ok: probe.status < 500,
        detail: `HTTP ${probe.status}（地址可达，鉴权由 Key 决定；出图/对话接口只收 POST，GET 探测返回 404 属正常）`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTimeout = msg.includes('abort');
      steps.push({
        step: '网络可达',
        ok: false,
        detail: isTimeout
          ? '连接超时：检查地址、端口或网络代理'
          : `连接失败：${msg}（检查地址与端口是否正确）`,
      });
      if (body.mode === 'config') {
        return { ok: false, mode: body.mode, ms: Date.now() - started, steps };
      }
    }

    // 5. live 模式：走网关发真实请求
    if (body.mode === 'live') {
      try {
        const result = await app.aiGateway.generate({
          tenantId,
          userId: request.auth!.userId,
          capability: line.capability,
          prompt: 'ping',
          preferredLineId: id,
          strictLine: true,
          mock: false,
        });
        steps.push({
          step: '真实调用',
          ok: true,
          detail: `成功，耗时 ${result.durationMs}ms，线路 ${result.lineName}`,
        });
        return { ok: true, mode: body.mode, ms: Date.now() - started, steps };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        steps.push({ step: '真实调用', ok: false, detail: msg.slice(0, 400) });
        return { ok: false, mode: body.mode, ms: Date.now() - started, steps };
      }
    }

    const allOk = steps.every((s) => s.ok);
    return { ok: allOk, mode: body.mode, ms: Date.now() - started, steps };
  });

  /**
   * 拉取该线路真实可用的模型清单（直接问厂商，避免手写模型名拼错）
   * 只读操作，不消耗额度。
   */
  app.get('/lines/:id/models', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const tenantId = request.auth!.tenantId;

    const rows = await db
      .select()
      .from(aiLines)
      .where(and(eq(aiLines.id, id), eq(aiLines.tenantId, tenantId)))
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('线路不存在');
    const line = rows[0];

    let apiKey = '';
    try {
      apiKey = decrypt(line.apiKeyEnc);
    } catch {
      throw Errors.INTERNAL('密钥解密失败，可能是 ENCRYPTION_KEY 变更过');
    }

    return probeModels({
      provider: line.provider,
      baseUrl: line.baseUrl,
      port: line.port,
      apiKey,
      capability: line.capability,
      current: line.model,
    });
  });

  /**
   * 表单里还没保存时也能拉模型：直接拿表单填的地址 + Key 去问厂商
   * 传 lineId 时用已存的 Key（编辑场景，输入框留空）
   */
  app.post('/models/probe', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const body = z
      .object({
        lineId: z.string().optional(),
        provider: z.string().min(1),
        baseUrl: z.string().default(''),
        port: z.number().int().min(1).max(65535).nullable().optional(),
        apiKey: z.string().optional(),
        capability: z.string().default('text'),
        current: z.string().optional(),
      })
      .parse(request.body ?? {});

    let { baseUrl, port, apiKey, capability } = body;
    if (body.lineId) {
      const rows = await db
        .select()
        .from(aiLines)
        .where(and(eq(aiLines.id, body.lineId), eq(aiLines.tenantId, tenantId)))
        .limit(1);
      if (rows.length === 0) throw Errors.NOT_FOUND('线路不存在');
      const line = rows[0];
      baseUrl = baseUrl || line.baseUrl;
      port = port ?? line.port;
      capability = body.capability || line.capability;
      if (!apiKey) {
        try {
          apiKey = decrypt(line.apiKeyEnc);
        } catch {
          throw Errors.INTERNAL('密钥解密失败，可能是 ENCRYPTION_KEY 变更过');
        }
      }
    }
    if (!apiKey) throw Errors.VALIDATION_ERROR([{ path: ['apiKey'], message: '需要 API Key 才能拉取' }]);

    return probeModels({ provider: body.provider, baseUrl, port: port ?? null, apiKey, capability, current: body.current });
  });

  // ==================== 提示词 ====================
  app.get('/prompts', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const rows = await db
      .select()
      .from(promptTemplates)
      .where(eq(promptTemplates.tenantId, tenantId))
      .orderBy(desc(promptTemplates.updatedAt));

    const actives = await db
      .select()
      .from(activePrompts)
      .where(eq(activePrompts.tenantId, tenantId));

    const activeMap = new Map(actives.map((a) => [a.nodeType, a.promptId]));

    return {
      items: rows.map((p) => ({
        ...p,
        isActive: activeMap.get(p.nodeType) === p.id,
      })),
    };
  });

  app.post('/prompts', guard, async (request, reply) => {
    const body = z
      .object({
        name: z.string().min(1).max(255),
        nodeType: z.string().min(1).max(64),
        systemPrompt: z.string().min(1),
        userTemplate: z.string().optional(),
        trafficWeight: z.number().min(0).max(100).default(100),
      })
      .parse(request.body);

    const tenantId = request.auth!.tenantId;
    const id = randomUUID();

    // 同节点已有版本 → 版本号 +1
    const siblings = await db
      .select()
      .from(promptTemplates)
      .where(
        and(eq(promptTemplates.tenantId, tenantId), eq(promptTemplates.nodeType, body.nodeType)),
      );
    const nextVersion = siblings.reduce((max, s) => Math.max(max, s.version), 0) + 1;
    const parent = siblings.find((s) => s.status === 'active');

    await db.insert(promptTemplates).values({
      id,
      tenantId,
      name: body.name,
      nodeType: body.nodeType,
      systemPrompt: body.systemPrompt,
      userTemplate: body.userTemplate ?? null,
      status: 'draft',
      version: nextVersion,
      parentVersionId: parent?.id ?? null,
      trafficWeight: body.trafficWeight,
      createdBy: request.auth!.userId,
    });

    return reply.status(201).send({ id, version: nextVersion });
  });

  app.patch('/prompts/:id', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const body = z
      .object({
        name: z.string().min(1).max(255).optional(),
        systemPrompt: z.string().min(1).optional(),
        userTemplate: z.string().nullable().optional(),
        trafficWeight: z.number().min(0).max(100).optional(),
      })
      .parse(request.body);

    const tenantId = request.auth!.tenantId;
    const result = await db
      .update(promptTemplates)
      .set({ ...body, updatedAt: new Date().toISOString() })
      .where(and(eq(promptTemplates.id, id), eq(promptTemplates.tenantId, tenantId)));

    if (result.changes === 0) throw Errors.NOT_FOUND('提示词不存在');
    // 立即失效缓存，下一次生成就用新内容
    app.aiGateway.promptService.invalidate(tenantId);
    audit(db, request, { action: 'prompt.update', targetType: 'prompt', targetId: id });
    return { ok: true };
  });

  /** 热切换：把某版本设为该节点生效版本（无需重启） */
  app.post('/prompts/:id/activate', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const tenantId = request.auth!.tenantId;

    const rows = await db
      .select()
      .from(promptTemplates)
      .where(and(eq(promptTemplates.id, id), eq(promptTemplates.tenantId, tenantId)))
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('提示词不存在');
    const target = rows[0];

    // 归档同节点的其他版本
    await db
      .update(promptTemplates)
      .set({ status: 'archived', updatedAt: new Date().toISOString() })
      .where(
        and(eq(promptTemplates.tenantId, tenantId), eq(promptTemplates.nodeType, target.nodeType)),
      );
    await db
      .update(promptTemplates)
      .set({ status: 'active', updatedAt: new Date().toISOString() })
      .where(and(eq(promptTemplates.id, id), eq(promptTemplates.tenantId, tenantId)));

    const existing = await db
      .select()
      .from(activePrompts)
      .where(
        and(eq(activePrompts.tenantId, tenantId), eq(activePrompts.nodeType, target.nodeType)),
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(activePrompts)
        .set({ promptId: id })
        .where(eq(activePrompts.id, existing[0].id));
    } else {
      await db.insert(activePrompts).values({
        id: randomUUID(),
        tenantId,
        nodeType: target.nodeType,
        promptId: id,
      });
    }

    app.aiGateway.promptService.invalidate(tenantId, target.nodeType);
    audit(db, request, {
      action: 'prompt.activate',
      targetType: 'prompt',
      targetId: id,
      detail: { nodeType: target.nodeType, version: target.version },
    });
    return { ok: true, nodeType: target.nodeType, version: target.version };
  });

  // ==================== 线索 ====================
  app.get('/leads', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const query = z
      .object({ status: z.string().optional(), limit: z.coerce.number().min(1).max(200).default(100) })
      .parse(request.query);

    const rows = await db
      .select()
      .from(leads)
      .where(eq(leads.tenantId, tenantId))
      .orderBy(desc(leads.createdAt))
      .limit(query.limit);

    const filtered = query.status ? rows.filter((r) => r.status === query.status) : rows;
    return { items: filtered };
  });

  app.patch('/leads/:id', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const body = z
      .object({
        status: z.enum(['new', 'contacted', 'converted', 'lost']).optional(),
        note: z.string().max(2000).optional(),
        assignedTo: z.string().optional(),
      })
      .parse(request.body);

    const tenantId = request.auth!.tenantId;
    const result = await db
      .update(leads)
      .set({ ...body, updatedAt: new Date().toISOString() })
      .where(and(eq(leads.id, id), eq(leads.tenantId, tenantId)));

    if (result.changes === 0) throw Errors.NOT_FOUND('线索不存在');
    return { ok: true };
  });

  // ==================== 日志 / 事件 ====================
  app.get('/logs', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const query = z
      .object({ limit: z.coerce.number().min(1).max(200).default(50) })
      .parse(request.query);

    const rows = await db
      .select()
      .from(aiCallLogs)
      .where(eq(aiCallLogs.tenantId, tenantId))
      .orderBy(desc(aiCallLogs.createdAt))
      .limit(query.limit);

    return { items: rows };
  });

  app.get('/events', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const query = z
      .object({ limit: z.coerce.number().min(1).max(200).default(50) })
      .parse(request.query);

    const rows = await db
      .select()
      .from(lineEvents)
      .where(eq(lineEvents.tenantId, tenantId))
      .orderBy(desc(lineEvents.createdAt))
      .limit(query.limit);

    return { items: rows };
  });

  // ==================== 告警 ====================
  app.get('/alerts', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const rows = await db
      .select()
      .from(alerts)
      .where(eq(alerts.tenantId, tenantId))
      .orderBy(desc(alerts.createdAt))
      .limit(100);
    return { items: rows, unread: rows.filter((r) => !r.isRead).length };
  });

  app.patch('/alerts/:id/read', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const tenantId = request.auth!.tenantId;
    await db
      .update(alerts)
      .set({ isRead: true })
      .where(and(eq(alerts.id, id), eq(alerts.tenantId, tenantId)));
    return { ok: true };
  });

  // ==================== 设置 ====================
  app.get('/settings', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const [configRows, memberRows] = await Promise.all([
      db.select().from(systemConfig),
      db.select().from(users).where(eq(users.tenantId, tenantId)),
    ]);
    return {
      // 密钥类配置不回传（邮件密码等），单独走 /settings/mail 看脱敏结果
      system: configRows.filter((r) => !r.key.endsWith('_enc')),
      members: memberRows.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
      })),
    };
  });

  // ==================== 邮件服务（注册验证码）====================
  app.get('/settings/mail', guard, async () => {
    const settings = await getMailSettings();
    return {
      configured: Boolean(settings),
      host: settings?.host ?? '',
      port: settings?.port ?? 587,
      user: settings?.user ?? '',
      from: settings?.from ?? '',
      secure: settings?.secure ?? false,
      // 密码永远不回传，只能覆盖
      hasPassword: Boolean(settings?.pass),
      source: settings ? (process.env.SMTP_HOST ? 'env' : 'db') : 'none',
    };
  });

  app.post('/settings/mail', guard, async (request) => {
    const body = z
      .object({
        host: z.string().trim().min(1).max(255),
        port: z.coerce.number().int().min(1).max(65535).default(587),
        user: z.string().trim().min(1).max(255),
        /** 留空表示沿用已保存的密码 */
        pass: z.string().max(255).optional(),
        from: z.string().trim().max(255).optional(),
        secure: z.boolean().optional().default(false),
      })
      .parse(request.body);

    const upsert = async (key: string, value: unknown, description: string) => {
      const existing = await db.select().from(systemConfig).where(eq(systemConfig.key, key)).limit(1);
      if (existing.length > 0) {
        await db
          .update(systemConfig)
          .set({ value: value as never, description, updatedAt: new Date().toISOString() })
          .where(eq(systemConfig.key, key));
      } else {
        await db.insert(systemConfig).values({ id: randomUUID(), key, value: value as never, description });
      }
    };

    await upsert('mail.smtp_host', body.host, 'SMTP 主机');
    await upsert('mail.smtp_port', String(body.port), 'SMTP 端口');
    await upsert('mail.smtp_user', body.user, 'SMTP 账号');
    await upsert('mail.smtp_from', body.from || body.user, '发件人显示地址');
    await upsert('mail.smtp_secure', body.secure ? 'true' : 'false', 'SMTP 是否 TLS 直连');
    if (body.pass) {
      await upsert('mail.smtp_pass_enc', encrypt(body.pass), 'SMTP 密码/授权码（加密存储）');
    }

    invalidateMailCache();
    const saved = await getMailSettings();
    audit(db, request, {
      action: 'settings.mail.update',
      targetType: 'settings',
      detail: { host: body.host, user: body.user },
    });
    return { ok: true, configured: Boolean(saved) };
  });

  app.post('/settings/mail/test', guard, async (request) => {
    const body = z.object({ to: z.string().email().max(255) }).parse(request.body);
    await mailService.send(
      body.to,
      '【英诺克】邮件服务测试',
      '<p>这是一封测试邮件。收到它说明后台 SMTP 配置正确，注册验证码可以正常发送。</p>',
    );
    return { ok: true };
  });

  app.patch('/settings', guard, async (request) => {
    const body = z
      .object({
        key: z.string().min(1).max(128),
        value: z.unknown(),
        description: z.string().optional(),
      })
      .parse(request.body);

    const existing = await db
      .select()
      .from(systemConfig)
      .where(eq(systemConfig.key, body.key))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(systemConfig)
        .set({ value: body.value as never, description: body.description, updatedAt: new Date().toISOString() })
        .where(eq(systemConfig.key, body.key));
    } else {
      await db.insert(systemConfig).values({
        id: randomUUID(),
        key: body.key,
        value: body.value as never,
        description: body.description,
      });
    }

    return { ok: true };
  });

  // ==================== 熔断策略（可热改） ====================
  app.get('/policy', guard, async () => ({
    policy: app.aiGateway.circuitBreaker.getPolicy(),
    defaults: FAST_SWITCH_POLICY,
  }));

  app.patch('/policy', guard, async (request) => {
    const body = z
      .object({
        failureThreshold: z.number().int().min(1).max(20).optional(),
        retryTimes: z.number().int().min(0).max(5).optional(),
        retryDelayMs: z.number().int().min(0).max(60_000).optional(),
        recoveryIntervalMs: z.number().int().min(5_000).max(3_600_000).optional(),
        deadThresholdMs: z.number().int().min(60_000).max(86_400_000).optional(),
        deadProbeIntervalMs: z.number().int().min(60_000).max(86_400_000).optional(),
        maxBackoffMs: z.number().int().min(60_000).max(3_600_000).optional(),
      })
      .parse(request.body);

    const existing = await db
      .select()
      .from(systemConfig)
      .where(eq(systemConfig.key, 'circuit.policy'))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(systemConfig)
        .set({ value: body as never, updatedAt: new Date().toISOString() })
        .where(eq(systemConfig.key, 'circuit.policy'));
    } else {
      await db.insert(systemConfig).values({
        id: randomUUID(),
        key: 'circuit.policy',
        value: body as never,
        description: '熔断与回试策略',
      });
    }

    // 立即生效，无需重启
    app.aiGateway.applyPolicy(body);
    audit(db, request, { action: 'policy.update', detail: body });
    return { ok: true, policy: app.aiGateway.circuitBreaker.getPolicy() };
  });

  // ==================== 告警测试 ====================
  app.post('/test-alert', guard, async (request) => {
    const { notifier } = await import('../../services/notification/index.js');
    await notifier.sendAlert({
      tenantId: request.auth!.tenantId,
      level: 'info',
      title: '🔔 告警通道测试',
      message: '如果你收到这条消息，说明邮件 / 飞书 / 钉钉告警通道工作正常。',
    });
    audit(db, request, { action: 'alert.test' });
    return { ok: true, message: '测试告警已发送（未配置的通道会自动跳过）' };
  });

  // ==================== 备份 ====================
  app.get('/backups', guard, async () => {
    const items = await backupService.list(50);
    return { items };
  });

  app.post('/backups', guard, async (request) => {
    const result = await backupService.run();
    audit(db, request, { action: 'backup.create', targetType: 'backup', targetId: result.id });
    return result;
  });

  app.get('/backups/:id/download', guard, async (request, reply) => {
    const { id } = IdParam.parse(request.params);
    const rows = await db.select().from(backupsTable).where(eq(backupsTable.id, id)).limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('备份不存在');
    const file = backupService.resolveFile(rows[0].filename);
    if (!fs.existsSync(file)) throw Errors.NOT_FOUND('备份文件已被清理');
    reply.header('Content-Disposition', `attachment; filename="${path.basename(rows[0].filename)}"`);
    reply.type('application/octet-stream');
    return reply.send(fs.createReadStream(file));
  });

  app.post('/backups/:id/restore', guard, async (request) => {
    const { id } = IdParam.parse(request.params);
    const rows = await db.select().from(backupsTable).where(eq(backupsTable.id, id)).limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('备份不存在');
    await backupService.prepareRestore(rows[0].filename);
    audit(db, request, { action: 'backup.restore', targetType: 'backup', targetId: id });
    return { ok: true, message: '已准备恢复，请重启后端服务后生效（重启前会自动再备份一次当前数据）' };
  });

  // ==================== 站内内容（官网热切换） ====================
  app.get('/content', guard, async () => ({ blocks: await contentService.getAllMerged() }));

  app.put('/content/:key', guard, async (request) => {
    const { key } = z.object({ key: z.string().min(1).max(128) }).parse(request.params);
    const body = z.object({ value: z.unknown() }).parse(request.body);
    await contentService.set(key, body.value, request.auth!.userId);
    audit(db, request, { action: 'content.update', targetType: 'content', targetId: key });
    return { ok: true };
  });

  // ==================== 审计日志 ====================
  app.get('/audit', guard, async (request) => {
    const tenantId = request.auth!.tenantId;
    const query = z
      .object({ limit: z.coerce.number().min(1).max(200).default(100) })
      .parse(request.query);
    const rows = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.tenantId, tenantId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(query.limit);
    return { items: rows };
  });

  // ==================== 客户租户（平台管理员） ====================
  app.get('/tenants', guard, async (request) => {
    if (!isPlatformAdmin(request.auth?.email)) {
      throw Errors.FORBIDDEN('仅平台管理员可查看客户列表');
    }
    const rows = await db.select().from(tenants).orderBy(desc(tenants.createdAt));
    return {
      items: rows.map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        status: t.status,
        plan: t.plan,
        quotaLimit: t.quotaLimit,
        quotaUsed: t.quotaUsed,
        note: t.note,
        createdAt: t.createdAt,
      })),
    };
  });

  app.patch('/tenants/:id', guard, async (request) => {
    if (!isPlatformAdmin(request.auth?.email)) {
      throw Errors.FORBIDDEN('仅平台管理员可调整客户额度');
    }
    const { id } = IdParam.parse(request.params);
    const body = z
      .object({
        quotaLimit: z.number().int().min(-1).max(1_000_000).optional(),
        status: z.enum(['active', 'suspended', 'trial']).optional(),
        plan: z.string().max(32).optional(),
        note: z.string().max(2000).optional(),
      })
      .parse(request.body);

    const result = await db
      .update(tenants)
      .set({ ...body, updatedAt: new Date().toISOString() })
      .where(eq(tenants.id, id));
    if (result.changes === 0) throw Errors.NOT_FOUND('客户不存在');

    audit(db, request, { action: 'tenant.update', targetType: 'tenant', targetId: id, detail: body });
    return { ok: true };
  });
}

/** 把加密的 Key 安全解密后脱敏展示；解密失败时返回占位 */
function safeMask(enc: string): string {
  try {
    return maskSecret(decrypt(enc));
  } catch {
    return '****（无法解密）';
  }
}
