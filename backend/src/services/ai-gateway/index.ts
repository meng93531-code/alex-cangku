/**
 * AI 网关
 *
 * 职责：
 * 1. 提示词热切换：每次请求实时解析当前生效版本（改完即生效）
 * 2. 灰度分流：同一节点的灰度版本按权重接流量
 * 3. 注入防护：规则快筛 + 结构化隔离（真正包进发给模型的提示词）
 * 4. 多线路容错：快切（失败 1 次换线）、30 秒回试、指数退避、dead 判定
 * 5. 熔断状态持久化，重启不丢
 * 6. 调用日志（带提示词版本归因）与告警去重
 */
import { randomUUID } from 'node:crypto';
import { eq, sql, and, inArray } from 'drizzle-orm';
import type { DB } from '../../db/index.js';
import * as schema from '../../db/schema.js';
import { Errors } from '../../utils/errors.js';
import { PromptGuard } from './prompt-guard.js';
import { PromptService } from './prompt-service.js';
import { resolveRatio, describeRatio, pixelSizeFor } from './platform-presets.js';
import { CircuitBreaker, FAST_SWITCH_POLICY, sleep, type CircuitMeta, type CircuitEvent } from './circuit-breaker.js';
import { createCircuitPersistence } from './circuit-persistence.js';
import { getProviderByProtocol, type Protocol, type Capability } from './providers/index.js';
import { getVendor, buildEndpoint } from './vendors.js';
import { decrypt } from '../../utils/crypto.js';
import { AlertService } from '../alert-service.js';

export interface GenerateParams {
  tenantId: string;
  userId?: string;
  generationId?: string;
  capability: string;
  prompt: string;
  vars?: Record<string, unknown>;
  referenceImagePath?: string;
  preferredLineId?: string;
  /** 只测/只走指定线路，失败不降级（后台「真实调用测试」用，避免测 A 实际跑的是 B） */
  strictLine?: boolean;
  mock?: boolean;
}

export interface GenerateResult {
  content: string;
  mimeType: string;
  lineId: string;
  lineName: string;
  model: string;
  durationMs: number;
  attempts: number;
  promptId?: string;
  promptVersion?: number;
  promptSource?: string;
  /** 本次使用的画幅（图像类节点才有） */
  ratio?: string;
}

interface AttemptLog {
  lineId: string;
  lineName: string;
  attempt: number;
  ok: boolean;
  error?: string;
  ms: number;
}

/** 业务能力 → 提示词节点（seed 里的 nodeType 就是业务能力名） */
export function capabilityToNode(capability: string): string {
  if (capability === 'image') return 'text-to-image';
  return capability;
}

function isImageCapability(capability: string): boolean {
  return ['text-to-image', 'cover-template', 'image'].includes(capability);
}

function callTypeOf(capability: string): string {
  if (isImageCapability(capability)) return 'image_generation';
  return 'other';
}

export class AIGateway {
  readonly circuitBreaker: CircuitBreaker;
  readonly promptService: PromptService;
  private promptGuard: PromptGuard;
  private alerts: AlertService;

  constructor(private db: DB) {
    this.promptGuard = new PromptGuard(db);
    this.alerts = new AlertService(db);
    this.promptService = new PromptService(db);
    this.circuitBreaker = new CircuitBreaker(createCircuitPersistence());

    // 熔断事件：落事件表 + 去重告警（恢复时发恢复通知）
    this.circuitBreaker.onEvent((key, meta, event) => {
      const lineId = key.replace(/^line:/, '');
      this.handleCircuitEvent(lineId, meta, event).catch(() => {});
    });
  }

  /** 启动时加载可配置策略（后台改完重启/热更新都生效） */
  async init() {
    try {
      const rows = await this.db
        .select()
        .from(schema.systemConfig)
        .where(inArray(schema.systemConfig.key, ['circuit.policy']));
      const raw = rows.find((r) => r.key === 'circuit.policy')?.value as Partial<typeof FAST_SWITCH_POLICY> | undefined;
      if (raw && typeof raw === 'object') {
        this.circuitBreaker.setPolicy(raw);
      }
    } catch {
      /* 用默认快切策略 */
    }
  }

  /** 热更新策略（后台保存后调用，无需重启） */
  applyPolicy(policy: Partial<typeof FAST_SWITCH_POLICY>) {
    this.circuitBreaker.setPolicy(policy);
  }

