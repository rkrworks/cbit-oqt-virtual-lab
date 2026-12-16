/**
 * Contract D: Versioned Store Schema (v1) with all 8 typed namespaces.
 */
import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'oqt-lab';

export const ExperimentProgressSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed']).default('not_started'),
  readingsRecorded: z.number().int().min(0).default(0),
  lastVisitedAt: z.string().nullable().default(null)
});

export const StoreStateV1Schema = z.object({
  schemaVersion: z.literal(1),
  experiments: z.record(z.string(), ExperimentProgressSchema),
  examAttempts: z.array(z.record(z.string(), z.unknown())),
  calibrationLogs: z.array(z.record(z.string(), z.unknown())),
  vivaCards: z.record(z.string(), z.record(z.string(), z.unknown())),
  comparisons: z.array(z.record(z.string(), z.unknown())),
  notebooks: z.record(z.string(), z.record(z.string(), z.unknown())),
  warningLog: z.array(z.record(z.string(), z.unknown())),
  readingPracticeScores: z.array(z.record(z.string(), z.unknown()))
});

export type StoreStateV1 = z.infer<typeof StoreStateV1Schema>;

export type StoreNamespace = Exclude<keyof StoreStateV1, 'schemaVersion'>;

export function createEmptyStoreState(): StoreStateV1 {
  return {
    schemaVersion: 1,
    experiments: {},
    examAttempts: [],
    calibrationLogs: [],
    vivaCards: {},
    comparisons: [],
    notebooks: {},
    warningLog: [],
    readingPracticeScores: []
  };
}
