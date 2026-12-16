/**
 * Experiment 09: Solar Cell — Pure Physics Module
 * Zero DOM or Three.js dependencies.
 */

export interface SolarCellParams {
  readonly lampDistanceCm: number;
  readonly loadResistanceOhm: number;
  readonly cellAreaCm2: number;
}

export const EXP09_DEFAULTS: SolarCellParams = {
  lampDistanceCm: 15,
  loadResistanceOhm: 20,
  cellAreaCm2: 4.0
};

export interface SolarOperatingPoint {
  readonly voltageMv: number;
  readonly currentMa: number;
  readonly powerMw: number;
  readonly vocMv: number;
  readonly iscMa: number;
  readonly inputIrradianceWPerM2: number;
}

export function simulateSolarOperatingPoint(params: SolarCellParams): SolarOperatingPoint {
  const { lampDistanceCm, loadResistanceOhm, cellAreaCm2 } = params;
  if (
    !Number.isFinite(lampDistanceCm) ||
    !Number.isFinite(loadResistanceOhm) ||
    !Number.isFinite(cellAreaCm2) ||
    lampDistanceCm <= 0 ||
    loadResistanceOhm < 0 ||
    cellAreaCm2 <= 0
  ) {
    return {
      voltageMv: Number.NaN,
      currentMa: Number.NaN,
      powerMw: Number.NaN,
      vocMv: Number.NaN,
      iscMa: Number.NaN,
      inputIrradianceWPerM2: Number.NaN
    };
  }

  // Calibrated to handbook values at d1 = 15 cm, A = 4 cm^2:
  // Fill factor ~ 0.6327, efficiency ~ 11.72%, Series resistance Rs ~ 10.75 ohm
  const areaScale = cellAreaCm2 / 4.0;
  const fluxFactor = (15 / lampDistanceCm) * (15 / lampDistanceCm);
  const inputIrradianceWPerM2 = 340 * fluxFactor;
  const iscMa = 27.6 * fluxFactor * areaScale;
  const vocMv = 570 + 28 * Math.log(Math.max(0.1, fluxFactor));
  const rsOhm = 10.75 / areaScale;
  const nVtMv = 52;

  const evalI = (vMv: number): number => {
    const expVoc = Math.exp(vocMv / nVtMv);
    const i0Ma = iscMa / (expVoc - 1);
    // Implicit PV solve with fixed series resistance via damped iteration
    let iMa = iscMa * 0.5;
    for (let k = 0; k < 12; k++) {
      const vDiode = vMv + iMa * rsOhm;
      const nextI = Math.max(0, iscMa - i0Ma * (Math.exp(Math.min(25, vDiode / nVtMv)) - 1));
      iMa = 0.5 * iMa + 0.5 * nextI;
    }
    return iMa;
  };

  if (loadResistanceOhm === 0) {
    return { voltageMv: 0, currentMa: iscMa, powerMw: 0, vocMv, iscMa, inputIrradianceWPerM2 };
  }

  // Solve V = I(V) * R_L by bisection on V in [0, vocMv]
  let lo = 0;
  let hi = vocMv;
  for (let it = 0; it < 32; it++) {
    const mid = 0.5 * (lo + hi);
    const f = evalI(mid) * loadResistanceOhm - mid;
    if (f > 0) lo = mid;
    else hi = mid;
  }
  const voltageMv = 0.5 * (lo + hi);
  const currentMa = evalI(voltageMv);
  const powerMw = (voltageMv * currentMa) / 1000;
  return { voltageMv, currentMa, powerMw, vocMv, iscMa, inputIrradianceWPerM2 };
}

export function computeFillFactor(
  vmMv: number,
  imMa: number,
  vocMv: number,
  iscMa: number
): number {
  if (
    !Number.isFinite(vmMv) ||
    !Number.isFinite(imMa) ||
    !Number.isFinite(vocMv) ||
    !Number.isFinite(iscMa) ||
    vocMv <= 0 ||
    iscMa <= 0
  ) {
    return Number.NaN;
  }
  return (vmMv * imMa) / (vocMv * iscMa);
}

export function computeSolarEfficiencyPercent(
  vmMv: number,
  imMa: number,
  areaCm2: number,
  inputIrradianceWPerM2: number
): number {
  if (
    !Number.isFinite(vmMv) ||
    !Number.isFinite(imMa) ||
    !Number.isFinite(areaCm2) ||
    !Number.isFinite(inputIrradianceWPerM2) ||
    areaCm2 <= 0 ||
    inputIrradianceWPerM2 <= 0
  ) {
    return Number.NaN;
  }
  const powerW = vmMv * 1e-3 * (imMa * 1e-3);
  const areaM2 = areaCm2 * 1e-4;
  const outputPowerDensity = powerW / areaM2;
  return (outputPowerDensity / inputIrradianceWPerM2) * 100;
}

export function computeSeriesResistanceOhm(
  vm1Mv: number,
  im1Ma: number,
  vm2Mv: number,
  im2Ma: number
): number {
  if (
    !Number.isFinite(vm1Mv) ||
    !Number.isFinite(im1Ma) ||
    !Number.isFinite(vm2Mv) ||
    !Number.isFinite(im2Ma) ||
    Math.abs(im1Ma - im2Ma) < 1e-9
  ) {
    return Number.NaN;
  }
  return Math.abs(vm1Mv - vm2Mv) / Math.abs(im1Ma - im2Ma);
}

export interface SolarTrial {
  readonly loadOhm: number;
  readonly voltageMv: number;
  readonly currentMa: number;
  readonly powerMw: number;
}

export function generateHandbookSolarCurve(
  lampDistanceCm = 15,
  cellAreaCm2 = 4.0
): readonly SolarTrial[] {
  const loads = [1, 5, 10, 15, 22, 30, 45, 70, 120, 250];
  return loads.map((rL) => {
    const op = simulateSolarOperatingPoint({
      lampDistanceCm,
      loadResistanceOhm: rL,
      cellAreaCm2
    });
    return {
      loadOhm: rL,
      voltageMv: Number(op.voltageMv.toFixed(1)),
      currentMa: Number(op.currentMa.toFixed(2)),
      powerMw: Number(op.powerMw.toFixed(3))
    };
  });
}
