import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP09_DEFAULTS,
  computeFillFactor,
  computeSeriesResistanceOhm,
  computeSolarEfficiencyPercent,
  generateHandbookSolarCurve,
  simulateSolarOperatingPoint,
  type SolarCellParams,
  type SolarTrial
} from './physics.js';

interface SolarRowTrial extends SolarTrial {
  readonly reading: Reading;
}

export function createExp09Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-09');
  if (!record) throw new Error('Missing exp-09 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<SolarCellParams, SolarRowTrial>(def, ctx, {
        defaultParams: EXP09_DEFAULTS,
        viewportTitle: '3D Photovoltaic Solar Cell Bench',
        canvasAriaLabel:
          'Interactive 3D Solar Cell rig showing silicon photovoltaic cell with grid fingers, movable halogen lamp on bench rail, variable load potentiometer box, and live millivoltmeter & milliammeter.',
        altText: (p) => {
          const op = simulateSolarOperatingPoint(p);
          return `Solar cell illuminated from d = ${p.lampDistanceCm} cm driving load R_L = ${p.loadResistanceOhm} Ω produces V = ${op.voltageMv.toFixed(1)} mV, I = ${op.currentMa.toFixed(2)} mA, P = ${op.powerMw.toFixed(3)} mW (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const op = simulateSolarOperatingPoint(p);
          return [
            createReading({
              value: Number(op.voltageMv.toFixed(1)),
              unit: 'mV',
              source,
              label: 'Terminal Voltage (V)'
            }),
            createReading({
              value: Number(op.currentMa.toFixed(2)),
              unit: 'mA',
              source,
              label: 'Load Current (I)'
            }),
            createReading({
              value: Number(op.powerMw.toFixed(3)),
              unit: 'mW',
              source,
              label: 'Electrical Power P = (V·I)/1000'
            })
          ];
        },
        simulateTrial: (p) => {
          const op = simulateSolarOperatingPoint(p);
          const v = Number((op.voltageMv + (Math.random() - 0.5) * 2).toFixed(1));
          const i = Number((op.currentMa + (Math.random() - 0.5) * 0.2).toFixed(2));
          const pMw = Number(((v * i) / 1000).toFixed(3));
          const reading = createReading({
            value: pMw,
            unit: 'mW',
            source: 'simulated',
            label: `P_load at R_L=${p.loadResistanceOhm} Ω (V=${v}mV, I=${i}mA)`
          });
          return {
            trial: {
              loadOhm: p.loadResistanceOhm,
              voltageMv: v,
              currentMa: i,
              powerMw: pMw,
              reading
            },
            readings: [reading]
          };
        },
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (I-V Sweep)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (10-point Solar Cell I-V curve).',
          build: (p) =>
            generateHandbookSolarCurve(p.lampDistanceCm, p.cellAreaCm2).map((t) => ({
              ...t,
              reading: createReading({
                value: t.powerMw,
                unit: 'mW',
                source: 'sample',
                label: `P_load at R_L=${t.loadOhm} Ω`
              })
            }))
        },
        manualEntry: {
          label: 'Enter measured terminal voltage V (mV) at current load R_L — REAL MEASUREMENT:',
          placeholder: 'e.g. 425',
          buttonLabel: 'Add Real Voltage',
          min: 0,
          max: 1200,
          step: 0.5,
          buildTrial: (val, p) => {
            const currentMa = p.loadResistanceOhm > 0 ? val / p.loadResistanceOhm : 0;
            const powerMw = Number(((val * currentMa) / 1000).toFixed(3));
            return {
              loadOhm: p.loadResistanceOhm,
              voltageMv: val,
              currentMa: Number(currentMa.toFixed(2)),
              powerMw,
              reading: createReading({
                value: powerMw,
                unit: 'mW',
                source: 'real',
                label: `P_load at R_L=${p.loadResistanceOhm} Ω (V=${val} mV)`
              })
            };
          }
        },
        trialColumns: ['R_L (Ω)', 'V (mV)', 'I (mA)', 'Power (mW)'],
        trialRow: (tr) => [
          String(tr.loadOhm),
          tr.voltageMv.toFixed(1),
          tr.currentMa.toFixed(2),
          tr.powerMw.toFixed(3)
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, p, source) => {
          const summaryReadings: Reading[] = [];
          if (trials.length > 0) {
            const mpp = trials.reduce((best, cur) => (cur.powerMw > best.powerMw ? cur : best));
            const opNow = simulateSolarOperatingPoint(p);
            const ff = computeFillFactor(mpp.voltageMv, mpp.currentMa, opNow.vocMv, opNow.iscMa);
            const eta = computeSolarEfficiencyPercent(
              mpp.voltageMv,
              mpp.currentMa,
              p.cellAreaCm2,
              opNow.inputIrradianceWPerM2
            );
            const rsRef = computeSeriesResistanceOhm(425, 23.4, 340, 15.5);
            summaryReadings.push(
              createReading({
                value: Number(mpp.powerMw.toFixed(3)),
                unit: 'mW',
                source,
                label: `Max Power P_m (at V=${mpp.voltageMv} mV, I=${mpp.currentMa} mA)`
              }),
              createReading({
                value: Number.isFinite(ff) ? Number(ff.toFixed(4)) : 0,
                unit: '',
                source,
                label: 'Fill Factor (FF)'
              }),
              createReading({
                value: Number.isFinite(eta) ? Number(eta.toFixed(2)) : 0,
                unit: '%',
                source,
                label: 'Conversion Efficiency (η)'
              }),
              createReading({
                value: Number(rsRef.toFixed(2)),
                unit: 'Ω',
                source: 'sample',
                label: 'Two-Distance Series Resistance (R_s ref)'
              })
            );
          }
          const sorted = [...trials].sort((a, b) => a.voltageMv - b.voltageMv);
          return {
            summaryReadings,
            chart: {
              title: 'Solar Cell I-V Characteristic Curve',
              xAxisLabel: 'Voltage V (mV)',
              yAxisLabel: 'Current I (mA)',
              source,
              mode: 'line',
              exportFilename: 'exp-09-solar-cell-iv.png',
              points: sorted.map((tr) => ({
                xLabel: `${tr.voltageMv.toFixed(0)}mV`,
                xNumeric: tr.voltageMv,
                yValue: tr.currentMa
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp09Scene)
      });
    }
  };
  return def;
}
