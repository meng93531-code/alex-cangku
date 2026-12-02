/**
 * 熔断器（Circuit Breaker）
 *
 * 策略可配置，默认按"快切"：
 * - 失败 1 次立即熔断，不原地重试（用户等待最短）
 * - 熔断后 30 秒回试一次
 * - 回试成功 → 恢复，切回主线路
 * - 回试失败 → 继续熔断，冷却时间指数退避（30s → 60s → 120s，上限 5 分钟）
 * - 持续熔断 10 分钟 → 判定 dead 并告警；dead 后每 5 分钟才探测一次
 *
 * 状态持久化：通过 CircuitPersistence 注入，重启后从数据库恢复。
 */
export type CircuitState = 'closed' | 'open' | 'half_open' | 'dead';

export interface CircuitPolicy {
  /** 连续失败多少次触发熔断 */
  failureThreshold: number;
  /** 同一线路原地重试次数（0 表示直接切下一条） */
  retryTimes: number;
  /** 原地重试间隔 */
  retryDelayMs: number;
  /** 熔断后多久允许回试 */
  recoveryIntervalMs: number;
  /** 持续熔断多久判定 dead */
  deadThresholdMs: number;
  /** dead 后多久探测一次 */
  deadProbeIntervalMs: number;
  /** 指数退避上限 */
  maxBackoffMs: number;
}

export const FAST_SWITCH_POLICY: CircuitPolicy = {
  failureThreshold: 1,
  retryTimes: 0,
  retryDelayMs: 0,
  recoveryIntervalMs: 30_000,
  deadThresholdMs: 10 * 60_000,
  deadProbeIntervalMs: 5 * 60_000,
  maxBackoffMs: 5 * 60_000,
};

export interface CircuitMeta {
  key: string;
  state: CircuitState;
  failures: number;
  openedAt: number;
  cooldownUntil: number;
  lastFailureAt: number;
  lastSuccessAt: number;
  halfOpenAttempts: number;
  failStreak: number;
}

export interface CircuitPersistence {
  load(): CircuitMeta[];
  save(meta: CircuitMeta): void;
  remove(key: string): void;
}

export type CircuitEvent =
  | 'circuit_open'
  | 'half_open'
  | 'recover'
  | 'dead'
  | 'probe_fail'
  | 'manual_reset';

const DEFAULT_META = (key: string): CircuitMeta => ({
  key,
  state: 'closed',
  failures: 0,
  openedAt: 0,
  cooldownUntil: 0,
  lastFailureAt: 0,
  lastSuccessAt: Date.now(),
  halfOpenAttempts: 0,
  failStreak: 0,
});

export class CircuitBreaker {
  private store = new Map<string, CircuitMeta>();
  private listeners: ((key: string, meta: CircuitMeta, event: CircuitEvent) => void)[] = [];
  private policy: CircuitPolicy;

  constructor(
    private persist?: CircuitPersistence,
    policy?: Partial<CircuitPolicy>,
  ) {
    this.policy = { ...FAST_SWITCH_POLICY, ...(policy ?? {}) };
    this.restore();
  }

  /** 启动时从持久层恢复 */
  private restore() {
    if (!this.persist) return;
    try {
      for (const meta of this.persist.load()) {
        this.store.set(meta.key, meta);
      }
    } catch {
      /* 恢复失败按空状态启动 */
    }
  }

  setPolicy(policy: Partial<CircuitPolicy>) {
    this.policy = { ...this.policy, ...policy };
  }

  getPolicy(): CircuitPolicy {
    return { ...this.policy };
  }

  onEvent(fn: (key: string, meta: CircuitMeta, event: CircuitEvent) => void) {
    this.listeners.push(fn);
  }

  private emit(key: string, meta: CircuitMeta, event: CircuitEvent) {
    for (const fn of this.listeners) {
      try {
        fn(key, { ...meta }, event);
      } catch {
        /* 监听器异常不影响主流程 */
      }
    }
  }

  private ensure(key: string): CircuitMeta {
    let meta = this.store.get(key);
    if (!meta) {
      meta = DEFAULT_META(key);
      this.store.set(key, meta);
    }
    return meta;
  }

  private commit(meta: CircuitMeta) {
    this.store.set(meta.key, meta);
    try {
      this.persist?.save(meta);
    } catch {
      /* 落库失败不影响内存态 */
    }
  }

