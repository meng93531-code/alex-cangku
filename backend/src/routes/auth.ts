/**
 * 鉴权路由
 *
 * - POST /api/auth/send-code       发送邮箱验证码（官网注册用）
 * - POST /api/auth/signup          邮箱验证码注册访客账号（加入平台租户，role=member）
 * - POST /api/auth/register        注册（创建租户 + owner，内部建组织用）
 * - POST /api/auth/login           登录
 * - POST /api/auth/refresh         用 refreshToken 换新的 accessToken
 * - POST /api/auth/logout          登出（前端清 token；服务端记录）
 * - GET  /api/auth/me              当前用户与租户信息（含剩余额度）
 * - PATCH /api/auth/profile        改昵称
 * - POST /api/auth/change-password 改密码
 * - GET  /api/auth/members         本租户成员列表（admin 及以上）
 * - POST /api/auth/invite          邀请成员加入本租户（admin 及以上）
 */
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { db } from '../db/index.js';
import { tenants, users } from '../db/schema.js';
import { eq, and, desc, inArray } from 'drizzle-orm';
import { Errors, AppError } from '../utils/errors.js';
import { config } from '../config/index.js';
import { setAccessCookie, clearAccessCookie } from '../utils/session-cookie.js';
import { mailService, isMailConfigured } from '../services/mail-service.js';
import { verificationService } from '../services/verification-service.js';
import { getQuota } from '../utils/quota.js';

const RegisterSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  name: z.string().max(128).optional(),
  tenantName: z.string().min(2).max(128).optional(),
});

const SendCodeSchema = z.object({
  email: z.string().email().max(255),
});

const SignupSchema = z.object({
  email: z.string().email().max(255),
  code: z.string().regex(/^\d{6}$/, '验证码是 6 位数字'),
  password: z.string().min(8).max(128),
  name: z.string().max(64).optional(),
});

/** 官网注册赠送的生成次数 */
const VISITOR_QUOTA = 3;

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const InviteSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().max(128).optional(),
  role: z.enum(['admin', 'member']).default('member'),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(10),
});

function issueTokens(app: FastifyInstance, payload: { userId: string; tenantId: string; role: string; email: string }) {
  const accessToken = app.jwt.sign(payload, { expiresIn: config.jwtAccessTtl });
  const refreshToken = app.jwt.sign(
    { userId: payload.userId, tenantId: payload.tenantId, role: payload.role, email: payload.email, type: 'refresh' },
    { expiresIn: config.jwtRefreshTtl },
  );
  return { accessToken, refreshToken, token: accessToken };
}

/**
 * 官网访客都挂在「平台租户」下，共用公司配置好的 AI 线路，
 * 但额度按人算（users.quota_limit），彼此看不到对方的生成记录。
 */
async function resolvePlatformTenantId(): Promise<string> {
  const adminEmails = (process.env.PLATFORM_ADMIN_EMAILS ?? 'admin@yingnuoke.com')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (adminEmails.length > 0) {
    const rows = await db
      .select({ tenantId: users.tenantId })
      .from(users)
      .where(inArray(users.email, adminEmails))
      .limit(1);
    if (rows[0]) return rows[0].tenantId;
  }

  const fallback = await db
    .select({ id: tenants.id })
    .from(tenants)
    .orderBy(tenants.createdAt)
    .limit(1);
  if (!fallback[0]) throw Errors.INTERNAL('平台租户尚未初始化，请联系管理员');
  return fallback[0].id;
}

