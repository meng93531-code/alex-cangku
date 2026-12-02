/**
 * 会话 Cookie
 *
 * 为什么要用 Cookie 传 access token：
 * 线上跑在一层分享网关后面，它会改写/替换 Authorization 与自定义头
 * （实测后端收到的值只有 47 个字符，JWT 校验必然失败）。Cookie 是网关
 * 自己也在用的通道（__wb_rsc），可以原样透传，因此作为首选载体。
 *
 * 前端同域请求会自动带 Cookie，不需要额外处理；localStorage 里的 token
 * 仍然保留，作为本地开发时的兜底。
 */
import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config/index.js';

export const ACCESS_COOKIE = 'ynk_at';

/** 把 '2h' / '15m' / '7d' 换算成秒，用于 Cookie 的 Max-Age */
function ttlToSeconds(ttl: string, fallback = 7200): number {
  const m = /^(\d+)([smhd])$/.exec(ttl.trim());
  if (!m) return fallback;
  const n = Number(m[1]);
  const unit = { s: 1, m: 60, h: 3600, d: 86400 }[m[2] as 's' | 'm' | 'h' | 'd'];
  return n * unit;
}

export function accessCookieTtl(): number {
  return ttlToSeconds(config.jwtAccessTtl);
}

/**
 * 是否给 Cookie 加 Secure 属性
 *
 * 默认：production 下加 Secure（只走 https）。
 * 但纯 HTTP 部署（例如上线初期直接用公网 IP 访问）必须显式关闭，
 * 否则浏览器会直接丢弃这个 Cookie，表现为「注册成功但立刻又未登录」。
 *
 * 用 COOKIE_SECURE=false / true 覆盖；不设则按 NODE_ENV 推断。
 * 配好 https 之后请删掉该变量（或设为 true），让它回到默认的安全行为。
 */
function useSecureCookie(): boolean {
  const flag = process.env.COOKIE_SECURE;
  if (flag !== undefined) return flag === 'true' || flag === '1';
  return process.env.NODE_ENV === 'production';
}

/**
 * 写会话 Cookie
 *
 * HttpOnly：前端脚本读不到，降低 XSS 窃取风险
 * SameSite=Lax：同站请求自动携带，跨站表单提交不带（够用的 CSRF 防护）
 * Secure：https 下才发送，可由 COOKIE_SECURE 覆盖
 */
export function setAccessCookie(reply: FastifyReply, token: string): void {
  const parts = [
    `${ACCESS_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${accessCookieTtl()}`,
  ];
  if (useSecureCookie()) parts.push('Secure');
  reply.header('set-cookie', parts.join('; '));
}

export function clearAccessCookie(reply: FastifyReply): void {
  const parts = [`${ACCESS_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (useSecureCookie()) parts.push('Secure');
  reply.header('set-cookie', parts.join('; '));
}

/** 从原始 Cookie 头里取一个值（不引入额外依赖） */
export function readCookie(request: FastifyRequest, name: string): string {
  const raw = request.headers.cookie;
  if (!raw) return '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

/**
 * 按可靠性排序取令牌
 *
 * 1. Cookie            —— 网关照常透传，线上主通道
 * 2. x-access-token    —— 本地 / 无反代环境
 * 3. Authorization     —— 标准写法，部分代理会改写
 * 4. ?access_token=    —— 最后的兜底（下载链接等无法加头的场景）
 */
export function extractToken(request: FastifyRequest): string {
  const fromCookie = readCookie(request, ACCESS_COOKIE);
  if (fromCookie) return fromCookie;

  const alt = request.headers['x-access-token'];
  if (typeof alt === 'string' && alt.trim()) return alt.trim();

  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);

  const q = (request.query as { access_token?: string } | undefined)?.access_token;
  if (typeof q === 'string' && q) return q;

  return '';
}
