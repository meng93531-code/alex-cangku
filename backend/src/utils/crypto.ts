/**
 * 敏感信息加密工具
 * AES-256-GCM 加密存储 API Key 等敏感数据。
 * 密钥来自 ENCRYPTION_KEY（32 字节以上）；缺失时使用开发默认值并打印告警，
 * 生产环境（NODE_ENV=production）缺失则直接抛错。
 */
import crypto from 'node:crypto';

const DEV_FALLBACK_KEY = 'inlook_dev_only_encryption_key_change_me';

function resolveKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('生产环境必须设置 ENCRYPTION_KEY 环境变量');
    }
    console.warn('[crypto] 未设置 ENCRYPTION_KEY，使用开发默认密钥（仅限本地调试）');
    return Buffer.from(DEV_FALLBACK_KEY.slice(0, 32));
  }
  if (raw.length === 64 && /^[0-9a-fA-F]+$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  if (raw.length >= 32) {
    return Buffer.from(raw.slice(0, 32), 'utf-8');
  }
  throw new Error('ENCRYPTION_KEY 至少需要 32 字节');
}

let cachedKey: Buffer | null = null;
function key(): Buffer {
  if (!cachedKey) cachedKey = resolveKey();
  return cachedKey;
}

const ALGO = 'aes-256-gcm';

export function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf-8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('hex');
}

export function decrypt(ciphertextHex: string): string {
  const data = Buffer.from(ciphertextHex, 'hex');
  const iv = data.subarray(0, 12);
  const tag = data.subarray(12, 28);
  const encrypted = data.subarray(28);
  const decipher = crypto.createDecipheriv(ALGO, key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf-8');
}

/** 脱敏展示：只保留末 4 位 */
export function maskSecret(plain: string): string {
  if (plain.length <= 4) return '****';
  return `****${plain.slice(-4)}`;
}
