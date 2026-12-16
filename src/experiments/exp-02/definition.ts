import { createPlannedExperimentDefinition } from '../plannedStub.js';
import type { ExperimentDefinition } from '../types.js';

export function createExp02Definition(): ExperimentDefinition {
  return createPlannedExperimentDefinition('exp-02');
}
