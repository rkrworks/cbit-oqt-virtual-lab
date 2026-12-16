import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP10_DEFAULTS,
  PLANCK_CODATA_JS,
  analyzePlancksTrials,
  computePhotocurrentUa,
  computePhotonFrequencyHz,
  computeStoppingPotentialV,
  generateHandbookPlancksSample,
  getFilterSpec,
  type PlancksParams,
  type PlancksTrial
} from './physics.js';

interface PlancksRowTrial extends PlancksTrial {
  readonly reading: Reading;
}

export function createExp10Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-10');
  if (!record) throw new Error('Missing exp-10 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<PlancksParams, PlancksRowTrial>(def, ctx, {
        defaultParams: EXP10_DEFAULTS,
        viewportTitle: "3D Vacuum Photocell & Planck's Constant Bench",
        canvasAriaLabel:
          "Interactive 3D Planck's constant apparatus with evacuated photocell housing, focusable lamp house on optical bench, rotating Blue/Green/Orange filter turret, reversible DC voltmeter, and microammeter.",
        altText: (p) => {
          const spec = getFilterSpec(p.filterIndex);
          const vs = computeStoppingPotentialV(spec.wavelengthA, p.workFunctionEv);
          const iUa = computePhotocurrentUa(
            p.biasVoltageV,
            spec.wavelengthA,
            p.lampDistanceCm,
            p.workFunctionEv
          );
          return `Photocell under ${spec.name} filter (λ=${spec.wavelengthA} Å) at V=${p.biasVoltageV.toFixed(2)} V, d=${p.lampDistanceCm} cm gives I=${iUa.toFixed(2)} μA and stopping potential Vs=${vs.toFixed(3)} V (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const spec = getFilterSpec(p.filterIndex);
          const vs = computeStoppingPotentialV(spec.wavelengthA, p.workFunctionEv);
          const iUa = computePhotocurrentUa(
            p.biasVoltageV,
            spec.wavelengthA,
            p.lampDistanceCm,
            p.workFunctionEv
          );
          return [
            createReading({
              value: Number(iUa.toFixed(2)),
              unit: 'μA',
              source,
              label: `Photocurrent I (${spec.name} ${spec.wavelengthA} Å)`
            }),
            createReading({
              value: Number(vs.toFixed(3)),
              unit: 'V',
              source,
              label: 'Stopping Potential Vs'
            }),
            createReading({
              value: Number((PLANCK_CODATA_JS * 1e34).toFixed(3)),
              unit: '×10⁻³⁴ J·s',
              source,
              label: 'Reference Planck Constant (h)'
            })
          ];
        },
        simulateTrial: (p) => {
          const spec = getFilterSpec(p.filterIndex);
          const baseVs = computeStoppingPotentialV(spec.wavelengthA, p.workFunctionEv);
          const vs = Number(Math.max(0.02, baseVs + (Math.random() - 0.5) * 0.012).toFixed(3));
          const iUa = Number(
            computePhotocurrentUa(
              p.biasVoltageV,
              spec.wavelengthA,
              p.lampDistanceCm,
              p.workFunctionEv
            ).toFixed(2)
          );
          const reading = createReading({
            value: vs,
            unit: 'V',
            uncertainty: 0.01,
            source: 'simulated',
            label: `${spec.name} (${spec.wavelengthA} Å) Vs`
          });
          return {
            trial: {
              filterName: spec.name,
              wavelengthA: spec.wavelengthA,
              frequencyHz: computePhotonFrequencyHz(spec.wavelengthA),
              biasVoltageV: p.biasVoltageV,
              stoppingPotentialV: vs,
              photocurrentUa: iUa,
              reading
            },
            readings: [reading]
          };
        },
        triggerActionLabel: 'Record Stopping Potential Reading',
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (3 Colour Filters)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (h ≈ 6.642×10⁻³⁴ J·s).',
          build: () =>
            generateHandbookPlancksSample().map((t) => ({
              ...t,
              reading: createReading({
                value: t.stoppingPotentialV,
                unit: 'V',
                source: 'sample',
                label: `${t.filterName} (${t.wavelengthA} Å) Vs`
              })
            }))
        },
        manualEntry: {
          label: 'Enter measured stopping potential Vs (V) for active filter — REAL MEASUREMENT:',
          placeholder: 'e.g. 0.775',
          buttonLabel: 'Add Real Vs (V)',
          min: 0.01,
          max: 5.0,
          step: 0.005,
          buildTrial: (val, p) => {
            const spec = getFilterSpec(p.filterIndex);
            const iUa = computePhotocurrentUa(
              p.biasVoltageV,
              spec.wavelengthA,
              p.lampDistanceCm,
              p.workFunctionEv
            );
            return {
              filterName: spec.name,
              wavelengthA: spec.wavelengthA,
              frequencyHz: computePhotonFrequencyHz(spec.wavelengthA),
              biasVoltageV: p.biasVoltageV,
              stoppingPotentialV: val,
              photocurrentUa: Number(iUa.toFixed(2)),
              reading: createReading({
                value: val,
                unit: 'V',
                uncertainty: 0.01,
                source: 'real',
                label: `${spec.name} (${spec.wavelengthA} Å) Vs`
              })
            };
          }
        },
        trialColumns: ['Filter', 'λ (Å)', 'ν (×10¹⁴ Hz)', 'Bias (V)', 'I (μA)', 'Vs (V)'],
        trialRow: (tr) => [
          tr.filterName,
          String(tr.wavelengthA),
          (tr.frequencyHz / 1e14).toFixed(3),
          tr.biasVoltageV.toFixed(2),
          tr.photocurrentUa.toFixed(2),
          tr.stoppingPotentialV.toFixed(3)
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, _p, source) => {
          const analysis = analyzePlancksTrials(trials);
          const summaryReadings: Reading[] = Number.isFinite(analysis.meanHJs)
            ? [
                createReading({
                  value: Number((analysis.meanHJs * 1e34).toFixed(3)),
                  unit: '×10⁻³⁴ J·s',
                  source,
                  label: "Planck's Constant h"
                }),
                createReading({
                  value: Number(analysis.percentError.toFixed(2)),
                  unit: '%',
                  source,
                  label: 'Percent Error vs CODATA'
                })
              ]
            : [];
          const hasMultiFreq =
            new Set(trials.map((t) => t.wavelengthA)).size >= 2 || trials.length < 2;
          return {
            summaryReadings,
            chart: {
              title: hasMultiFreq
                ? 'Stopping Potential Vs vs Photon Frequency ν (10¹⁴ Hz)'
                : `Photoelectric I-V Sweep (${trials[0]?.filterName ?? 'Filter'})`,
              xAxisLabel: hasMultiFreq ? 'Frequency ν (10¹⁴ Hz)' : 'Bias Voltage (V)',
              yAxisLabel: hasMultiFreq ? 'Stopping Potential Vs (V)' : 'Photocurrent (μA)',
              source,
              mode: 'scatter',
              showRegression: hasMultiFreq && trials.length >= 2,
              slopeUnit: 'V / (10¹⁴ Hz)',
              exportFilename: 'exp-10-plancks-constant.png',
              points: trials.map((tr) => ({
                xLabel: hasMultiFreq
                  ? `${(tr.frequencyHz / 1e14).toFixed(2)}`
                  : `${tr.biasVoltageV.toFixed(2)}V`,
                xNumeric: hasMultiFreq ? tr.frequencyHz / 1e14 : tr.biasVoltageV,
                yValue: hasMultiFreq ? tr.stoppingPotentialV : tr.photocurrentUa
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp10Scene)
      });
    }
  };
  return def;
}
