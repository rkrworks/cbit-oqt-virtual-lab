/**
 * Shared Experiment Workbench UI builder reused by Experiments 02..15.
 * Handles 3D scene lazy-loading, camera/label controls, accessible Field sliders,
 * live Readings with explicit provenance badges, manual entry, sample dataset loading,
 * regression plotting, PNG & CSV export, and Theory / Precautions / Viva tabs.
 */
import type { ApparatusItem } from '../core/data/schemas.js';
import { PROVENANCE_LABELS, serializeReadingsToCSV } from '../core/readings/provenance.js';
import type { Reading, ReadingSource } from '../core/readings/reading.js';
import type { LabSceneHandle } from '../core/scene3d/index.js';
import {
  Button,
  Card,
  ChartStub,
  type ChartStubOptions,
  Field,
  ReadingDisplay,
  SceneViewport,
  StatusBadge,
  Table,
  Tabs
} from '../ui/components/index.js';
import type { ExperimentContext, ExperimentDefinition, ExperimentInstance } from './types.js';

export interface WorkbenchAnalysis {
  readonly summaryReadings: readonly Reading[];
  readonly chart?: ChartStubOptions;
}

export interface SharedWorkbenchConfig<TParams extends object, TTrial> {
  readonly defaultParams: TParams;
  readonly viewportTitle: string;
  readonly canvasAriaLabel: string;
  readonly triggerActionLabel?: string;
  readonly isComputational?: boolean;
  readonly altText: (params: TParams, liveReadings: readonly Reading[]) => string;
  readonly computeLiveReadings: (params: TParams, source: ReadingSource) => readonly Reading[];
  readonly simulateTrial: (
    params: TParams,
    existing: readonly TTrial[]
  ) => { readonly trial: TTrial; readonly readings: readonly Reading[] };
  readonly sampleDataset?: {
    readonly buttonLabel: string;
    readonly toastMessage: string;
    readonly build: (params: TParams) => readonly TTrial[];
  };
  readonly manualEntry?: {
    readonly label: string;
    readonly placeholder: string;
    readonly buttonLabel: string;
    readonly min: number;
    readonly max: number;
    readonly step: number;
    readonly buildTrial: (
      value: number,
      params: TParams,
      existing: readonly TTrial[]
    ) => TTrial | null;
  };
  readonly trialColumns: readonly string[];
  readonly trialRow: (trial: TTrial, index: number) => (string | HTMLElement)[];
  readonly trialToReadings: (trial: TTrial, index: number) => readonly Reading[];
  readonly analyzeTrials: (
    trials: readonly TTrial[],
    params: TParams,
    source: ReadingSource
  ) => WorkbenchAnalysis;
  readonly loadScene: () => Promise<
    (opts: {
      canvas: HTMLCanvasElement;
      apparatus: readonly ApparatusItem[];
      onSelectPart: (part: ApparatusItem) => void;
      onParameterChange: (key: string, value: number) => void;
      onTriggerAction?: () => void;
      onWebGLUnavailable: () => void;
    }) => LabSceneHandle<TParams>
  >;
}

