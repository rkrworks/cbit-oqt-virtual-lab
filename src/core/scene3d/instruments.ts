/**
 * Shared 3D laboratory instrument primitives using InstancedMesh for scale ticks
 * and reusable interactive dials, digital meters, rotary knobs, rulers, and micrometer screws.
 */
import * as THREE from 'three';
import {
  angleFromScrewPitch,
  clampKnobValue,
  computeArcTickTransforms,
  computeTickPositions,
  knobValueToAngle,
  valueToNeedleAngle
} from './kitMath.js';
import type { LabMaterialPalette } from './materials.js';

export interface InteractiveControlBehavior {
  readonly kind: 'knob' | 'screw' | 'button' | 'slider';
  readonly stepHint: string;
  onStep(direction: 1 | -1): void;
  onActivate?(): void;
}

export interface AnalogMeterHandle {
  readonly group: THREE.Group;
  setValue(value: number): void;
  dispose(): void;
}

export interface AnalogMeterOptions {
  readonly title: string;
  readonly unit: string;
  readonly min: number;
  readonly max: number;
  readonly initialValue?: number;
  readonly tickCount?: number;
  readonly palette: LabMaterialPalette;
}

export function createAnalogMeter(opts: AnalogMeterOptions): AnalogMeterHandle {
  const group = new THREE.Group();
  const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.48), opts.palette.castIron);
  caseMesh.position.y = 0.36;

  const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.46), opts.palette.plasticCream);
  facePlate.position.set(0, 0.42, 0.245);

  // Label texture on lower faceplate
  const labelCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let faceTex: THREE.CanvasTexture | null = null;
  let faceMat: THREE.MeshBasicMaterial | null = null;
  if (labelCanvas) {
    labelCanvas.width = 256;
    labelCanvas.height = 64;
    const ctx = labelCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${opts.title} (${opts.unit})`, 128, 32, 240);
      faceTex = new THREE.CanvasTexture(labelCanvas);
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
      const titleBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.14), faceMat);
      titleBadge.position.set(0, 0.11, 0.246);
      group.add(titleBadge);
    }
  }

  // Instanced dial ticks (1 draw call)
  const tickCount = opts.tickCount ?? 15;
  const transforms = computeArcTickTransforms(tickCount, 0.24, (5 * Math.PI) / 6, Math.PI / 6);
  const tickGeo = new THREE.BoxGeometry(0.012, 0.042, 0.008);
  const tickInst = new THREE.InstancedMesh(tickGeo, opts.palette.plasticDark, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((tr, i) => {
    dummy.position.set(tr.x, 0.28 + tr.y, 0.249);
    dummy.rotation.set(0, 0, tr.rotationZ);
    dummy.scale.set(1, i % 2 === 0 ? 1.25 : 0.85, 1);
    dummy.updateMatrix();
    tickInst.setMatrixAt(i, dummy.matrix);
  });
  tickInst.instanceMatrix.needsUpdate = true;

  // Needle pivot
  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0.28, 0.255);
  const needleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.24, 0.008),
    opts.palette.accentRed
  );
  needleMesh.position.y = 0.11;
  const pivotCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.016, 12),
    opts.palette.brass
  );
  pivotCap.rotation.x = Math.PI / 2;
  needlePivot.add(needleMesh, pivotCap);

  // Binding posts
  const posPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.07, 12),
    opts.palette.accentRed
  );
  posPost.rotation.x = Math.PI / 2;
  posPost.position.set(-0.24, 0.09, 0.27);
  const negPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.07, 12),
    opts.palette.plasticDark
  );
  negPost.rotation.x = Math.PI / 2;
  negPost.position.set(0.24, 0.09, 0.27);

  group.add(caseMesh, facePlate, tickInst, needlePivot, posPost, negPost);

  const setValue = (v: number) => {
    needlePivot.rotation.z = valueToNeedleAngle(v, opts.min, opts.max);
  };
  setValue(opts.initialValue ?? opts.min);

  return {
    group,
    setValue,
    dispose() {
      faceTex?.dispose();
      faceMat?.dispose();
    }
  };
}

export interface DigitalMeterHandle {
  readonly group: THREE.Group;
  setReading(valueText: string, unitText?: string): void;
  dispose(): void;
}

export interface DigitalMeterOptions {
  readonly title: string;
  readonly initialText?: string;
  readonly unit?: string;
  readonly accentColor?: string;
  readonly palette: LabMaterialPalette;
}

export function createDigitalMeter(opts: DigitalMeterOptions): DigitalMeterHandle {
  const group = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.56, 0.56), opts.palette.darkMetal);
  housing.position.y = 0.28;
  group.add(housing);

  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const ctx = canvas?.getContext('2d') ?? null;
  const texture = canvas && ctx ? new THREE.CanvasTexture(canvas) : null;
  if (texture) texture.colorSpace = THREE.SRGBColorSpace;

  const screenMat = new THREE.MeshBasicMaterial(
    texture ? { map: texture, color: 0xffffff } : { color: 0x0f172a }
  );
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.38), screenMat);
  screenMesh.position.set(0, 0.3, 0.285);
  group.add(screenMesh);

  const setReading = (valueText: string, unitText = opts.unit ?? '') => {
    if (!canvas || !ctx || !texture) return;
    canvas.width = 320;
    canvas.height = 128;
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, 320, 128);
    ctx.strokeStyle = opts.accentColor ?? '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 312, 120);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(opts.title.slice(0, 24), 16, 30);

    ctx.fillStyle = opts.accentColor ?? '#38bdf8';
    ctx.font = 'bold 36px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${valueText} ${unitText}`.trim(), 302, 88, 280);
    texture.needsUpdate = true;
  };
  setReading(opts.initialText ?? '0.00', opts.unit ?? '');

  return {
    group,
    setReading,
    dispose() {
      texture?.dispose();
      screenMat.dispose();
    }
  };
}

