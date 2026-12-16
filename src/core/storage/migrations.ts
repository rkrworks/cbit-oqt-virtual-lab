/**
 * Storage migration framework, starting with 0 -> 1.
 */
import { CURRENT_SCHEMA_VERSION, createEmptyStoreState, type StoreStateV1 } from './schema.js';

export interface Migration {
  readonly from: number;
  readonly to: number;
  readonly migrate: (input: Record<string, unknown>) => Record<string, unknown>;
}

/**
 * Migration 0 -> 1: upgrades unversioned or v0 payloads into schema v1 with all 8 namespaces.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    from: 0,
    to: 1,
    migrate: (input) => {
      const base = createEmptyStoreState();
      const experiments =
        input.experiments &&
        typeof input.experiments === 'object' &&
        !Array.isArray(input.experiments)
          ? (input.experiments as Record<string, unknown>)
          : {};
      return {
        ...base,
        experiments,
        schemaVersion: 1
      };
    }
  }
];

export function runMigrations(raw: unknown): StoreStateV1 | Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Cannot migrate non-object storage payload');
  }
  let current = { ...(raw as Record<string, unknown>) };
  let version = typeof current.schemaVersion === 'number' ? current.schemaVersion : 0;

  while (version < CURRENT_SCHEMA_VERSION) {
    const step = MIGRATIONS.find((m) => m.from === version);
    if (!step) {
      throw new Error(
        `No migration path from schemaVersion ${version} to ${CURRENT_SCHEMA_VERSION}`
      );
    }
    current = step.migrate(current);
    version = step.to;
  }

  return current;
}
