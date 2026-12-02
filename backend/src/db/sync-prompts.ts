/**
 * 提示词同步脚本
 *
 * 把 seed.ts 里定义的最新提示词写入数据库：
 * - 已存在同名模板 → 覆盖内容并版本号 +1（保留历史可回滚）
 * - 不存在 → 新建并设为生效
 *
 * 运行：npm run sync:prompts
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { eq, and } from 'drizzle-orm';
import { db } from './index.js';
import { tenants, promptTemplates, activePrompts } from './schema.js';
import { PROMPT_SEEDS } from './prompt-seeds.js';

async function main() {
  const tenantRows = await db.select().from(tenants).limit(1);
  if (tenantRows.length === 0) {
    console.error('尚未初始化租户，请先运行 npm run seed');
    process.exit(1);
  }
  const tenantId = tenantRows[0].id;

  for (const seed of PROMPT_SEEDS) {
    const existing = await db
      .select()
      .from(promptTemplates)
      .where(and(eq(promptTemplates.tenantId, tenantId), eq(promptTemplates.nodeType, seed.nodeType)))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      // 内容没变就跳过，避免无意义升版本（系统提示词与用户模板都要比）
      if (current.systemPrompt === seed.systemPrompt && (current.userTemplate ?? '') === (seed.userTemplate ?? '')) {
        console.log(`  跳过（内容一致）：${seed.name}`);
        continue;
      }
      await db
        .update(promptTemplates)
        .set({
          name: seed.name,
          systemPrompt: seed.systemPrompt,
          userTemplate: seed.userTemplate ?? null,
          version: current.version + 1,
          status: 'active',
          updatedAt: new Date().toISOString(),
        })
        .where(eq(promptTemplates.id, current.id));
      console.log(`  已更新 v${current.version} → v${current.version + 1}：${seed.name}`);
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

    const actives = await db
      .select()
      .from(activePrompts)
      .where(and(eq(activePrompts.tenantId, tenantId), eq(activePrompts.nodeType, seed.nodeType)))
      .limit(1);

    if (actives.length === 0) {
      await db.insert(activePrompts).values({
        id: randomUUID(),
        tenantId,
        nodeType: seed.nodeType,
        promptId,
      });
    }
    console.log(`  已新建：${seed.name}`);
  }

  console.log('\n提示词同步完成。');
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('同步失败：', err);
    process.exit(1);
  });
