/**
 * 鉴权与租户隔离
 *
 * 设计要点：
 * 1. requireAuth：强制要求有效 JWT，失败直接 401，不再「无效 token 放行」
 * 2. requireRole：角色守卫（owner > admin > member）
 * 3. 租户隔离：所有查询必须以 request.tenantId 作为过滤条件；
 *    提供 tenantScope() 帮助函数，避免手写时漏掉条件
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { Errors } from '../utils/errors.js';
import { extractToken } from '../utils/session-cookie.js';

export type Role = 'owner' | 'admin' | 'member';

const ROLE_LEVEL: Record<Role, number> = { owner: 3, admin: 2, member: 1 };

export interface AuthPayload {
  userId: string;
  tenantId: string;
  role: Role;
  email: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthPayload;
  }
  interface FastifyInstance {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireRole: (minRole: Role) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export function registerAuthGuards(app: FastifyInstance) {
  app.decorate('requireAuth', async (request: FastifyRequest) => {
    // 取令牌顺序见 utils/session-cookie.ts：Cookie 优先，因为线上反向代理
    // 会改写 Authorization 与自定义头，只有 Cookie 能原样到达
    const token = extractToken(request);
    if (!token) {
      throw Errors.UNAUTHORIZED('请先登录');
    }
    try {
      const payload = app.jwt.verify(token) as AuthPayload;
      request.auth = payload;
      request.tenantId = payload.tenantId;
      request.userRole = payload.role;
    } catch {
      throw Errors.UNAUTHORIZED('登录已过期，请重新登录');
    }
  });

  app.decorate(
    'requireRole',
    (minRole: Role) => async (request: FastifyRequest) => {
      const role = request.auth?.role;
      if (!role || ROLE_LEVEL[role] < ROLE_LEVEL[minRole]) {
        throw Errors.FORBIDDEN('当前账号权限不足');
      }
    },
  );
}

/** 取当前租户 ID，未登录直接抛错（用于业务路由内部） */
export function tenantOf(request: FastifyRequest): string {
  const id = request.auth?.tenantId ?? request.tenantId;
  if (!id) throw Errors.UNAUTHORIZED();
  return id;
}

/** 取当前用户 ID */
export function userOf(request: FastifyRequest): string | undefined {
  return request.auth?.userId;
}
