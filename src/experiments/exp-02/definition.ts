import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP02_DEFAULTS,
  analyzeNewtonRings,
  computeDarkRingDiameterCm,
  generateHandbookNewtonSample,
  type NewtonParams,
  type RingObservation
} from './physics.js';

interface NewtonTrial extends RingObservation {
  readonly reading: Reading;
}

export function createExp02Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-02');
  if (!record) throw new Error('Missing exp-02 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<NewtonParams, NewtonTrial>(def, ctx, {
        defaultParams: EXP02_DEFAULTS,
        viewportTitle: '3D Newton’s Rings Optical Bench',
        canvasAriaLabel:
          'Interactive 3D Newton’s Rings apparatus showing wooden optical box with plano-convex lens on flat plate, 45° glass plate, sodium vapour lamp, short-focus convex lens, travelling microscope with micrometer screw, and spherometer.',
        altText: (p) => {
          const d = computeDarkRingDiameterCm(p.ringOrder, p.radiusOfCurvatureCm, p.wavelengthA);
          return `Plano-convex lens R = ${p.radiusOfCurvatureCm} cm illuminated at λ = ${p.wavelengthA} Å produces dark ring n = ${p.ringOrder} of diameter ${d.toFixed(4)} cm (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const d = computeDarkRingDiameterCm(p.ringOrder, p.radiusOfCurvatureCm, p.wavelengthA);
          return [
            createReading({
              value: Number(d.toFixed(4)),
              unit: 'cm',
              uncertainty: 0.001,
              source,
              label: `Dark Ring Diameter d_${p.ringOrder}`
            }),
            createReading({
              value: Number((d * d).toFixed(5)),
              unit: 'cm²',
              source,
              label: `d_${p.ringOrder}²`
            })
          ];
        },
        simulateTrial: (p) => {
          const baseD = computeDarkRingDiameterCm(
            p.ringOrder,
            p.radiusOfCurvatureCm,
            p.wavelengthA
          );
          const jitter = (Math.random() - 0.5) * 0.002;
          const d = Number((baseD + jitter).toFixed(4));
          const reading = createReading({
            value: d,
            unit: 'cm',
            uncertainty: 0.001,
            source: 'simulated',
            label: `d_${p.ringOrder}`
          });
          return { trial: { orderN: p.ringOrder, diameterCm: d, reading }, readings: [reading] };
        },
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (9 Rings)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (9 handbook dark rings).',
          build: (p) =>
            generateHandbookNewtonSample(p.wavelengthA, 100.12).map((o) => ({
              ...o,
              reading: createReading({
                value: o.diameterCm,
                unit: 'cm',
                uncertainty: 0.001,
                source: 'sample',
                label: `d_${o.orderN}`
              })
            }))
        },
        manualEntry: {
          label: 'Enter measured ring diameter d_n (cm) for selected order n — REAL MEASUREMENT:',
          placeholder: 'e.g. 0.4858',
          buttonLabel: 'Add Real Diameter',
          min: 0.01,
          max: 3.0,
          step: 0.0001,
          buildTrial: (val, p) => {
            if (val <= 0) return null;
            return {
              orderN: p.ringOrder,
              diameterCm: val,
              reading: createReading({
                value: val,
                unit: 'cm',
                uncertainty: 0.001,
                source: 'real',
                label: `d_${p.ringOrder}`
              })
            };
          }
        },
        trialColumns: ['Ring Order (n)', 'd_n² (cm²)', 'Diameter d_n & Provenance'],
        trialRow: (tr) => [
          String(tr.orderN),
          (tr.diameterCm * tr.diameterCm).toFixed(5),
          tr.reading.label + ' = ' + tr.diameterCm.toFixed(4) + ' cm'
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, p, source) => {
          const analysis = analyzeNewtonRings(trials, p.wavelengthA);
          const summaryReadings: Reading[] = Number.isFinite(analysis.radiusCm)
            ? [
                createReading({
                  value: Number(analysis.radiusCm.toFixed(2)),
                  unit: 'cm',
                  source,
                  label: 'Radius of Curvature R = Slope / (4λ)'
                }),
                createReading({
                  value: Number(analysis.slopeCm2.toFixed(5)),
                  unit: 'cm²',
                  source,
                  label: 'Slope (d_n² vs n)'
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'Newton’s Rings Linear Fit (d_n² vs n)',
              xAxisLabel: 'Ring Order n',
              yAxisLabel: 'd_n² (cm²)',
              source,
              mode: 'line',
              showRegression: trials.length >= 2,
              slopeUnit: 'cm²/ring',
              exportFilename: 'exp-02-newtons-rings-fit.png',
              points: trials.map((tr) => ({
                xLabel: `n=${tr.orderN}`,
                xNumeric: tr.orderN,
                yValue: Number((tr.diameterCm * tr.diameterCm).toFixed(5))
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp02Scene)
      });
    }
  };
  return def;
}
