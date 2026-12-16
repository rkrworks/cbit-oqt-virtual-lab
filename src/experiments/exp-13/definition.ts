import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP13_DEFAULTS,
  SODIUM_WAVELENGTH_A,
  analyzeSingleSlitTrials,
  computeSingleSlitMinimumDeg,
  computeSlitWidthCm,
  computeVerifiedWavelengthA,
  formatDegMinExp13,
  generateHandbookSingleSlitSample,
  type SingleSlitParams,
  type SingleSlitTrial
} from './physics.js';

interface SingleSlitRowTrial extends SingleSlitTrial {
  readonly reading: Reading;
}

export function createExp13Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-13');
  if (!record) throw new Error('Missing exp-13 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<SingleSlitParams, SingleSlitRowTrial>(def, ctx, {
        defaultParams: EXP13_DEFAULTS,
        viewportTitle: '3D Single-Slit Spectrometer Bench',
        canvasAriaLabel:
          'Interactive 3D Single-Slit Fraunhofer diffraction apparatus with Sodium vapour lamp (5893 Å), micrometer-adjustable single slit, 1 arcminute spectrometer telescope, live sinc-squared fringe display, and spirit level.',
        altText: (p) => {
          const thetaDeg = computeSingleSlitMinimumDeg(
            p.slitWidthMm,
            p.wavelengthA,
            p.diffractionOrderN
          );
          return `Sodium light (λ=${p.wavelengthA} Å) diffracting through single slit e=${p.slitWidthMm.toFixed(3)} mm gives dark minimum order n=${Math.round(p.diffractionOrderN)} at θ=${Number.isFinite(thetaDeg) ? thetaDeg.toFixed(4) : 'N/A'}° (${formatDegMinExp13(thetaDeg)}) (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const thetaDeg = computeSingleSlitMinimumDeg(
            p.slitWidthMm,
            p.wavelengthA,
            p.diffractionOrderN
          );
          return [
            createReading({
              value: Number.isFinite(thetaDeg) ? Number(thetaDeg.toFixed(4)) : 0,
              unit: 'deg',
              source,
              label: `Dark Minimum θ_${Math.round(p.diffractionOrderN)} (${formatDegMinExp13(thetaDeg)})`
            }),
            createReading({
              value: Number((p.slitWidthMm / 10).toFixed(5)),
              unit: 'cm',
              source,
              label: 'Single Slit Width e'
            }),
            createReading({
              value: p.wavelengthA,
              unit: 'Å',
              source,
              label: 'Sodium Wavelength λ'
            })
          ];
        },
        simulateTrial: (p) => {
          const baseTheta = computeSingleSlitMinimumDeg(
            p.slitWidthMm,
            p.wavelengthA,
            p.diffractionOrderN
          );
          const noisyTheta = Number.isFinite(baseTheta)
            ? Number((baseTheta + (Math.random() - 0.5) * 0.008).toFixed(4))
            : 0.22;
          const leftDeg = Number((180 + noisyTheta).toFixed(4));
          const rightDeg = Number((180 - noisyTheta).toFixed(4));
          const slitWidthCm = computeSlitWidthCm(p.diffractionOrderN, p.wavelengthA, noisyTheta);
          const verifiedWavelengthA = computeVerifiedWavelengthA(
            p.slitWidthMm / 10,
            p.diffractionOrderN,
            noisyTheta
          );
          const reading = createReading({
            value: Number(slitWidthCm.toFixed(5)),
            unit: 'cm',
            uncertainty: 0.0002,
            source: 'simulated',
            label: `Slit Width e (n=${Math.round(p.diffractionOrderN)})`
          });
          return {
            trial: {
              orderN: Math.round(p.diffractionOrderN),
              leftDeg,
              rightDeg,
              thetaDeg: noisyTheta,
              slitWidthCm,
              verifiedWavelengthA,
              reading
            },
            readings: [reading]
          };
        },
        triggerActionLabel: 'Record Dark Fringe Reading (L & R)',
        sampleDataset: {
          buttonLabel: 'Load Handbook Sample (Orders n = 1, 2, 3)',
          toastMessage: 'Loaded ILLUSTRATIVE SAMPLE DATA (e = 0.01501 cm, λ_verified ≈ 5891 Å).',
          build: () =>
            generateHandbookSingleSlitSample().map((t) => ({
              ...t,
              reading: createReading({
                value: Number(t.slitWidthCm.toFixed(5)),
                unit: 'cm',
                source: 'sample',
                label: `Slit Width e (n=${t.orderN})`
              })
            }))
        },
        manualEntry: {
          label: 'Enter measured half-angle θ_n (deg) at active order n — REAL MEASUREMENT:',
          placeholder: 'e.g. 0.225',
          buttonLabel: 'Add Real θ_n (deg)',
          min: 0.02,
          max: 15,
          step: 0.005,
          buildTrial: (val, p) => {
            const slitWidthCm = computeSlitWidthCm(p.diffractionOrderN, p.wavelengthA, val);
            const verifiedWavelengthA = computeVerifiedWavelengthA(
              p.slitWidthMm / 10,
              p.diffractionOrderN,
              val
            );
            if (!Number.isFinite(slitWidthCm)) return null;
            return {
              orderN: Math.round(p.diffractionOrderN),
              leftDeg: Number((180 + val).toFixed(4)),
              rightDeg: Number((180 - val).toFixed(4)),
              thetaDeg: val,
              slitWidthCm,
              verifiedWavelengthA,
              reading: createReading({
                value: Number(slitWidthCm.toFixed(5)),
                unit: 'cm',
                uncertainty: 0.0002,
                source: 'real',
                label: `Real e (n=${Math.round(p.diffractionOrderN)})`
              })
            };
          }
        },
        trialColumns: ['Order n', 'L_n', 'R_n', 'θ_n (deg)', 'e (cm)', 'λ_ver (Å)'],
        trialRow: (tr) => [
          String(tr.orderN),
          tr.leftDeg.toFixed(3),
          tr.rightDeg.toFixed(3),
          tr.thetaDeg.toFixed(4),
          tr.slitWidthCm.toFixed(5),
          String(Math.round(tr.verifiedWavelengthA))
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, _p, source) => {
          const analysis = analyzeSingleSlitTrials(trials);
          const summaryReadings: Reading[] = Number.isFinite(analysis.meanSlitWidthCm)
            ? [
                createReading({
                  value: Number(analysis.meanSlitWidthCm.toFixed(5)),
                  unit: 'cm',
                  source,
                  label: 'Mean Slit Width (e)'
                }),
                createReading({
                  value: Math.round(analysis.meanWavelengthA),
                  unit: 'Å',
                  source,
                  label: `Verified Sodium λ (Ref ${SODIUM_WAVELENGTH_A} Å)`
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'Single-Slit Diffraction: sin θ_n vs Minimum Order n',
              xAxisLabel: 'Diffraction Order n',
              yAxisLabel: 'sin θ_n',
              source,
              mode: 'line',
              showRegression: trials.length >= 2,
              slopeUnit: 'λ/e',
              exportFilename: 'exp-13-single-slit.png',
              points: trials.map((tr) => ({
                xLabel: `n=${tr.orderN}`,
                xNumeric: tr.orderN,
                yValue: Math.sin((tr.thetaDeg * Math.PI) / 180)
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp13Scene)
      });
    }
  };
  return def;
}
