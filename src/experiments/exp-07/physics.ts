/**
 * Experiment 07: Fibre Power Losses — Pure Physics Module
 * Zero DOM or Three.js dependencies.
 */

export interface PowerLossParams {
  readonly launchPowerUw: number;
  readonly bendTurns: number;
  readonly mandrelRadiusMm: number;
  readonly cableLengthM: number;
}

export const EXP07_DEFAULTS: PowerLossParams = {
  launchPowerUw: 24.2,
  bendTurns: 1,
  mandrelRadiusMm: 10,
  cableLengthM: 1
};

export function computeAttenuationDbPerM(p0Uw: number, pLUw: number, lengthM: number): number {
  if (
    !Number.isFinite(p0Uw) ||
    !Number.isFinite(pLUw) ||
    !Number.isFinite(lengthM) ||
    p0Uw <= 0 ||
    pLUw <= 0 ||
    lengthM <= 0
  ) {
    return Number.NaN;
  }
  return (10 * Math.log10(p0Uw / pLUw)) / lengthM;
}

export function simulateBendingOutputUw(
  launchPowerUw: number,
  turns: number,
  mandrelRadiusMm: number
): { readonly pOutUw: number; readonly lossUw: number } {
  if (
    !Number.isFinite(launchPowerUw) ||
    !Number.isFinite(turns) ||
    !Number.isFinite(mandrelRadiusMm) ||
    launchPowerUw <= 0 ||
    turns < 0 ||
    mandrelRadiusMm <= 0
  ) {
    return { pOutUw: Number.NaN, lossUw: Number.NaN };
  }
  if (turns === 0) return { pOutUw: launchPowerUw, lossUw: 0 };
  // Calibrated to handbook: r=10 mm gives ~0.56 uW (1t), ~1.19 uW (2t), ~1.86 uW (3t)
  const scale = 10 / mandrelRadiusMm;
  const bendTable = [0, 0.56, 1.19, 1.86];
  const refLoss =
    turns <= 3 && Math.floor(turns) === turns
      ? (bendTable[turns] ?? 0.56 * Math.pow(turns, 1.09))
      : 0.56 * Math.pow(turns, 1.09);
  const lossUw = Math.min(launchPowerUw * 0.8, refLoss * Math.pow(scale, 1.2));
  return { pOutUw: launchPowerUw - lossUw, lossUw };
}

export function simulateCableOutputUw(
  p1mUw: number,
  lengthM: number,
  adaptorInserted: boolean,
  perMeterLossUw = 3.9,
  adaptorLossUw = 8.6
): number {
  if (!Number.isFinite(p1mUw) || !Number.isFinite(lengthM) || lengthM < 1 || p1mUw <= 0) {
    return Number.NaN;
  }
  const extraLenLoss = (lengthM - 1) * perMeterLossUw;
  const totalLoss = extraLenLoss + (adaptorInserted ? adaptorLossUw : 0);
  return Math.max(0.2, p1mUw - totalLoss);
}

export function computeOneMeterCableLossUw(p1mUw: number, p3mUw: number): number {
  if (!Number.isFinite(p1mUw) || !Number.isFinite(p3mUw)) return Number.NaN;
  return (p1mUw - p3mUw) / 2;
}

export function computeAdaptorLossUw(
  p1mUw: number,
  p3mUw: number,
  p4mWithAdaptorUw: number
): { readonly oneMeterLossUw: number; readonly adaptorLossUw: number } {
  const oneMeterLossUw = computeOneMeterCableLossUw(p1mUw, p3mUw);
  if (!Number.isFinite(oneMeterLossUw) || !Number.isFinite(p4mWithAdaptorUw)) {
    return { oneMeterLossUw: Number.NaN, adaptorLossUw: Number.NaN };
  }
  const adaptorLossUw = p1mUw - p4mWithAdaptorUw - 3 * oneMeterLossUw;
  return { oneMeterLossUw, adaptorLossUw };
}

export interface PowerLossTrial {
  readonly condition: string;
  readonly turnsOrLen: number;
  readonly pOutUw: number;
  readonly lossUw: number;
}

export function generateHandbookPowerLossSample(): readonly PowerLossTrial[] {
  const p1m = 24.2;
  const b1 = simulateBendingOutputUw(p1m, 1, 10);
  const b2 = simulateBendingOutputUw(p1m, 2, 10);
  const b3 = simulateBendingOutputUw(p1m, 3, 10);
  return [
    { condition: '0 turns (ref P_O0)', turnsOrLen: 0, pOutUw: p1m, lossUw: 0 },
    { condition: '1 turn macro-bend', turnsOrLen: 1, pOutUw: b1.pOutUw, lossUw: b1.lossUw },
    { condition: '2 turns macro-bend', turnsOrLen: 2, pOutUw: b2.pOutUw, lossUw: b2.lossUw },
    { condition: '3 turns macro-bend', turnsOrLen: 3, pOutUw: b3.pOutUw, lossUw: b3.lossUw }
  ];
}
