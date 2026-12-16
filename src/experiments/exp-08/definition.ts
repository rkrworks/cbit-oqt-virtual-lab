import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP08_DEFAULTS,
  computeDynamicResistanceOhm,
  generateHandbookPnDiodeSample,
  simulateDiodeCurrent,
  type PnDiodeParams,
  type PnDiodeTrial
} from './physics.js';

interface DiodeRowTrial extends PnDiodeTrial {
  readonly reading: Reading;
}

export function createExp08Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-08');
  if (!record) throw new Error('Missing exp-08 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<PnDiodeParams, DiodeRowTrial>(def, ctx, {
        defaultParams: EXP08_DEFAULTS,
        viewportTitle: '3D P-N Junction Diode Characteristic Rig',
        canvasAriaLabel:
          'Interactive 3D P-N Junction Diode circuit bench with diode depletion-layer model, dual-range DC supply, digital voltmeter, dual-range analog mA/uA ammeter, and series current-limiting resistor.',
        altText: (p) => {
          const sim = simulateDiodeCurrent(p);
          const vLabel = sim.isReverse ? p.voltageV : Math.min(2, p.voltageV);
          const iStr = sim.isReverse
            ? `${sim.currentMicroA.toFixed(2)} μA`
            : `${sim.currentMa.toFixed(2)} mA`;
          return `${p.diodeType >= 0.5 ? 'Germanium' : 'Silicon'} diode in ${sim.isReverse ? 'reverse' : 'forward'} bias at ${vLabel.toFixed(2)} V draws ${iStr} (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const sim = simulateDiodeCurrent(p);
          return [
            createReading({
              value: sim.isReverse
                ? Number(sim.currentMicroA.toFixed(2))
                : Number(sim.currentMa.toFixed(3)),
              unit: sim.isReverse ? 'μA' : 'mA',
              source,
              label: sim.isReverse ? 'Reverse Leakage Current I_R' : 'Forward Current I_F'
            }),
            createReading({
              value: Number.isFinite(sim.dcResistanceOhm)
                ? Number(sim.dcResistanceOhm.toFixed(1))
                : 0,
              unit: 'Ω',
              source,
              label: 'Static DC Resistance V/I'
            })
          ];
        },
        simulateTrial: (p) => {
          const sim = simulateDiodeCurrent(p);
          const val = sim.isReverse
            ? Number((sim.currentMicroA + (Math.random() - 0.5) * 0.1).toFixed(2))
            : Number((sim.currentMa + (Math.random() - 0.5) * 0.2).toFixed(3));
          const unit = sim.isReverse ? 'μA' : 'mA';
          const v = sim.isReverse ? p.voltageV : Math.min(2, p.voltageV);
          const reading = createReading({
            value: Math.max(0, val),
            unit,
            source: 'simulated',
            label: `${sim.isReverse ? 'I_R' : 'I_F'} at V=${v.toFixed(2)} V`
          });
          return {
            trial: {
              isReverse: sim.isReverse,
              voltageV: v,
              currentValue: Math.max(0, val),
              currentUnit: unit,
              dcResistanceOhm: sim.dcResistanceOhm,
              reading
            },
            readings: [reading]
          };
        },
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (Forward Curve)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (Forward P-N diode I-V points).',
          build: (p) =>
            generateHandbookPnDiodeSample(p.diodeType).map((t) => ({
              ...t,
              reading: createReading({
                value: t.currentValue,
                unit: t.currentUnit,
                source: 'sample',
                label: `I_F at V=${t.voltageV.toFixed(2)} V`
              })
            }))
        },
        manualEntry: {
          label: 'Enter measured diode current (mA forward or μA reverse) — REAL MEASUREMENT:',
          placeholder: 'e.g. 24.5',
          buttonLabel: 'Add Real Current',
          min: 0,
          max: 1000,
          step: 0.01,
          buildTrial: (val, p) => {
            const isReverse = p.biasMode >= 0.5;
            const unit = isReverse ? 'μA' : 'mA';
            const amp = val * (isReverse ? 1e-6 : 1e-3);
            const v = isReverse ? p.voltageV : Math.min(2, p.voltageV);
            return {
              isReverse,
              voltageV: v,
              currentValue: val,
              currentUnit: unit,
              dcResistanceOhm: amp > 0 ? v / amp : Number.POSITIVE_INFINITY,
              reading: createReading({
                value: val,
                unit,
                source: 'real',
                label: `${isReverse ? 'I_R' : 'I_F'} at V=${v.toFixed(2)} V`
              })
            };
          }
        },
        trialColumns: ['Bias', 'Voltage (V)', 'Current', 'Static R_DC (Ω)'],
        trialRow: (tr) => [
          tr.isReverse ? 'Reverse' : 'Forward',
          tr.voltageV.toFixed(2),
          `${tr.currentValue} ${tr.currentUnit}`,
          Number.isFinite(tr.dcResistanceOhm) ? tr.dcResistanceOhm.toFixed(1) : '∞'
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, p, source) => {
          const sameMode = trials.filter((t) => t.isReverse === p.biasMode >= 0.5);
          const activeSeries = sameMode.length > 0 ? sameMode : trials;
          const seriesIsReverse = activeSeries[0]?.isReverse ?? p.biasMode >= 0.5;
          const sorted = [...activeSeries].sort((a, b) => a.voltageV - b.voltageV);
          const summaryReadings: Reading[] = [];
          if (sorted.length >= 2) {
            const lo = sorted[sorted.length - 2];
            const hi = sorted[sorted.length - 1];
            if (lo && hi) {
              const scale = hi.isReverse ? 1e-6 : 1e-3;
              const rDyn = computeDynamicResistanceOhm(
                lo.voltageV,
                lo.currentValue * scale,
                hi.voltageV,
                hi.currentValue * scale
              );
              if (Number.isFinite(rDyn)) {
                summaryReadings.push(
                  createReading({
                    value: Number(rDyn.toFixed(2)),
                    unit: 'Ω',
                    source,
                    label: hi.isReverse
                      ? 'Reverse Dynamic Resistance R_R.B'
                      : 'Forward Dynamic Resistance R_F.B'
                  })
                );
              }
            }
          }
          return {
            summaryReadings,
            chart: {
              title: seriesIsReverse ? 'Reverse I-V Characteristic' : 'Forward I-V Characteristic',
              xAxisLabel: 'Diode Voltage V (V)',
              yAxisLabel: seriesIsReverse ? 'Current I_R (μA)' : 'Current I_F (mA)',
              source,
              mode: 'line',
              showRegression: sorted.length >= 2,
              slopeUnit: seriesIsReverse ? 'μA/V' : 'mA/V',
              exportFilename: 'exp-08-pn-diode-iv.png',
              points: sorted.map((tr) => ({
                xLabel: `${tr.voltageV.toFixed(2)}V`,
                xNumeric: tr.voltageV,
                yValue: tr.currentValue
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp08Scene)
      });
    }
  };
  return def;
}
