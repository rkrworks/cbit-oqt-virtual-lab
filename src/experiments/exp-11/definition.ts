import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP11_DEFAULTS,
  analyzeHallTrials,
  computeCorrectedHallVoltageMv,
  computeSimulatedHallVoltageMv,
  generateHandbookHallSample,
  type HallParams,
  type HallTrial
} from './physics.js';

interface HallRowTrial extends HallTrial {
  readonly reading: Reading;
}

export function createExp11Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-11');
  if (!record) throw new Error('Missing exp-11 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<HallParams, HallRowTrial>(def, ctx, {
        defaultParams: EXP11_DEFAULTS,
        viewportTitle: '3D Hall Effect Electromagnet & Probe Bench',
        canvasAriaLabel:
          'Interactive 3D Hall Effect apparatus with Germanium wafer probe positioned between copper-wound electromagnet poles, Hall Effect digital control unit for I_x and V_H, and digital Gaussmeter.',
        altText: (p) => {
          const vh = computeSimulatedHallVoltageMv(
            p.specimenCurrentMa,
            p.magneticFieldGauss,
            p.waferThicknessCm
          );
          const v1 = vh + p.offsetVoltageMv;
          return `Ge crystal (d=${p.waferThicknessCm} cm) at B_Z=${p.magneticFieldGauss} Gauss, I_x=${p.specimenCurrentMa} mA reads V1=${v1.toFixed(2)} mV (offset V0=${p.offsetVoltageMv} mV => V_H=${vh.toFixed(2)} mV) (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const vh = computeSimulatedHallVoltageMv(
            p.specimenCurrentMa,
            p.magneticFieldGauss,
            p.waferThicknessCm
          );
          const v1 = vh + p.offsetVoltageMv;
          return [
            createReading({
              value: Number(v1.toFixed(2)),
              unit: 'mV',
              source,
              label: 'Observed Voltage V1'
            }),
            createReading({
              value: Number(vh.toFixed(2)),
              unit: 'mV',
              source,
              label: 'Corrected Hall Voltage V_H'
            }),
            createReading({
              value: p.magneticFieldGauss,
              unit: 'Gauss',
              source,
              label: 'Magnetic Field B_Z'
            })
          ];
        },
        simulateTrial: (p) => {
          const trueVh = computeSimulatedHallVoltageMv(
            p.specimenCurrentMa,
            p.magneticFieldGauss,
            p.waferThicknessCm
          );
          const noisyVh = Number((trueVh + (Math.random() - 0.5) * 0.25).toFixed(2));
          const v1 = Number((noisyVh + p.offsetVoltageMv).toFixed(2));
          const vh = computeCorrectedHallVoltageMv(v1, p.offsetVoltageMv);
          const reading = createReading({
            value: Number(vh.toFixed(2)),
            unit: 'mV',
            uncertainty: 0.1,
            source: 'simulated',
            label: `V_H at I_x=${p.specimenCurrentMa} mA`
          });
          return {
            trial: {
              specimenCurrentMa: p.specimenCurrentMa,
              magneticFieldGauss: p.magneticFieldGauss,
              observedV1Mv: v1,
              offsetV0Mv: p.offsetVoltageMv,
              correctedVhMv: Number(vh.toFixed(2)),
              reading
            },
            readings: [reading]
          };
        },
        triggerActionLabel: 'Record Hall Voltage (V_H)',
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (5 Currents)',
          toastMessage:
            'Loaded ILLUSTRATIVE SAMPLE DATA (R_H = 3.167×10⁴ cm³/C, n = 1.971×10¹⁴ cm⁻³).',
          build: () =>
            generateHandbookHallSample().map((t) => ({
              ...t,
              reading: createReading({
                value: t.correctedVhMv,
                unit: 'mV',
                source: 'sample',
                label: `V_H (I_x=${t.specimenCurrentMa} mA)`
              })
            }))
        },
        manualEntry: {
          label: 'Enter observed Hall voltage V1 (mV) before subtracting V0 — REAL MEASUREMENT:',
          placeholder: 'e.g. 24.15',
          buttonLabel: 'Add Real V1 (mV)',
          min: -200,
          max: 200,
          step: 0.05,
          buildTrial: (val, p) => {
            const vh = computeCorrectedHallVoltageMv(val, p.offsetVoltageMv);
            return {
              specimenCurrentMa: p.specimenCurrentMa,
              magneticFieldGauss: p.magneticFieldGauss,
              observedV1Mv: val,
              offsetV0Mv: p.offsetVoltageMv,
              correctedVhMv: Number(vh.toFixed(2)),
              reading: createReading({
                value: Number(vh.toFixed(2)),
                unit: 'mV',
                uncertainty: 0.1,
                source: 'real',
                label: `V_H (I_x=${p.specimenCurrentMa} mA)`
              })
            };
          }
        },
        trialColumns: ['I_x (mA)', 'B_Z (G)', 'V1 (mV)', 'V0 (mV)', 'V_H (mV)'],
        trialRow: (tr) => [
          tr.specimenCurrentMa.toFixed(1),
          String(tr.magneticFieldGauss),
          tr.observedV1Mv.toFixed(2),
          tr.offsetV0Mv.toFixed(2),
          tr.correctedVhMv.toFixed(2)
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, p, source) => {
          const analysis = analyzeHallTrials(trials, p.waferThicknessCm, p.magneticFieldGauss);
          const summaryReadings: Reading[] = Number.isFinite(analysis.rhCm3PerC)
            ? [
                createReading({
                  value: Number((analysis.rhCm3PerC / 1e4).toFixed(3)),
                  unit: '×10⁴ cm³/C',
                  source,
                  label: 'Hall Coefficient R_H'
                }),
                createReading({
                  value: Number((analysis.carrierConcPerCm3 / 1e14).toFixed(3)),
                  unit: '×10¹⁴ cm⁻³',
                  source,
                  label: 'Carrier Concentration (n)'
                }),
                createReading({
                  value: Number(analysis.mobilityCm2PerVs.toFixed(0)),
                  unit: 'cm²/(V·s)',
                  source,
                  label: 'Carrier Mobility (μ)'
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'Corrected Hall Voltage V_H vs Specimen Current I_x',
              xAxisLabel: 'Specimen Current I_x (mA)',
              yAxisLabel: 'Hall Voltage V_H (mV)',
              source,
              mode: 'line',
              showRegression: trials.length >= 2,
              slopeUnit: 'V/A',
              exportFilename: 'exp-11-hall-effect.png',
              points: trials.map((tr) => ({
                xLabel: `${tr.specimenCurrentMa.toFixed(1)}`,
                xNumeric: tr.specimenCurrentMa,
                yValue: tr.correctedVhMv
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp11Scene)
      });
    }
  };
  return def;
}
