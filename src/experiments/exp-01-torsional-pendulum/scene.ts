/**
 * Experiment 01: Error Analysis – Torsional Pendulum (3D Scene)
 * Uses shared src/core/scene3d/ kit. All 6 handbook apparatus items are modelled,
 * labelled with leader-line sprites + screen-reader names, and interactively wired
 * to physics.ts and ExperimentInstance controls.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../../core/data/schemas.js';
import { createReading, type Reading } from '../../core/readings/reading.js';
import {
  createAnalogMeter,
  createDigitalMeter,
  createLabScene,
  createMicrometerScrew,
  createRotaryKnob,
  createScaleRule,
  type CameraPresetsMap,
  type InteractiveControlBehavior,
  type LabSceneHandle
} from '../../core/scene3d/index.js';
import {
  EXP01_DEFAULTS,
  computeModelPeriod,
  computeMomentOfInertia,
  type TorsionalParams
} from './physics.js';

export interface Exp01SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart: (part: ApparatusItem) => void;
  readonly onParameterChange: (key: keyof TorsionalParams, value: number) => void;
  readonly onTriggerTiming?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export const EXP01_CAMERA_PRESETS: CameraPresetsMap = {
  reset: { target: [0.1, 1.75, 0], radius: 7.4, theta: 0.45, phi: 1.15 },
  front: { target: [0.1, 1.75, 0], radius: 7.0, theta: 0.0, phi: 1.35 },
  top: { target: [0.1, 1.2, 0], radius: 7.8, theta: 0.01, phi: 0.25 },
  side: { target: [0, 1.75, 0], radius: 7.0, theta: Math.PI / 2, phi: 1.32 },
  closeup: { target: [1.85, 0.35, 0.05], radius: 2.8, theta: 0.32, phi: 1.05 }
};

export const EXP01_APPARATUS_PARTS: readonly {
  readonly id: string;
  readonly codePartName: string;
}[] = [
  { id: 'exp-01-app-1', codePartName: 'discWithLowerChuckGroup' },
  { id: 'exp-01-app-2', codePartName: 'steelSuspensionWireMesh' },
  { id: 'exp-01-app-3', codePartName: 'wallClampUpperChuckStandGroup' },
  { id: 'exp-01-app-4', codePartName: 'stopClockStopwatchGroup' },
  { id: 'exp-01-app-5', codePartName: 'meterScaleRuleGroup' },
  { id: 'exp-01-app-6', codePartName: 'screwGaugeMicrometerGroup' }
];

export function createTorsionalPendulumScene(
  opts: Exp01SceneOptions
): LabSceneHandle<TorsionalParams> {
  let currentParams: TorsionalParams = { ...EXP01_DEFAULTS };
  let currentPeriodSec = computeModelPeriod(currentParams);
  let phase = 0;

  return createLabScene<TorsionalParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    cameraPresets: EXP01_CAMERA_PRESETS,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    build(ctx) {
      const { palette } = ctx;

      // 1. Wall Clamp, Stand, Base & Upper Chuck Nut (exp-01-app-3)
      const standGroup = new THREE.Group();
      const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 1.15), palette.castIron);
      baseMesh.position.set(-1.35, 0.07, 0);
      const pillarMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.1, 3.9, 20),
        palette.darkMetal
      );
      pillarMesh.position.set(-1.35, 2.02, 0);
      const wallBracket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.42), palette.castIron);
      wallBracket.position.set(-1.35, 3.88, 0);
      const armMesh = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.22), palette.darkMetal);
      armMesh.position.set(-0.56, 3.9, 0);
      const upperChuck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.11, 0.24, 6),
        palette.brass
      );
      upperChuck.position.set(0, 3.74, 0);

      // Instanced clamp bolts (1 draw call)
      const boltInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.06, 6),
        palette.brushedSteel,
        4
      );
      const boltDummy = new THREE.Object3D();
      const boltOffsets: readonly [number, number, number][] = [
        [-1.95, 0.16, 0.4],
        [-1.95, 0.16, -0.4],
        [-0.75, 0.16, 0.4],
        [-0.75, 0.16, -0.4]
      ];
      boltOffsets.forEach(([bx, by, bz], idx) => {
        boltDummy.position.set(bx, by, bz);
        boltDummy.updateMatrix();
        boltInst.setMatrixAt(idx, boltDummy.matrix);
      });
      boltInst.instanceMatrix.needsUpdate = true;

      // Interactive rotary knob on stand arm to adjust suspension length l
      const lengthKnob = createRotaryKnob({
        min: 40,
        max: 100,
        step: 5,
        initialValue: currentParams.lengthCm,
        palette,
        radius: 0.1,
        onChange: (nextLen) => opts.onParameterChange('lengthCm', nextLen)
      });
      lengthKnob.group.position.set(-0.62, 3.9, 0.13);

      standGroup.add(
        baseMesh,
        pillarMesh,
        wallBracket,
        armMesh,
        upperChuck,
        boltInst,
        lengthKnob.group
      );
      ctx.scene.add(standGroup);

      // 2. Steel Suspension Wire (exp-01-app-2)
      const wireMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 1, 12),
        palette.brushedSteel
      );
      ctx.scene.add(wireMesh);

      // 3. Circular Metallic Disc with Central Chuck Nut (exp-01-app-1)
      const discGroup = new THREE.Group();
      const discMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.85, 0.14, 36),
        palette.brushedSteel
      );
      const lowerChuck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 0.22, 6),
        palette.brass
      );
      lowerChuck.position.y = 0.15;
      const chalkMark = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.16), palette.accentRed);
      chalkMark.position.set(0, 0, 0.82);
      discGroup.add(discMesh, lowerChuck, chalkMark);
      ctx.scene.add(discGroup);

      // 4. Stop Clock / Stopwatch (exp-01-app-4)
      const clockGroup = new THREE.Group();
      const analogClock = createAnalogMeter({
        title: 'STOP CLOCK',
        unit: 's',
        min: 0,
        max: 5,
        initialValue: currentPeriodSec,
        tickCount: 21,
        palette
      });
      analogClock.group.scale.set(0.78, 0.78, 0.78);
      analogClock.group.position.set(0, 0, 0);

      const digitalPeriodDisplay = createDigitalMeter({
        title: 'PERIOD T',
        initialText: currentPeriodSec.toFixed(3),
        unit: 's',
        palette
      });
      digitalPeriodDisplay.group.scale.set(0.68, 0.68, 0.68);
      digitalPeriodDisplay.group.position.set(0, 0.56, 0);

      const startPlunger = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.12, 14),
        palette.accentRed
      );
      startPlunger.position.set(0.28, 0.62, 0);
      const plungerBehavior: InteractiveControlBehavior = {
        kind: 'button',
        stepHint: 'Click stopwatch plunger to record a simulated timing trial',
        onStep: () => opts.onTriggerTiming?.(),
        onActivate: () => opts.onTriggerTiming?.()
      };
      startPlunger.userData.__interactive = plungerBehavior;

      clockGroup.add(analogClock.group, digitalPeriodDisplay.group, startPlunger);
      clockGroup.position.set(1.85, 0, 0.58);
      clockGroup.rotation.y = -0.3;
      ctx.scene.add(clockGroup);
      ctx.registerDisposable(analogClock);
      ctx.registerDisposable(digitalPeriodDisplay);

      // 5. Meter Scale (exp-01-app-5)
      const meterScale = createScaleRule({
        length: 2.6,
        tickCount: 27,
        vertical: true,
        palette
      });
      meterScale.group.position.set(-0.82, 1.32, -0.52);
      ctx.scene.add(meterScale.group);

      // 6. Screw Gauge (exp-01-app-6)
      const screwGauge = createMicrometerScrew({
        minMm: 0.6,
        maxMm: 1.4,
        stepMm: 0.01,
        initialMm: currentParams.wireRadiusCm * 20,
        pitchMm: 0.5,
        palette,
        onChange: (diameterMm) => {
          opts.onParameterChange('wireRadiusCm', Number((diameterMm / 20).toFixed(4)));
        }
      });
      screwGauge.group.position.set(1.85, 0.28, -0.55);
      screwGauge.group.rotation.y = -0.35;
      ctx.scene.add(screwGauge.group);

      // Register all 6 handbook apparatus items with exact handbook names & leader-line labels
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: discGroup,
        codePartName: 'discWithLowerChuckGroup',
        anchorOffset: [0, 0.15, 0],
        labelOffset: [0.2, 0.55, 0.35]
      });
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: wireMesh,
        codePartName: 'steelSuspensionWireMesh',
        anchorOffset: [0, 0.1, 0],
        labelOffset: [0.85, 0.35, 0]
      });
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: standGroup,
        codePartName: 'wallClampUpperChuckStandGroup',
        anchorOffset: [0, 1.8, 0],
        labelOffset: [-0.45, 0.45, 0]
      });
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: clockGroup,
        codePartName: 'stopClockStopwatchGroup',
        anchorOffset: [0, 0.4, 0],
        labelOffset: [0.25, 0.72, 0]
      });
      ctx.registerPart({
        item: ctx.getPartByIndex(4),
        object: meterScale.group,
        codePartName: 'meterScaleRuleGroup',
        anchorOffset: [0, 0.5, 0],
        labelOffset: [-0.55, 0.45, -0.35]
      });
      ctx.registerPart({
        item: ctx.getPartByIndex(5),
        object: screwGauge.group,
        codePartName: 'screwGaugeMicrometerGroup',
        anchorOffset: [0.1, 0.15, 0],
        labelOffset: [0.4, 0.55, -0.25]
      });

      const applyState = (params: TorsionalParams) => {
        currentParams = { ...params };
        const computedT = computeModelPeriod(params);
        currentPeriodSec = Number.isFinite(computedT) && computedT > 0.2 ? computedT : 2.45;

        const wireH = 1.0 + (params.lengthCm / 100) * 1.9;
        const topY = 3.64;
        const discY = Math.max(0.42, topY - wireH);
        wireMesh.scale.set(1, topY - discY, 1);
        wireMesh.position.set(0, (topY + discY) / 2, 0);
        discGroup.position.set(0, discY, 0);

        const rScale = params.discRadiusCm / 7.5;
        const mScale = 0.75 + (params.discMassG / 1000) * 0.25;
        discMesh.scale.set(rScale, mScale, rScale);
        chalkMark.position.set(0, 0, 0.82 * rScale);

        lengthKnob.setValue(params.lengthCm);
        meterScale.setMarkerFraction((params.lengthCm - 40) / 60);
        screwGauge.setDisplacementMm(params.wireRadiusCm * 20);
        analogClock.setValue(currentPeriodSec);
        digitalPeriodDisplay.setReading(currentPeriodSec.toFixed(3), 's');
      };

      ctx.setUpdater(applyState);

      ctx.setReadingsProvider((): Reading[] => {
        const T = computeModelPeriod(currentParams);
        const I = computeMomentOfInertia(currentParams.discMassG, currentParams.discRadiusCm);
        const eta = currentParams.referenceEtaCGS ?? EXP01_DEFAULTS.referenceEtaCGS;
        return [
          createReading({
            value: Number(T.toFixed(4)),
            unit: 's',
            source: 'simulated',
            label: 'Model Period T = 2π√(I/C)'
          }),
          createReading({
            value: Number((T * currentParams.nOscillations).toFixed(2)),
            unit: 's',
            source: 'simulated',
            label: `${currentParams.nOscillations}-Oscillation Time`
          }),
          createReading({
            value: I,
            unit: 'g·cm²',
            source: 'simulated',
            label: 'Moment of Inertia (I)'
          }),
          createReading({
            value: eta,
            unit: 'Dynes/cm²',
            source: 'simulated',
            label: 'Reference Rigidity Modulus (η)'
          })
        ];
      });

      ctx.setAnimator((dtSec) => {
        phase += (2 * Math.PI * dtSec) / currentPeriodSec;
        discGroup.rotation.y = 0.45 * Math.cos(phase);
        const fracPhase = (((phase / (2 * Math.PI)) % 1) + 1) % 1;
        analogClock.setValue(fracPhase * currentPeriodSec);
      });

      applyState(currentParams);
    }
  });
}
