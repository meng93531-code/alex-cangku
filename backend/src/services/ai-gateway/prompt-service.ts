/**
 * 提示词解析服务（热切换 + 灰度）
 *
 * 解决问题：以前后台改了提示词，生成时根本没读取，等于假的热切换。
 *
 * 规则：
 * 1. 每个节点有一个生效版本（active_prompts 指向，其次 status=active）。
 * 2. 同节点下未归档且 trafficWeight>0 的其他版本是灰度候选。
 * 3. 每次请求按权重抽签：命中候选走候选，否则走生效版本。
 * 4. 版本表缓存 15 秒；后台修改/激活时主动失效，做到"改完即生效"。
 */
import { and, eq, sql } from 'drizzle-orm';
import type { DB } from '../../db/index.js';
import { promptTemplates, activePrompts } from '../../db/schema.js';

type PromptTemplate = typeof promptTemplates.$inferSelect;

export interface ResolvedPrompt {
  promptId: string;
  version: number;
  name: string;
  nodeType: string;
  systemPrompt: string;
  userTemplate: string | null;
  trafficWeight: number;
  source: 'active' | 'canary' | 'fallback';
}

interface Snapshot {
  rows: PromptTemplate[];
  activeId?: string;
  expiresAt: number;
}

const CACHE_TTL_MS = 15_000;

export class PromptService {
  private cache = new Map<string, Snapshot>();

  constructor(private db: DB) {}

  /** 后台改动后调用，立即让缓存失效 */
  invalidate(tenantId?: string, nodeType?: string) {
    if (!tenantId) {
      this.cache.clear();
      return;
    }
    for (const key of [...this.cache.keys()]) {
      if (key.startsWith(`${tenantId}:`) && (!nodeType || key === `${tenantId}:${nodeType}`)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * 解析某节点本次应使用的提示词。
   * roll 传入 0-100 的固定值可用于测试灰度；不传则随机。
   */
  async resolve(tenantId: string, nodeType: string, roll?: number): Promise<ResolvedPrompt | null> {
    const key = `${tenantId}:${nodeType}`;
    let snap = this.cache.get(key);

    if (!snap || snap.expiresAt <= Date.now()) {
      const rows = await this.db
        .select()
        .from(promptTemplates)
        .where(and(eq(promptTemplates.tenantId, tenantId), eq(promptTemplates.nodeType, nodeType)));

      const link = await this.db
        .select()
        .from(activePrompts)
        .where(and(eq(activePrompts.tenantId, tenantId), eq(activePrompts.nodeType, nodeType)))
        .limit(1);

      snap = { rows, activeId: link[0]?.promptId, expiresAt: Date.now() + CACHE_TTL_MS };
      this.cache.set(key, snap);
    }

    if (snap.rows.length === 0) return null;

    const active =
      snap.rows.find((r) => r.id === snap!.activeId) ??
      snap.rows.find((r) => r.status === 'active') ??
      snap.rows.slice().sort((a, b) => b.version - a.version)[0];

    const canaries = snap.rows.filter(
      (r) => r.id !== active.id && r.status !== 'archived' && r.trafficWeight > 0,
    );

    // 抽签：总权重不超过 100，剩余流量归生效版本
    if (canaries.length > 0) {
      const total = Math.min(
        canaries.reduce((sum, c) => sum + Math.max(0, c.trafficWeight), 0),
        100,
      );
      const point = (roll ?? Math.random() * 100) % 100;
      if (point < total) {
        let cursor = 0;
        for (const c of canaries) {
          cursor += Math.max(0, c.trafficWeight);
          if (point < cursor) return toResolved(c, 'canary');
        }
      }
    }

    return toResolved(active, active.status === 'active' ? 'active' : 'fallback');
  }

  /** 模板变量替换：{{prompt}} / {{ratio}} ... */
  render(template: string | null, vars: Record<string, unknown>): string {
    if (!template) return String(vars.prompt ?? '');
    const rendered = template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, name: string) => {
      const value = vars[name];
      return value === undefined || value === null ? '' : String(value);
    });
    // 模板里一个变量都没命中时，至少把用户原文带上
    return rendered.trim() || String(vars.prompt ?? '');
  }

  /** 记录一次命中，用于 AB 对比 */
  recordUsage(promptId: string, ok: boolean) {
    this.db
      .update(promptTemplates)
      .set({
        callCount: sql`call_count + 1`,
        successCount: sql`success_count + ${ok ? 1 : 0}`,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(promptTemplates.id, promptId))
      .catch(() => {});
  }
}

function toResolved(row: PromptTemplate, source: ResolvedPrompt['source']): ResolvedPrompt {
  return {
    promptId: row.id,
    version: row.version,
    name: row.name,
    nodeType: row.nodeType,
    systemPrompt: row.systemPrompt,
    userTemplate: row.userTemplate,
    trafficWeight: row.trafficWeight,
    source,
  };
}