export interface RotaryKnobHandle {
  readonly group: THREE.Group;
  setValue(value: number): void;
}

export interface RotaryKnobOptions {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly initialValue: number;
  readonly palette: LabMaterialPalette;
  readonly radius?: number;
  readonly onChange: (nextValue: number) => void;
}

export function createRotaryKnob(opts: RotaryKnobOptions): RotaryKnobHandle {
  let current = clampKnobValue(opts.initialValue, opts.min, opts.max, opts.step);
  const r = opts.radius ?? 0.14;

  const group = new THREE.Group();
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.25, r * 1.3, 0.04, 24),
    opts.palette.darkMetal
  );
  collar.rotation.x = Math.PI / 2;

  const rotor = new THREE.Group();
  const knobBody = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.06, 0.1, 20),
    opts.palette.brushedSteel
  );
  knobBody.rotation.x = Math.PI / 2;
  knobBody.position.z = 0.05;

  const pointerStripe = new THREE.Mesh(
    new THREE.BoxGeometry(r * 0.2, r * 0.9, 0.02),
    opts.palette.accentRed
  );
  pointerStripe.position.set(0, r * 0.45, 0.105);
  rotor.add(knobBody, pointerStripe);

  // Instanced radial detent ticks around collar
  const ticks = computeArcTickTransforms(9, r * 1.45, (5 * Math.PI) / 4, -Math.PI / 4);
  const tickInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.012, 0.032, 0.012),
    opts.palette.plasticCream,
    ticks.length
  );
  const dummy = new THREE.Object3D();
  ticks.forEach((t, i) => {
    dummy.position.set(t.x, t.y, 0.025);
    dummy.rotation.set(0, 0, t.rotationZ);
    dummy.updateMatrix();
    tickInst.setMatrixAt(i, dummy.matrix);
  });
  tickInst.instanceMatrix.needsUpdate = true;

  group.add(collar, tickInst, rotor);

  const applyRotation = (val: number) => {
    current = clampKnobValue(val, opts.min, opts.max, opts.step);
    rotor.rotation.z = knobValueToAngle(current, opts.min, opts.max);
  };
  applyRotation(current);

  const behavior: InteractiveControlBehavior = {
    kind: 'knob',
    stepHint: 'Click or scroll on knob to adjust',
    onStep(dir) {
      const next = clampKnobValue(current + dir * opts.step, opts.min, opts.max, opts.step);
      applyRotation(next);
      opts.onChange(next);
    },
    onActivate() {
      const next =
        current + opts.step > opts.max
          ? opts.min
          : clampKnobValue(current + opts.step, opts.min, opts.max, opts.step);
      applyRotation(next);
      opts.onChange(next);
    }
  };
  group.traverse((child) => {
    child.userData.__interactive = behavior;
  });

  return {
    group,
    setValue: applyRotation
  };
}

export interface ScaleRuleHandle {
  readonly group: THREE.Group;
  setMarkerFraction(fraction01: number): void;
}

export interface ScaleRuleOptions {
  readonly length: number;
  readonly tickCount?: number;
  readonly vertical?: boolean;
  readonly palette: LabMaterialPalette;
}

