/**
 * Contract C: Feature & Experiment Registration Registry.
 * Features mount into their own route and communicate ONLY through the store or registry
 * (never by importing another feature directly).
 */
import type { LabStore } from '../core/storage/store.js';
import type { ExperimentDefinition } from '../experiments/types.js';
import type { ToastKind } from '../ui/components/Toast.js';
import type { ThemeController } from './theme.js';

export interface FeatureContext {
  readonly container: HTMLElement;
  readonly store: LabStore;
  readonly announce: (message: string) => void;
  readonly toast: (message: string, kind?: ToastKind) => void;
  readonly experiments: readonly ExperimentDefinition[];
  readonly theme: ThemeController;
}

export interface FeatureCleanup {
  dispose?(): void;
}

export interface FeatureDefinition {
  readonly id: string;
  readonly title: string;
  readonly route: string;
  readonly requires?: readonly string[];
  mount(ctx: FeatureContext): FeatureCleanup | undefined;
}

export class AppRegistry {
  private readonly features = new Map<string, FeatureDefinition>();
  private readonly experiments = new Map<string, ExperimentDefinition>();

  public registerFeature(feature: FeatureDefinition): void {
    if (this.features.has(feature.id)) {
      throw new Error(`Feature already registered: ${feature.id}`);
    }
    if (feature.requires) {
      for (const dep of feature.requires) {
        if (!this.features.has(dep)) {
          throw new Error(`Feature "${feature.id}" requires unregistered feature "${dep}"`);
        }
      }
    }
    this.features.set(feature.id, feature);
  }

  public registerExperiment(exp: ExperimentDefinition): void {
    if (this.experiments.has(exp.id)) {
      throw new Error(`Experiment already registered: ${exp.id}`);
    }
    this.experiments.set(exp.id, exp);
  }

  public getFeature(id: string): FeatureDefinition | undefined {
    return this.features.get(id);
  }

  public getFeatureByRoute(route: string): FeatureDefinition | undefined {
    for (const f of this.features.values()) {
      if (f.route === route) return f;
    }
    return undefined;
  }

  public listFeatures(): readonly FeatureDefinition[] {
    return Array.from(this.features.values());
  }

  public getExperiment(id: string): ExperimentDefinition | undefined {
    return this.experiments.get(id);
  }

  public listExperiments(): readonly ExperimentDefinition[] {
    return Array.from(this.experiments.values()).sort((a, b) => a.number - b.number);
  }
}

export const defaultRegistry = new AppRegistry();

export function registerFeature(feature: FeatureDefinition): void {
  defaultRegistry.registerFeature(feature);
}

export function registerExperiment(exp: ExperimentDefinition): void {
  defaultRegistry.registerExperiment(exp);
}
