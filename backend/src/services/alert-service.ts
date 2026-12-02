/**
 * 告警服务（去重 + 恢复通知）
 *
 * 之前的实现每次失败都插一条告警并发一次通知，线路抖动时会刷屏。
 * 现在：
 * 1. 所有告警仍落库（可追溯）
 * 2. 同一 eventKey 在抑制窗口内（默认 5 分钟）只外发一次
 * 3. 恢复事件单独一条（level=recovery），让运营方知道"已恢复"
 */
import { randomUUID } from 'node:crypto';
import { and, desc, eq, gte } from 'drizzle-orm';
import type { DB } from '../db/index.js';
import { alerts, systemConfig } from '../db/schema.js';
import { notifier } from './notification/index.js';

export type AlertLevel = 'info' | 'warning' | 'critical' | 'recovery';

export interface RaiseInput {
  tenantId?: string;
  level: AlertLevel;
  title: string;
  detail: string;
  /** 去重键，例如 line:<id>:open / all_lines_down */
  eventKey?: string;
  source?: string;
}

const DEFAULT_SUPPRESSION_MS = 5 * 60_000;

export class AlertService {
  private suppressionCache: { value: number; expiresAt: number } | null = null;

  constructor(private db: DB) {}

  async raise(input: RaiseInput): Promise<{ id: string; sent: boolean; suppressed: boolean }> {
    const id = randomUUID();
    const eventKey = input.eventKey ?? null;
    const suppressionMs = await this.suppressionMs();

    let suppressed = false;
    if (eventKey) {
      const since = new Date(Date.now() - suppressionMs).toISOString();
      const recent = await this.db
        .select({ id: alerts.id })
        .from(alerts)
        .where(and(eq(alerts.eventKey, eventKey), gte(alerts.createdAt, since)))
        .orderBy(desc(alerts.createdAt))
        .limit(1);
      suppressed = recent.length > 0;
    }

    await this.db.insert(alerts).values({
      id,
      tenantId: input.tenantId ?? null,
      level: input.level,
      title: input.title,
      detail: input.detail,
      source: input.source ?? 'system',
      eventKey,
      isRead: false,
    });

    if (suppressed) {
      return { id, sent: false, suppressed: true };
    }

    let sent = false;
    try {
      await notifier.sendAlert({
        tenantId: input.tenantId,
        level: input.level === 'recovery' ? 'info' : input.level,
        title: input.title,
        message: input.detail,
      });
      sent = true;
    } catch {
      /* 通知失败不影响主流程，后台仍能看到这条告警 */
    }

    await this.db
      .update(alerts)
      .set({ notifiedVia: sent ? 'feishu/dingtalk/email' : 'failed' })
      .where(eq(alerts.id, id));

    return { id, sent, suppressed: false };
  }

  /** 线路恢复通知（不走抑制，恢复必须让人知道） */
  async recovered(input: { tenantId?: string; lineName: string; eventKey: string; detail?: string }) {
    return this.raise({
      tenantId: input.tenantId,
      level: 'recovery',
      title: `✅ 线路已恢复：${input.lineName}`,
      detail: input.detail ?? `线路 ${input.lineName} 回试成功，已恢复接流。`,
      eventKey: input.eventKey,
      source: 'ai_gateway',
    });
  }

  private async suppressionMs(): Promise<number> {
    if (this.suppressionCache && this.suppressionCache.expiresAt > Date.now()) {
      return this.suppressionCache.value;
    }
    let value = DEFAULT_SUPPRESSION_MS;
    try {
      const rows = await this.db
        .select()
        .from(systemConfig)
        .where(eq(systemConfig.key, 'alert.suppression_ms'))
        .limit(1);
      const raw = rows[0]?.value as unknown;
      if (typeof raw === 'number' && raw >= 0) value = raw;
    } catch {
      /* 用默认值 */
    }
    this.suppressionCache = { value, expiresAt: Date.now() + 30_000 };
    return value;
  }

  invalidateSuppressionCache() {
    this.suppressionCache = null;
  }
}
