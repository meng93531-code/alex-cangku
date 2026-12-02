/**
 * 配置加载（类型安全）
 *
 * 本地默认使用 SQLite 文件库，无需 PostgreSQL / Redis。
 * 生产环境可通过 DATABASE_FILE 指向持久化磁盘路径。
 */
import { z } from 'zod';

const ConfigSchema = z.object({
  port: z.coerce.number().default(3000),
  host: z.string().default('0.0.0.0'),
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),

  // 数据库（SQLite 文件路径）
  databaseFile: z.string().default('./storage/inlook.db'),

  // 鉴权
  jwtSecret: z.string().min(32),
  jwtRefreshSecret: z.string().min(32),
  jwtAccessTtl: z.string().default('15m'),
  jwtRefreshTtl: z.string().default('7d'),

  // 跨域
  corsOrigin: z.string().default('http://localhost:5173'),

  // 存储
  storageDir: z.string().default('./storage'),
  maxUploadMb: z.coerce.number().default(50),

  // 告警
  smtp: z.object({
    host: z.string().optional(),
    port: z.coerce.number().default(587),
    user: z.string().optional(),
    pass: z.string().optional(),
    to: z.string().optional(),
  }),

  /**
   * 暂未配置 SMTP 时，注册验证码直接回显给前端（页面会明确标注「测试模式」）。
   * 用于「先把注册流程跑通，再补邮件服务」的过渡期，默认关闭。
   * 开启后任何人都能用任意邮箱注册，务必在配好 SMTP 后立即置为 false。
   */
  signupCodeFallback: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  feishuWebhook: z.string().optional(),
  dingtalkWebhook: z.string().optional(),
});

export const config = ConfigSchema.parse({
  port: process.env.PORT,
  host: process.env.HOST,
  nodeEnv: process.env.NODE_ENV,
  databaseFile: process.env.DATABASE_FILE,
  jwtSecret: process.env.JWT_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtAccessTtl: process.env.JWT_ACCESS_TTL,
  jwtRefreshTtl: process.env.JWT_REFRESH_TTL,
  corsOrigin: process.env.CORS_ORIGIN,
  storageDir: process.env.STORAGE_DIR,
  maxUploadMb: process.env.MAX_UPLOAD_MB,
  smtp: {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    to: process.env.ALERT_EMAIL_TO,
  },
  feishuWebhook: process.env.FEISHU_WEBHOOK_URL,
  dingtalkWebhook: process.env.DINGTALK_WEBHOOK_URL,
  signupCodeFallback: process.env.SIGNUP_CODE_FALLBACK,
});

export type AppConfig = typeof config;

// 生产环境安全闸门：拒绝把开发默认密钥带上线
if (config.nodeEnv === 'production') {
  if (/change_in_production|dev_secret|replace_with/i.test(config.jwtSecret)) {
    throw new Error('生产环境必须更换 JWT_SECRET，不能使用开发默认值');
  }
  if (!process.env.ENCRYPTION_KEY) {
    throw new Error('生产环境必须设置 ENCRYPTION_KEY（32 字节），否则站内 API Key 无法安全加密');
  }
}
