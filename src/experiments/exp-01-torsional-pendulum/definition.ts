/**
 * Experiment 01: Error Analysis – Torsional Pendulum (ExperimentDefinition)
 */
import { loadExperiments } from '../../core/data/loadExperiments.js';
import type { ExperimentDefinition } from '../types.js';
import { mountExp01View } from './view.js';

export function createExp01Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-01');
  if (!record) {
    throw new Error('Missing exp-01 metadata in data/experiments.json');
  }
  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountExp01View(def, ctx);
    }
  };
  return def;
}
