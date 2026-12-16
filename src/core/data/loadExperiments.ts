/**
 * Loads and validates data/experiments.json at boot using Zod.
 * Bundled statically so zero runtime external network calls are made.
 */
import rawCatalog from '../../../data/experiments.json';
import { ExperimentsCatalogSchema, type ExperimentsCatalog } from './schemas.js';

let cachedCatalog: ExperimentsCatalog | null = null;

export function parseExperimentsCatalog(raw: unknown): ExperimentsCatalog {
  const parsed = ExperimentsCatalogSchema.parse(raw);

  // Verify unique IDs and strict manual order 1..15
  const seen = new Set<string>();
  for (let i = 0; i < parsed.experiments.length; i++) {
    const exp = parsed.experiments[i];
    if (!exp) continue;
    const expectedNum = i + 1;
    const expectedId = `exp-${String(expectedNum).padStart(2, '0')}`;
    if (exp.number !== expectedNum || exp.id !== expectedId) {
      throw new Error(
        `Catalog ordering mismatch at index ${i}: expected ${expectedId} (#${expectedNum}), got ${exp.id} (#${exp.number})`
      );
    }
    if (seen.has(exp.id)) {
      throw new Error(`Duplicate experiment id: ${exp.id}`);
    }
    seen.add(exp.id);
  }
  return parsed;
}

export function loadExperiments(): ExperimentsCatalog {
  if (!cachedCatalog) {
    cachedCatalog = parseExperimentsCatalog(rawCatalog);
  }
  return cachedCatalog;
}

export function resetExperimentsCache(): void {
  cachedCatalog = null;
}
