/**
 * 邮件服务（注册验证码 / 告警）
 *
 * 配置来源优先级：后台「设置 → 邮件服务」（存 system_config，密码加密）> 环境变量。
 * 这样改 SMTP 不用重新发布，运营方自己就能配。
 *
 * 相关环境变量：SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / SMTP_FROM / SMTP_SECURE
 */
import nodemailer from 'nodemailer';
import { db } from '../db/index.js';
import { systemConfig } from '../db/schema.js';
import { inArray } from 'drizzle-orm';
import { decrypt } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export type MailSettings = {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  secure: boolean;
};

const DB_KEYS = [
  'mail.smtp_host',
  'mail.smtp_port',
  'mail.smtp_user',
  'mail.smtp_pass_enc',
  'mail.smtp_from',
  'mail.smtp_secure',
] as const;

type CacheEntry = { at: number; value: MailSettings | null };
let cache: CacheEntry | null = null;
const CACHE_TTL_MS = 30_000;

/** 后台改了配置后立刻失效，不必等 30 秒 */
export function invalidateMailCache() {
  cache = null;
}

function envSettings(): Partial<MailSettings> {
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
  return {
    host: process.env.SMTP_HOST || undefined,
    port: Number.isFinite(port) ? port : undefined,
    user: process.env.SMTP_USER || undefined,
    pass: process.env.SMTP_PASS || undefined,
    from: process.env.SMTP_FROM || undefined,
    secure: process.env.SMTP_SECURE === 'true' ? true : undefined,
  };
}

async function dbSettings(): Promise<Partial<MailSettings>> {
  let rows: { key: string; value: unknown }[] = [];
  try {
    rows = await db
      .select({ key: systemConfig.key, value: systemConfig.value })
      .from(systemConfig)
      .where(inArray(systemConfig.key, [...DB_KEYS]));
  } catch {
    return {};
  }

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const str = (k: string) => {
    const v = map.get(k);
    return typeof v === 'string' && v.trim() ? v.trim() : undefined;
  };

  let pass: string | undefined;
  const encPass = str('mail.smtp_pass_enc');
  if (encPass) {
    try {
      pass = decrypt(encPass);
    } catch {
      // 换了 ENCRYPTION_KEY 之后旧密文解不开，退化成未配置，避免整个注册流程 500
      pass = undefined;
    }
  }

  const portRaw = str('mail.smtp_port');
  const port = portRaw ? Number(portRaw) : undefined;

  return {
    host: str('mail.smtp_host'),
    port: Number.isFinite(port) ? port : undefined,
    user: str('mail.smtp_user'),
    pass,
    from: str('mail.smtp_from'),
    secure: str('mail.smtp_secure') === 'true' ? true : undefined,
  };
}

/** 合并后的完整配置；缺关键项返回 null */
export async function getMailSettings(): Promise<MailSettings | null> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.value;

  const env = envSettings();
  const stored = await dbSettings();

  const host = stored.host ?? env.host;
  const user = stored.user ?? env.user;
  const pass = stored.pass ?? env.pass;
  const port = stored.port ?? env.port ?? 587;
  const secure = stored.secure ?? env.secure ?? port === 465;

  const value: MailSettings | null =
    host && user && pass
      ? { host, port, user, pass, secure, from: stored.from ?? env.from ?? user }
      : null;

  cache = { at: Date.now(), value };
  return value;
}

export async function isMailConfigured(): Promise<boolean> {
  return (await getMailSettings()) !== null;
}

function createTransport(settings: MailSettings) {
  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: settings.user, pass: settings.pass },
    connectionTimeout: 12_000,
    greetingTimeout: 12_000,
    socketTimeout: 20_000,
  });
}

export const mailService = {
  getMailSettings,
  isMailConfigured,

  async send(to: string, subject: string, html: string, text?: string) {
    const settings = await getMailSettings();
    if (!settings) {
      throw new AppError(
        'MAIL_NOT_CONFIGURED',
        503,
        '邮件服务尚未配置，暂时无法发送验证码。请在后台「设置 → 邮件服务」填写 SMTP 信息。',
      );
    }

    try {
      await createTransport(settings).sendMail({
        from: settings.from,
        to,
        subject,
        html,
        text: text ?? html.replace(/<[^>]+>/g, ''),
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new AppError(
        'MAIL_SEND_FAILED',
        502,
        `验证码发送失败：${detail}。请确认 SMTP 主机、端口、账号授权码是否正确（QQ/163 邮箱要用「授权码」而不是登录密码）。`,
      );
    }
  },

  /** 注册验证码邮件 */
  async sendVerificationCode(to: string, code: string, brand = '英诺克') {
    const ttl = 10;
    const html = `
      <div style="max-width:520px;margin:0 auto;font-family:-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#1f2937">
        <div style="padding:28px 24px;border:1px solid #e5e7eb;border-radius:14px">
          <p style="margin:0 0 6px;font-size:13px;letter-spacing:.08em;color:#6b7280">${brand}</p>
          <h1 style="margin:0 0 18px;font-size:20px;color:#111827">注册验证码</h1>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.7;color:#374151">
            你正在注册 ${brand} AI 创作账号，本次验证码为：
          </p>
          <p style="margin:0 0 16px;font-size:32px;letter-spacing:.28em;font-weight:600;color:#2563eb">${code}</p>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.7;color:#6b7280">
            验证码 ${ttl} 分钟内有效，只能使用一次。
          </p>
          <p style="margin:0;font-size:13px;line-height:1.7;color:#6b7280">
            如果不是你本人操作，忽略这封邮件即可，你的邮箱不会被注册。
          </p>
        </div>
        <p style="margin:14px 0 0;font-size:12px;color:#9ca3af;text-align:center">
          本邮件由系统自动发送，请勿直接回复。
        </p>
      </div>
    `;
    await this.send(to, `【${brand}】注册验证码 ${code}`, html, `${brand} 注册验证码：${code}（${ttl} 分钟内有效）`);
  },
};
