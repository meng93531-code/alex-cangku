/**
 * 备份服务
 *
 * 做三件事：
 * 1. 每天自动备份数据库 + 站点文件（本地保留 30 天，可配）
 * 2. 可选把备份复制到"云同步目录"（OneDrive / 坚果云 / 百度网盘同步盘）
 * 3. 可选 PUT 上传到对象存储的预签名地址（R2 / OSS / S3 均可由外部生成）
 *
 * 恢复采用"写入 .restore 待办 + 重启生效"的方式，避免热替换把正在用的库写坏。
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, sqlite, databasePath } from '../db/index.js';
import { backups, systemConfig } from '../db/schema.js';
import { config } from '../config/index.js';

const execFileAsync = promisify(execFile);

export interface BackupOptions {
  copyToDir?: string;
  uploadUrl?: string;
  uploadToken?: string;
  retentionDays?: number;
}

export interface BackupResult {
  id: string;
  filename: string;
  sizeBytes: number;
  tableCount: number;
  rowCount: number;
  cloudUrl?: string;
}

const BACKUP_ROOT = () => path.resolve(config.storageDir, 'backups');

export class BackupService {
  /** 执行一次全量备份 */
  async run(options?: BackupOptions): Promise<BackupResult> {
    const opts = { ...(await this.readOptions()), ...(options ?? {}) };
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const workDir = path.join(BACKUP_ROOT(), stamp);
    await fsp.mkdir(workDir, { recursive: true });

    const id = randomUUID();
    const dbFile = path.join(workDir, 'inlook.db');

    // 1. 一致性备份数据库
    await sqlite.backup(dbFile);

    // 2. 复制站点文件（排除备份目录自身）
    const storageRoot = path.resolve(config.storageDir);
    const filesDir = path.join(workDir, 'files');
    await fsp.mkdir(filesDir, { recursive: true });
    for (const entry of await fsp.readdir(storageRoot, { withFileTypes: true })) {
      if (entry.name === 'backups' || entry.name.startsWith('inlook.db')) continue;
      await fsp.cp(path.join(storageRoot, entry.name), path.join(filesDir, entry.name), {
        recursive: true,
        force: true,
      });
    }

    // 3. 统计
    const { tableCount, rowCount } = this.stats();
    const dbSize = fs.statSync(dbFile).size;

    // 4. 打包（tar 失败就保留目录）
    let filename = stamp;
    const archivePath = path.join(BACKUP_ROOT(), `${stamp}.tar.gz`);
    let sizeBytes = dbSize;
    try {
      await execFileAsync('tar', ['-czf', archivePath, '-C', workDir, '.'], { windowsHide: true });
      sizeBytes = fs.statSync(archivePath).size;
      filename = `${stamp}.tar.gz`;
      await fsp.rm(workDir, { recursive: true, force: true });
    } catch {
      sizeBytes = await dirSize(workDir);
      filename = stamp;
    }

    // 5. 记录
    await db.insert(backups).values({
      id,
      filename,
      sizeBytes,
      tableCount,
      rowCount,
      status: 'completed',
    });

    // 6. 云同步
    let cloudUrl: string | undefined;
    try {
      cloudUrl = await this.pushToCloud(path.join(BACKUP_ROOT(), filename), filename, opts);
      if (cloudUrl) {
        await db.update(backups).set({ cloudUrl }).where(eq(backups.id, id));
      }
    } catch (err) {
      await db
        .update(backups)
        .set({ errorMessage: `云端上传失败：${err instanceof Error ? err.message : String(err)}` })
        .where(eq(backups.id, id));
    }

    // 7. 清理过期
    await this.cleanup(opts.retentionDays ?? 30);

    return { id, filename, sizeBytes, tableCount, rowCount, cloudUrl };
  }

  /** 备份记录列表 */
  async list(limit = 30) {
    const rows = await db.select().from(backups).limit(limit);
    return rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  /** 备份文件绝对路径 */
  resolveFile(filename: string) {
    const safe = path.basename(filename);
    const file = path.join(BACKUP_ROOT(), safe);
    if (!file.startsWith(path.resolve(BACKUP_ROOT()))) throw new Error('非法路径');
    return file;
  }

  /**
   * 准备恢复：把备份里的数据库写到 storage/inlook.db.restore，
   * 服务下次启动时检测并替换（替换前会再备份当前库）。
   */
  async prepareRestore(filename: string): Promise<{ pendingPath: string }> {
    const file = this.resolveFile(filename);
    if (!fs.existsSync(file)) throw new Error('备份文件不存在');

    let dbSource = file;
    if (file.endsWith('.tar.gz')) {
      const tmp = path.join(BACKUP_ROOT(), `.restore-${Date.now()}`);
      await fsp.mkdir(tmp, { recursive: true });
      await execFileAsync('tar', ['-xzf', file, '-C', tmp], { windowsHide: true });
      dbSource = path.join(tmp, 'inlook.db');
      if (!fs.existsSync(dbSource)) throw new Error('备份包中没有数据库文件');
    }

    const pending = `${databasePath}.restore`;
    await fsp.copyFile(dbSource, pending);
    return { pendingPath: pending };
  }

  /** 服务启动时调用：如果存在待恢复文件，先备份当前库再替换 */
  async applyPendingRestore(): Promise<boolean> {
    const pending = `${databasePath}.restore`;
    if (!fs.existsSync(pending)) return false;

    try {
      if (fs.existsSync(databasePath)) {
        await this.run({ retentionDays: 30 });
      }
    } catch {
      /* 当前库备份失败也继续恢复 */
    }

    try {
      sqlite.close();
    } catch {
      /* 已关闭 */
    }
    await fsp.copyFile(pending, databasePath);
    await fsp.rm(pending, { force: true });
    return true;
  }

  /** 每天 03:00 自动备份（由 index.ts 的定时器触发） */
  async maybeRunScheduled() {
    const enabled = await this.readConfigValue<boolean>('backup.auto_enabled', true);
    if (!enabled) return;

    const now = new Date();
    if (now.getHours() !== 3) return;

    const today = now.toISOString().slice(0, 10);
    const rows = await db.select().from(backups);
    if (rows.some((r) => r.createdAt.startsWith(today))) return;

    await this.run();
  }

  private stats() {
    try {
      const tables = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        .all() as { name: string }[];
      let rowCount = 0;
      for (const t of tables) {
        try {
          const row = sqlite.prepare(`SELECT COUNT(*) AS c FROM "${t.name}"`).get() as { c: number };
          rowCount += row.c;
        } catch {
          /* 忽略统计失败的表 */
        }
      }
      return { tableCount: tables.length, rowCount };
    } catch {
      return { tableCount: 0, rowCount: 0 };
    }
  }

  private async pushToCloud(file: string, filename: string, opts: BackupOptions): Promise<string | undefined> {
    // 方式一：复制到云同步目录（最简单可靠）
    if (opts.copyToDir) {
      await fsp.mkdir(opts.copyToDir, { recursive: true });
      const dest = path.join(opts.copyToDir, filename);
      await fsp.copyFile(file, dest);
      return `file://${dest}`;
    }

    // 方式二：PUT 到对象存储预签名地址
    if (opts.uploadUrl) {
      const body = await fsp.readFile(file);
      const resp = await fetch(opts.uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/gzip',
          ...(opts.uploadToken ? { Authorization: `Bearer ${opts.uploadToken}` } : {}),
        },
        body,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return opts.uploadUrl.split('?')[0];
    }

    return undefined;
  }

  private async cleanup(retentionDays: number) {
    const cutoff = Date.now() - retentionDays * 24 * 3600 * 1000;
    const rows = await db.select().from(backups);
    for (const row of rows) {
      if (Date.parse(row.createdAt) >= cutoff) continue;
      try {
        await fsp.rm(this.resolveFile(row.filename), { force: true, recursive: true });
      } catch {
        /* 文件可能已不存在 */
      }
      await db.delete(backups).where(eq(backups.id, row.id));
    }
  }

  private async readOptions(): Promise<BackupOptions> {
    const target = await this.readConfigValue<Record<string, unknown>>('backup.target', {});
    return {
      copyToDir: typeof target.copy_to_dir === 'string' ? target.copy_to_dir : undefined,
      uploadUrl: typeof target.upload_url === 'string' ? target.upload_url : undefined,
      uploadToken: typeof target.upload_token === 'string' ? target.upload_token : undefined,
      retentionDays:
        typeof target.retention_days === 'number' ? target.retention_days : 30,
    };
  }

  private async readConfigValue<T>(key: string, fallback: T): Promise<T> {
    try {
      const rows = await db.select().from(systemConfig).where(eq(systemConfig.key, key)).limit(1);
      const value = rows[0]?.value as unknown;
      return (value ?? fallback) as T;
    } catch {
      return fallback;
    }
  }
}

export const backupService = new BackupService();

async function dirSize(dir: string): Promise<number> {
  let total = 0;
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += await dirSize(full);
    else total += (await fsp.stat(full)).size;
  }
  return total;
}