  /**
   * 读取状态，并在读取时推进状态机：
   * OPEN 到期 → HALF_OPEN；OPEN 超时 → DEAD
   */
  getState(key: string): CircuitState {
    const meta = this.ensure(key);
    const now = Date.now();

    if (meta.state === 'open') {
      if (now - meta.openedAt >= this.policy.deadThresholdMs) {
        meta.state = 'dead';
        meta.cooldownUntil = now + this.policy.deadProbeIntervalMs;
        this.commit(meta);
        this.emit(key, meta, 'dead');
        return 'dead';
      }
      if (now >= meta.cooldownUntil) {
        meta.state = 'half_open';
        meta.halfOpenAttempts = 0;
        this.commit(meta);
        this.emit(key, meta, 'half_open');
        return 'half_open';
      }
    }

    if (meta.state === 'dead' && now >= meta.cooldownUntil) {
      return 'dead'; // 到点后由 canAttempt 放行一次探测
    }

    return meta.state;
  }

  /** 是否可对该线路发起请求（HALF_OPEN / DEAD 到点会放行一次探测） */
  canAttempt(key: string): boolean {
    const meta = this.ensure(key);
    const state = this.getState(key);

    if (state === 'closed' || state === 'half_open') return true;
    if (state === 'dead') {
      if (Date.now() >= meta.cooldownUntil) {
        meta.halfOpenAttempts = 0;
        return true;
      }
      return false;
    }
    return false;
  }

  /** 距离下次可回试的毫秒数 */
  msUntilRetry(key: string): number {
    const meta = this.ensure(key);
    if (meta.state === 'closed') return 0;
    if (meta.state === 'open' || meta.state === 'dead') {
      return Math.max(0, meta.cooldownUntil - Date.now());
    }
    return 0;
  }

  markAttempt(key: string) {
    const meta = this.ensure(key);
    if (meta.state === 'half_open' || meta.state === 'dead') {
      meta.halfOpenAttempts += 1;
      // 探测也算一次尝试，先占用时间窗，避免并发打满
      meta.cooldownUntil = Date.now() + this.policy.recoveryIntervalMs;
      this.commit(meta);
    }
  }

  markSuccess(key: string) {
    const meta = this.ensure(key);
    const recovering = meta.state !== 'closed';
    meta.state = 'closed';
    meta.failures = 0;
    meta.failStreak = 0;
    meta.openedAt = 0;
    meta.cooldownUntil = 0;
    meta.halfOpenAttempts = 0;
    meta.lastSuccessAt = Date.now();
    this.commit(meta);
    if (recovering) this.emit(key, meta, 'recover');
  }

  markFailure(key: string) {
    const meta = this.ensure(key);
    const now = Date.now();
    meta.failures += 1;
    meta.failStreak += 1;
    meta.lastFailureAt = now;

    const wasRecovering = meta.state === 'half_open' || meta.state === 'dead';

    if (wasRecovering) {
      // 回试失败 → 冷却时间指数退避
      const backoff = Math.min(
        this.policy.recoveryIntervalMs * 2 ** Math.max(0, meta.failStreak - 1),
        this.policy.maxBackoffMs,
      );
      meta.state = 'open';
      meta.openedAt = meta.openedAt || now;
      meta.cooldownUntil = now + backoff;
      meta.halfOpenAttempts = 0;
      this.commit(meta);
      this.emit(key, meta, 'probe_fail');
      return;
    }

    if (meta.state === 'closed' && meta.failures >= this.policy.failureThreshold) {
      meta.state = 'open';
      meta.openedAt = now;
      meta.cooldownUntil = now + this.policy.recoveryIntervalMs;
      meta.halfOpenAttempts = 0;
      this.commit(meta);
      this.emit(key, meta, 'circuit_open');
    }
  }

  /** 管理后台：手动复位 */
  reset(key: string) {
    const meta = this.ensure(key);
    meta.state = 'closed';
    meta.failures = 0;
    meta.failStreak = 0;
    meta.openedAt = 0;
    meta.cooldownUntil = 0;
    meta.halfOpenAttempts = 0;
    meta.lastSuccessAt = Date.now();
    this.commit(meta);
    this.emit(key, meta, 'manual_reset');
  }

  /** 删除某条线路的状态（线路被删时） */
  drop(key: string) {
    this.store.delete(key);
    this.persist?.remove(key);
  }

  /** 管理后台：全量快照 */
  snapshot(): Record<string, CircuitMeta> {
    const out: Record<string, CircuitMeta> = {};
    for (const [key, meta] of this.store) out[key] = { ...meta, state: this.getState(key) };
    return out;
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
