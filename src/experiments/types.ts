/**
 * Contract B: ExperimentDefinition and ExperimentInstance.
 * Every experiment in src/experiments/ MUST conform to this interface.
 */
import type {
  ApparatusItem,
  CheckSpec,
  FormulaRef,
  ParameterSpec,
  VivaItem
} from '../core/data/schemas.js';
import type { Reading } from '../core/readings/reading.js';
import type { LabStore } from '../core/storage/store.js';

export type ExperimentStatus = 'planned' | 'alpha' | 'beta' | 'stable';

export interface ExperimentContext {
  readonly container: HTMLElement;
  readonly store: LabStore;
  readonly announce: (message: string) => void;
  readonly toast: (message: string, kind?: 'info' | 'success' | 'warning' | 'error') => void;
}

export interface ExperimentInstance {
  setParameter(key: string, value: number): void;
  takeReading(): Reading[];
  getScene?(): unknown;
  getDiagram?(): HTMLElement | HTMLCanvasElement | null;
  dispose(): void;
}

export interface ExperimentDefinition {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly subtitle: string;
  readonly category: string;
  readonly manualPage: number;
  readonly status: ExperimentStatus;
  readonly aim: string;
  readonly apparatus: readonly ApparatusItem[];
  readonly parameters: readonly ParameterSpec[];
  readonly checks: readonly CheckSpec[];
  readonly formulas: readonly FormulaRef[];
  readonly precautions: readonly string[];
  readonly viva: readonly VivaItem[];
  readonly theorySections: readonly { readonly heading: string; readonly body: string }[];
  readonly manualDiscrepancy: { readonly title: string; readonly body: string } | null;
  readonly samplePeriods: readonly number[];
  readonly sampleResult: string;
  mount(ctx: ExperimentContext): ExperimentInstance;
}
