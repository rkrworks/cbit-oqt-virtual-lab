/**
 * Contract D: Versioned localStorage wrapper with:
 * - Single key "oqt-lab" with numeric schemaVersion
 * - Zod validation on load
 * - Quarantine of corrupt payloads to "oqt-lab-corrupt-<timestamp>"
 * - QuotaExceeded / disabled storage fallback to in-memory mode with listener notification
 * - Typed get / set / update per namespace
 */
import { runMigrations } from './migrations.js';
import {
  STORAGE_KEY,
  StoreStateV1Schema,
  createEmptyStoreState,
  type StoreNamespace,
  type StoreStateV1
} from './schema.js';

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LabStoreOptions {
  readonly backend?: StorageBackend | null;
  readonly onMemoryFallback?: (reason: string) => void;
  readonly now?: () => number;
}

export class LabStore {
  private state: StoreStateV1;
  private backend: StorageBackend | null;
  private memoryOnly = false;
  private fallbackReason: string | null = null;
  private readonly onMemoryFallback?: (reason: string) => void;
  private readonly now: () => number;

  constructor(options: LabStoreOptions = {}) {
    this.onMemoryFallback = options.onMemoryFallback;
    this.now = options.now ?? (() => Date.now());
    this.backend = options.backend !== undefined ? options.backend : this.detectLocalStorage();
    if (!this.backend) {
      this.enterMemoryFallback('localStorage is disabled or unavailable');
    }
    this.state = this.load();
  }

  private detectLocalStorage(): StorageBackend | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const probe = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch {
      return null;
    }
  }

  private enterMemoryFallback(reason: string): void {
    if (!this.memoryOnly) {
      this.memoryOnly = true;
      this.fallbackReason = reason;
      this.onMemoryFallback?.(reason);
    }
  }

  public isMemoryFallback(): boolean {
    return this.memoryOnly;
  }

  public getFallbackReason(): string | null {
    return this.fallbackReason;
  }

  private quarantine(rawValue: string): void {
    if (!this.backend || this.memoryOnly) return;
    const quarantineKey = `${STORAGE_KEY}-corrupt-${this.now()}`;
    try {
      this.backend.setItem(quarantineKey, rawValue);
      this.backend.removeItem(STORAGE_KEY);
    } catch {
      this.enterMemoryFallback('Failed to quarantine corrupt storage payload');
    }
  }

  private load(): StoreStateV1 {
    if (!this.backend || this.memoryOnly) {
      return createEmptyStoreState();
    }

    let raw: string | null = null;
    try {
      raw = this.backend.getItem(STORAGE_KEY);
    } catch {
      this.enterMemoryFallback('Unable to read from browser storage');
      return createEmptyStoreState();
    }

    if (raw === null || raw.trim() === '') {
      const fresh = createEmptyStoreState();
      this.persist(fresh);
      return fresh;
    }

    try {
      const parsedJson: unknown = JSON.parse(raw);
      const migrated = runMigrations(parsedJson);
      const validated = StoreStateV1Schema.parse(migrated);
      this.persist(validated);
      return validated;
    } catch {
      this.quarantine(raw);
      const fresh = createEmptyStoreState();
      this.persist(fresh);
      return fresh;
    }
  }

  private persist(next: StoreStateV1): void {
    if (!this.backend || this.memoryOnly) return;
    try {
      this.backend.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      this.enterMemoryFallback('Storage quota exceeded or write blocked');
    }
  }

  public get<K extends StoreNamespace>(namespace: K): StoreStateV1[K] {
    return structuredClone(this.state[namespace]);
  }

  public set<K extends StoreNamespace>(namespace: K, value: StoreStateV1[K]): void {
    const candidate: StoreStateV1 = {
      ...this.state,
      [namespace]: structuredClone(value)
    };
    const validated = StoreStateV1Schema.parse(candidate);
    this.state = validated;
    this.persist(this.state);
  }

  public update<K extends StoreNamespace>(
    namespace: K,
    updater: (current: StoreStateV1[K]) => StoreStateV1[K]
  ): StoreStateV1[K] {
    const currentCopy = this.get(namespace);
    const updated = updater(currentCopy);
    this.set(namespace, updated);
    return this.get(namespace);
  }

  public getSnapshot(): StoreStateV1 {
    return structuredClone(this.state);
  }
}
