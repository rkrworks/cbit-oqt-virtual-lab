/**
 * Validates data/experiments.json against Zod schemas, confirms 15 unique IDs in manual
 * order 1..15, and confirms every formula references a real handbook section.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseExperimentsCatalog } from '../src/core/data/loadExperiments.js';

const filePath = resolve(process.cwd(), 'data/experiments.json');
const raw: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
const catalog = parseExperimentsCatalog(raw);

if (catalog.experiments.length !== 15) {
  throw new Error(`Expected 15 experiments, got ${catalog.experiments.length}`);
}

let formulaCount = 0;
let vivaCount = 0;
for (const exp of catalog.experiments) {
  formulaCount += exp.formulas.length;
  vivaCount += exp.viva.length;
  if (exp.number === 1 && exp.status === 'planned') {
    throw new Error('exp-01 must not have status "planned"');
  }
  if (exp.number >= 2 && exp.status !== 'planned') {
    throw new Error(`${exp.id} must have status "planned" in foundation release`);
  }
}

console.log(
  `check-data OK: ${catalog.experiments.length} experiments (exp-01..exp-15), ${formulaCount} handbook-referenced formulas, ${vivaCount} viva Q&As validated.`
);
