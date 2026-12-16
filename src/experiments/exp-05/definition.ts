import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP05_DEFAULTS,
  MERCURY_LINES,
  computeDiffractionAngleDeg,
  computeNormalIncidenceWavelengthA,
  formatDegMin,
  generateHandbookHgDoubletSample,
  lpiToLinesPerCmExp05,
  type GratingParams,
  type GratingTrial
} from './physics.js';

interface GratingRowTrial extends GratingTrial {
  readonly reading: Reading;
}

export function createExp05Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-05');
  if (!record) throw new Error('Missing exp-05 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<GratingParams, GratingRowTrial>(def, ctx, {
        defaultParams: EXP05_DEFAULTS,
        viewportTitle: '3D Normal-Incidence Spectrometer',
        canvasAriaLabel:
          'Interactive 3D Spectrometer with graduated main circle, collimator, diffraction grating on rotatable prism table, pivoting telescope, mercury vapour lamp, spirit level, and magnifying lens.',
        altText: (p) => {
          const N = lpiToLinesPerCmExp05(p.linesPerInch);
          const theta = computeDiffractionAngleDeg(p.wavelengthNm * 10, N, p.orderN);
          return `Grating ${p.linesPerInch} LPI (N = ${N.toFixed(1)} cm⁻¹) in order n = ${p.orderN} diffracts λ = ${p.wavelengthNm} nm at θ = ${formatDegMin(theta)} (SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const N = lpiToLinesPerCmExp05(p.linesPerInch);
          const theta = computeDiffractionAngleDeg(p.wavelengthNm * 10, N, p.orderN);
          return [
            createReading({
              value: Number.isFinite(theta) ? Number(theta.toFixed(3)) : 0,
              unit: 'deg',
              uncertainty: 1 / 60,
              source,
              label: `Diffraction Angle θ (${formatDegMin(theta)})`
            }),
            createReading({
              value: Number(N.toFixed(1)),
              unit: 'lines/cm',
              source,
              label: 'Grating Density N = LPI / 2.54'
            })
          ];
        },
        simulateTrial: (p) => {
          const N = lpiToLinesPerCmExp05(p.linesPerInch);
          const theta = computeDiffractionAngleDeg(p.wavelengthNm * 10, N, p.orderN);
          const twoTheta = Number(
            ((Number.isFinite(theta) ? 2 * theta : 39.84) + (Math.random() - 0.5) * 0.04).toFixed(3)
          );
          const lamA = computeNormalIncidenceWavelengthA(twoTheta, N, p.orderN);
          const matchLine = MERCURY_LINES.find(
            (l) => Math.abs(l.wavelengthA / 10 - p.wavelengthNm) < 2
          );
          const reading = createReading({
            value: Number(lamA.toFixed(1)),
            unit: 'Å',
            uncertainty: 2.5,
            source: 'simulated',
            label: `${matchLine ? matchLine.name : 'Line'} λ (n=${p.orderN})`
          });
          return {
            trial: {
              lineName: matchLine
                ? `${matchLine.name} (${matchLine.symbol})`
                : `${p.wavelengthNm} nm`,
              orderN: p.orderN,
              twoThetaDeg: twoTheta,
              thetaDeg: twoTheta / 2,
              wavelengthA: lamA,
              reading
            },
            readings: [reading]
          };
        },
        sampleDataset: {
          buttonLabel: 'Load Handbook Hg Spectrum (5 Lines)',
          toastMessage:
            'Loaded ILLUSTRATIVE SAMPLE DATA (Mercury spectrum including y₁=5769.6 Å & y₂=5791.7 Å).',
          build: (p) =>
            generateHandbookHgDoubletSample(p.linesPerInch).map((t) => ({
              ...t,
              reading: createReading({
                value: Number(t.wavelengthA.toFixed(1)),
                unit: 'Å',
                source: 'sample',
                label: `${t.lineName} λ`
              })
            }))
        },
        manualEntry: {
          label: 'Enter measured 2θ double diffraction angle (degrees) — REAL MEASUREMENT:',
          placeholder: 'e.g. 39.84',
          buttonLabel: 'Add Real 2θ',
          min: 1,
          max: 170,
          step: 0.01,
          buildTrial: (val, p) => {
            const N = lpiToLinesPerCmExp05(p.linesPerInch);
            const lamA = computeNormalIncidenceWavelengthA(val, N, p.orderN);
            if (!Number.isFinite(lamA)) return null;
            return {
              lineName: `Custom (${p.wavelengthNm} nm)`,
              orderN: p.orderN,
              twoThetaDeg: val,
              thetaDeg: val / 2,
              wavelengthA: lamA,
              reading: createReading({
                value: Number(lamA.toFixed(1)),
                unit: 'Å',
                uncertainty: 3,
                source: 'real',
                label: `Manual λ (2θ=${val.toFixed(2)}°)`
              })
            };
          }
        },
        trialColumns: ['Spectral Line', 'Order', '2θ', 'θ (deg/min)', 'Computed λ'],
        trialRow: (tr) => [
          tr.lineName,
          String(tr.orderN),
          `${tr.twoThetaDeg.toFixed(3)}°`,
          formatDegMin(tr.thetaDeg),
          `${tr.wavelengthA.toFixed(1)} Å`
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, _p, source) => {
          const y1 = trials.find(
            (t) => t.lineName.includes('Yellow-1') || Math.abs(t.wavelengthA - 5769.6) < 35
          );
          const y2 = trials.find(
            (t) => t.lineName.includes('Yellow-2') || Math.abs(t.wavelengthA - 5791.7) < 35
          );
          const summaryReadings: Reading[] = [];
          if (y1) {
            summaryReadings.push(
              createReading({
                value: Number(y1.wavelengthA.toFixed(1)),
                unit: 'Å',
                source,
                label: 'Mercury Yellow-1 (y₁)'
              })
            );
          }
          if (y2 && y2 !== y1) {
            summaryReadings.push(
              createReading({
                value: Number(y2.wavelengthA.toFixed(1)),
                unit: 'Å',
                source,
                label: 'Mercury Yellow-2 (y₂)'
              })
            );
          }
          if (summaryReadings.length === 0 && trials[0]) {
            summaryReadings.push(
              createReading({
                value: Number(trials[0].wavelengthA.toFixed(1)),
                unit: 'Å',
                source,
                label: `${trials[0].lineName} Wavelength`
              })
            );
          }
          return {
            summaryReadings,
            chart: {
              title: 'Mercury Grating Dispersion: sin θ vs Wavelength λ',
              xAxisLabel: 'Wavelength λ (Å)',
              yAxisLabel: 'sin θ',
              source,
              mode: 'scatter',
              showRegression: trials.length >= 2,
              slopeUnit: 'cm⁻¹/Å',
              exportFilename: 'exp-05-grating-spectrum.png',
              points: trials.map((tr) => ({
                xLabel: tr.lineName,
                xNumeric: Number(tr.wavelengthA.toFixed(1)),
                yValue: Number(Math.sin((tr.thetaDeg * Math.PI) / 180).toFixed(4))
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp05Scene)
      });
    }
  };
  return def;
}