  async generate(params: GenerateParams): Promise<GenerateResult> {
    const { tenantId, userId, generationId, capability, prompt } = params;
    const nodeType = capabilityToNode(capability);

    // 1. 提示词安全审查
    const guard = await this.promptGuard.audit(tenantId, prompt);
    if (!guard.safe) {
      throw Errors.PROMPT_BLOCKED(guard.reason ?? '疑似注入');
    }
    const safePrompt = guard.sanitizedPrompt ?? prompt;

    // 2. 解析生效提示词（热切换 + 灰度），并做结构化隔离
    const resolved = await this.promptService.resolve(tenantId, nodeType).catch(() => null);
    // 画幅：用户指定优先，否则按投放平台自动选（text-to-image / cover-template 才需要）
    const ratio = isImageCapability(capability) ? resolveRatio(nodeType, params.vars ?? {}) : undefined;
    const vars = {
      prompt: safePrompt,
      capability,
      ...(params.vars ?? {}),
      ...(ratio ? { ratio, ratioSpec: describeRatio(ratio) } : {}),
    };
    const userText = resolved ? this.promptService.render(resolved.userTemplate, vars) : safePrompt;
    const finalPrompt = resolved?.systemPrompt
      ? PromptGuard.wrapFor(isImageCapability(capability) ? 'image' : 'text', resolved.systemPrompt, userText)
      : userText;

    // 3. 候选线路
    const lines = await this.getLines(tenantId, capability, params.preferredLineId, params.strictLine);
    if (lines.length === 0) {
      // 严格模式（后台单线路测试）：说清楚是这条线路本身不可用，而不是"全挂了"
      if (params.strictLine && params.preferredLineId) {
        throw Errors.ALL_LINES_DOWN(
          '该线路当前不可用（已停用、权重为 0，或能力类型与本次调用不匹配）',
        );
      }
      await this.alerts.raise({
        tenantId,
        level: 'critical',
        title: '没有可用的 AI 线路',
        detail: `能力「${capability}」下没有 status=active 且 weight>0 的线路，请到后台线路管理检查。`,
        eventKey: `no_line:${capability}`,
        source: 'ai_gateway',
      });
      throw Errors.ALL_LINES_DOWN();
    }

    const logs: AttemptLog[] = [];
    const policy = this.circuitBreaker.getPolicy();
    let lastLineId: string | undefined;

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];

      if (!this.circuitBreaker.canAttempt(`line:${line.id}`)) {
        logs.push({
          lineId: line.id,
          lineName: line.name,
          attempt: 0,
          ok: false,
          error: '熔断冷却中，跳过',
          ms: 0,
        });
        continue;
      }

