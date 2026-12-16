import { createPlannedExperimentDefinition } from '../plannedStub.js';
import type { ExperimentDefinition } from '../types.js';

export function createExp03Definition(): ExperimentDefinition {
  return createPlannedExperimentDefinition('exp-03');
}
