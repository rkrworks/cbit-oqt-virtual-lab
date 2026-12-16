import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP14_DEFAULTS,
  analyzeDoubleSlitTrials,
  computeCentralEnvelopeWidthMm,
  computeFringeWidthMm,
  computeMissingOrderInfo,
  generateHandbookDoubleSlitSample,
  type DoubleSlitParams,
  type DoubleSlitTrial
} from './physics.js';

interface DoubleSlitRowTrial extends DoubleSlitTrial {
  readonly reading: Reading;
}

export function createExp14Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-14');
  if (!record) throw new Error('Missing exp-14 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<DoubleSlitParams, DoubleSlitRowTrial>(def, ctx, {
        defaultParams: EXP14_DEFAULTS,
        viewportTitle: '3D Double-Slit Interference & Diffraction Bench',
        canvasAriaLabel:
          'Interactive 3D Double-Slit optical bench apparatus with laser source, double-slit slide (slit width a and separation d), sliding screen with live cos^2*(sin beta/beta)^2 fringe projection, and fine meter scale.',
        altText: (p) => {
          const beta = computeFringeWidthMm(p.wavelengthNm, p.screenDistanceMm, p.slitSeparationMm);
          const wc = computeCentralEnvelopeWidthMm(
            p.wavelengthNm,
            p.screenDistanceMm,
            p.slitWidthMm
          );
          const m = computeMissingOrderInfo(p.slitSeparationMm, p.slitWidthMm);
          return `Laser λ=${p.wavelengthNm} nm on double slit (d=${p.slitSeparationMm} mm, a=${p.slitWidthMm} mm) at D=${p.screenDistanceMm} mm gives fringe width β_f=${beta.toFixed(3)} mm, central envelope W_c=${wc.toFixed(2)} mm, ${m.centralBrightCount} central bright fringes (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const beta = computeFringeWidthMm(p.wavelengthNm, p.screenDistanceMm, p.slitSeparationMm);
          const wc = computeCentralEnvelopeWidthMm(
            p.wavelengthNm,
            p.screenDistanceMm,
            p.slitWidthMm
          );
          const m = computeMissingOrderInfo(p.slitSeparationMm, p.slitWidthMm);
          return [
            createReading({
              value: Number(beta.toFixed(3)),
              unit: 'mm',
              source,
              label: 'Interference Fringe Width β_f'
            }),
            createReading({
              value: Number(wc.toFixed(2)),
              unit: 'mm',
              source,
              label: 'Central Envelope W_c'
            }),
            createReading({
              value: m.centralBrightCount,
              unit: 'fringes',
              source,
              label:
                m.firstMissingOrder !== null
                  ? `Central Lobes (Missing m=±${m.firstMissingOrder})`
                  : 'Bright Fringes Inside Central Lobe'
            })
          ];
        },
        simulateTrial: (p) => {
          const theo = computeFringeWidthMm(p.wavelengthNm, p.screenDistanceMm, p.slitSeparationMm);
          const wc = computeCentralEnvelopeWidthMm(
            p.wavelengthNm,
            p.screenDistanceMm,
            p.slitWidthMm
          );
          const exp = Number((theo + (Math.random() - 0.5) * 0.015).toFixed(3));
          const err = theo > 0 ? (Math.abs(exp - theo) / theo) * 100 : 0;
          const m = computeMissingOrderInfo(p.slitSeparationMm, p.slitWidthMm);
          const reading = createReading({
            value: exp,
            unit: 'mm',
            uncertainty: 0.01,
            source: 'simulated',
            label: `Fringe Width β_exp (D=${p.screenDistanceMm} mm)`
          });
          return {
            trial: {
              wavelengthNm: p.wavelengthNm,
              slitSeparationMm: p.slitSeparationMm,
              slitWidthMm: p.slitWidthMm,
              screenDistanceMm: p.screenDistanceMm,
              expFringeWidthMm: exp,
              theoFringeWidthMm: Number(theo.toFixed(3)),
              centralEnvelopeWidthMm: Number(wc.toFixed(2)),
              firstMissingOrder: m.firstMissingOrder,
              percentError: Number(err.toFixed(2)),
              reading
            },
            readings: [reading]
          };
        },
        triggerActionLabel: 'Record Double-Slit Fringe Spacing',
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (β = 1.630 mm)',
          toastMessage:
            'Loaded ILLUSTRATIVE SAMPLE DATA (β_exp = 1.630 mm vs 1.625 mm, W_c = 13.00 mm, missing m=±4).',
          build: () =>
            generateHandbookDoubleSlitSample().map((t) => ({
              ...t,
              reading: createReading({
                value: t.expFringeWidthMm,
                unit: 'mm',
                source: 'sample',
                label: 'Fringe Width β_exp'
              })
            }))
        },
        manualEntry: {
          label:
            'Enter measured fringe spacing β_exp (mm) across central fringes — REAL MEASUREMENT:',
          placeholder: 'e.g. 1.630',
          buttonLabel: 'Add Real β_exp (mm)',
          min: 0.1,
          max: 25,
          step: 0.005,
          buildTrial: (val, p) => {
            const theo = computeFringeWidthMm(
              p.wavelengthNm,
              p.screenDistanceMm,
              p.slitSeparationMm
            );
            const wc = computeCentralEnvelopeWidthMm(
              p.wavelengthNm,
              p.screenDistanceMm,
              p.slitWidthMm
            );
            const err = theo > 0 ? (Math.abs(val - theo) / theo) * 100 : 0;
            const m = computeMissingOrderInfo(p.slitSeparationMm, p.slitWidthMm);
            return {
              wavelengthNm: p.wavelengthNm,
              slitSeparationMm: p.slitSeparationMm,
              slitWidthMm: p.slitWidthMm,
              screenDistanceMm: p.screenDistanceMm,
              expFringeWidthMm: val,
              theoFringeWidthMm: Number(theo.toFixed(3)),
              centralEnvelopeWidthMm: Number(wc.toFixed(2)),
              firstMissingOrder: m.firstMissingOrder,
              percentError: Number(err.toFixed(2)),
              reading: createReading({
                value: val,
                unit: 'mm',
                uncertainty: 0.01,
                source: 'real',
                label: `Real β_exp (D=${p.screenDistanceMm} mm)`
              })
            };
          }
        },
        trialColumns: [
          'λ (nm)',
          'd (mm)',
          'D (mm)',
          'β_exp (mm)',
          'β_theo (mm)',
          'W_c (mm)',
          '% Error'
        ],
        trialRow: (tr) => [
          String(tr.wavelengthNm),
          tr.slitSeparationMm.toFixed(2),
          String(tr.screenDistanceMm),
          tr.expFringeWidthMm.toFixed(3),
          tr.theoFringeWidthMm.toFixed(3),
          tr.centralEnvelopeWidthMm.toFixed(2),
          `${tr.percentError.toFixed(2)}%`
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, _p, source) => {
          const analysis = analyzeDoubleSlitTrials(trials);
          const summaryReadings: Reading[] = Number.isFinite(analysis.meanExpFringeMm)
            ? [
                createReading({
                  value: Number(analysis.meanExpFringeMm.toFixed(3)),
                  unit: 'mm',
                  source,
                  label: 'Mean Experimental Fringe β_exp'
                }),
                createReading({
                  value: Number(analysis.meanErrorPct.toFixed(2)),
                  unit: '%',
                  source,
                  label: 'Mean Deviation vs λD/d'
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'Double-Slit Fringe Spacing β vs Screen Distance D (mm)',
              xAxisLabel: 'Screen Distance D (mm)',
              yAxisLabel: 'Fringe Width β_exp (mm)',
              source,
              mode: 'line',
              showRegression: trials.length >= 2,
              slopeUnit: 'mm/mm',
              exportFilename: 'exp-14-double-slit.png',
              points: trials.map((tr) => ({
                xLabel: `${tr.screenDistanceMm}mm`,
                xNumeric: tr.screenDistanceMm,
                yValue: tr.expFringeWidthMm
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp14Scene)
      });
    }
  };
  return def;
}
