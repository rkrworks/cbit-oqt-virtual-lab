/**
 * Experiment 01: Torsional Pendulum — Accessible Experiment View
 * Lazy-loads Three.js scene via dynamic import('./scene.js'), hosts SceneViewport
 * with camera presets, 3D label toggle, WebGL fallback, and enforces Reading provenance.
 */
import { serializeReadingsToCSV } from '../../core/readings/provenance.js';
import { createReading, type Reading, type ReadingSource } from '../../core/readings/reading.js';
import type { LabSceneHandle } from '../../core/scene3d/index.js';
import {
  Button,
  Card,
  ChartStub,
  Field,
  ReadingDisplay,
  SceneViewport,
  StatusBadge,
  Table,
  Tabs
} from '../../ui/components/index.js';
import type { ExperimentContext, ExperimentDefinition, ExperimentInstance } from '../types.js';
import {
  EXP01_DEFAULTS,
  analyzeTorsionalPeriods,
  computeModelPeriod,
  computePeriodFromTimedOscillations,
  type TorsionalParams
} from './physics.js';

interface RecordedTrial {
  readonly totalTimeSec: number;
  readonly nOscillations: number;
  readonly periodReading: Reading;
}

export function mountExp01View(
  def: ExperimentDefinition,
  ctx: ExperimentContext
): ExperimentInstance {
  const params: { -readonly [K in keyof TorsionalParams]: TorsionalParams[K] } = {
    lengthCm: EXP01_DEFAULTS.lengthCm,
    discMassG: EXP01_DEFAULTS.discMassG,
    discRadiusCm: EXP01_DEFAULTS.discRadiusCm,
    wireRadiusCm: EXP01_DEFAULTS.wireRadiusCm,
    nOscillations: EXP01_DEFAULTS.nOscillations,
    referenceEtaCGS: EXP01_DEFAULTS.referenceEtaCGS
  };

  let trials: RecordedTrial[] = [];
  let activeSource: ReadingSource = 'simulated';
  let sceneHandle: LabSceneHandle<TorsionalParams> | null = null;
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
  const h1 = document.createElement('h1');
  h1.textContent = def.title;
  const aimP = document.createElement('p');
  aimP.className = 'aim-box';
  aimP.innerHTML = '<strong>Aim:</strong> ';
  aimP.append(document.createTextNode(def.aim));
  header.append(badges, h1, aimP);
  root.append(header);

  // Manual Discrepancy Box (verbatim from handbook)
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

  // --- TAB 1: Interactive Lab Bench ---
  const labTab = document.createElement('div');
  labTab.className = 'exp-lab-grid';

  const viewport = SceneViewport({
    title: '3D Torsional Pendulum Apparatus',
    apparatus: def.apparatus,
    badgeSource: 'simulated',
    altId: 'exp01-scene-alt',
    canvasAriaLabel:
      'Interactive 3D Torsional Pendulum showing circular metallic disc with central chuck nut, steel suspension wire, wall clamp with upper chuck nut, stop clock, meter scale, and screw gauge. Drag or touch to orbit, pinch or scroll to zoom, click any part to inspect.'
  });

  // Right: Parameter Controls & Timing Entry
  const controlCard = document.createElement('section');
  controlCard.className = 'card';
  const ctrlH2 = document.createElement('h2');
  ctrlH2.className = 'card__title';
  ctrlH2.textContent = 'Apparatus Parameters & Timing';

  const fieldsHost = document.createElement('div');
  const livePeriodHost = document.createElement('div');
  livePeriodHost.className = 'readings-stack';
  livePeriodHost.setAttribute('aria-live', 'polite');

  // Manual timing input (produces REAL MEASUREMENT readings)
  const manualForm = document.createElement('form');
  manualForm.className = 'manual-timing-form';
  const manualLabel = document.createElement('label');
  manualLabel.htmlFor = 'exp01-manual-time';
  manualLabel.textContent =
    'Enter measured time for N oscillations (s) — recorded as REAL MEASUREMENT:';
  const manualRow = document.createElement('div');
  manualRow.className = 'btn-row';
  const manualInput = document.createElement('input');
  manualInput.id = 'exp01-manual-time';
  manualInput.type = 'number';
  manualInput.step = '0.01';
  manualInput.min = '0.1';
  manualInput.max = '300';
  manualInput.placeholder = 'e.g. 12.26';
  manualInput.className = 'text-input';
  const manualSubmit = Button({ label: 'Add Real Timing', type: 'submit', variant: 'primary' });
  manualRow.append(manualInput, manualSubmit);
  manualForm.append(manualLabel, manualRow);

  const actionRow = document.createElement('div');
  actionRow.className = 'btn-row';
  const simBtn = Button({
    label: 'Take Simulated Reading',
    variant: 'primary',
    onClick: () => {
      const readings = takeReading();
      const first = readings[0];
      if (first) {
        ctx.announce(`Simulated period recorded: ${first.value.toFixed(4)} seconds`);
        ctx.toast('Recorded SIMULATED timing trial.', 'info');
      }
    }
  });
  const sampleBtn = Button({
    label: 'Load Handbook Sample (50 Trials)',
    onClick: () => {
      activeSource = 'sample';
      trials = def.samplePeriods.map((p) => ({
        totalTimeSec: Number((p * 5).toFixed(2)),
        nOscillations: 5,
        periodReading: createReading({
          value: p,
          unit: 's',
          source: 'sample',
          label: 'Period x_i'
        })
      }));
      renderResults();
      ctx.announce('Loaded 50 illustrative sample trials from the CBIT handbook.');
      ctx.toast('Loaded ILLUSTRATIVE SAMPLE DATA (50 handbook trials).', 'success');
    }
  });
  const clearBtn = Button({
    label: 'Clear Trials',
    variant: 'danger',
    onClick: () => {
      trials = [];
      renderResults();
      ctx.announce('Cleared all recorded trials.');
    }
  });
  const exportBtn = Button({
    label: 'Export Readings CSV',
    onClick: () => {
      const allReadings = trials.map((t) => t.periodReading);
      const csv = serializeReadingsToCSV(allReadings);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'exp-01-readings.csv';
      a.click();
      URL.revokeObjectURL(url);
      ctx.toast('Exported CSV with provenance labels.', 'success');
    }
  });
  actionRow.append(simBtn, sampleBtn, clearBtn, exportBtn);

  controlCard.append(ctrlH2, fieldsHost, livePeriodHost, manualForm, actionRow);
  labTab.append(viewport.element, controlCard);

  // Results & Chart Area
  const resultsHost = document.createElement('div');
  resultsHost.className = 'exp-results-area';

  const labWrapper = document.createElement('div');
  labWrapper.append(labTab, resultsHost);

  // Bind parameter sliders
  const fieldHandles = new Map<string, ReturnType<typeof Field>>();
  for (const spec of def.parameters) {
    const fh = Field({
      id: `param-${spec.key}`,
      label: spec.label,
      unit: spec.unit,
      min: spec.min,
      max: spec.max,
      step: spec.step,
      value: spec.defaultValue,
      onInput: (val) => {
        setParameter(spec.key, val);
      }
    });
    fieldHandles.set(spec.key, fh);
    fieldsHost.append(fh.element);
  }

  manualForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const total = Number.parseFloat(manualInput.value);
    const period = computePeriodFromTimedOscillations(total, params.nOscillations);
    if (!Number.isFinite(period)) {
      ctx.toast('Enter a valid positive total time in seconds.', 'warning');
      return;
    }
    activeSource = 'real';
    trials.push({
      totalTimeSec: total,
      nOscillations: params.nOscillations,
      periodReading: createReading({
        value: Number(period.toFixed(4)),
        unit: 's',
        source: 'real',
        label: `Period x_${trials.length + 1}`
      })
    });
    manualInput.value = '';
    renderResults();
    ctx.announce(`Recorded real timing period ${period.toFixed(4)} seconds.`);
  });

  const syncModelDisplay = () => {
    const modelT = computeModelPeriod(params);
    const periodReading = createReading({
      value: Number(modelT.toFixed(4)),
      unit: 's',
      source: 'simulated',
      label: 'Model Period T = 2π√(I/C)'
    });
    const fiveOscReading = createReading({
      value: Number((modelT * params.nOscillations).toFixed(2)),
      unit: 's',
      source: 'simulated',
      label: `${params.nOscillations}-Oscillation Time`
    });

    livePeriodHost.innerHTML = '';
    livePeriodHost.append(ReadingDisplay(periodReading, 4), ReadingDisplay(fiveOscReading, 4));

    viewport.setTextAlternative(
      `Text alternative: Steel wire length ${params.lengthCm} cm suspending a ${params.discMassG} g circular disc of radius ${params.discRadiusCm} cm (wire radius ${params.wireRadiusCm} cm), oscillating torsionally with computed period ${modelT.toFixed(4)} s (SIMULATED).`
    );
    sceneHandle?.update(params);
  };

  const renderResults = () => {
    resultsHost.innerHTML = '';

    const periods = trials.map((t) => t.periodReading.value);
    const analysis = analyzeTorsionalPeriods(periods, params);

    const calcCard = document.createElement('section');
    calcCard.className = 'card';
    const calcTitle = document.createElement('h2');
    calcTitle.className = 'card__title';
    calcTitle.textContent = 'Computed Results & Uncertainty Propagation';
    calcCard.append(calcTitle);

    if (analysis.count === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted-text';
      empty.textContent =
        'No trials recorded yet. Click "Take Simulated Reading", enter a real stopwatch time, or load the 50-trial handbook sample dataset.';
      calcCard.append(empty);
    } else {
      const stack = document.createElement('div');
      stack.className = 'readings-stack';

      const meanR = createReading({
        value: analysis.meanPeriodSec,
        unit: 's',
        uncertainty: analysis.periodStdErrorSec,
        source: activeSource,
        label: 'Mean Period (x̄)'
      });
      const estTR = createReading({
        value: analysis.estimatedPeriodSec,
        unit: 's',
        uncertainty: analysis.periodStdErrorSec,
        source: activeSource,
        label: 'Gaussian Period (T)'
      });
      const inertiaR = createReading({
        value: analysis.momentOfInertiaCGS,
        unit: 'g·cm²',
        source: activeSource,
        label: 'Moment of Inertia (I = MR²/2)'
      });
      const etaCGSR = createReading({
        value: analysis.rigidityModulusCGS,
        unit: 'Dynes/cm²',
        uncertainty: analysis.uncertaintyCGS.absError,
        source: activeSource,
        label: 'Rigidity Modulus (η, CGS)'
      });
      const etaSIR = createReading({
        value: analysis.rigidityModulusSI,
        unit: 'N/m²',
        uncertainty: analysis.uncertaintyCGS.absError * 0.1,
        source: activeSource,
        label: 'Rigidity Modulus (η, SI)'
      });

      stack.append(
        ReadingDisplay(meanR, 4),
        ReadingDisplay(estTR, 4),
        ReadingDisplay(inertiaR, 5),
        ReadingDisplay(etaCGSR, 4),
        ReadingDisplay(etaSIR, 4)
      );
      calcCard.append(stack);

      // Update store count
      ctx.store.update('experiments', (cur) => ({
        ...cur,
        [def.id]: {
          status: trials.length >= 5 ? 'completed' : 'in_progress',
          readingsRecorded: trials.length,
          lastVisitedAt: new Date().toISOString()
        }
      }));
    }

    // Recent trials table
    const tableCard = Card(`Recorded Trials (${trials.length})`, [
      Table({
        caption: 'Recorded torsional pendulum oscillation trials',
        columns: ['Trial', 'N_osc', 'Total Time (s)', 'Period Reading & Provenance'],
        rows:
          trials.length > 0
            ? trials
                .slice(-10)
                .map((tr, i) => [
                  String(trials.length - Math.min(10, trials.length) + i + 1),
                  String(tr.nOscillations),
                  tr.totalTimeSec.toFixed(2),
                  ReadingDisplay(tr.periodReading, 4)
                ])
            : [['—', '—', '—', 'No trials recorded']]
      })
    ]);

    // ChartStub with accessible text table alternative
    const chartCard = Card('Gaussian Error Distribution', [
      ChartStub({
        title: 'Error Frequency Histogram (7 Handbook Classes)',
        xAxisLabel: 'Error Class Interval (x̄ − xᵢ)',
        yAxisLabel: 'Frequency (n)',
        source: activeSource,
        points: analysis.bins.map((b) => ({ xLabel: b.label, yValue: b.count }))
      })
    ]);

    resultsHost.append(calcCard, chartCard, tableCard);
  };

  // --- TAB 2: Theory & Formulas ---
  const theoryTab = document.createElement('div');
  theoryTab.className = 'stack';
  const formulasCard = Card(
    'Handbook Formula Sheet',
    def.formulas.map((f) => {
      const box = document.createElement('div');
      box.className = 'formula-item';
      box.innerHTML = `<strong>${f.label}</strong><code>${f.expression}</code><span class="muted-text">${f.unit} · ${f.handbookSection}</span>`;
      return box;
    })
  );
  const apparatusCard = Card('Apparatus (Handbook Section 2)', [
    Table({
      caption: 'Prescribed apparatus for Experiment 1',
      columns: ['Instrument', 'Purpose & Handling'],
      rows: def.apparatus.map((a) => [a.name, a.purpose])
    })
  ]);
  theoryTab.append(formulasCard, apparatusCard);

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
      'Experiment 1 sections'
    )
  );

  ctx.container.append(root);

  const setParameter = (key: string, value: number) => {
    if (key in params) {
      (params as Record<string, number>)[key] = value;
      fieldHandles.get(key)?.setValue(value);
      syncModelDisplay();
      if (trials.length > 0) renderResults();
    }
  };

  const takeReading = (): Reading[] => {
    const modelT = computeModelPeriod(params);
    const jitter = (Math.random() - 0.5) * 0.04;
    const totalTimeSec = Number(((modelT + jitter) * params.nOscillations).toFixed(2));
    const period = Number((totalTimeSec / params.nOscillations).toFixed(4));
    const reading = createReading({
      value: period,
      unit: 's',
      uncertainty: 0.01,
      source: 'simulated',
      label: `Period x_${trials.length + 1}`
    });
    activeSource = 'simulated';
    trials.push({ totalTimeSec, nOscillations: params.nOscillations, periodReading: reading });
    renderResults();
    return [reading];
  };

  // Lazy-load Three.js scene chunk
  void import('./scene.js').then(({ createTorsionalPendulumScene }) => {
    if (disposed) return;
    const handle = createTorsionalPendulumScene({
      canvas: viewport.canvas,
      apparatus: def.apparatus,
      onSelectPart: (part) => {
        viewport.showSelectedPart(part);
        ctx.announce(`Selected ${part.name}`);
      },
      onParameterChange: (key, val) => {
        setParameter(key, val);
      },
      onTriggerTiming: () => {
        const readings = takeReading();
        const first = readings[0];
        if (first) {
          ctx.announce(`Simulated period recorded: ${first.value.toFixed(4)} seconds`);
          ctx.toast('Recorded SIMULATED timing trial via 3D Stop Clock.', 'info');
        }
      },
      onWebGLUnavailable: () => {
        viewport.showWebGLFallback();
      }
    });
    if (disposed) {
      handle.dispose();
      return;
    }
    sceneHandle = handle;
    viewport.bindScene(handle);
    handle.update(params);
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