export function createScaleRule(opts: ScaleRuleOptions): ScaleRuleHandle {
  const group = new THREE.Group();
  const len = opts.length;
  const tickCount = opts.tickCount ?? 21;

  const bar = new THREE.Mesh(
    opts.vertical
      ? new THREE.BoxGeometry(0.11, len, 0.035)
      : new THREE.BoxGeometry(len, 0.05, 0.14),
    opts.palette.wood
  );
  group.add(bar);

  const positions = computeTickPositions(tickCount, len * 0.92, true);
  const tickGeo = opts.vertical
    ? new THREE.BoxGeometry(0.06, 0.008, 0.008)
    : new THREE.BoxGeometry(0.008, 0.01, 0.08);
  const tickInst = new THREE.InstancedMesh(tickGeo, opts.palette.plasticDark, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach((p, idx) => {
    if (opts.vertical) {
      dummy.position.set(0.02, p, 0.02);
      dummy.scale.set(idx % 5 === 0 ? 1.3 : 0.75, 1, 1);
    } else {
      dummy.position.set(p, 0.028, 0.02);
      dummy.scale.set(1, 1, idx % 5 === 0 ? 1.3 : 0.75);
    }
    dummy.updateMatrix();
    tickInst.setMatrixAt(idx, dummy.matrix);
  });
  tickInst.instanceMatrix.needsUpdate = true;
  group.add(tickInst);

  const marker = new THREE.Mesh(
    opts.vertical
      ? new THREE.BoxGeometry(0.15, 0.025, 0.055)
      : new THREE.BoxGeometry(0.025, 0.075, 0.17),
    opts.palette.accentRed
  );
  group.add(marker);

  const setMarkerFraction = (f: number) => {
    const clamped = Math.min(1, Math.max(0, Number.isFinite(f) ? f : 0.5));
    const offset = (clamped - 0.5) * len * 0.92;
    if (opts.vertical) marker.position.set(0, offset, 0.006);
    else marker.position.set(offset, 0.01, 0);
  };
  setMarkerFraction(0.5);

  return { group, setMarkerFraction };
}

export interface MicrometerHandle {
  readonly group: THREE.Group;
  setDisplacementMm(mm: number): void;
}

export interface MicrometerOptions {
  readonly minMm: number;
  readonly maxMm: number;
  readonly stepMm: number;
  readonly initialMm: number;
  readonly pitchMm?: number;
  readonly palette: LabMaterialPalette;
  readonly onChange: (nextMm: number) => void;
}

export function createMicrometerScrew(opts: MicrometerOptions): MicrometerHandle {
  let currentMm = clampKnobValue(opts.initialMm, opts.minMm, opts.maxMm, opts.stepMm);
  const pitch = opts.pitchMm ?? 0.5;
  const group = new THREE.Group();

  const uFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.04, 10, 22, Math.PI * 1.25),
    opts.palette.darkMetal
  );
  const anvil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.12, 12),
    opts.palette.brushedSteel
  );
  anvil.rotation.z = Math.PI / 2;
  anvil.position.set(-0.18, 0.04, 0);

  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.28, 16),
    opts.palette.brushedSteel
  );
  sleeve.rotation.z = Math.PI / 2;
  sleeve.position.set(0.32, 0, 0);

  // Instanced sleeve division ticks
  const sleeveTicks = computeTickPositions(11, 0.22, true);
  const sleeveTickInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.006, 0.012, 0.025),
    opts.palette.plasticDark,
    sleeveTicks.length
  );
  const dummy = new THREE.Object3D();
  sleeveTicks.forEach((tx, idx) => {
    dummy.position.set(0.32 + tx, 0.054, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, idx % 5 === 0 ? 1.4 : 0.8);
    dummy.updateMatrix();
    sleeveTickInst.setMatrixAt(idx, dummy.matrix);
  });
  sleeveTickInst.instanceMatrix.needsUpdate = true;

  const thimbleGroup = new THREE.Group();
  const thimble = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.072, 0.26, 18),
    opts.palette.brass
  );
  thimble.rotation.z = Math.PI / 2;
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.02), opts.palette.accentRed);
  mark.position.set(0, 0.074, 0);
  thimbleGroup.add(thimble, mark);

  const spindle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.26, 12),
    opts.palette.brushedSteel
  );
  spindle.rotation.z = Math.PI / 2;
  spindle.position.set(0.02, 0.02, 0);

  group.add(uFrame, anvil, sleeve, sleeveTickInst, spindle, thimbleGroup);

  const applyValue = (mm: number) => {
    currentMm = clampKnobValue(mm, opts.minMm, opts.maxMm, opts.stepMm);
    const norm = (currentMm - opts.minMm) / Math.max(1e-6, opts.maxMm - opts.minMm);
    thimbleGroup.position.set(0.42 + norm * 0.14, 0, 0);
    thimbleGroup.rotation.x = angleFromScrewPitch(currentMm, pitch);
    spindle.position.x = -0.02 + norm * 0.08;
  };
  applyValue(currentMm);

  const behavior: InteractiveControlBehavior = {
    kind: 'screw',
    stepHint: 'Click or scroll on micrometer thimble to adjust',
    onStep(dir) {
      const next = clampKnobValue(
        currentMm + dir * opts.stepMm,
        opts.minMm,
        opts.maxMm,
        opts.stepMm
      );
      applyValue(next);
      opts.onChange(next);
    },
    onActivate() {
      const next =
        currentMm + opts.stepMm > opts.maxMm
          ? opts.minMm
          : clampKnobValue(currentMm + opts.stepMm, opts.minMm, opts.maxMm, opts.stepMm);
      applyValue(next);
      opts.onChange(next);
    }
  };
  thimbleGroup.traverse((c) => {
    c.userData.__interactive = behavior;
  });

  return {
    group,
    setDisplacementMm: applyValue
  };
}
