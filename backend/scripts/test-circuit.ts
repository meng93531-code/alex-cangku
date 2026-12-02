/**
 * 熔断器状态机测试（不依赖网络与 HTTP）
 *
 * 运行：npx tsx scripts/test-circuit.ts
 */
import {
  CircuitBreaker,
  type CircuitMeta,
  type CircuitPersistence,
} from '../src/services/ai-gateway/circuit-breaker.js';

const results: { name: string; ok: boolean; extra?: string }[] = [];
function check(name: string, cond: boolean, extra = '') {
  results.push({ name, ok: cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? `  — ${extra}` : ''}`);
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // 1. 快切：失败 1 次立即熔断
  const events: string[] = [];
  const cb = new CircuitBreaker(undefined, {
    failureThreshold: 1,
    retryTimes: 0,
    recoveryIntervalMs: 60,
    deadThresholdMs: 10_000,
  });
  cb.onEvent((_k, _m, e) => events.push(e));

  check('初始为 closed', cb.getState('line:a') === 'closed');
  check('初始可请求', cb.canAttempt('line:a') === true);

  cb.markFailure('line:a');
  check('失败 1 次即熔断', cb.getState('line:a') === 'open');
  check('熔断中拒绝请求', cb.canAttempt('line:a') === false);
  check('触发 circuit_open 事件', events.includes('circuit_open'));

  // 2. 到期回试
  await sleep(80);
  check('冷却到期可回试', cb.canAttempt('line:a') === true);
  check('状态进入 half_open', cb.getState('line:a') === 'half_open');

  // 3. 回试失败 → 退避加倍
  cb.markAttempt('line:a');
  cb.markFailure('line:a');
  const wait = cb.msUntilRetry('line:a');
  check('回试失败重新熔断', cb.getState('line:a') === 'open');
  check('冷却时间指数退避（≥100ms）', wait >= 100, `${wait}ms`);

  // 4. 回试成功 → 恢复
  await sleep(220);
  cb.markAttempt('line:a');
  cb.markSuccess('line:a');
  check('回试成功恢复 closed', cb.getState('line:a') === 'closed');
  check('触发 recover 事件', events.includes('recover'));

  // 5. 持久化：重启后状态不丢
  const mem = new Map<string, CircuitMeta>();
  const persist: CircuitPersistence = {
    load: () => [...mem.values()],
    save: (m) => mem.set(m.key, m),
    remove: (k) => mem.delete(k),
  };
  const cb2 = new CircuitBreaker(persist, { failureThreshold: 1, recoveryIntervalMs: 60_000 });
  cb2.markFailure('line:b');
  check('熔断状态已落库', mem.get('line:b')?.state === 'open');

  const cb3 = new CircuitBreaker(persist, { failureThreshold: 1, recoveryIntervalMs: 60_000 });
  check('新建实例恢复熔断状态', cb3.getState('line:b') === 'open');

  // 6. 持续熔断判定 dead
  const cb4 = new CircuitBreaker(undefined, {
    failureThreshold: 1,
    recoveryIntervalMs: 5,
    deadThresholdMs: 20,
    deadProbeIntervalMs: 60_000,
  });
  cb4.markFailure('line:c');
  await sleep(40);
  check('长时间熔断判定 dead', cb4.getState('line:c') === 'dead');
  check('dead 冷却内不请求', cb4.canAttempt('line:c') === false);

  // 7. 手动复位
  cb4.reset('line:c');
  check('手动复位恢复 closed', cb4.getState('line:c') === 'closed');

  const failed = results.filter((r) => !r.ok);
  console.log(`\n共 ${results.length} 项，通过 ${results.length - failed.length}，失败 ${failed.length}`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
