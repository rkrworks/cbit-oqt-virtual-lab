import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP04_DEFAULTS,
  analyzeEnergyGapTrials,
  celsiusToKelvin,
  computeReverseResistanceOhm,
  generateHandbookEnergyGapSample,
  simulateReverseCurrentMicroA,
  type EnergyGapParams,
  type EnergyGapTrial
} from './physics.js';

interface EnergyGapRowTrial extends EnergyGapTrial {
  readonly reading: Reading;
}

export function createExp04Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-04');
  if (!record) throw new Error('Missing exp-04 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<EnergyGapParams, EnergyGapRowTrial>(def, ctx, {
        defaultParams: EXP04_DEFAULTS,
        viewportTitle: '3D Semiconductor Energy Gap Rig',
        canvasAriaLabel:
          'Interactive 3D Semiconductor Band Gap setup with Ge/Si diode probe inside oil-bath oven, thermometer with rising mercury column, regulated DC supply, analog microammeter, and digital voltmeter.',
        altText: (p) => {
          const iUa = simulateReverseCurrentMicroA(p.tempC, p.reverseVoltageV, p.trueEgEv);
          return `Reverse-biased semiconductor diode at V = ${p.reverseVoltageV.toFixed(1)} V and T = ${p.tempC}°C draws saturation current ${iUa.toFixed(2)} μA (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const iUa = simulateReverseCurrentMicroA(p.tempC, p.reverseVoltageV, p.trueEgEv);
          const rOhm = computeReverseResistanceOhm(p.reverseVoltageV, iUa);
          return [
            createReading({
              value: Number(iUa.toFixed(2)),
              unit: 'μA',
              uncertainty: 0.5,
              source,
              label: `Reverse Current I (${p.tempC}°C)`
            }),
            createReading({
              value: Number(rOhm.toFixed(1)),
              unit: 'Ω',
              source,
              label: 'Reverse Resistance R = V/I'
            })
          ];
        },
        simulateTrial: (p) => {
          const rawI = simulateReverseCurrentMicroA(p.tempC, p.reverseVoltageV, p.trueEgEv);
          const iUa = Number((rawI * (1 + (Math.random() - 0.5) * 0.015)).toFixed(2));
          const tempK = celsiusToKelvin(p.tempC);
          const rOhm = computeReverseResistanceOhm(p.reverseVoltageV, iUa);
          const reading = createReading({
            value: Number(Math.log10(rOhm).toFixed(4)),
            unit: 'log₁₀(Ω)',
            source: 'simulated',
            label: `log₁₀R at ${p.tempC}°C`
          });
          return {
            trial: {
              tempC: p.tempC,
              tempK,
              currentMicroA: iUa,
              resistanceOhm: rOhm,
              invTempK: 1 / tempK,
              log10R: Math.log10(rOhm),
              reading
            },
            readings: [reading]
          };
        },
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (Cooling Cycle)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (30°C–70°C Germanium cooling cycle).',
          build: (p) =>
            generateHandbookEnergyGapSample(p.reverseVoltageV, 0.693).map((t) => ({
              ...t,
              reading: createReading({
                value: Number(t.log10R.toFixed(4)),
                unit: 'log₁₀(Ω)',
                source: 'sample',
                label: `log₁₀R at ${t.tempC}°C`
              })
            }))
        },
        manualEntry: {
          label:
            'Enter measured microammeter current I (μA) at current T (°C) & V — REAL MEASUREMENT:',
          placeholder: 'e.g. 142.5',
          buttonLabel: 'Add Real Current',
          min: 0.1,
          max: 5000,
          step: 0.1,
          buildTrial: (val, p) => {
            const tempK = celsiusToKelvin(p.tempC);
            const rOhm = computeReverseResistanceOhm(p.reverseVoltageV, val);
            if (!Number.isFinite(rOhm)) return null;
            return {
              tempC: p.tempC,
              tempK,
              currentMicroA: val,
              resistanceOhm: rOhm,
              invTempK: 1 / tempK,
              log10R: Math.log10(rOhm),
              reading: createReading({
                value: Number(Math.log10(rOhm).toFixed(4)),
                unit: 'log₁₀(Ω)',
                source: 'real',
                label: `log₁₀R at ${p.tempC}°C`
              })
            };
          }
        },
        trialColumns: ['t (°C)', 'T (K)', '1/T (K⁻¹)', 'I (μA)', 'log₁₀ R'],
        trialRow: (tr) => [
          tr.tempC.toFixed(1),
          tr.tempK.toFixed(2),
          tr.invTempK.toExponential(4),
          tr.currentMicroA.toFixed(2),
          tr.log10R.toFixed(4)
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, _p, source) => {
          const analysis = analyzeEnergyGapTrials(trials);
          const summaryReadings: Reading[] = Number.isFinite(analysis.energyGapEv)
            ? [
                createReading({
                  value: Number(analysis.energyGapEv.toFixed(4)),
                  unit: 'eV',
                  source,
                  label: 'Energy Band Gap E_g = 3.9666e-4 × Slope'
                }),
                createReading({
                  value: Number(analysis.slopeK.toFixed(1)),
                  unit: 'K',
                  source,
                  label: 'Arrhenius Slope (log₁₀R vs 1/T)'
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'Semiconductor Arrhenius Plot (log₁₀ R vs 1/T)',
              xAxisLabel: '1/T (K⁻¹)',
              yAxisLabel: 'log₁₀ R',
              source,
              mode: 'line',
              showRegression: trials.length >= 2,
              slopeUnit: 'K',
              exportFilename: 'exp-04-energy-gap-fit.png',
              points: trials.map((tr) => ({
                xLabel: tr.invTempK.toExponential(3),
                xNumeric: tr.invTempK,
                yValue: Number(tr.log10R.toFixed(4))
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp04Scene)
      });
    }
  };
  return def;
}
