import 'dotenv/config';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import * as schema from './schema.js';

/**
 * 数据库连接（SQLite 文件库）
 *
 * - 零外部依赖，开箱即用
 * - 数据文件默认在 ./storage/inlook.db
 * - 同时导出原生 sqlite 句柄（熔断器持久化、备份等需要同步 API）
 */
const dbFile = process.env.DATABASE_FILE ?? './storage/inlook.db';
const absPath = path.resolve(dbFile);

mkdirSync(path.dirname(absPath), { recursive: true });

export const sqlite = new Database(absPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('busy_timeout = 5000');

export const db = drizzle(sqlite, { schema });
export { absPath as databasePath };
export * from './schema.js';
export type DB = typeof db;
