/**
 * Fastify 应用入口
 *
 * 启动流程：
 * 1. 加载环境变量
 * 2. 注册插件（CORS、JWT、速率限制、上传、静态文件）
 * 3. 注册鉴权守卫（requireAuth / requireRole）
 * 4. 注册路由
 * 5. 全局错误处理
 */
import 'dotenv/config';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import staticServe from '@fastify/static';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { config } from './config/index.js';
import { extractToken } from './utils/session-cookie.js';
import { db, sqlite } from './db/index.js';
import { registerAuthGuards } from './middleware/auth-guard.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerContactRoutes } from './routes/contact.js';
import { registerGenerateRoutes } from './routes/generate.js';
import { registerConfigRoutes } from './routes/config.js';
import { registerContentRoutes } from './routes/content.js';
import { registerArticleRoutes } from './routes/articles.js';
import { registerAdminRoutes } from './routes/admin/index.js';
import { registerSiteAdminRoutes } from './routes/admin/site.js';
import { AppError } from './utils/errors.js';
import { AIGateway } from './services/ai-gateway/index.js';
import { contentService } from './services/content-service.js';
import { backupService } from './services/backup-service.js';

declare module 'fastify' {
  interface FastifyRequest {
    tenantId?: string;
    userRole?: string;
  }
  interface FastifyInstance {
    db: typeof db;
    aiGateway: AIGateway;
  }
}

