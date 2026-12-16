import { createPlannedExperimentDefinition } from '../plannedStub.js';
import type { ExperimentDefinition } from '../types.js';

export function createExp15Definition(): ExperimentDefinition {
  return createPlannedExperimentDefinition('exp-15');
}
