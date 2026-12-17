/**
 * Workbench View (#/workbench and #/workbench/exp-NN):
 * Displays a selectable grid of all 15 setups above the active experiment's
 * 3D scene viewport, live parameter controls, and provenance-labelled readings.
 * Disposes the previous 3D scene cleanly whenever the active setup changes.
 */
import type { LabStore } from '../core/storage/store.js';
import type { ExperimentDefinition, ExperimentInstance } from '../experiments/types.js';
import { StatusBadge } from '../ui/components/index.js';
import { renderErrorPanel } from './errors.js';

export interface WorkbenchMountOptions {
  readonly container: HTMLElement;
  readonly experiments: readonly ExperimentDefinition[];
  readonly initialId?: string;
  readonly store: LabStore;
  readonly announce: (msg: string) => void;
  readonly toast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  readonly onSelectExperiment?: (exp: ExperimentDefinition) => void;
}

export function mountWorkbenchView(opts: WorkbenchMountOptions): () => void {
  const { container, experiments } = opts;
  let activeInstance: ExperimentInstance | null = null;
  let activeId =
    experiments.find((e) => e.id === opts.initialId)?.id ?? experiments[0]?.id ?? 'exp-01';

  const root = document.createElement('div');
  root.className = 'stack';

  const header = document.createElement('header');
  header.className = 'page-header';
  const titleRow = document.createElement('div');
  titleRow.className = 'row-between';

  const titleGroup = document.createElement('div');
  const h1 = document.createElement('h1');
  h1.textContent = '3D Lab Workbench';
  const sub = document.createElement('p');
  sub.className = 'aim-box';
  sub.textContent = `Switch between all ${experiments.length} CBIT 26PYC02 setups, adjust apparatus controls, and inspect live provenance-labelled readings.`;
  titleGroup.append(h1, sub);

  const openFullLink = document.createElement('a');
  openFullLink.className = 'btn btn--primary';
  openFullLink.href = `#/experiments/${activeId}`;
  openFullLink.textContent = 'Open Full Experiment';

  titleRow.append(titleGroup, openFullLink);
  header.append(titleRow);

  // 15-setup selector grid
  const selectorSection = document.createElement('section');
  selectorSection.setAttribute('aria-label', 'Select experiment setup');
  const selectorHeading = document.createElement('h2');
  selectorHeading.className = 'sr-only';
  selectorHeading.textContent = 'All 15 Apparatus Setups';

  const grid = document.createElement('div');
  grid.className = 'workbench-selector';
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Lab setups');

  const buttons = new Map<string, HTMLButtonElement>();
  const stageHost = document.createElement('div');
  stageHost.className = 'workbench-stage';

  const mountSelected = (id: string) => {
    const target = experiments.find((e) => e.id === id) ?? experiments[0];
    if (!target) {
      stageHost.innerHTML =
        '<div class="card"><p class="muted-text">No experiments are registered in the catalog.</p></div>';
      return;
    }

    if (activeInstance) {
      try {
        activeInstance.dispose();
      } catch (err) {
        console.error('Error disposing workbench experiment:', err);
      }
      activeInstance = null;
    }

    activeId = target.id;
    openFullLink.href = `#/experiments/${target.id}`;
    openFullLink.textContent = `Open Exp ${String(target.number).padStart(2, '0')} Full View`;

    for (const [expId, btn] of buttons) {
      btn.setAttribute('aria-pressed', String(expId === target.id));
    }

    stageHost.innerHTML = '';
    const benchHost = document.createElement('div');
    stageHost.append(benchHost);

    try {
      activeInstance = target.mount({
        container: benchHost,
        store: opts.store,
        announce: opts.announce,
        toast: opts.toast
      });

      const innerH1 = benchHost.querySelector('h1');
      if (innerH1) {
        const h2 = document.createElement('h2');
        h2.className = innerH1.className;
        h2.textContent = innerH1.textContent;
        innerH1.replaceWith(h2);
      }

      opts.onSelectExperiment?.(target);
      opts.announce(`Loaded ${target.title} in workbench`);
    } catch (err) {
      renderErrorPanel(benchHost, {
        message: `Could not mount ${target.title} inside the workbench. Try selecting another setup.`,
        stack: err instanceof Error ? err.stack : String(err),
        timestamp: new Date().toISOString()
      });
    }
  };

  for (const exp of experiments) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'workbench-setup-btn';
    btn.dataset.expId = exp.id;
    btn.setAttribute('aria-pressed', String(exp.id === activeId));

    const topRow = document.createElement('span');
    topRow.className = 'workbench-setup-btn__top';
    const numEl = document.createElement('span');
    numEl.className = 'workbench-setup-btn__num';
    numEl.textContent = `EXP ${String(exp.number).padStart(2, '0')}`;
    const badgeLabel =
      exp.status === 'planned'
        ? 'PLAN'
        : exp.status === 'stable'
          ? 'LIVE'
          : exp.status.toUpperCase();
    topRow.append(numEl, StatusBadge(badgeLabel, exp.status === 'planned' ? 'neutral' : 'success'));

    const name = document.createElement('span');
    name.className = 'workbench-setup-btn__name';
    name.textContent = exp.title;

    const cat = document.createElement('span');
    cat.className = 'workbench-setup-btn__cat';
    cat.textContent = exp.category;

    btn.append(topRow, name, cat);
    btn.addEventListener('click', () => {
      if (activeId !== exp.id) {
        mountSelected(exp.id);
      }
    });
    buttons.set(exp.id, btn);
    grid.append(btn);
  }

  selectorSection.append(selectorHeading, grid);
  root.append(header, selectorSection, stageHost);
  container.append(root);

  mountSelected(activeId);

  return () => {
    if (activeInstance) {
      activeInstance.dispose();
      activeInstance = null;
    }
  };
}
