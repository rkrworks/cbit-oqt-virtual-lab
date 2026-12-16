import { createPlannedExperimentDefinition } from '../plannedStub.js';
import type { ExperimentDefinition } from '../types.js';

export function createExp10Definition(): ExperimentDefinition {
  return createPlannedExperimentDefinition('exp-10');
}
