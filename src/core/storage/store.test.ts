import { describe, expect, it, vi } from 'vitest';
import { runMigrations } from './migrations.js';
import { STORAGE_KEY } from './schema.js';
import { LabStore, type StorageBackend } from './store.js';

function createMemoryBackend(initial: Record<string, string> = {}): StorageBackend & {
  dump(): Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
    dump: () => Object.fromEntries(map.entries())
  };
}

describe('core/storage LabStore', () => {
  it('initializes all 8 typed namespaces under single key oqt-lab with schemaVersion 1', () => {
    const backend = createMemoryBackend();
    const store = new LabStore({ backend });
    const snap = store.getSnapshot();
    expect(snap.schemaVersion).toBe(1);
    expect(Object.keys(snap).sort()).toEqual([
      'calibrationLogs',
      'comparisons',
      'examAttempts',
      'experiments',
      'notebooks',
      'readingPracticeScores',
      'schemaVersion',
      'vivaCards',
      'warningLog'
    ]);

    store.update('experiments', (cur) => ({
      ...cur,
      'exp-01': { status: 'completed', readingsRecorded: 50, lastVisitedAt: '2026-12-16T00:00:00Z' }
    }));
    expect(store.get('experiments')['exp-01']?.status).toBe('completed');
    expect(backend.dump()[STORAGE_KEY]).toContain('"exp-01"');
  });

  it('migrates v0 payload to v1 cleanly (0 -> 1 migration)', () => {
    const v0Payload = JSON.stringify({
      experiments: {
        'exp-01': { status: 'in_progress', readingsRecorded: 3, lastVisitedAt: null }
      }
    });
    const backend = createMemoryBackend({ [STORAGE_KEY]: v0Payload });
    const store = new LabStore({ backend });
    expect(store.getSnapshot().schemaVersion).toBe(1);
    expect(store.get('experiments')['exp-01']?.readingsRecorded).toBe(3);
    expect(store.get('examAttempts')).toEqual([]);

    expect(() => runMigrations('not-an-object')).toThrow();
  });

  it('quarantines corrupt JSON to oqt-lab-corrupt-<timestamp> without crashing', () => {
    const backend = createMemoryBackend({ [STORAGE_KEY]: '{broken-json' });
    const store = new LabStore({ backend, now: () => 1700000000000 });
    expect(store.getSnapshot().schemaVersion).toBe(1);
    const dumped = backend.dump();
    expect(dumped['oqt-lab-corrupt-1700000000000']).toBe('{broken-json');
    expect(dumped[STORAGE_KEY]).toContain('"schemaVersion":1');
  });

  it('falls back to in-memory mode with banner callback on disabled storage or QuotaExceededError', () => {
    const onFallback = vi.fn();
    const memStore = new LabStore({ backend: null, onMemoryFallback: onFallback });
    expect(memStore.isMemoryFallback()).toBe(true);
    expect(memStore.getFallbackReason()).toContain('disabled');
    expect(onFallback).toHaveBeenCalledTimes(1);

    const onQuota = vi.fn();
    const failingBackend: StorageBackend = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        /* noop */
      }
    };
    const qStore = new LabStore({ backend: failingBackend, onMemoryFallback: onQuota });
    expect(qStore.isMemoryFallback()).toBe(true);
    expect(onQuota).toHaveBeenCalledTimes(1);
    // Still usable in memory
    qStore.set('warningLog', [{ message: 'unit check' }]);
    expect(qStore.get('warningLog')).toHaveLength(1);
  });
});
