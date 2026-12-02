/**
 * 审计日志
 *
 * 后台的写操作统一记一笔：谁、什么时候、从哪个 IP、动了什么。
 * 写入失败不影响业务（审计是旁路）。
 */
import { randomUUID } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import type { DB } from '../db/index.js';
import { auditLogs } from '../db/schema.js';

export interface AuditInput {
  action: string;
  targetType?: string;
  targetId?: string;
  detail?: Record<string, unknown>;
}

export function audit(db: DB, request: FastifyRequest, input: AuditInput): void {
  try {
    db.insert(auditLogs)
      .values({
        id: randomUUID(),
        tenantId: request.auth?.tenantId ?? null,
        userId: request.auth?.userId ?? null,
        action: input.action,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        ip: request.ip,
        userAgent: String(request.headers['user-agent'] ?? '').slice(0, 512),
        detail: input.detail ?? null,
      })
      .catch(() => {});
  } catch {
    /* 审计失败静默 */
  }
}