export function mountSharedWorkbench<TParams extends object, TTrial>(
  def: ExperimentDefinition,
  ctx: ExperimentContext,
  cfg: SharedWorkbenchConfig<TParams, TTrial>
): ExperimentInstance {
  const params = { ...cfg.defaultParams } as TParams;
  const paramMap = params as Record<string, number>;
  let trials: TTrial[] = [];
  let activeSource: ReadingSource = 'simulated';
  let sceneHandle: LabSceneHandle<TParams> | null = null;
  let disposed = false;

  const root = document.createElement('div');
  root.className = 'exp-page';

  // Header
  const header = document.createElement('header');
  header.className = 'exp-header';
  const badges = document.createElement('div');
  badges.className = 'btn-row';
  badges.append(
    StatusBadge(`EXPERIMENT ${def.number}`),
    StatusBadge(def.category),
    StatusBadge(`Handbook p.${def.manualPage}`),
    StatusBadge(def.status.toUpperCase(), 'success')
  );
  if (cfg.isComputational) {
    badges.append(StatusBadge('COMPUTATIONAL MODEL (NON-PHYSICAL)', 'warning'));
  }
  const h1 = document.createElement('h1');
  h1.textContent = def.title;
  const aimP = document.createElement('p');
  aimP.className = 'aim-box';
  aimP.innerHTML = '<strong>Aim:</strong> ';
  aimP.append(document.createTextNode(def.aim));
  header.append(badges, h1, aimP);
  root.append(header);

  if (cfg.isComputational) {
    const compBanner = document.createElement('aside');
    compBanner.className = 'discrepancy-box';
    compBanner.setAttribute('aria-label', 'Computational model notice');
    const ch = document.createElement('h2');
    ch.textContent = 'Computational Model Visualizer (No Physical Apparatus)';
    const cp = document.createElement('p');
    cp.textContent =
      'Experiment 15 executes a numerical matrix finite-difference solver in the browser rather than physical bench hardware.';
    compBanner.append(ch, cp);
    root.append(compBanner);
  }

  if (def.manualDiscrepancy) {
    const disc = document.createElement('aside');
    disc.className = 'discrepancy-box';
    disc.setAttribute('aria-label', 'Handbook manual discrepancy notice');
    const dh = document.createElement('h2');
    dh.textContent = `⚠ ${def.manualDiscrepancy.title}`;
    const dp = document.createElement('p');
    dp.textContent = def.manualDiscrepancy.body;
    disc.append(dh, dp);
    root.append(disc);
  }

  // --- TAB 1: Interactive 3D Lab Bench ---
  const labTab = document.createElement('div');
  labTab.className = 'exp-lab-grid';

  const viewport = SceneViewport({
    title: cfg.viewportTitle,
    apparatus: def.apparatus,
    badgeSource: 'simulated',
    altId: `${def.id}-scene-alt`,
    canvasAriaLabel: cfg.canvasAriaLabel
  });

  const controlCard = document.createElement('section');
  controlCard.className = 'card';
  const ctrlH2 = document.createElement('h2');
  ctrlH2.className = 'card__title';
  ctrlH2.textContent = 'Apparatus Parameters & Readings';

  const fieldsHost = document.createElement('div');
  const liveHost = document.createElement('div');
  liveHost.className = 'readings-stack';
  liveHost.setAttribute('aria-live', 'polite');

  const actionRow = document.createElement('div');
  actionRow.className = 'btn-row';

  const simBtn = Button({
    label: cfg.triggerActionLabel ?? 'Take Simulated Reading',
    variant: 'primary',
    onClick: () => {
      const readings = takeReading();
      const first = readings[0];
      if (first) {
        ctx.announce(`Simulated reading recorded: ${first.label} = ${first.value}`);
        ctx.toast(`Recorded ${PROVENANCE_LABELS.simulated}: ${first.label}.`, 'info');
      }
    }
  });
  actionRow.append(simBtn);

  if (cfg.sampleDataset) {
    const sampleCfg = cfg.sampleDataset;
    actionRow.append(
      Button({
        label: sampleCfg.buttonLabel,
        onClick: () => {
          activeSource = 'sample';
          trials = [...sampleCfg.build(params as TParams)];
          renderResults();
          ctx.announce(sampleCfg.toastMessage);
          ctx.toast(sampleCfg.toastMessage, 'success');
        }
      })
    );
  }

  actionRow.append(
    Button({
      label: 'Clear Trials',
      variant: 'danger',
      onClick: () => {
        trials = [];
        renderResults();
        ctx.announce('Cleared recorded trials.');
      }
    }),
    Button({
      label: 'Export Readings CSV',
      onClick: () => {
        const all = trials.flatMap((tr, idx) => cfg.trialToReadings(tr, idx));
        const live = cfg.computeLiveReadings(params as TParams, activeSource);
        const csv = serializeReadingsToCSV(all.length > 0 ? all : live);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${def.id}-readings.csv`;
        a.click();
        URL.revokeObjectURL(url);
        ctx.toast('Exported CSV with provenance labels.', 'success');
      }
    })
  );

  controlCard.append(ctrlH2, fieldsHost, liveHost);

  if (cfg.manualEntry) {
    const manual = cfg.manualEntry;
    const form = document.createElement('form');
    form.className = 'manual-timing-form';
    const lbl = document.createElement('label');
    lbl.htmlFor = `${def.id}-manual-input`;
    lbl.textContent = manual.label;
    const row = document.createElement('div');
    row.className = 'btn-row';
    const input = document.createElement('input');
    input.id = `${def.id}-manual-input`;
    input.type = 'number';
    input.min = String(manual.min);
    input.max = String(manual.max);
    input.step = String(manual.step);
    input.placeholder = manual.placeholder;
    input.className = 'text-input';
    const sub = Button({ label: manual.buttonLabel, type: 'submit', variant: 'primary' });
    row.append(input, sub);
    form.append(lbl, row);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = Number.parseFloat(input.value);
      const built = Number.isFinite(val) ? manual.buildTrial(val, params as TParams, trials) : null;
      if (!built) {
        ctx.toast(`Enter a valid value between ${manual.min} and ${manual.max}.`, 'warning');
        return;
      }
      activeSource = 'real';
      trials.push(built);
      input.value = '';
      renderResults();
      ctx.announce('Recorded real laboratory observation.');
      ctx.toast(`Recorded ${PROVENANCE_LABELS.real} trial.`, 'success');
    });

    controlCard.append(form);
  }

  controlCard.append(actionRow);
  labTab.append(viewport.element, controlCard);

  const resultsHost = document.createElement('div');
  resultsHost.className = 'exp-results-area';

  const labWrapper = document.createElement('div');
  labWrapper.append(labTab, resultsHost);

  // Parameter sliders
  const fieldHandles = new Map<string, ReturnType<typeof Field>>();
  for (const spec of def.parameters) {
    const initial = paramMap[spec.key] ?? spec.defaultValue;
    paramMap[spec.key] = initial;
    const fh = Field({
      id: `param-${spec.key}`,
      label: spec.label,
      unit: spec.unit,
      min: spec.min,
      max: spec.max,
      step: spec.step,
      value: initial,
      onInput: (v) => setParameter(spec.key, v)
    });
    fieldHandles.set(spec.key, fh);
    fieldsHost.append(fh.element);
  }

  const syncModelDisplay = () => {
    const live = cfg.computeLiveReadings(params as TParams, 'simulated');
    liveHost.innerHTML = '';
    for (const r of live) {
      liveHost.append(ReadingDisplay(r, 4));
    }
    viewport.setTextAlternative(cfg.altText(params as TParams, live));
    sceneHandle?.update(params as TParams);
  };

  const renderResults = () => {
    resultsHost.innerHTML = '';
    const analysis = cfg.analyzeTrials(trials, params as TParams, activeSource);

    const calcCard = document.createElement('section');
    calcCard.className = 'card';
    const calcTitle = document.createElement('h2');
    calcTitle.className = 'card__title';
    calcTitle.textContent = 'Computed Analysis & Results';
    calcCard.append(calcTitle);

    if (analysis.summaryReadings.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted-text';
      empty.textContent =
        'No trials recorded yet. Adjust apparatus parameters and click Take Simulated Reading, enter a real reading, or load the handbook sample dataset.';
      calcCard.append(empty);
    } else {
      const stack = document.createElement('div');
      stack.className = 'readings-stack';
      for (const r of analysis.summaryReadings) {
        stack.append(ReadingDisplay(r, 4));
      }
      calcCard.append(stack);
    }

    if (trials.length > 0) {
      ctx.store.update('experiments', (cur) => ({
        ...cur,
        [def.id]: {
          status: trials.length >= 3 ? 'completed' : 'in_progress',
          readingsRecorded: trials.length,
          lastVisitedAt: new Date().toISOString()
        }
      }));
    }

    resultsHost.append(calcCard);

    if (analysis.chart && analysis.chart.points.length > 0) {
      resultsHost.append(Card(analysis.chart.title, [ChartStub(analysis.chart)]));
    }

    resultsHost.append(
      Card(`Recorded Trials (${trials.length})`, [
        Table({
          caption: `Recorded laboratory trials for ${def.title}`,
          columns: [...cfg.trialColumns],
          rows:
            trials.length > 0
              ? trials.map((tr, idx) => cfg.trialRow(tr, idx))
              : [cfg.trialColumns.map((_, i) => (i === 0 ? '—' : 'No trials yet'))]
        })
      ])
    );
  };

  // --- TAB 2: Theory & Formulas ---
  const theoryTab = document.createElement('div');
  theoryTab.className = 'stack';
  const formulasCard = Card(
    'Handbook Formula Sheet',
    def.formulas.map((f) => {
      const box = document.createElement('div');
      box.className = 'formula-item';
      const strong = document.createElement('strong');
      strong.textContent = f.label;
      const code = document.createElement('code');
      code.textContent = f.expression;
      const meta = document.createElement('span');
      meta.className = 'muted-text';
      meta.textContent = `${f.unit} · ${f.handbookSection}`;
      box.append(strong, code, meta);
      return box;
    })
  );
  const apparatusCard = Card('Apparatus (Handbook Section 2)', [
    Table({
      caption: `Prescribed apparatus for Experiment ${def.number}`,
      columns: ['Instrument', 'Purpose & Handling'],
      rows: def.apparatus.map((a) => [a.name, a.purpose])
    })
  ]);
  const sampleNote = Card('Handbook Illustrative Sample Result', [
    (() => {
      const box = document.createElement('div');
      box.className = 'reading-display';
      const p = document.createElement('span');
      p.textContent = def.sampleResult;
      box.append(p);
      return box;
    })()
  ]);
  theoryTab.append(formulasCard, apparatusCard, sampleNote);

  // --- TAB 3: Precautions ---
  const precList = document.createElement('ul');
  precList.className = 'clean-list';
  for (const p of def.precautions) {
    const li = document.createElement('li');
    li.textContent = p;
    precList.append(li);
  }
  const precTab = Card('Precautions (Handbook Section 11)', [precList]);

  // --- TAB 4: Viva Practice ---
  const vivaWrap = document.createElement('div');
  vivaWrap.className = 'stack';
  for (const q of def.viva) {
    const det = document.createElement('details');
    det.className = 'viva-card';
    const sum = document.createElement('summary');
    sum.textContent = `[Part ${q.part} #${q.number}] ${q.question}`;
    const ans = document.createElement('p');
    ans.textContent = q.answer;
    det.append(sum, ans);
    vivaWrap.append(det);
  }
  const vivaTab = Card(`Viva-Voce Q&As (${def.viva.length} from Handbook Section 12)`, [vivaWrap]);

  root.append(
    Tabs(
      [
        { id: 'lab', label: '3D Virtual Bench', content: labWrapper },
        { id: 'theory', label: 'Theory & Formulas', content: theoryTab },
        { id: 'precautions', label: 'Precautions', content: precTab },
        { id: 'viva', label: `Viva (${def.viva.length})`, content: vivaTab }
      ],
      `Experiment ${def.number} sections`
    )
  );
  ctx.container.append(root);

  const setParameter = (key: string, value: number) => {
    if (key in paramMap) {
      paramMap[key] = value;
      fieldHandles.get(key)?.setValue(value);
      syncModelDisplay();
      if (trials.length > 0) renderResults();
    }
  };

  const takeReading = (): Reading[] => {
    const sim = cfg.simulateTrial(params as TParams, trials);
    activeSource = 'simulated';
    trials.push(sim.trial);
    renderResults();
    return [...sim.readings];
  };

  // Lazy-load experiment-specific Three.js scene chunk
  void cfg.loadScene().then((createScene) => {
    if (disposed) return;
    const handle = createScene({
      canvas: viewport.canvas,
      apparatus: def.apparatus,
      onSelectPart: (part) => {
        viewport.showSelectedPart(part);
        ctx.announce(`Selected ${part.name}`);
      },
      onParameterChange: (key, val) => setParameter(key, val),
      onTriggerAction: () => {
        const readings = takeReading();
        const first = readings[0];
        if (first) {
          ctx.announce(`Simulated reading recorded: ${first.label}`);
          ctx.toast(`Recorded ${PROVENANCE_LABELS.simulated}.`, 'info');
        }
      },
      onWebGLUnavailable: () => viewport.showWebGLFallback()
    });
    if (disposed) {
      handle.dispose();
      return;
    }
    sceneHandle = handle;
    viewport.bindScene(handle);
    handle.update(params as TParams);
  });

  syncModelDisplay();
  renderResults();

  return {
    setParameter,
    takeReading,
    getScene: () => sceneHandle,
    dispose() {
      disposed = true;
      viewport.dispose();
      sceneHandle?.dispose();
      sceneHandle = null;
    }
  };
}
