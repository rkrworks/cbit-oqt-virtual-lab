import { createPlannedExperimentDefinition } from '../plannedStub.js';
import type { ExperimentDefinition } from '../types.js';

export function createExp11Definition(): ExperimentDefinition {
  return createPlannedExperimentDefinition('exp-11');
}
