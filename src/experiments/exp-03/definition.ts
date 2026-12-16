import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP03_DEFAULTS,
  analyzeLaserTrials,
  computeLaserWavelengthA,
  computeSpotHalfDistanceCm,
  generateHandbookLaserSample,
  type LaserParams,
  type LaserTrial
} from './physics.js';

interface LaserRowTrial extends LaserTrial {
  readonly reading: Reading;
}

export function createExp03Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-03');
  if (!record) throw new Error('Missing exp-03 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<LaserParams, LaserRowTrial>(def, ctx, {
        defaultParams: EXP03_DEFAULTS,
        viewportTitle: '3D Laser Diffraction Bench',
        canvasAriaLabel:
          'Interactive 3D Laser Wavelength apparatus showing semiconductor laser beam, diffraction grating on optical bench with uprights, viewing screen with graph grid showing nth order diffraction spots, and meter scale.',
        altText: (p) => {
          const spot = computeSpotHalfDistanceCm(
            p.orderN,
            p.gratingLinesPerCm,
            p.wavelengthA,
            p.screenDistanceYCm
          );
          return `Laser (λ = ${p.wavelengthA} Å) hitting grating N = ${p.gratingLinesPerCm} lines/cm at screen distance y = ${p.screenDistanceYCm} cm produces order n = ${p.orderN} spot separation 2x = ${Number.isFinite(spot.twoXCm) ? spot.twoXCm.toFixed(2) : 'N/A'} cm (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const spot = computeSpotHalfDistanceCm(
            p.orderN,
            p.gratingLinesPerCm,
            p.wavelengthA,
            p.screenDistanceYCm
          );
          return [
            createReading({
              value: Number.isFinite(spot.twoXCm) ? Number(spot.twoXCm.toFixed(3)) : 0,
              unit: 'cm',
              uncertainty: 0.1,
              source,
              label: `Spot Separation 2x (n=${p.orderN})`
            }),
            createReading({
              value: Number.isFinite(spot.sinTheta) ? Number(spot.sinTheta.toFixed(5)) : 0,
              unit: '',
              source,
              label: 'sin θ'
            })
          ];
        },
        simulateTrial: (p) => {
          const spot = computeSpotHalfDistanceCm(
            p.orderN,
            p.gratingLinesPerCm,
            p.wavelengthA,
            p.screenDistanceYCm
          );
          const twoXCm = Number(
            (
              (Number.isFinite(spot.twoXCm) ? spot.twoXCm : 5) +
              (Math.random() - 0.5) * 0.08
            ).toFixed(2)
          );
          const calc = computeLaserWavelengthA(
            twoXCm,
            p.screenDistanceYCm,
            p.gratingLinesPerCm,
            p.orderN
          );
          const reading = createReading({
            value: Number(calc.wavelengthA.toFixed(1)),
            unit: 'Å',
            uncertainty: 12,
            source: 'simulated',
            label: `λ (n=${p.orderN}, y=${p.screenDistanceYCm} cm)`
          });
          return {
            trial: {
              orderN: p.orderN,
              yCm: p.screenDistanceYCm,
              twoXCm,
              sinTheta: calc.sinTheta,
              wavelengthA: calc.wavelengthA,
              reading
            },
            readings: [reading]
          };
        },
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (6 Spots)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (6 laser diffraction spot pairs).',
          build: (p) =>
            generateHandbookLaserSample(p.gratingLinesPerCm, 6536.1).map((t) => ({
              ...t,
              reading: createReading({
                value: Number(t.wavelengthA.toFixed(1)),
                unit: 'Å',
                source: 'sample',
                label: `λ (n=${t.orderN}, y=${t.yCm} cm)`
              })
            }))
        },
        manualEntry: {
          label: 'Enter measured 2x spot separation (cm) at current y & order — REAL MEASUREMENT:',
          placeholder: 'e.g. 7.86',
          buttonLabel: 'Add Real 2x',
          min: 0.2,
          max: 100,
          step: 0.01,
          buildTrial: (val, p) => {
            const calc = computeLaserWavelengthA(
              val,
              p.screenDistanceYCm,
              p.gratingLinesPerCm,
              p.orderN
            );
            if (!Number.isFinite(calc.wavelengthA)) return null;
            return {
              orderN: p.orderN,
              yCm: p.screenDistanceYCm,
              twoXCm: val,
              sinTheta: calc.sinTheta,
              wavelengthA: calc.wavelengthA,
              reading: createReading({
                value: Number(calc.wavelengthA.toFixed(1)),
                unit: 'Å',
                uncertainty: 15,
                source: 'real',
                label: `λ (n=${p.orderN}, y=${p.screenDistanceYCm} cm)`
              })
            };
          }
        },
        trialColumns: ['Order (n)', 'y (cm)', '2x (cm)', 'sin θ', 'Computed λ'],
        trialRow: (tr) => [
          String(tr.orderN),
          String(tr.yCm),
          tr.twoXCm.toFixed(2),
          tr.sinTheta.toFixed(4),
          `${tr.wavelengthA.toFixed(1)} Å`
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, _p, source) => {
          const analysis = analyzeLaserTrials(trials);
          const summaryReadings: Reading[] = Number.isFinite(analysis.meanWavelengthA)
            ? [
                createReading({
                  value: Number(analysis.meanWavelengthA.toFixed(1)),
                  unit: 'Å',
                  source,
                  label: 'Mean Laser Wavelength (λ)'
                }),
                createReading({
                  value: Number((analysis.meanWavelengthA / 10).toFixed(2)),
                  unit: 'nm',
                  source,
                  label: 'Mean Laser Wavelength (nm)'
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'Laser Diffraction: sin θ vs Order n',
              xAxisLabel: 'Diffraction Order n',
              yAxisLabel: 'sin θ',
              source,
              mode: 'scatter',
              showRegression: trials.length >= 2,
              slopeUnit: '',
              exportFilename: 'exp-03-laser-fit.png',
              points: trials.map((tr) => ({
                xLabel: `n=${tr.orderN} (y=${tr.yCm})`,
                xNumeric: tr.orderN,
                yValue: Number(tr.sinTheta.toFixed(5))
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp03Scene)
      });
    }
  };
  return def;
}
