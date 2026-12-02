import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// 当前使用 SQLite 文件库（无需 Docker / PostgreSQL）
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: {
    url: process.env.DATABASE_FILE ?? './storage/inlook.db',
  },
});
