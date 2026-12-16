import { loadExperiments } from '../../core/data/loadExperiments.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import { mountSharedWorkbench } from '../sharedWorkbench.js';
import type { ExperimentDefinition } from '../types.js';
import {
  EXP15_DEFAULTS,
  computeAnalyticalEnergyEv,
  solveFiniteDifference1DBox,
  type EigenstateResult,
  type PotentialBoxParams
} from './physics.js';

interface BoxStateTrial {
  readonly n: number;
  readonly boxWidthNm: number;
  readonly gridPointsN: number;
  readonly numericalEnergyEv: number;
  readonly analyticalEnergyEv: number;
  readonly percentError: number;
  readonly interiorNodes: number;
  readonly reading: Reading;
}

function activeStateFromParams(p: PotentialBoxParams): EigenstateResult {
  const states = solveFiniteDifference1DBox(p, 5);
  const idx = Math.max(0, Math.min(states.length - 1, Math.round(p.quantumNumberN) - 1));
  const found = states[idx];
  if (found) return found;
  return {
    n: 1,
    analyticalEnergyEv: computeAnalyticalEnergyEv(1, p.boxWidthNm, p.massMultiplier),
    numericalEnergyEv: computeAnalyticalEnergyEv(1, p.boxWidthNm, p.massMultiplier),
    percentError: 0,
    interiorNodes: 0,
    xNm: [0, p.boxWidthNm],
    psiNorm: [0, 0],
    probDensityPerNm: [0, 0]
  };
}

export function createExp15Definition(): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === 'exp-15');
  if (!record) throw new Error('Missing exp-15 in data/experiments.json');

  const def: ExperimentDefinition = {
    ...record,
    mount(ctx) {
      return mountSharedWorkbench<PotentialBoxParams, BoxStateTrial>(def, ctx, {
        defaultParams: EXP15_DEFAULTS,
        isComputational: true,
        viewportTitle: '3D 1D Infinite Potential Well Visualiser (Computational Model)',
        canvasAriaLabel:
          'Interactive 3D Computational Quantum Mechanics visualiser of a particle in a 1D infinite potential well (not physical laboratory apparatus), displaying infinite potential walls, quantized energy levels E_n, 3D wavefunction psi_n(x), probability density |psi_n(x)|^2 ribbons, and finite-difference Hamiltonian solver metrics.',
        altText: (p) => {
          const st = activeStateFromParams(p);
          return `Computational 1D infinite well (L=${p.boxWidthNm} nm, N=${Math.round(p.gridPointsN)} grid points, m=${p.massMultiplier} m_e): state n=${st.n} has numerical energy E_num=${st.numericalEnergyEv.toFixed(4)} eV vs analytical E_ana=${st.analyticalEnergyEv.toFixed(4)} eV (${st.percentError.toFixed(3)}% error) and ${st.interiorNodes} interior nodes (COMPUTATIONAL MODEL / SIMULATED).`;
        },
        computeLiveReadings: (p, source) => {
          const st = activeStateFromParams(p);
          return [
            createReading({
              value: Number(st.numericalEnergyEv.toFixed(4)),
              unit: 'eV',
              source,
              label: `Numerical Eigenvalue E_${st.n} (eigh)`
            }),
            createReading({
              value: Number(st.analyticalEnergyEv.toFixed(4)),
              unit: 'eV',
              source,
              label: `Analytical E_${st.n} = n²h²/(8mL²)`
            }),
            createReading({
              value: Number(st.percentError.toFixed(3)),
              unit: '%',
              source,
              label: `Discretization Error (Nodes=${st.interiorNodes})`
            })
          ];
        },
        simulateTrial: (p) => {
          const st = activeStateFromParams(p);
          const reading = createReading({
            value: Number(st.numericalEnergyEv.toFixed(4)),
            unit: 'eV',
            source: 'simulated',
            label: `Level n=${st.n} Energy (L=${p.boxWidthNm} nm)`
          });
          return {
            trial: {
              n: st.n,
              boxWidthNm: p.boxWidthNm,
              gridPointsN: Math.round(p.gridPointsN),
              numericalEnergyEv: Number(st.numericalEnergyEv.toFixed(4)),
              analyticalEnergyEv: Number(st.analyticalEnergyEv.toFixed(4)),
              percentError: Number(st.percentError.toFixed(3)),
              interiorNodes: st.interiorNodes,
              reading
            },
            readings: [reading]
          };
        },
        triggerActionLabel: 'Compute & Record Eigenstate n',
        sampleDataset: {
          buttonLabel: 'Solve First 5 Eigenstates (L = 1.0 nm)',
          toastMessage:
            'Solved states n=1..5 for L=1.0 nm (ILLUSTRATIVE COMPUTATIONAL OUTPUT: E₁ = 0.3760 eV).',
          build: (p) =>
            solveFiniteDifference1DBox({ ...p, boxWidthNm: 1.0, massMultiplier: 1.0 }, 5).map(
              (st) => ({
                n: st.n,
                boxWidthNm: 1.0,
                gridPointsN: Math.round(p.gridPointsN),
                numericalEnergyEv: Number(st.numericalEnergyEv.toFixed(4)),
                analyticalEnergyEv: Number(st.analyticalEnergyEv.toFixed(4)),
                percentError: Number(st.percentError.toFixed(3)),
                interiorNodes: st.interiorNodes,
                reading: createReading({
                  value: Number(st.numericalEnergyEv.toFixed(4)),
                  unit: 'eV',
                  source: 'sample',
                  label: `Eigenvalue E_${st.n}`
                })
              })
            )
        },
        trialColumns: [
          'State n',
          'Box L (nm)',
          'Grid N',
          'E_num (eV)',
          'E_ana (eV)',
          '% Error',
          'Nodes'
        ],
        trialRow: (tr) => [
          `n=${tr.n}`,
          tr.boxWidthNm.toFixed(2),
          String(tr.gridPointsN),
          tr.numericalEnergyEv.toFixed(4),
          tr.analyticalEnergyEv.toFixed(4),
          `${tr.percentError.toFixed(3)}%`,
          String(tr.interiorNodes)
        ],
        trialToReadings: (tr) => [tr.reading],
        analyzeTrials: (trials, _p, source) => {
          const ground = trials.find((t) => t.n === 1) ?? trials[0];
          const maxErr =
            trials.length > 0 ? Math.max(...trials.map((t) => t.percentError)) : Number.NaN;
          const summaryReadings: Reading[] = ground
            ? [
                createReading({
                  value: ground.numericalEnergyEv,
                  unit: 'eV',
                  source,
                  label: `Lowest State Computed (n=${ground.n})`
                }),
                createReading({
                  value: Number(maxErr.toFixed(3)),
                  unit: '%',
                  source,
                  label: 'Max Eigenvalue Truncation Error'
                })
              ]
            : [];
          return {
            summaryReadings,
            chart: {
              title: 'Quadratic Energy Scaling: Eigenvalue E_n (eV) vs State Number n',
              xAxisLabel: 'Quantum Number n',
              yAxisLabel: 'Energy Eigenvalue E_n (eV)',
              source,
              mode: 'bar',
              showRegression: false,
              exportFilename: 'exp-15-potential-box.png',
              points: trials.map((tr) => ({
                xLabel: `n=${tr.n}`,
                xNumeric: tr.n,
                yValue: tr.numericalEnergyEv
              }))
            }
          };
        },
        loadScene: () => import('./scene.js').then((m) => m.createExp15Scene)
      });
    }
  };
  return def;
}
