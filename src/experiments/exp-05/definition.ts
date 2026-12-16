import { createPlannedExperimentDefinition } from '../plannedStub.js';
import type { ExperimentDefinition } from '../types.js';

export function createExp05Definition(): ExperimentDefinition {
  return createPlannedExperimentDefinition('exp-05');
}
