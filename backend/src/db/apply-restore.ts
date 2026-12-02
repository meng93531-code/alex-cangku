/**
 * 应用待恢复的数据库
 *
 * 后台点"恢复"只会把备份写到 storage/inlook.db.restore。
 * 必须停服后执行本脚本（npm run db:restore），避免替换正在使用的库。
 *
 * 流程：备份当前库 → 用 pending 覆盖 → 提示重启。
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dbFile = path.resolve(process.env.DATABASE_FILE ?? './storage/inlook.db');
const pending = `${dbFile}.restore`;

if (!fs.existsSync(pending)) {
  console.log('没有待恢复的备份（未找到 inlook.db.restore）');
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const safety = `${dbFile}.before-restore-${stamp}`;

if (fs.existsSync(dbFile)) {
  fs.copyFileSync(dbFile, safety);
  console.log(`已备份当前库：${safety}`);
}

fs.copyFileSync(pending, dbFile);
fs.rmSync(pending, { force: true });
// 清理 WAL，避免旧日志污染恢复后的库
for (const suffix of ['-wal', '-shm']) {
  const f = `${dbFile}${suffix}`;
  if (fs.existsSync(f)) fs.rmSync(f, { force: true });
}

console.log('✓ 数据库已恢复，请重启后端服务。');
