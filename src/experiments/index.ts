import type { AppRegistry } from '../app/registry.js';
import { createExp01Definition } from './exp-01-torsional-pendulum/definition.js';
import { createExp02Definition } from './exp-02/definition.js';
import { createExp03Definition } from './exp-03/definition.js';
import { createExp04Definition } from './exp-04/definition.js';
import { createExp05Definition } from './exp-05/definition.js';
import { createExp06Definition } from './exp-06/definition.js';
import { createExp07Definition } from './exp-07/definition.js';
import { createExp08Definition } from './exp-08/definition.js';
import { createExp09Definition } from './exp-09/definition.js';
import { createExp10Definition } from './exp-10/definition.js';
import { createExp11Definition } from './exp-11/definition.js';
import { createExp12Definition } from './exp-12/definition.js';
import { createExp13Definition } from './exp-13/definition.js';
import { createExp14Definition } from './exp-14/definition.js';
import { createExp15Definition } from './exp-15/definition.js';

export function registerAllExperiments(registry: AppRegistry): void {
  registry.registerExperiment(createExp01Definition());
  registry.registerExperiment(createExp02Definition());
  registry.registerExperiment(createExp03Definition());
  registry.registerExperiment(createExp04Definition());
  registry.registerExperiment(createExp05Definition());
  registry.registerExperiment(createExp06Definition());
  registry.registerExperiment(createExp07Definition());
  registry.registerExperiment(createExp08Definition());
  registry.registerExperiment(createExp09Definition());
  registry.registerExperiment(createExp10Definition());
  registry.registerExperiment(createExp11Definition());
  registry.registerExperiment(createExp12Definition());
  registry.registerExperiment(createExp13Definition());
  registry.registerExperiment(createExp14Definition());
  registry.registerExperiment(createExp15Definition());
}
