import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP06_DEFAULTS,
  analyzeNaTrials,
  computeAcceptanceAngleDeg,
  computeConeWidthWMm,
  computeExperimentalNA,
  computeFractionalIndexChange,
  computeTheoreticalNA,
  generateHandbookNaSample,
  type NaParams,
  type NaTrial
} from './physics.js';

interface NaRowTrial extends NaTrial {
  readonly reading: Reading;
}

export function createExp06Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-06');
  if (!record) throw new Error('Missing exp-06 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<NaParams, NaRowTrial>(def, ctx, {
        defaultParams: EXP06_DEFAULTS,
        viewportTitle: '3D Optical Fibre Numerical Aperture Jig',
        canvasAriaLabel:
          'Interactive 3D Numerical Aperture apparatus with FOLED 660 nm source module, curved step-index optical fibre cable, NA measurement jig, concentric scaled screen displaying red light cone, and digital multimeter with bulkhead adaptor.',
        altText: (p) => {
          const na = computeTheoreticalNA(p.nCore, p.nClad);
          const iMax = computeAcceptanceAngleDeg(na);
          const wMm = computeConeWidthWMm(na, p.distanceLMm);
          return `Optical fibre (n_core=${p.nCore}, n_clad=${p.nClad}) has NA=${Number.isFinite(na) ? na.toFixed(4) : 'invalid'}, acceptance angle i_max=${Number.isFinite(iMax) ? iMax.toFixed(2) : 'N/A'}°, producing cone width W=${Number.isFinite(wMm) ? wMm.toFixed(2) : 'N/A'} mm at L=${p.distanceLMm} mm (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const na = computeTheoreticalNA(p.nCore, p.nClad);
          const iMax = computeAcceptanceAngleDeg(na);
          const wMm = computeConeWidthWMm(na, p.distanceLMm);
          const delta = computeFractionalIndexChange(p.nCore, p.nClad);
          return [
            createReading({
              value: Number.isFinite(na) ? Number(na.toFixed(4)) : 0,
              unit: '',
              source,
              label: `Theoretical NA (Δ=${Number.isFinite(delta) ? delta.toFixed(4) : '—'})`
            }),
            createReading({
              value: Number.isFinite(iMax) ? Number(iMax.toFixed(2)) : 0,
              unit: 'deg',
              source,
              label: 'Acceptance Angle i_max'
            }),
            createReading({
              value: Number.isFinite(wMm) ? Number(wMm.toFixed(2)) : 0,
              unit: 'mm',
              source,
              label: `Cone Diameter W at L=${p.distanceLMm} mm`
            })
          ];
        },
        simulateTrial: (p) => {
          const theoNA = computeTheoreticalNA(p.nCore, p.nClad);
          const baseW = Number.isFinite(theoNA) ? computeConeWidthWMm(theoNA, p.distanceLMm) : 15;
          const wMm = Number((baseW + (Math.random() - 0.5) * 0.4).toFixed(2));
          const na = computeExperimentalNA(wMm, p.distanceLMm);
          const angle = computeAcceptanceAngleDeg(na);
          const reading = createReading({
            value: Number(na.toFixed(4)),
            unit: 'NA',
            uncertainty: 0.005,
            source: 'simulated',
            label: `N.A. (L=${p.distanceLMm} mm, W=${wMm} mm)`
          });
          return {
            trial: {
              distanceLMm: p.distanceLMm,
              widthWMm: wMm,
              na,
              acceptanceAngleDeg: angle,
              reading
            },
            readings: [reading]
          };
        },
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (5 Distances)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (NA ≈ 0.4988, i_max ≈ 29.92°).',
          build: () =>
            generateHandbookNaSample(0.4988).map((t) => ({
              ...t,
              reading: createReading({
                value: Number(t.na.toFixed(4)),
                unit: 'NA',
                source: 'sample',
                label: `N.A. (L=${t.distanceLMm} mm)`
              })
            }))
        },
        manualEntry: {
          label:
            'Enter measured cone diameter W = BD (mm) at current distance L — REAL MEASUREMENT:',
          placeholder: 'e.g. 23.02',
          buttonLabel: 'Add Real W (mm)',
          min: 1,
          max: 100,
          step: 0.1,
          buildTrial: (val, p) => {
            const na = computeExperimentalNA(val, p.distanceLMm);
            const angle = computeAcceptanceAngleDeg(na);
            if (!Number.isFinite(na)) return null;
            return {
              distanceLMm: p.distanceLMm,
              widthWMm: val,
              na,
              acceptanceAngleDeg: angle,
              reading: createReading({
                value: Number(na.toFixed(4)),
                unit: 'NA',
                uncertainty: 0.01,
                source: 'real',
                label: `N.A. (L=${p.distanceLMm} mm, W=${val} mm)`
              })
            };
          }
        },
        trialColumns: ['Distance L (mm)', 'Cone Width W (mm)', 'Exp N.A.', 'i_max (deg)'],
        trialRow: (tr) => [
          String(tr.distanceLMm),
          tr.widthWMm.toFixed(2),
          tr.na.toFixed(4),
          `${tr.acceptanceAngleDeg.toFixed(2)}°`
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, _p, source) => {
          const analysis = analyzeNaTrials(trials);
          const summaryReadings: Reading[] = Number.isFinite(analysis.meanNA)
            ? [
                createReading({
                  value: Number(analysis.meanNA.toFixed(4)),
                  unit: '',
                  source,
                  label: 'Mean Numerical Aperture (NA)'
                }),
                createReading({
                  value: Number(analysis.meanAngleDeg.toFixed(2)),
                  unit: 'deg',
                  source,
                  label: 'Acceptance Angle i_max'
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'Optical Cone Spread: Width W vs Distance L',
              xAxisLabel: 'Screen Distance L (mm)',
              yAxisLabel: 'Cone Diameter W (mm)',
              source,
              mode: 'line',
              showRegression: trials.length >= 2,
              slopeUnit: 'mm/mm',
              exportFilename: 'exp-06-numerical-aperture.png',
              points: trials.map((tr) => ({
                xLabel: `${tr.distanceLMm} mm`,
                xNumeric: tr.distanceLMm,
                yValue: tr.widthWMm
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp06Scene)
      });
    }
  };
  return def;
}
