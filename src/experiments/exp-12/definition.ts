import { createPlannedExperimentDefinition } from '../plannedStub.js';
import type { ExperimentDefinition } from '../types.js';

export function createExp12Definition(): ExperimentDefinition {
  return createPlannedExperimentDefinition('exp-12');
}
