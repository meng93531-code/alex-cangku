/**
 * 熔断状态持久化（SQLite 同步）
 *
 * 用原生 prepared statement，保证熔断状态变更立即落库、重启可恢复。
 */
import { sqlite } from '../../db/index.js';
import type { CircuitMeta, CircuitPersistence, CircuitState } from './circuit-breaker.js';

const toIso = (ms: number): string | null => (ms > 0 ? new Date(ms).toISOString() : null);
const fromIso = (value: unknown): number => {
  if (typeof value !== 'string' || !value) return 0;
  const t = Date.parse(value);
  return Number.isNaN(t) ? 0 : t;
};

let selectAllStmt: ReturnType<typeof sqlite.prepare> | null = null;
let upsertStmt: ReturnType<typeof sqlite.prepare> | null = null;
let deleteStmt: ReturnType<typeof sqlite.prepare> | null = null;

function selectAll() {
  selectAllStmt ??= sqlite.prepare('SELECT * FROM circuit_states');
  return selectAllStmt;
}

function upsert() {
  upsertStmt ??= sqlite.prepare(`
    INSERT INTO circuit_states
      (key, state, failures, half_open_attempts, opened_at, cooldown_until, last_failure_at, last_success_at, updated_at)
    VALUES
      (@key, @state, @failures, @halfOpenAttempts, @openedAt, @cooldownUntil, @lastFailureAt, @lastSuccessAt, @updatedAt)
    ON CONFLICT(key) DO UPDATE SET
      state = excluded.state,
      failures = excluded.failures,
      half_open_attempts = excluded.half_open_attempts,
      opened_at = excluded.opened_at,
      cooldown_until = excluded.cooldown_until,
      last_failure_at = excluded.last_failure_at,
      last_success_at = excluded.last_success_at,
      updated_at = excluded.updated_at
  `);
  return upsertStmt;
}

function removeStmt() {
  deleteStmt ??= sqlite.prepare('DELETE FROM circuit_states WHERE key = ?');
  return deleteStmt;
}

export function createCircuitPersistence(): CircuitPersistence {
  return {
    load(): CircuitMeta[] {
      try {
        const rows = (selectAll() as any).all() as Record<string, unknown>[];
        return rows.map((row) => ({
          key: String(row.key),
          state: (String(row.state) || 'closed') as CircuitState,
          failures: Number(row.failures ?? 0),
          openedAt: fromIso(row.opened_at),
          cooldownUntil: fromIso(row.cooldown_until),
          lastFailureAt: fromIso(row.last_failure_at),
          lastSuccessAt: fromIso(row.last_success_at),
          halfOpenAttempts: Number(row.half_open_attempts ?? 0),
          failStreak: Number(row.failures ?? 0),
        }));
      } catch {
        return [];
      }
    },

    save(meta: CircuitMeta) {
      upsert().run({
        key: meta.key,
        state: meta.state,
        failures: meta.failures,
        halfOpenAttempts: meta.halfOpenAttempts,
        openedAt: toIso(meta.openedAt),
        cooldownUntil: toIso(meta.cooldownUntil),
        lastFailureAt: toIso(meta.lastFailureAt),
        lastSuccessAt: toIso(meta.lastSuccessAt),
        updatedAt: new Date().toISOString(),
      });
    },

    remove(key: string) {
      removeStmt().run(key);
    },
  };
}