      const maxAttempts = 1 + Math.max(0, policy.retryTimes);
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const started = Date.now();
        try {
          this.circuitBreaker.markAttempt(`line:${line.id}`);
          const content = await this.callLine(line, finalPrompt, params, pixelSizeFor(ratio));
          const duration = Date.now() - started;

          this.circuitBreaker.markSuccess(`line:${line.id}`);
          await this.updateLineHealth(line.id, true);
          await this.logCall({
            tenantId,
            userId,
            generationId,
            lineId: line.id,
            model: line.model,
            ok: true,
            ms: duration,
            attempt,
            capability,
            nodeType,
            promptId: resolved?.promptId,
            promptVersion: resolved?.version,
            fallbackFrom: lastLineId && lastLineId !== line.id ? lastLineId : undefined,
          });
          if (resolved) this.promptService.recordUsage(resolved.promptId, true);
          logs.push({ lineId: line.id, lineName: line.name, attempt, ok: true, ms: duration });

          if (lastLineId && lastLineId !== line.id) {
            await this.recordFailover(tenantId, lastLineId, line.id, `已切换至可用线路 ${line.name}`);
          }

          return {
            content,
            mimeType: isImageCapability(capability) ? 'image/*' : 'text/plain',
            lineId: line.id,
            lineName: line.name,
            model: line.model,
            durationMs: duration,
            attempts: attempt,
            promptId: resolved?.promptId,
            promptVersion: resolved?.version,
            promptSource: resolved?.source,
            ratio,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const duration = Date.now() - started;

          this.circuitBreaker.markFailure(`line:${line.id}`);
          await this.updateLineHealth(line.id, false);
          await this.logCall({
            tenantId,
            userId,
            generationId,
            lineId: line.id,
            model: line.model,
            ok: false,
            ms: duration,
            attempt,
            error: msg,
            capability,
            nodeType,
            promptId: resolved?.promptId,
            promptVersion: resolved?.version,
          });
          if (resolved) this.promptService.recordUsage(resolved.promptId, false);
          logs.push({ lineId: line.id, lineName: line.name, attempt, ok: false, error: msg, ms: duration });

          if (attempt < maxAttempts) {
            if (policy.retryDelayMs > 0) await sleep(policy.retryDelayMs);
            continue;
          }

          lastLineId = line.id;
          const next = lines[index + 1];
          await this.recordFailover(
            tenantId,
            line.id,
            next?.id,
            `${line.name} 失败已熔断${next ? `，切换至 ${next.name}` : '，且无备用线路'}`,
          );
        }
      }
    }

    const summary = logs
      .filter((l) => !l.ok)
      .map((l) => `${l.lineName}(第${l.attempt || '-'}次): ${l.error}`)
      .join(' | ');

    await this.alerts.raise({
      tenantId,
      level: 'critical',
      title: '所有 AI 线路均不可用',
      detail: summary.slice(0, 800) || '全部线路处于熔断或失败状态',
      eventKey: `all_lines_down:${capability}`,
      source: 'ai_gateway',
    });
    // 把真实失败原因带出去，否则后台只能看到「所有线路均不可用」，无从排查
    throw Errors.ALL_LINES_DOWN(summary.slice(0, 300) || undefined);
  }

  // ---------------- 内部 ----------------

  /** 业务能力 → 线路能力 */
  private mapCapability(capability: string): string {
    switch (capability) {
      case 'text-to-image':
      case 'cover-template':
        return 'image';
      case 'text-to-video':
      case 'video-editing':
        return 'video';
      case 'background-music':
      case 'auto-subtitle':
        return 'audio';
      case 'marketing-plan':
      case 'image':
        return capability === 'image' ? 'image' : 'text';
      default:
        return 'text';
    }
  }

  private async getLines(
    tenantId: string,
    capability: string,
    preferredLineId?: string,
    strict = false,
  ) {
    const target = this.mapCapability(capability);
    const rows = await this.db
      .select()
      .from(schema.aiLines)
      .where(
        and(
          eq(schema.aiLines.tenantId, tenantId),
          eq(schema.aiLines.capability, target),
          eq(schema.aiLines.status, 'active'),
        ),
      )
      .orderBy(sql`${schema.aiLines.isPrimary} DESC`, sql`${schema.aiLines.healthScore} DESC`);

    const usable = rows.filter((l) => l.weight > 0);
    if (usable.length === 0) return [];

    if (preferredLineId) {
      const preferred = usable.find((l) => l.id === preferredLineId);
      if (preferred) {
        // 严格模式：只测这一条，不拿别的线路的成功结果冒充它
        if (strict) return [preferred];
        return [preferred, ...usable.filter((l) => l.id !== preferred.id)];
      }
      // 指定了线路但它不可用（被停用 / 权重 0 / 能力不匹配），严格模式直接返回空
      if (strict) return [];
    }

    // 主线路之间按权重抽签，实现模型灰度；非主线路作为降级备胎排在后面
    const primaries = usable.filter((l) => l.isPrimary);
    const first = this.weightedPick(primaries.length > 0 ? primaries : usable);
    return [first, ...usable.filter((l) => l.id !== first.id)];
  }

  private weightedPick(rows: typeof schema.aiLines.$inferSelect[]) {
    const total = rows.reduce((sum, r) => sum + Math.max(1, r.weight), 0);
    let point = Math.random() * total;
    for (const row of rows) {
      point -= Math.max(1, row.weight);
      if (point <= 0) return row;
    }
    return rows[rows.length - 1];
  }

  private async callLine(
    line: typeof schema.aiLines.$inferSelect,
    prompt: string,
    params: GenerateParams,
    imageSize?: string,
  ): Promise<string> {
    if (params.mock) {
      await sleep(80 + Math.random() * 120);
      if (isImageCapability(params.capability)) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F6FE4"/><stop offset="1" stop-color="#0E8F6B"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#g)"/><text x="512" y="470" font-size="42" fill="#fff" text-anchor="middle" font-family="sans-serif">演示模式</text><text x="512" y="540" font-size="26" fill="#E8F1FF" text-anchor="middle" font-family="sans-serif">${line.name}</text></svg>`;
        return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
      }
      return `【演示模式 · ${line.name}】已按「${params.capability}」返回模拟结果。配置真实 API Key 后即可生成正式内容。`;
    }

    const apiKey = decrypt(line.apiKeyEnc);
    const vendor = getVendor(line.provider);
    const protocol = (line.protocol ?? vendor.protocol) as Protocol;
    const apiPath = line.apiPath || vendor.defaultApiPath;
    const endpoint = buildEndpoint(line.baseUrl, line.port, apiPath);

    const provider = getProviderByProtocol(protocol);
    // 出图慢：单条线路最多等 60 秒就换下一条，避免用户干等两分钟
    const isImage = String(params.capability).includes('image');
    const result = await provider.generate({
      endpoint,
      apiKey,
      model: line.model,
      prompt,
      capability: params.capability as Capability,
      protocol,
      extraHeaders: (line.extraHeaders as Record<string, string> | null) ?? null,
      referenceImagePath: params.referenceImagePath,
      size: imageSize,
      timeoutMs: isImage ? 60_000 : 90_000,
    });
    return result.content;
  }

  private async logCall(input: {
    tenantId: string;
    userId?: string;
    generationId?: string;
    lineId: string;
    model: string;
    ok: boolean;
    ms: number;
    attempt: number;
    error?: string;
    capability: string;
    nodeType: string;
    promptId?: string;
    promptVersion?: number;
    fallbackFrom?: string;
  }) {
    await this.db
      .insert(schema.aiCallLogs)
      .values({
        id: randomUUID(),
        tenantId: input.tenantId,
        aiLineId: input.lineId,
        generationId: input.generationId,
        userId: input.userId,
        promptId: input.promptId,
        promptVersion: input.promptVersion,
        nodeType: input.nodeType,
        callType: callTypeOf(input.capability),
        model: input.model,
        isSuccess: input.ok,
        fallbackFrom: input.fallbackFrom,
        errorMessage: input.error,
        responseTimeMs: input.ms,
        attemptIndex: input.attempt,
      })
      .catch(() => {});
  }

  private async updateLineHealth(lineId: string, ok: boolean) {
    const nowIso = new Date().toISOString();
    if (ok) {
      await this.db
        .update(schema.aiLines)
        .set({
          lastSuccessAt: nowIso,
          consecutiveFailures: 0,
          healthScore: sql`min(${schema.aiLines.healthScore} + 8, 100)`,
          status: 'active',
          updatedAt: nowIso,
        })
        .where(eq(schema.aiLines.id, lineId))
        .catch(() => {});
    } else {
      await this.db
        .update(schema.aiLines)
        .set({
          lastErrorAt: nowIso,
          consecutiveFailures: sql`${schema.aiLines.consecutiveFailures} + 1`,
          healthScore: sql`max(${schema.aiLines.healthScore} - 25, 0)`,
          updatedAt: nowIso,
        })
        .where(eq(schema.aiLines.id, lineId))
        .catch(() => {});
    }
  }

  private async handleCircuitEvent(lineId: string, meta: CircuitMeta, event: CircuitEvent) {
    const rows = await this.db
      .select({ tenantId: schema.aiLines.tenantId, name: schema.aiLines.name })
      .from(schema.aiLines)
      .where(eq(schema.aiLines.id, lineId))
      .limit(1);
    if (rows.length === 0) return;
    const { tenantId, name } = rows[0];

    await this.db
      .insert(schema.lineEvents)
      .values({
        id: randomUUID(),
        tenantId,
        aiLineId: lineId,
        eventType: event,
        message: `线路 ${name} 事件：${event}（状态 ${meta.state}）`,
      })
      .catch(() => {});

    const eventKey = `line:${lineId}:${event}`;
    if (event === 'circuit_open') {
      await this.alerts.raise({
        tenantId,
        level: 'warning',
        title: `线路熔断：${name}`,
        detail: `线路 ${name} 连续失败已熔断，${Math.round(this.circuitBreaker.getPolicy().recoveryIntervalMs / 1000)} 秒后自动回试；流量已切到备用线路。`,
        eventKey,
        source: 'ai_gateway',
      });
    } else if (event === 'dead') {
      await this.alerts.raise({
        tenantId,
        level: 'critical',
        title: `线路判定失效：${name}`,
        detail: `线路 ${name} 已持续熔断超过 ${Math.round(this.circuitBreaker.getPolicy().deadThresholdMs / 60000)} 分钟，请检查 API Key 是否过期、额度是否耗尽、地址是否变更。`,
        eventKey,
        source: 'ai_gateway',
      });
    } else if (event === 'recover') {
      await this.alerts.recovered({
        tenantId,
        lineName: name,
        eventKey: `line:${lineId}:recover`,
        detail: `线路 ${name} 回试成功，已恢复接流。`,
      });
    }
  }

  private async recordFailover(
    tenantId: string,
    fromLineId: string,
    toLineId: string | undefined,
    message: string,
  ) {
    await this.db
      .insert(schema.lineEvents)
      .values({
        id: randomUUID(),
        tenantId,
        aiLineId: toLineId ?? fromLineId,
        eventType: 'failover',
        fromLineId,
        toLineId,
        message,
      })
      .catch(() => {});
  }

  /** 后台：线路运行时状态 */
  runtimeState(lines: { id: string; name?: string }[]) {
    return lines.map((l) => ({
      lineId: l.id,
      circuit: this.circuitBreaker.getState(`line:${l.id}`),
      msUntilRetry: this.circuitBreaker.msUntilRetry(`line:${l.id}`),
      policy: this.circuitBreaker.getPolicy(),
    }));
  }

  /** 后台：手动复位熔断 */
  resetLine(lineId: string) {
    this.circuitBreaker.reset(`line:${lineId}`);
  }

  /** 后台：删除线路时清理状态 */
  dropLine(lineId: string) {
    this.circuitBreaker.drop(`line:${lineId}`);
  }
}
