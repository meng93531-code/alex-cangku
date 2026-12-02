/**
 * 素材服务（图片上传）
 *
 * 上传即压缩：
 * - 长边压到 1600px（超过才缩）
 * - 统一转 WebP（quality 82）
 * - 另生成 480px 缩略图，列表页不拉大图
 *
 * 文件落在 storage/uploads/日期/ 下，通过 /static/ 前缀对外提供。
 * 备份打包 storage 目录时图片会一起带走。
 */
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { eq, desc, and, like } from 'drizzle-orm';
import { db } from '../db/index.js';
import { assets } from '../db/schema.js';
import { config } from '../config/index.js';
import { Errors } from '../utils/errors.js';

const MAX_EDGE = 1600;
const THUMB_EDGE = 480;

export type AssetRow = typeof assets.$inferSelect;

function dayDir(): string {
  const d = new Date();
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dir = path.join(config.storageDir, 'uploads', key);
  fs.mkdirSync(dir, { recursive: true });
  return `uploads/${key}`;
}

export interface SavedAsset {
  id: string;
  filename: string;
  url: string;
  thumbUrl: string | null;
  width: number;
  height: number;
  sizeBytes: number;
  originalSize: number;
  mime: string;
}

export class AssetService {
  /** 保存一张图片，返回可直接放进 <img src> 的地址 */
  async save(
    tenantId: string,
    buffer: Buffer,
    filename: string,
    mime: string,
    userId?: string,
  ): Promise<SavedAsset> {
    if (!mime.startsWith('image/')) throw Errors.VALIDATION_ERROR([{ message: '只支持图片文件' }]);

    const relDir = dayDir();
    const absDir = path.join(config.storageDir, relDir);
    const id = randomUUID();
    const base = id.replace(/-/g, '').slice(0, 16);

    let outName = `${base}.webp`;
    let thumbName: string | null = `${base}-thumb.webp`;
    let width = 0;
    let height = 0;

    try {
      const image = sharp(buffer, { failOn: 'none' });
      const meta = await image.metadata();
      width = meta.width ?? 0;
      height = meta.height ?? 0;

      const resized = image
        .rotate()
        .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true });

      const info = await resized.clone().webp({ quality: 82 }).toFile(path.join(absDir, outName));
      width = info.width;
      height = info.height;
      await image
        .rotate()
        .resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: 'cover', position: 'centre' })
        .webp({ quality: 75 })
        .toFile(path.join(absDir, thumbName));
    } catch {
      // SVG / 极少见格式交给 sharp 会失败，原样保存也能用
      const ext = path.extname(filename).toLowerCase() || '.bin';
      outName = `${base}${ext}`;
      thumbName = null;
      fs.writeFileSync(path.join(absDir, outName), buffer);
    }

    const url = `/static/${relDir}/${outName}`;
    const thumbUrl = thumbName ? `/static/${relDir}/${thumbName}` : url;
    const sizeBytes = fs.statSync(path.join(absDir, outName)).size;
    const storedMime = thumbName ? 'image/webp' : mime;

    await db.insert(assets).values({
      id,
      tenantId,
      filename: filename.slice(0, 200),
      path: `${relDir}/${outName}`,
      url,
      thumbUrl,
      width,
      height,
      sizeBytes,
      originalSize: buffer.length,
      mime: storedMime,
      uploadedBy: userId ?? null,
    });

    return { id, filename, url, thumbUrl, width, height, sizeBytes, originalSize: buffer.length, mime: storedMime };
  }

  async list(tenantId: string, opts: { keyword?: string; limit?: number; offset?: number } = {}) {
    const limit = Math.min(Math.max(opts.limit ?? 60, 1), 200);
    const offset = Math.max(opts.offset ?? 0, 0);
    const where = opts.keyword
      ? and(eq(assets.tenantId, tenantId), like(assets.filename, `%${opts.keyword}%`))
      : eq(assets.tenantId, tenantId);

    const items = await db
      .select()
      .from(assets)
      .where(where)
      .orderBy(desc(assets.createdAt))
      .limit(limit)
      .offset(offset);

    const total = (await db.select().from(assets).where(where)).length;
    return { items, total };
  }

  async remove(tenantId: string, id: string) {
    const rows = await db
      .select()
      .from(assets)
      .where(and(eq(assets.id, id), eq(assets.tenantId, tenantId)))
      .limit(1);
    if (rows.length === 0) throw Errors.NOT_FOUND('素材不存在');
    const row = rows[0];

    for (const rel of [row.path, row.thumbUrl?.replace('/static/', '')]) {
      if (!rel) continue;
      const abs = path.join(config.storageDir, rel);
      try {
        if (fs.existsSync(abs)) fs.unlinkSync(abs);
      } catch {
        /* 文件删不掉不影响记录清理 */
      }
    }
    await db.delete(assets).where(eq(assets.id, id));
    return { ok: true as const };
  }
}

export const assetService = new AssetService();
