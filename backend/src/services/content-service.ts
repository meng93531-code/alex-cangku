/**
 * 站内内容服务（官网文案热切换）
 *
 * 三层结构：
 *   1. SITE_DEFAULTS —— 代码里的默认值（来源 site.ts，npm run content:defaults 生成）
 *   2. content_blocks —— 后台保存的「覆盖值」
 *   3. 前端启动时拉 /api/content，把覆盖值深合并到默认值上
 *
 * 这样即使某个板块从没编辑过，官网也不会白屏；后台打开也能看到完整字段。
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { contentBlocks } from '../db/schema.js';
import { SITE_DEFAULTS } from '../content/defaults.js';

export const DEFAULT_CONTENT: Record<string, unknown> = SITE_DEFAULTS;

export const CONTENT_KEYS = Object.keys(SITE_DEFAULTS);

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * 深合并：对象逐键合并，数组整体替换
 * （数组是「列表」，元素没有稳定 id，逐项合并只会产生错位的脏数据）
 */
export function deepMerge<T>(base: T, override: unknown): T {
  if (override === undefined || override === null) return base;
  if (Array.isArray(base) || Array.isArray(override)) {
    return (Array.isArray(override) ? override : base) as T;
  }
  if (isPlainObject(base) && isPlainObject(override)) {
    const out: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(override)) {
      out[key] = key in out ? deepMerge(out[key], value) : value;
    }
    return out as T;
  }
  return override as T;
}

export class ContentService {
  /** 内容版本号：每次写入自增，公开接口据此立即失效缓存 */
  version = 0;

  /** 后台用：默认值 + 覆盖值，保证字段齐全 */
  async getAllMerged(): Promise<Record<string, unknown>> {
    const rows = await db.select().from(contentBlocks);
    const overrides: Record<string, unknown> = {};
    for (const row of rows) overrides[row.key] = row.value;

    const result: Record<string, unknown> = {};
    for (const [key, base] of Object.entries(SITE_DEFAULTS)) {
      result[key] = deepMerge(base, overrides[key]);
    }
    // 数据库里存在但默认值里没有的键也带上，避免历史内容被隐藏
    for (const [key, value] of Object.entries(overrides)) {
      if (!(key in result)) result[key] = value;
    }
    return result;
  }

  /** 只返回后台真正改过的块（前端自带默认值，没必要重复传 76KB） */
  async getOverrides(): Promise<Record<string, unknown>> {
    const rows = await db.select().from(contentBlocks);
    const blocks: Record<string, unknown> = {};
    for (const row of rows) blocks[row.key] = row.value;
    return blocks;
  }

  /** 默认值 + 覆盖值（需要完整内容时用） */
  async getAll(): Promise<Record<string, unknown>> {
    const rows = await db.select().from(contentBlocks);
    const blocks: Record<string, unknown> = {};
    for (const row of rows) blocks[row.key] = row.value;
    for (const [key, value] of Object.entries(SITE_DEFAULTS)) {
      if (!(key in blocks)) blocks[key] = value;
    }
    return blocks;
  }

  async get(key: string): Promise<unknown> {
    const rows = await db.select().from(contentBlocks).where(eq(contentBlocks.key, key)).limit(1);
    const base = SITE_DEFAULTS[key] ?? null;
    if (rows.length === 0) return base;
    return deepMerge(base, rows[0].value);
  }

  async set(key: string, value: unknown, userId?: string) {
    const rows = await db.select().from(contentBlocks).where(eq(contentBlocks.key, key)).limit(1);
    if (rows.length > 0) {
      await db
        .update(contentBlocks)
        .set({ value: value as never, updatedBy: userId ?? null, updatedAt: new Date().toISOString() })
        .where(eq(contentBlocks.key, key));
    } else {
      await db.insert(contentBlocks).values({
        id: randomUUID(),
        key,
        value: value as never,
        updatedBy: userId ?? null,
      });
    }
    this.version += 1;
  }

  /** 恢复某板块默认值 */
  async reset(key: string) {
    await db.delete(contentBlocks).where(eq(contentBlocks.key, key));
    this.version += 1;
  }

  /** seed / 启动时补齐默认块：只补最基础的 site.config，其余按需落库 */
  async ensureDefaults() {
    for (const key of ['site.config']) {
      const rows = await db.select().from(contentBlocks).where(eq(contentBlocks.key, key)).limit(1);
      if (rows.length === 0) {
        await db.insert(contentBlocks).values({
          id: randomUUID(),
          key,
          value: SITE_DEFAULTS[key] as never,
        });
      }
    }
  }
}

export const contentService = new ContentService();