async function buildApp() {
  const app = Fastify({
    // 线上跑在反向代理后面：不开这个，所有请求的 IP 都是代理地址，
    // 全站会挤在同一个限流额度里，后台一刷新就可能 429
    trustProxy: true,
    logger: {
      level: config.nodeEnv === 'production' ? 'info' : 'debug',
    },
    bodyLimit: 10 * 1024 * 1024,
  });

  app.decorate('db', db);

  // 空的 JSON body 视为 {}：复位、重建等「无参数 POST」不该因为空 body 报 400
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    const text = typeof body === 'string' ? body.trim() : '';
    if (!text) return done(null, {});
    try {
      done(null, JSON.parse(text));
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  // ======= 插件 =======

  await app.register(cors, {
    origin: config.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  });

  await app.register(jwt, {
    secret: config.jwtSecret,
    sign: { algorithm: 'HS256' },
  });

  await app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: '1 minute',
    keyGenerator: (req) => req.ip,
  });

  await app.register(multipart, {
    limits: {
      fileSize: config.maxUploadMb * 1024 * 1024,
      files: 6,
    },
  });

  // 静态文件：上传/生成的素材
  await app.register(staticServe, {
    root: path.resolve(config.storageDir),
    prefix: '/static/',
    decorateReply: false,
  });

  // 托管前端构建产物（单端口部署：官网 + 后台同一个域名）
  // public/ 由 scripts/sync-site.mjs 从 yingnuoke-ai-site/dist 拷入，随源码一起上传
  const sitePublic = path.resolve(process.cwd(), 'public');
  const hasSite = existsSync(path.join(sitePublic, 'index.html'));
  if (hasSite) {
    await app.register(staticServe, {
      root: sitePublic,
      prefix: '/',
      decorateReply: false,
      index: ['index.html'],
      // 官网是单文件内联产物（HTML 里就带着整份 JS），一旦被浏览器缓存，
      // 用户点新路由会拿到旧 bundle → 新页面直接 404（2026-12-02 线上现象）。
      // 所以入口 HTML 一律不缓存，其余静态资源保持默认。
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      },
    });
    app.log.info(`  官网页面: ${sitePublic} → /`);
  }

  // ======= 鉴权守卫 =======
  registerAuthGuards(app);

  // ======= 服务实例 =======
  const aiGateway = new AIGateway(db);
  await aiGateway.init();
  app.decorate('aiGateway', aiGateway);

  // 启动时补齐官网内容块（可后台热改）
  await contentService.ensureDefaults().catch(() => {});

  // ======= 路由 =======

  /**
   * 根路径状态页
   *
   * 后端本身没有管理界面，直接访问 http://localhost:3001 以前会得到一个
   * 404 JSON，看起来像"服务挂了"。这里换成一张状态页：活着、跑多久、
   * 库通不通、该去哪儿看东西，一眼就能确认。
   */
  const statusHandler = async (_request: FastifyRequest, reply: FastifyReply) => {
    let dbOk = true;
    let tableCount = 0;
    try {
      sqlite.prepare('SELECT 1').get();
      const row = sqlite.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table'").get() as { n: number };
      tableCount = row?.n ?? 0;
    } catch {
      dbOk = false;
    }

    const uptime = Math.round(process.uptime());
    const fmt = (s: number) => {
      const d = Math.floor(s / 86400);
      const h = Math.floor((s % 86400) / 3600);
      const m = Math.floor((s % 3600) / 60);
      if (d > 0) return `${d} 天 ${h} 小时`;
      if (h > 0) return `${h} 小时 ${m} 分`;
      if (m > 0) return `${m} 分 ${s % 60} 秒`;
      return `${s} 秒`;
    };

    const ok = dbOk;
    const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>英诺克后端 · ${ok ? '运行中' : '数据库异常'}</title>
<style>
  :root{color-scheme:light dark}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
    font:14px/1.7 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;
    background:#0B1220;color:#E2E8F0;padding:24px}
  .card{width:100%;max-width:620px;background:#111A2C;border:1px solid #1E2A44;
    border-radius:16px;padding:28px 30px;box-shadow:0 20px 60px rgba(0,0,0,.45)}
  .badge{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:600;
    padding:5px 12px;border-radius:999px;background:${ok ? 'rgba(16,185,129,.14)' : 'rgba(239,68,68,.14)'};
    color:${ok ? '#34D399' : '#F87171'}}
  .dot{width:7px;height:7px;border-radius:50%;background:currentColor;
    box-shadow:0 0 0 3px ${ok ? 'rgba(16,185,129,.18)' : 'rgba(239,68,68,.18)'}}
  h1{font-size:19px;margin:14px 0 4px;color:#fff;font-weight:600}
  .sub{color:#8A97AE;font-size:13px;margin-bottom:22px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:22px}
  .item{background:#0D1526;border:1px solid #1B2540;border-radius:10px;padding:12px 14px}
  .k{font-size:11px;color:#76839A;letter-spacing:.4px;text-transform:uppercase}
  .v{font-size:15px;color:#E8EEF9;font-weight:600;margin-top:3px;font-variant-numeric:tabular-nums}
  .links{display:flex;flex-direction:column;gap:8px}
  a.row{display:flex;align-items:center;justify-content:space-between;gap:12px;text-decoration:none;
    background:#0D1526;border:1px solid #1B2540;border-radius:10px;padding:12px 14px;color:#CBD5E1;
    transition:border-color .15s,background .15s}
  a.row:hover{border-color:#2F6FE4;background:#101B31}
  a.row .name{color:#fff;font-weight:500}
  a.row .path{font-size:12px;color:#6E7C93;font-family:ui-monospace,Menlo,Consolas,monospace}
  .note{margin-top:20px;padding-top:16px;border-top:1px solid #1B2540;color:#76839A;font-size:12px}
  code{background:#0D1526;border:1px solid #1B2540;border-radius:4px;padding:1px 6px;
    font-family:ui-monospace,Menlo,Consolas,monospace;color:#9FB3D1}
</style>
</head>
<body>
  <div class="card">
    <span class="badge"><span class="dot"></span>${ok ? '服务运行中' : '数据库连接异常'}</span>
    <h1>英诺克后端 API</h1>
    <div class="sub">只提供接口，没有独立管理界面 —— 后台在这里之外的前端页面。</div>

    <div class="grid">
      <div class="item"><div class="k">版本</div><div class="v">0.1.0</div></div>
      <div class="item"><div class="k">已运行</div><div class="v">${fmt(uptime)}</div></div>
      <div class="item"><div class="k">数据库</div><div class="v">${ok ? `SQLite · ${tableCount} 表` : '不可用'}</div></div>
      <div class="item"><div class="k">环境</div><div class="v">${config.nodeEnv}</div></div>
    </div>

    <div class="links">
      <a class="row" href="/api/health"><span class="name">健康检查（JSON）</span><span class="path">/api/health</span></a>
      <a class="row" href="/#/admin"><span class="name">后台管理界面 →</span><span class="path">/#/admin</span></a>
      <a class="row" href="/"><span class="name">官网前台 →</span><span class="path">/</span></a>
      <a class="row" href="/api/content"><span class="name">官网文案（JSON）</span><span class="path">/api/content</span></a>
    </div>

    <div class="note">
      ${config.nodeEnv === 'production'
        ? `线上环境：官网与后台同域名，后台入口 <code>/#/admin</code>`
        : '后台账号：首次执行 <code>npm run seed</code> 时按 <code>SEED_ADMIN_EMAIL</code> / <code>SEED_ADMIN_PASSWORD</code> 创建（密码未指定则随机生成，只在启动日志里显示一次）'}<br>
      ${hasSite
        ? '官网与后台由本服务一起托管，无需另外启动前端。'
        : '还没有前端产物：先执行 <code>cd yingnuoke-ai-site &amp;&amp; npm run build</code>，再运行 <code>npm run sync:site</code>。'}
    </div>
  </div>
</body>
</html>`;

    return reply.type('text/html; charset=utf-8').send(html);
  };

  app.get('/status', statusHandler);
  // 没有前端产物时，根路径也用作状态页；有前端时 `/` 让给官网
  if (!hasSite) app.get('/', statusHandler);

  app.get('/api/health', async () => {
    let dbOk = true;
    try {
      sqlite.prepare('SELECT 1').get();
    } catch {
      dbOk = false;
    }
    return {
      status: dbOk ? 'ok' : 'degraded',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      db: dbOk ? 'sqlite' : 'unavailable',
      version: '0.1.0',
    };
  });

  /**
   * 诊断端点（只读，不含任何明文密钥）
   *
   * 用来确认「登录拿到的 token 为什么在这里验不过」这类只在特定环境出现的问题：
   * 两个实例的密钥是否一致、跑的是不是同一个进程、Node 版本、工作目录。
   */
  app.get('/api/_diag/self', async (request) => {
    const token = extractToken(request);
    let verify: { ok: boolean; reason?: string; exp?: number } = { ok: false, reason: 'no-token' };
    if (token) {
      try {
        const payload = app.jwt.verify(token) as { exp?: number };
        verify = { ok: true, exp: payload.exp };
      } catch (err) {
        verify = { ok: false, reason: (err as Error).name + ': ' + (err as Error).message };
      }
    }
    const digest = (v: string) => createHash('sha256').update(v).digest('hex').slice(0, 10);
    return {
      pid: process.pid,
      uptime: Math.round(process.uptime()),
      node: process.version,
      cwd: process.cwd(),
      nodeEnv: config.nodeEnv,
      port: config.port,
      jwtSecretHash: digest(config.jwtSecret),
      encryptionKeyHash: digest(process.env.ENCRYPTION_KEY ?? ''),
      tokenLen: token.length,
      tokenHash: token ? digest(token) : '',
      cookieNames: (request.headers.cookie ?? '')
        .split(';')
        .map((s) => s.split('=')[0].trim())
        .filter(Boolean),
      verify,
    };
  });

  // ======= 全局错误处理 =======
  // 必须在注册业务路由之前设置，否则各插件上下文沿用 Fastify 默认处理，
  // 参数校验失败会变成 500，前端拿到的是「服务器内部错误」。

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof AppError) {
      reply.status(err.statusCode).send({
        error: err.code,
        message: err.message,
        details: err.details,
      });
      return;
    }

    const e = err as Record<string, unknown>;

    if (e.name === 'ZodError') {
      reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: '参数校验失败',
        details: (e as { issues: unknown[] }).issues,
      });
      return;
    }

    if (
      e.code === 'FST_JWT_AUTHORIZATION_FAILED' ||
      e.code === 'FST_JWT_NO_AUTHORIZATION_IN_HEADER'
    ) {
      reply.status(401).send({ error: 'UNAUTHORIZED', message: '登录已过期' });
      return;
    }

    if (e.statusCode === 413) {
      reply.status(413).send({ error: 'FILE_TOO_LARGE', message: '文件超出大小限制' });
      return;
    }

    // 其余 4xx（限流、Fastify 内置校验等）保留原状态码，不要一律吞成 500
    if (typeof e.statusCode === 'number' && e.statusCode >= 400 && e.statusCode < 500) {
      reply.status(e.statusCode).send({
        error: typeof e.code === 'string' ? e.code : 'REQUEST_ERROR',
        message: typeof e.message === 'string' ? e.message : '请求不合法',
      });
      return;
    }

    app.log.error(err, 'unhandled error');
    const msg = err instanceof Error ? err.message : String(err);
    reply.status(500).send({
      error: 'INTERNAL',
      message: config.nodeEnv === 'production' ? '服务器内部错误' : msg,
    });
  });

  // 业务路由统一放在错误处理之后注册
  await app.register(registerConfigRoutes);
  await app.register(registerContentRoutes);
  await app.register(registerAuthRoutes, { prefix: '/api/auth' });
  await app.register(registerContactRoutes, { prefix: '/api/contact' });
  await app.register(registerGenerateRoutes);
  await app.register(registerAdminRoutes, { prefix: '/api/admin' });
  await app.register(registerSiteAdminRoutes, { prefix: '/api/admin' });
  await app.register(registerArticleRoutes);

  return app;
}

async function main() {
  try {
    const app = await buildApp();
    await app.listen({ port: config.port, host: config.host });

    app.log.info(`后端已启动 http://localhost:${config.port}`);
    app.log.info(`  健康检查  http://localhost:${config.port}/api/health`);
    app.log.info(`  存储目录  ${config.storageDir}`);
    app.log.info(`  数据库    ${config.databaseFile}`);

    // 每天 03:00 自动备份（每小时检查一次，避免同一小时重复触发）
    const backupTimer = setInterval(() => {
      backupService.maybeRunScheduled().catch((err) => {
        app.log.warn({ err }, '自动备份失败');
      });
    }, 3600_000);
    backupTimer.unref?.();
  } catch (err) {
    console.error('启动失败:', err);
    process.exit(1);
  }
}

main();