function publicUser(user: { id: string; email: string; name: string | null; role: string }) {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export async function registerAuthRoutes(app: FastifyInstance) {
  // ======= 发送注册验证码 =======
  app.post(
    '/send-code',
    { config: { rateLimit: { max: 6, timeWindow: '10 minutes' } } },
    async (request) => {
      const body = SendCodeSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();

      const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (existing.length > 0) throw Errors.CONFLICT('该邮箱已注册，请直接登录');

      if (!(await isMailConfigured())) {
        // 没配 SMTP 时：开了过渡开关（SIGNUP_CODE_FALLBACK）就把验证码回显，
        // 让访客注册流程先跑通；没开则明确提示去后台配置邮件服务。
        if (config.nodeEnv === 'production' && !config.signupCodeFallback) {
          throw new AppError(
            'MAIL_NOT_CONFIGURED',
            503,
            '邮件服务尚未配置，暂时无法注册。请在后台「设置 → 邮件服务」里填写 SMTP 信息后再试。',
          );
        }
        const { code, expiresIn } = await verificationService.issue(email, 'register', request.ip);
        app.log.warn({ email, code }, '邮件服务未配置，验证码已在测试模式下回显给页面');
        return { ok: true, expiresIn, devCode: code, mailConfigured: false, testMode: true };
      }

      const { code, expiresIn } = await verificationService.issue(email, 'register', request.ip);
      await mailService.sendVerificationCode(email, code);
      return { ok: true, expiresIn, mailConfigured: true };
    },
  );

  // ======= 邮箱验证码注册（官网访客）=======
  app.post(
    '/signup',
    { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } },
    async (request, reply) => {
      const body = SignupSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();

      const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (existing.length > 0) throw Errors.CONFLICT('该邮箱已注册，请直接登录');

      await verificationService.consume(email, 'register', body.code);

      const tenantId = await resolvePlatformTenantId();
      const tenantRows = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
      const tenant = tenantRows[0];
      if (!tenant) throw Errors.INTERNAL('平台租户不存在');
      if (tenant.status === 'suspended') throw Errors.TENANT_SUSPENDED();

      const userId = randomUUID();
      const passwordHash = await bcrypt.hash(body.password, 10);
      const name = body.name?.trim() || email.split('@')[0];

      await db.insert(users).values({
        id: userId,
        tenantId,
        email,
        passwordHash,
        // 访客是 member：能用 AI 创作与个人中心，但进不了后台（后台要求 admin 以上）
        role: 'member',
        name,
        isActive: true,
        quotaLimit: VISITOR_QUOTA,
        quotaUsed: 0,
      });

      const tokens = issueTokens(app, { userId, tenantId, role: 'member', email });
      setAccessCookie(reply, tokens.accessToken);

      await db
        .update(users)
        .set({ lastLoginAt: new Date().toISOString(), lastLoginIp: request.ip })
        .where(eq(users.id, userId));

      return reply.status(201).send({
        ...tokens,
        user: publicUser({ id: userId, email, name, role: 'member' }),
        tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, status: tenant.status },
        quota: { scope: 'user', limit: VISITOR_QUOTA, used: 0, remaining: VISITOR_QUOTA },
      });
    },
  );

  // ======= 注册：创建新租户 + owner =======
  app.post('/register', async (request, reply) => {
    const body = RegisterSchema.parse(request.body);

    const existing = await db.select().from(users).where(eq(users.email, body.email)).limit(1);
    if (existing.length > 0) throw Errors.CONFLICT('该邮箱已注册');

    const tenantName = body.tenantName ?? `${body.name ?? body.email.split('@')[0]} 的组织`;
    const slugBase = tenantName
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);

    const tenantId = randomUUID();
    await db.insert(tenants).values({
      id: tenantId,
      name: tenantName,
      slug: `${slugBase || 'tenant'}-${tenantId.slice(0, 6)}`,
      status: 'active',
      // 新客户先给 20 次试用，验证价值后再由运营方在后台放量
      quotaLimit: 20,
      quotaUsed: 0,
      plan: 'trial',
    });

    const userId = randomUUID();
    const passwordHash = await bcrypt.hash(body.password, 10);
    await db.insert(users).values({
      id: userId,
      tenantId,
      email: body.email,
      passwordHash,
      role: 'owner',
      name: body.name ?? body.email.split('@')[0],
      isActive: true,
    });

    const user = { id: userId, email: body.email, name: body.name ?? body.email.split('@')[0], role: 'owner' };
    const tokens = issueTokens(app, { userId, tenantId, role: 'owner', email: body.email });
    setAccessCookie(reply, tokens.accessToken);

    return reply.status(201).send({
      ...tokens,
      user,
      tenant: { id: tenantId, name: tenantName, slug: `${slugBase}-${tenantId.slice(0, 6)}` },
    });
  });

  // ======= 登录 =======
  app.post('/login', async (request, reply) => {
    const body = LoginSchema.parse(request.body);

    const rows = await db
      .select({ user: users, tenant: tenants })
      .from(users)
      .innerJoin(tenants, eq(tenants.id, users.tenantId))
      .where(eq(users.email, body.email))
      .limit(1);

    if (rows.length === 0) throw Errors.INVALID_CREDENTIALS();
    const { user, tenant } = rows[0];

    if (!user.isActive) throw Errors.FORBIDDEN('该账号已被停用');
    if (tenant.status === 'suspended') throw Errors.TENANT_SUSPENDED();

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) throw Errors.INVALID_CREDENTIALS();

    await db
      .update(users)
      .set({ lastLoginAt: new Date().toISOString(), lastLoginIp: request.ip })
      .where(eq(users.id, user.id));

    const tokens = issueTokens(app, {
      userId: user.id,
      tenantId: tenant.id,
      role: user.role,
      email: user.email,
    });

    setAccessCookie(reply, tokens.accessToken);

    return {
      ...tokens,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, status: tenant.status },
    };
  });

  // ======= 刷新 token =======
  app.post('/refresh', async (request, reply) => {
    const body = RefreshSchema.parse(request.body);
    let payload: { userId: string; tenantId: string; role: string; email: string; type?: string };
    try {
      payload = app.jwt.verify(body.refreshToken) as typeof payload;
    } catch {
      throw Errors.UNAUTHORIZED('刷新凭证已过期，请重新登录');
    }
    if (payload.type !== 'refresh') throw Errors.UNAUTHORIZED('刷新凭证无效');

    const rows = await db
      .select({ user: users, tenant: tenants })
      .from(users)
      .innerJoin(tenants, eq(tenants.id, users.tenantId))
      .where(eq(users.id, payload.userId))
      .limit(1);
    if (rows.length === 0) throw Errors.UNAUTHORIZED();
    const { user, tenant } = rows[0];
    if (!user.isActive || tenant.status === 'suspended') throw Errors.FORBIDDEN();

    const refreshed = issueTokens(app, {
      userId: user.id,
      tenantId: tenant.id,
      role: user.role,
      email: user.email,
    });
    setAccessCookie(reply, refreshed.accessToken);
    return refreshed;
  });

  // ======= 登出 =======
  app.post('/logout', async (_request, reply) => {
    clearAccessCookie(reply);
    return { ok: true };
  });

  // ======= 当前用户 =======
  app.get('/me', { preHandler: [app.requireAuth] }, async (request) => {
    const auth = request.auth!;
    const rows = await db
      .select({ user: users, tenant: tenants })
      .from(users)
      .innerJoin(tenants, eq(tenants.id, users.tenantId))
      .where(eq(users.id, auth.userId))
      .limit(1);
    if (rows.length === 0) throw Errors.UNAUTHORIZED();
    const { user, tenant } = rows[0];

    const quota = await getQuota({ userId: user.id, tenantId: tenant.id, role: user.role });

    return {
      user: { id: user.id, email: user.email, name: user.name, role: user.role, lastLoginAt: user.lastLoginAt },
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, status: tenant.status },
      quota,
    };
  });

  // ======= 改昵称 =======
  app.patch('/profile', { preHandler: [app.requireAuth] }, async (request) => {
    const body = z.object({ name: z.string().trim().min(1).max(64) }).parse(request.body);
    const userId = request.auth!.userId;

    await db
      .update(users)
      .set({ name: body.name, updatedAt: new Date().toISOString() })
      .where(eq(users.id, userId));

    return { ok: true, name: body.name };
  });

  // ======= 改密码 =======
  app.post('/change-password', { preHandler: [app.requireAuth] }, async (request) => {
    const body = z
      .object({
        oldPassword: z.string().min(1),
        newPassword: z.string().min(8).max(128),
      })
      .parse(request.body);

    const userId = request.auth!.userId;
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const user = rows[0];
    if (!user) throw Errors.UNAUTHORIZED();

    const valid = await bcrypt.compare(body.oldPassword, user.passwordHash);
    if (!valid) throw Errors.VALIDATION_ERROR({ field: 'oldPassword', message: '原密码不正确' });

    const passwordHash = await bcrypt.hash(body.newPassword, 10);
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date().toISOString() })
      .where(eq(users.id, userId));

    return { ok: true };
  });

  // ======= 本租户成员（租户隔离）=======
  app.get('/members', { preHandler: [app.requireAuth, app.requireRole('admin')] }, async (request) => {
    const tenantId = request.auth!.tenantId;
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.tenantId, tenantId))
      .orderBy(desc(users.createdAt));
    return { items: rows };
  });

  // ======= 邀请成员（只能邀请进自己的租户）=======
  app.post(
    '/invite',
    { preHandler: [app.requireAuth, app.requireRole('admin')] },
    async (request, reply) => {
      const body = InviteSchema.parse(request.body);
      const tenantId = request.auth!.tenantId;

      const existing = await db.select().from(users).where(eq(users.email, body.email)).limit(1);
      if (existing.length > 0) throw Errors.CONFLICT('该邮箱已被使用');

      const userId = randomUUID();
      const passwordHash = await bcrypt.hash(body.password, 10);
      await db.insert(users).values({
        id: userId,
        tenantId,
        email: body.email,
        passwordHash,
        role: body.role,
        name: body.name ?? body.email.split('@')[0],
        isActive: true,
      });

      return reply.status(201).send({
        id: userId,
        email: body.email,
        name: body.name ?? body.email.split('@')[0],
        role: body.role,
      });
    },
  );

  // ======= 修改成员角色 / 停用（owner 才能降级他人）=======
  app.patch(
    '/members/:id',
    { preHandler: [app.requireAuth, app.requireRole('owner')] },
    async (request) => {
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      const body = z
        .object({
          role: z.enum(['admin', 'member']).optional(),
          isActive: z.boolean().optional(),
        })
        .parse(request.body);

      const tenantId = request.auth!.tenantId;
      // 关键：同时校验 id 与 tenantId，防止跨租户改人
      const rows = await db
        .select()
        .from(users)
        .where(and(eq(users.id, id), eq(users.tenantId, tenantId)))
        .limit(1);
      if (rows.length === 0) throw Errors.NOT_FOUND('成员不存在');
      if (rows[0].role === 'owner') throw Errors.FORBIDDEN('不能修改所有者账号');

      await db
        .update(users)
        .set({ ...body, updatedAt: new Date().toISOString() })
        .where(and(eq(users.id, id), eq(users.tenantId, tenantId)));

      return { ok: true };
    },
  );
}
