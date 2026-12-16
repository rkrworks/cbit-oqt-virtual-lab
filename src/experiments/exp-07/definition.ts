import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP07_DEFAULTS,
  computeAdaptorLossUw,
  computeAttenuationDbPerM,
  generateHandbookPowerLossSample,
  simulateBendingOutputUw,
  simulateCableOutputUw,
  type PowerLossParams,
  type PowerLossTrial
} from './physics.js';

interface LossRowTrial extends PowerLossTrial {
  readonly reading: Reading;
}

export function createExp07Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-07');
  if (!record) throw new Error('Missing exp-07 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<PowerLossParams, LossRowTrial>(def, ctx, {
        defaultParams: EXP07_DEFAULTS,
        viewportTitle: '3D Optical Fibre Loss Bench',
        canvasAriaLabel:
          'Interactive 3D optical fibre attenuation setup showing FOLED source & receiver unit, digital multimeter, 1 m and 3 m plastic optical fibres wrapped 1–3 turns on a cylindrical mandrel, and in-line fibre splice adaptor.',
        altText: (p) => {
          const b = simulateBendingOutputUw(p.launchPowerUw, p.bendTurns, p.mandrelRadiusMm);
          const pOut = simulateCableOutputUw(b.pOutUw, p.cableLengthM, p.cableLengthM >= 4);
          return `FOLED launching ${p.launchPowerUw} μW through ${p.cableLengthM} m fibre with ${p.bendTurns} mandrel turns (r=${p.mandrelRadiusMm} mm) delivers P_out=${pOut.toFixed(2)} μW (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const b = simulateBendingOutputUw(p.launchPowerUw, p.bendTurns, p.mandrelRadiusMm);
          const pOut = simulateCableOutputUw(b.pOutUw, p.cableLengthM, p.cableLengthM >= 4);
          const alpha = computeAttenuationDbPerM(p.launchPowerUw, pOut, p.cableLengthM);
          return [
            createReading({
              value: Number(pOut.toFixed(2)),
              unit: 'μW',
              uncertainty: 0.05,
              source,
              label: 'Output Optical Power P_out'
            }),
            createReading({
              value: Number(b.lossUw.toFixed(2)),
              unit: 'μW',
              source,
              label: `Macro-Bending Loss (${p.bendTurns} turn${p.bendTurns === 1 ? '' : 's'})`
            }),
            createReading({
              value: Number.isFinite(alpha) ? Number(alpha.toFixed(3)) : 0,
              unit: 'dB/m',
              source,
              label: 'Effective Attenuation α'
            })
          ];
        },
        simulateTrial: (p) => {
          const b = simulateBendingOutputUw(p.launchPowerUw, p.bendTurns, p.mandrelRadiusMm);
          const pOut = Number(
            (
              simulateCableOutputUw(b.pOutUw, p.cableLengthM, p.cableLengthM >= 4) +
              (Math.random() - 0.5) * 0.06
            ).toFixed(2)
          );
          const lossUw = Number((p.launchPowerUw - pOut).toFixed(2));
          const label = `${p.bendTurns} turn(s), ${p.cableLengthM} m`;
          const reading = createReading({
            value: pOut,
            unit: 'μW',
            uncertainty: 0.05,
            source: 'simulated',
            label: `P_out (${label})`
          });
          return {
            trial: { condition: label, turnsOrLen: p.bendTurns, pOutUw: pOut, lossUw, reading },
            readings: [reading]
          };
        },
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (Bend Series)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (0, 1, 2, 3 turn bending losses).',
          build: () =>
            generateHandbookPowerLossSample().map((t) => ({
              ...t,
              reading: createReading({
                value: Number(t.pOutUw.toFixed(2)),
                unit: 'μW',
                source: 'sample',
                label: t.condition
              })
            }))
        },
        manualEntry: {
          label:
            'Enter measured D.M.M. power P_out (μW) for current bend & length — REAL MEASUREMENT:',
          placeholder: 'e.g. 23.64',
          buttonLabel: 'Add Real Power',
          min: 0.1,
          max: 100,
          step: 0.01,
          buildTrial: (val, p) => ({
            condition: `Manual (${p.bendTurns}t, ${p.cableLengthM}m)`,
            turnsOrLen: p.bendTurns,
            pOutUw: val,
            lossUw: Number((p.launchPowerUw - val).toFixed(2)),
            reading: createReading({
              value: val,
              unit: 'μW',
              uncertainty: 0.05,
              source: 'real',
              label: `P_out (${p.bendTurns}t, ${p.cableLengthM}m)`
            })
          })
        },
        trialColumns: ['Condition', 'P_out (μW)', 'Total Loss ΔP (μW)'],
        trialRow: (tr) => [tr.condition, tr.pOutUw.toFixed(2), tr.lossUw.toFixed(2)],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, p, source) => {
          const adp = computeAdaptorLossUw(24.2, 16.4, 3.9);
          const maxLoss = trials.length > 0 ? Math.max(...trials.map((t) => t.lossUw)) : 0;
          const summaryReadings: Reading[] =
            trials.length > 0
              ? [
                  createReading({
                    value: Number(maxLoss.toFixed(2)),
                    unit: 'μW',
                    source,
                    label: 'Max Recorded Optical Loss'
                  }),
                  createReading({
                    value: Number(adp.oneMeterLossUw.toFixed(2)),
                    unit: 'μW/m',
                    source: 'sample',
                    label: 'Reference 1 m Cable Loss |X|'
                  }),
                  createReading({
                    value: Number(adp.adaptorLossUw.toFixed(2)),
                    unit: 'μW',
                    source: 'sample',
                    label: `Reference Adaptor Loss (P₀=${p.launchPowerUw})`
                  })
                ]
              : [];
          return {
            summaryReadings,
            chart: {
              title: 'Optical Power Loss vs Condition',
              xAxisLabel: 'Measurement Condition',
              yAxisLabel: 'Power Loss ΔP (μW)',
              source,
              mode: 'bar',
              exportFilename: 'exp-07-power-losses.png',
              points: trials.map((tr) => ({ xLabel: tr.condition, yValue: Math.max(0, tr.lossUw) }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp07Scene)
      });
    }
  };
  return def;
}
