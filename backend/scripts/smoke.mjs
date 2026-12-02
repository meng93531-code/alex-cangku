/**
 * 全链路冒烟测试
 *
 * 运行：node scripts/smoke.mjs
 * 前提：后端已在 3001 端口启动，且执行过 npm run seed
 */
const BASE = process.env.BASE ?? 'http://127.0.0.1:3001';
const EMAIL = process.env.SMOKE_EMAIL ?? 'admin@yingnuoke.com';
const PASSWORD = process.env.SMOKE_PASSWORD;
if (!PASSWORD) {
  console.error('缺少 SMOKE_PASSWORD：请用环境变量传入管理员密码，例如');
  console.error('  SMOKE_PASSWORD=你的密码 node scripts/smoke.mjs');
  process.exit(1);
}

let token = '';
const results = [];

function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? `  — ${extra}` : ''}`);
}

async function api(path, { method = 'GET', body, auth = true } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function main() {
  // 1. 健康检查
  const health = await api('/api/health', { auth: false });
  check('健康检查', health.status === 200 && health.data.status === 'ok', JSON.stringify(health.data));

  // 2. 登录
  const login = await api('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: { email: EMAIL, password: PASSWORD },
  });
  check('管理员登录', login.status === 200 && !!login.data.accessToken, `status=${login.status}`);
  token = login.data?.accessToken ?? '';
  if (!token) throw new Error('登录失败，后续无法继续');

  // 3. 总览
  const overview = await api('/api/admin/overview');
  check(
    '后台总览',
    overview.status === 200 && Array.isArray(overview.data.lines),
    `线路 ${overview.data?.lines?.length ?? 0} 条，策略恢复间隔 ${overview.data?.policy?.recoveryIntervalMs}ms`,
  );
  check('总览包含额度信息', typeof overview.data?.metrics?.quotaLimit === 'number');

  // 4. 提示词列表
  const prompts = await api('/api/admin/prompts');
  const items = prompts.data?.items ?? [];
  const node = items.find((p) => p.nodeType === 'text-to-image' && p.isActive) ?? items.find((p) => p.nodeType === 'text-to-image');
  check('提示词列表', prompts.status === 200 && items.length > 0, `共 ${items.length} 个版本`);
  check('提示词含 AB 字段', node && typeof node.callCount === 'number' && typeof node.trafficWeight === 'number');

  if (!node) throw new Error('没有 text-to-image 提示词，无法测试生成链路');

  // 5. 生成（mock，验证提示词被读取）
  const beforeCalls = node.callCount ?? 0;
  const gen1 = await api('/api/generate', {
    method: 'POST',
    body: { capability: 'text-to-image', prompt: '一张干净的白色背景产品主图', mock: true, async: false },
  });
  check(
    '生成成功（mock）',
    gen1.status === 200 && gen1.data.status === 'completed',
    `status=${gen1.status} 线路=${gen1.data?.meta?.lineName ?? '-'} 提示词v${gen1.data?.meta?.promptVersion ?? '-'}`,
  );
  check('生成结果带提示词版本', typeof gen1.data?.meta?.promptVersion === 'number');

  const after = await api('/api/admin/prompts');
  const nodeAfter = (after.data?.items ?? []).find((p) => p.id === node.id);
  check(
    '提示词命中计数增加（证明真读了提示词）',
    (nodeAfter?.callCount ?? 0) > beforeCalls,
    `${beforeCalls} → ${nodeAfter?.callCount ?? 0}`,
  );

  // 6. 热切换：改内容后立即生成
  const original = node.systemPrompt;
  const patched = `${original}\n\n[冒烟标记] 本次修改用于验证热切换。`;
  const patch = await api(`/api/admin/prompts/${node.id}`, {
    method: 'PATCH',
    body: { systemPrompt: patched },
  });
  check('提示词热更新接口', patch.status === 200 && patch.data.ok);

  const gen2 = await api('/api/generate', {
    method: 'POST',
    body: { capability: 'text-to-image', prompt: '热切换验证：蓝色背景', mock: true, async: false },
  });
  check('热更新后立即生成成功', gen2.status === 200, `status=${gen2.status}`);

  // 还原提示词
  await api(`/api/admin/prompts/${node.id}`, { method: 'PATCH', body: { systemPrompt: original } });

  // 7. 灰度：新建一个 100% 权重的候选版本
  const canary = await api('/api/admin/prompts', {
    method: 'POST',
    body: {
      name: `灰度测试 v${Date.now()} `,
      nodeType: 'text-to-image',
      systemPrompt: `${original}\n\n[灰度版本] 这是用于验证分流的新版本。`,
      trafficWeight: 100,
    },
  });
  check('创建灰度版本', canary.status === 201 && !!canary.data.id, `v${canary.data?.version}`);

  if (canary.data?.id) {
    for (let i = 0; i < 3; i += 1) {
      await api('/api/generate', {
        method: 'POST',
        body: { capability: 'text-to-image', prompt: `灰度分流验证 ${i}`, mock: true, async: false },
      });
    }
    const afterRoll = await api('/api/admin/prompts');
    const canaryRow = (afterRoll.data?.items ?? []).find((p) => p.id === canary.data.id);
    check('灰度版本接到流量', (canaryRow?.callCount ?? 0) > 0, `命中 ${canaryRow?.callCount ?? 0} 次`);
    // 关闭灰度，避免影响正式流量
    await api(`/api/admin/prompts/${canary.data.id}`, { method: 'PATCH', body: { trafficWeight: 0 } });
  }

  // 8. 熔断策略
  const policy = await api('/api/admin/policy');
  check(
    '熔断策略读取',
    policy.status === 200 && policy.data.policy.failureThreshold === 1 && policy.data.policy.recoveryIntervalMs === 30000,
    JSON.stringify(policy.data?.policy),
  );
  const policyPatch = await api('/api/admin/policy', { method: 'PATCH', body: { recoveryIntervalMs: 30000 } });
  check('熔断策略热改', policyPatch.status === 200 && policyPatch.data.policy.recoveryIntervalMs === 30000);

  // 9. 内容热切换（公开接口只回覆盖值，完整内容从后台拿）
  const adminContent = await api('/api/admin/content');
  check(
    '官网内容块齐全',
    adminContent.status === 200 && !!adminContent.data.blocks?.['site.config'],
    Object.keys(adminContent.data?.blocks ?? {}).join(','),
  );
  const contentPut = await api('/api/admin/content/site.config', {
    method: 'PUT',
    body: { value: { ...adminContent.data.blocks['site.config'], brand: '英诺克（冒烟测试）' } },
  });
  check('内容后台可写', contentPut.status === 200 && contentPut.data.ok);
  const contentAfter = await api('/api/content', { auth: false });
  check('内容写入后公开接口可见', contentAfter.data?.blocks?.['site.config']?.brand === '英诺克（冒烟测试）');
  const contentReset = await api('/api/admin/site-content/site.config/reset', { method: 'POST' });
  check('内容恢复默认', contentReset.status === 200);

  // 10. 备份
  const backup = await api('/api/admin/backups', { method: 'POST' });
  check(
    '手动备份',
    backup.status === 200 && backup.data.filename,
    `${backup.data?.filename} ${Math.round((backup.data?.sizeBytes ?? 0) / 1024)}KB，${backup.data?.tableCount} 张表 / ${backup.data?.rowCount} 行`,
  );
  const backupList = await api('/api/admin/backups');
  check('备份列表', backupList.status === 200 && (backupList.data?.items?.length ?? 0) > 0);

  // 11. 审计日志
  const audit = await api('/api/admin/audit');
  check('审计日志', audit.status === 200 && (audit.data?.items?.length ?? 0) > 0, `${audit.data?.items?.length ?? 0} 条`);

  // 12. 线索（公开提交）
  const contact = await api('/api/contact', {
    method: 'POST',
    auth: false,
    body: {
      name: '冒烟测试客户',
      company: '测试公司',
      contact: '13800000000',
      email: 'smoke@example.com',
      interestedServices: ['agent'],
      message: '这是一条冒烟测试线索',
    },
  });
  check('官网线索提交', contact.status === 201 && !!contact.data.leadId);

  // 13. 平台客户列表
  const tenants = await api('/api/admin/tenants');
  check('平台客户列表', tenants.status === 200 && Array.isArray(tenants.data.items));

  // 14. 用量
  const usage = await api('/api/usage');
  check('用量查询', usage.status === 200 && typeof usage.data.used === 'number', JSON.stringify(usage.data));

  // 15. 未登录防护
  const noAuth = await fetch(`${BASE}/api/admin/overview`);
  check('后台接口拒绝未登录', noAuth.status === 401, `status=${noAuth.status}`);

  const failed = results.filter((r) => !r.ok);
  console.log(`\n共 ${results.length} 项，通过 ${results.length - failed.length}，失败 ${failed.length}`);
  if (failed.length > 0) {
    console.log('失败项：');
    for (const f of failed) console.log(`  - ${f.name} ${f.extra}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('冒烟测试异常：', err);
  process.exit(1);
});
