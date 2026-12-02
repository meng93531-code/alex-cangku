/**
 * 生成额度
 *
 * 两类主体：
 * - 访客账号（role=member，官网注册）：按人计，用 users.quota_limit / quota_used
 * - 内部账号（owner/admin）：按租户计，用 tenants.quota_limit / quota_used
 *
 * 约定 limit = -1 表示不限量。
 */
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { tenants, users } from '../db/schema.js';
import { Errors } from './errors.js';

export type QuotaSubject = { userId: string; tenantId: string; role: string };

export type QuotaView = {
  scope: 'user' | 'tenant';
  plan: string;
  limit: number;
  used: number;
  /** -1 表示不限量 */
  remaining: number;
};

function toView(scope: 'user' | 'tenant', plan: string, limit: number, used: number): QuotaView {
  return {
    scope,
    plan,
    limit,
    used,
    remaining: limit >= 0 ? Math.max(0, limit - used) : -1,
  };
}

export async function getQuota(subject: QuotaSubject): Promise<QuotaView> {
  if (subject.role === 'member') {
    const rows = await db
      .select({ limit: users.quotaLimit, used: users.quotaUsed })
      .from(users)
      .where(eq(users.id, subject.userId))
      .limit(1);
    const row = rows[0];
    if (row && row.limit >= 0) return toView('user', 'visitor', row.limit, row.used);
  }

  const rows = await db
    .select({ limit: tenants.quotaLimit, used: tenants.quotaUsed, plan: tenants.plan })
    .from(tenants)
    .where(eq(tenants.id, subject.tenantId))
    .limit(1);
  const row = rows[0];
  if (!row) throw Errors.INTERNAL('租户不存在，无法读取额度');
  return toView('tenant', row.plan, row.limit, row.used);
}

/** 额度是否已用完 */
export async function assertQuota(subject: QuotaSubject): Promise<QuotaView> {
  const quota = await getQuota(subject);
  if (quota.limit >= 0 && quota.used >= quota.limit) {
    throw Errors.QUOTA_EXCEEDED(
      quota.scope === 'user'
        ? '你的试用次数已用完，如需更多额度请联系我们开通'
        : undefined,
    );
  }
  return quota;
}

/** 生成成功后扣一次 */
export async function consumeQuota(subject: QuotaSubject): Promise<void> {
  const quota = await getQuota(subject);
  if (quota.limit < 0) return;

  if (quota.scope === 'user') {
    await db
      .update(users)
      .set({ quotaUsed: sql`quota_used + 1`, updatedAt: new Date().toISOString() })
      .where(eq(users.id, subject.userId));
  } else {
    await db
      .update(tenants)
      .set({ quotaUsed: sql`quota_used + 1`, updatedAt: new Date().toISOString() })
      .where(eq(tenants.id, subject.tenantId));
  }
}
