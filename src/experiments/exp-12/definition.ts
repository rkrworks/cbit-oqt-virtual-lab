import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP12_DEFAULTS,
  analyzeLedTrials,
  generateHandbookLedSample,
  getLedSpec,
  solveLedOperatingPoint,
  type LedParams,
  type LedTrial
} from './physics.js';

interface LedRowTrial extends LedTrial {
  readonly reading: Reading;
}

export function createExp12Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-12');
  if (!record) throw new Error('Missing exp-12 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<LedParams, LedRowTrial>(def, ctx, {
        defaultParams: EXP12_DEFAULTS,
        viewportTitle: '3D Red, Green & Blue LED I-V Workbench',
        canvasAriaLabel:
          'Interactive 3D LED characteristics apparatus with Red, Green, and Blue LEDs on breadboard, 0-5 V regulated DC power supply, series limiting resistor, DC voltmeter, and milliammeter.',
        altText: (p) => {
          const spec = getLedSpec(p.ledColourIndex);
          const op = solveLedOperatingPoint(
            p.supplyVoltageV,
            spec.thresholdV,
            p.seriesResistanceOhm
          );
          return `${spec.colorName} LED (${spec.material}, V_Threshold=${spec.thresholdV} V) with Vs=${p.supplyVoltageV.toFixed(2)} V, R=${p.seriesResistanceOhm} Ω conducts V_F=${op.forwardVoltageV.toFixed(3)} V, I_F=${op.forwardCurrentMa.toFixed(2)} mA (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const spec = getLedSpec(p.ledColourIndex);
          const op = solveLedOperatingPoint(
            p.supplyVoltageV,
            spec.thresholdV,
            p.seriesResistanceOhm
          );
          return [
            createReading({
              value: Number(op.forwardVoltageV.toFixed(3)),
              unit: 'V',
              source,
              label: `${spec.colorName} LED V_F`
            }),
            createReading({
              value: Number(op.forwardCurrentMa.toFixed(2)),
              unit: 'mA',
              source,
              label: `${spec.colorName} LED Current I_F`
            }),
            createReading({
              value: spec.handbookWavelengthA,
              unit: 'Å',
              source,
              label: 'Handbook Nominal λ'
            })
          ];
        },
        simulateTrial: (p) => {
          const spec = getLedSpec(p.ledColourIndex);
          const op = solveLedOperatingPoint(
            p.supplyVoltageV,
            spec.thresholdV,
            p.seriesResistanceOhm
          );
          const vf = Number((op.forwardVoltageV + (Math.random() - 0.5) * 0.01).toFixed(3));
          const iMa = Number(
            Math.max(0, op.forwardCurrentMa + (Math.random() - 0.5) * 0.12).toFixed(2)
          );
          const reading = createReading({
            value: iMa,
            unit: 'mA',
            uncertainty: 0.1,
            source: 'simulated',
            label: `${spec.colorName} (V_F=${vf} V)`
          });
          return {
            trial: {
              colorName: spec.colorName,
              supplyVoltageV: p.supplyVoltageV,
              forwardVoltageV: vf,
              forwardCurrentMa: iMa,
              seriesResistanceOhm: p.seriesResistanceOhm,
              reading
            },
            readings: [reading]
          };
        },
        triggerActionLabel: 'Record LED (V_F, I_F) Point',
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (Red LED Sweep)',
          toastMessage:
            'Loaded ILLUSTRATIVE SAMPLE DATA for Red LED (V_Threshold ≈ 1.80 V, λ ≈ 6893 Å).',
          build: () =>
            generateHandbookLedSample(1).map((t) => ({
              ...t,
              reading: createReading({
                value: t.forwardCurrentMa,
                unit: 'mA',
                source: 'sample',
                label: `${t.colorName} (V_F=${t.forwardVoltageV} V)`
              })
            }))
        },
        manualEntry: {
          label: 'Enter measured LED current I_F (mA) at current V_F — REAL MEASUREMENT:',
          placeholder: 'e.g. 8.50',
          buttonLabel: 'Add Real I_F (mA)',
          min: 0,
          max: 40,
          step: 0.05,
          buildTrial: (val, p) => {
            const spec = getLedSpec(p.ledColourIndex);
            const op = solveLedOperatingPoint(
              p.supplyVoltageV,
              spec.thresholdV,
              p.seriesResistanceOhm
            );
            return {
              colorName: spec.colorName,
              supplyVoltageV: p.supplyVoltageV,
              forwardVoltageV: Number(op.forwardVoltageV.toFixed(3)),
              forwardCurrentMa: val,
              seriesResistanceOhm: p.seriesResistanceOhm,
              reading: createReading({
                value: val,
                unit: 'mA',
                uncertainty: 0.1,
                source: 'real',
                label: `${spec.colorName} (V_F=${op.forwardVoltageV.toFixed(2)} V)`
              })
            };
          }
        },
        trialColumns: ['LED Colour', 'Vs (V)', 'R (Ω)', 'V_F (V)', 'I_F (mA)'],
        trialRow: (tr) => [
          tr.colorName,
          tr.supplyVoltageV.toFixed(2),
          String(tr.seriesResistanceOhm),
          tr.forwardVoltageV.toFixed(3),
          tr.forwardCurrentMa.toFixed(2)
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, p, source) => {
          const spec = getLedSpec(p.ledColourIndex);
          const analysis = analyzeLedTrials(trials, spec.thresholdV);
          const summaryReadings: Reading[] = Number.isFinite(analysis.estimatedThresholdV)
            ? [
                createReading({
                  value: Number(analysis.estimatedThresholdV.toFixed(3)),
                  unit: 'V',
                  source,
                  label: 'Estimated Threshold V_Threshold'
                }),
                createReading({
                  value: Math.round(analysis.wavelengthA),
                  unit: 'Å',
                  source,
                  label: 'Computed Emission λ = hc/(e·V_th)'
                }),
                createReading({
                  value: Number(analysis.bandgapEv.toFixed(2)),
                  unit: 'eV',
                  source,
                  label: 'Bandgap Energy E_g'
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'LED Forward Characteristic Curve: Current I_F (mA) vs Voltage V_F (V)',
              xAxisLabel: 'Forward Voltage V_F (V)',
              yAxisLabel: 'Forward Current I_F (mA)',
              source,
              mode: 'line',
              showRegression: false,
              exportFilename: 'exp-12-led-iv.png',
              points: trials
                .slice()
                .sort((a, b) => a.forwardVoltageV - b.forwardVoltageV)
                .map((tr) => ({
                  xLabel: `${tr.forwardVoltageV.toFixed(2)}V`,
                  xNumeric: tr.forwardVoltageV,
                  yValue: tr.forwardCurrentMa
                }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp12Scene)
      });
    }
  };
  return def;
}
