/**
 * 种子数据
 *
 * 运行：npm run seed
 *
 * 内容：
 * 1. 默认租户（英诺克）
 * 2. 默认管理员账号（邮箱取 SEED_ADMIN_EMAIL，密码取 SEED_ADMIN_PASSWORD；未设置则随机生成并打印一次）
 * 3. 预设 AI 线路（需在后台填真实 API Key）
 * 4. 预设系统提示词模板
 * 幂等：按 email / slug / 线路名判重，可重复执行。
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { eq, and } from 'drizzle-orm';
import { db } from './index.js';
import { tenants, users, aiLines, promptTemplates, activePrompts, systemConfig } from './schema.js';
import { encrypt } from '../utils/crypto.js';
import { PROMPT_SEEDS } from './prompt-seeds.js';
import { contentService } from '../services/content-service.js';

const TENANT_SLUG = 'inlook';
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@inlook.local';
/** 未显式指定时不使用固定弱口令，随机生成一个，只在本次执行时打印 */
const ADMIN_PASSWORD =
  process.env.SEED_ADMIN_PASSWORD ?? `${randomBytes(9).toString('base64url')}aA1!`;

async function main() {
  console.log('开始写入种子数据…');

  // ---------- 租户 ----------
  let tenantId: string;
  const existingTenant = await db.select().from(tenants).where(eq(tenants.slug, TENANT_SLUG)).limit(1);

  if (existingTenant.length > 0) {
    tenantId = existingTenant[0].id;
    // 自用租户始终不限量（外部客户通过注册接口创建，默认为 20 次试用）
    await db
      .update(tenants)
      .set({ plan: 'internal', quotaLimit: -1, updatedAt: new Date().toISOString() })
      .where(eq(tenants.id, tenantId));
    console.log(`  租户已存在：${existingTenant[0].name}（已设为不限量）`);
  } else {
    tenantId = randomUUID();
    await db.insert(tenants).values({
      id: tenantId,
      name: '英诺克',
      slug: TENANT_SLUG,
      status: 'active',
      // 自用租户不限量；外部客户注册时默认 20 次试用
      quotaLimit: -1,
      quotaUsed: 0,
      plan: 'internal',
    });
    console.log('  已创建租户：英诺克');
  }

  // ---------- 管理员 ----------
  const existingUser = await db.select().from(users).where(eq(users.email, ADMIN_EMAIL)).limit(1);
  if (existingUser.length > 0) {
    console.log(`  管理员已存在：${ADMIN_EMAIL}`);
  } else {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    await db.insert(users).values({
      id: randomUUID(),
      tenantId,
      email: ADMIN_EMAIL,
      passwordHash,
      role: 'owner',
      name: '管理员',
      isActive: true,
    });
    console.log(`  已创建管理员：${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
    if (!process.env.SEED_ADMIN_PASSWORD) {
      console.log('  ↑ 以上密码为本次随机生成，只显示这一次，请立即记录并尽快修改。');
    }
  }

  // ---------- AI 线路（占位 Key，需后台替换）----------
  const lineSeeds = [
    {
      name: '主线路 · 图像生成',
      provider: 'openai',
      baseUrl: 'https://api.openai.com',
      model: 'gpt-image-1',
      capability: 'image',
      isPrimary: true,
    },
    {
      name: '备用线路 · 图像生成',
      provider: 'custom',
      baseUrl: 'https://api.example-provider.com',
      model: 'image-model-backup',
      capability: 'image',
      isPrimary: false,
    },
    {
      name: '主线路 · 文本生成',
      provider: 'openai',
      baseUrl: 'https://api.openai.com',
      model: 'gpt-4o-mini',
      capability: 'text',
      isPrimary: true,
    },
  ];

  for (const seed of lineSeeds) {
    const exists = await db
      .select()
      .from(aiLines)
      .where(and(eq(aiLines.tenantId, tenantId), eq(aiLines.name, seed.name)))
      .limit(1);
    if (exists.length > 0) {
      console.log(`  线路已存在：${seed.name}`);
      continue;
    }
    await db.insert(aiLines).values({
      id: randomUUID(),
      tenantId,
      name: seed.name,
      provider: seed.provider,
      baseUrl: seed.baseUrl,
      apiKeyEnc: encrypt('REPLACE_WITH_REAL_API_KEY'),
      model: seed.model,
      capability: seed.capability,
      isPrimary: seed.isPrimary,
      status: 'active',
      healthScore: 100,
    });
    console.log(`  已创建线路：${seed.name}`);
  }

  // ---------- 系统提示词模板 ----------
  // 设计原则：先理解用户的大白话并做结构化梳理，再据此生成，
  // 避免模型自由发挥导致"抽卡"（同一输入结果差异过大）。
  // 提示词定义来自共享文件 prompt-seeds.ts（sync:prompts 也会用同一份）
  const promptSeeds = PROMPT_SEEDS;

  for (const seed of promptSeeds) {
    const exists = await db
      .select()
      .from(promptTemplates)
      .where(and(eq(promptTemplates.tenantId, tenantId), eq(promptTemplates.name, seed.name)))
      .limit(1);
    if (exists.length > 0) {
      console.log(`  提示词已存在：${seed.name}`);
      continue;
    }
    const promptId = randomUUID();
    await db.insert(promptTemplates).values({
      id: promptId,
      tenantId,
      name: seed.name,
      nodeType: seed.nodeType,
      systemPrompt: seed.systemPrompt,
      userTemplate: seed.userTemplate ?? null,
      status: 'active',
      version: 1,
      trafficWeight: 100,
    });

    // 设为该节点的生效版本
    const activeExists = await db
      .select()
      .from(activePrompts)
      .where(and(eq(activePrompts.tenantId, tenantId), eq(activePrompts.nodeType, seed.nodeType)))
      .limit(1);
    if (activeExists.length === 0) {
      await db.insert(activePrompts).values({
        id: randomUUID(),
        tenantId,
        nodeType: seed.nodeType,
        promptId,
      });
    }
    console.log(`  已创建提示词：${seed.name}`);
  }

  // ---------- 系统配置 ----------
  const configSeeds = [
    { key: 'site.name', value: '英诺克 AI', description: '站点名称' },
    { key: 'alert.email_enabled', value: false, description: '邮件告警开关' },
    {
      key: 'circuit.policy',
      value: {
        failureThreshold: 1,
        retryTimes: 0,
        retryDelayMs: 0,
        recoveryIntervalMs: 30000,
        deadThresholdMs: 600000,
        deadProbeIntervalMs: 300000,
        maxBackoffMs: 300000,
      },
      description: '熔断策略：失败 1 次即切备用，30 秒回试',
    },
    { key: 'alert.suppression_ms', value: 300000, description: '同类告警抑制窗口（毫秒）' },
    { key: 'backup.auto_enabled', value: true, description: '每天 3 点自动备份' },
    {
      key: 'backup.target',
      value: { copy_to_dir: '', upload_url: '', upload_token: '', retention_days: 30 },
      description: '备份目标：云同步目录或对象存储预签名地址',
    },
  ];

  for (const seed of configSeeds) {
    const exists = await db.select().from(systemConfig).where(eq(systemConfig.key, seed.key)).limit(1);
    if (exists.length > 0) continue;
    await db.insert(systemConfig).values({
      id: randomUUID(),
      key: seed.key,
      value: seed.value,
      description: seed.description,
    });
  }
  console.log('  系统配置已就绪');

  // ---------- 官网内容块（可后台热改）----------
  await contentService.ensureDefaults().catch(() => {});
  console.log('  官网内容块已就绪');

  console.log('\n种子数据写入完成。');
  console.log(`  登录邮箱：${ADMIN_EMAIL}`);
  console.log(`  登录密码：${ADMIN_PASSWORD}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('种子写入失败：', err);
    process.exit(1);
  });
