/**
 * 邮箱验证码
 *
 * 规则：
 * - 6 位数字，10 分钟有效，一次性使用
 * - 同一邮箱 60 秒内只能发一次，1 小时最多 5 次
 * - 单个验证码最多试错 5 次，超了必须重新获取
 * - 库里只存 HMAC 哈希，不存明文
 */
import crypto from 'node:crypto';
import { randomUUID } from 'node:crypto';
import { db } from '../db/index.js';
import { emailVerifications } from '../db/schema.js';
import { and, desc, eq, isNull, gte, lt, sql } from 'drizzle-orm';
import { AppError } from '../utils/errors.js';

export type VerifyPurpose = 'register' | 'reset_password';

const CODE_TTL_MS = 10 * 60 * 1000;
const COOLDOWN_MS = 60 * 1000;
const HOURLY_LIMIT = 5;
const MAX_ATTEMPTS = 5;

function secret(): string {
  return process.env.JWT_SECRET ?? 'inlook_dev_verify_secret';
}

function hashCode(email: string, code: string): string {
  return crypto.createHmac('sha256', secret()).update(`${email.toLowerCase()}:${code}`).digest('hex');
}

function newCode(): string {
  return String(crypto.randomInt(100_000, 1_000_000));
}

export const verificationService = {
  /**
   * 生成并落库一条验证码，返回明文（只在这里出现一次，交给邮件发送）。
   * 限流检查在这里做，调用方不用重复。
   */
  async issue(email: string, purpose: VerifyPurpose, ip?: string): Promise<{ code: string; expiresIn: number }> {
    const normalized = email.trim().toLowerCase();
    const now = Date.now();

    const recent = await db
      .select({ createdAt: emailVerifications.createdAt })
      .from(emailVerifications)
      .where(and(eq(emailVerifications.email, normalized), gte(emailVerifications.createdAt, new Date(now - 60 * 60 * 1000).toISOString())))
      .orderBy(desc(emailVerifications.createdAt));

    if (recent.length > 0) {
      const last = new Date(recent[0].createdAt).getTime();
      const wait = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
      if (wait > 0) {
        throw new AppError('CODE_TOO_FREQUENT', 429, `验证码刚发过，请 ${wait} 秒后再试`);
      }
    }
    if (recent.length >= HOURLY_LIMIT) {
      throw new AppError('CODE_LIMIT_EXCEEDED', 429, '该邮箱 1 小时内获取验证码次数过多，请稍后再试');
    }

    const code = newCode();
    await db.insert(emailVerifications).values({
      id: randomUUID(),
      email: normalized,
      codeHash: hashCode(normalized, code),
      purpose,
      expiresAt: new Date(now + CODE_TTL_MS).toISOString(),
      requestIp: ip,
    });

    return { code, expiresIn: Math.floor(CODE_TTL_MS / 1000) };
  },

  /** 校验并消费验证码；失败直接抛错 */
  async consume(email: string, purpose: VerifyPurpose, code: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    const input = code.trim();

    const rows = await db
      .select()
      .from(emailVerifications)
      .where(and(eq(emailVerifications.email, normalized), eq(emailVerifications.purpose, purpose), isNull(emailVerifications.consumedAt)))
      .orderBy(desc(emailVerifications.createdAt))
      .limit(1);

    if (rows.length === 0) {
      throw new AppError('CODE_NOT_FOUND', 400, '请先获取验证码');
    }
    const row = rows[0];

    if (new Date(row.expiresAt).getTime() < Date.now()) {
      throw new AppError('CODE_EXPIRED', 400, '验证码已过期，请重新获取');
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      throw new AppError('CODE_TOO_MANY_ATTEMPTS', 429, '验证码错误次数过多，请重新获取');
    }

    const expected = hashCode(normalized, input);
    const ok =
      expected.length === row.codeHash.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(row.codeHash));

    if (!ok) {
      await db
        .update(emailVerifications)
        .set({ attempts: sql`attempts + 1` })
        .where(eq(emailVerifications.id, row.id));
      throw new AppError('CODE_INVALID', 400, '验证码不正确');
    }

    await db
      .update(emailVerifications)
      .set({ consumedAt: new Date().toISOString() })
      .where(eq(emailVerifications.id, row.id));
  },

  /** 清理过期记录，启动时跑一次即可 */
  async cleanup(): Promise<number> {
    const res = await db
      .delete(emailVerifications)
      .where(lt(emailVerifications.expiresAt, new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()));
    return (res as unknown as { changes?: number }).changes ?? 0;
  },
};
