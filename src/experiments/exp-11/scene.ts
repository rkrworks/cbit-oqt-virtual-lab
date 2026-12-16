/**
 * Experiment 11: Hall Effect — Interactive 3D Apparatus Scene
 * Models all 4 handbook apparatus items: Germanium Hall probe wafer,
 * electromagnet & variable constant-current supply, Hall effect digital control unit,
 * and digital Gaussmeter.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../../core/data/schemas.js';
import { createReading } from '../../core/readings/reading.js';
import {
  BENCH_CAMERA_PRESETS,
  createDigitalMeter,
  createLabScene,
  createRotaryKnob,
  type LabSceneHandle
} from '../../core/scene3d/index.js';
import { EXP11_DEFAULTS, computeSimulatedHallVoltageMv, type HallParams } from './physics.js';

export interface Exp11SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp11Scene(opts: Exp11SceneOptions): LabSceneHandle<HallParams> {
  return createLabScene<HallParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: HallParams = { ...EXP11_DEFAULTS };

      // 1. Hall Probe (Ge Semiconductor Crystal) (app-1)
      const probeGroup = new THREE.Group();
      probeGroup.position.set(0, 0.46, 0.02);
      const wandGeo = new THREE.BoxGeometry(0.08, 0.03, 0.65);
      const wand = new THREE.Mesh(wandGeo, palette.plasticCream);
      wand.position.set(0, 0, 0.3);
      const waferGeo = new THREE.BoxGeometry(0.12, 0.08, 0.024);
      const wafer = new THREE.Mesh(waferGeo, palette.brushedSteel);
      wafer.position.set(0, 0, -0.02);
      const pinGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8);
      const pins = new THREE.InstancedMesh(pinGeo, palette.brass, 4);
      const dummy = new THREE.Object3D();
      const pinCoords: ReadonlyArray<readonly [number, number, number]> = [
        [-0.055, 0, -0.02],
        [0.055, 0, -0.02],
        [0, 0.045, -0.02],
        [0, -0.045, -0.02]
      ];
      pinCoords.forEach(([px, py, pz], i) => {
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, 0, i < 2 ? Math.PI / 2 : 0);
        dummy.updateMatrix();
        pins.setMatrixAt(i, dummy.matrix);
      });
      pins.instanceMatrix.needsUpdate = true;
      probeGroup.add(wand, wafer, pins);
      ctx.registerDisposable(wandGeo, waferGeo, pinGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: probeGroup,
        codePartName: 'hallProbeGeCrystalGroup',
        anchorOffset: [0, 0.32, 0.25]
      });

      // 2. Electromagnet & Variable Constant-Current Supply (app-2)
      const magGroup = new THREE.Group();
      const yokeBaseGeo = new THREE.BoxGeometry(1.18, 0.14, 0.44);
      const yokeBase = new THREE.Mesh(yokeBaseGeo, palette.castIron);
      yokeBase.position.y = 0.07;
      const limbGeo = new THREE.BoxGeometry(0.2, 0.56, 0.4);
      const limbL = new THREE.Mesh(limbGeo, palette.castIron);
      limbL.position.set(-0.49, 0.42, 0);
      const limbR = new THREE.Mesh(limbGeo, palette.castIron);
      limbR.position.set(0.49, 0.42, 0);
      const coilGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.22, 22);
      const coilL = new THREE.Mesh(coilGeo, palette.copper);
      coilL.rotation.z = Math.PI / 2;
      coilL.position.set(-0.34, 0.48, 0);
      const coilR = new THREE.Mesh(coilGeo, palette.copper);
      coilR.rotation.z = Math.PI / 2;
      coilR.position.set(0.34, 0.48, 0);
      const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.14, 20);
      const poleL = new THREE.Mesh(poleGeo, palette.brushedSteel);
      poleL.rotation.z = Math.PI / 2;
      poleL.position.set(-0.16, 0.48, 0);
      const poleR = new THREE.Mesh(poleGeo, palette.brushedSteel);
      poleR.rotation.z = Math.PI / 2;
      poleR.position.set(0.16, 0.48, 0);

      // Visual B-field arrow indicator inside gap
      const fluxMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45
      });
      const fluxGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.18, 14);
      const fluxBeam = new THREE.Mesh(fluxGeo, fluxMat);
      fluxBeam.rotation.z = Math.PI / 2;
      fluxBeam.position.set(0, 0.48, 0);

      const magKnob = createRotaryKnob({
        radius: 0.075,
        min: 500,
        max: 3000,
        step: 100,
        initialValue: EXP11_DEFAULTS.magneticFieldGauss,
        palette,
        onChange: (val) => opts.onParameterChange?.('magneticFieldGauss', val)
      });
      magKnob.group.position.set(-0.42, 0.12, 0.25);
      magKnob.group.rotation.x = Math.PI / 2;
      magGroup.add(yokeBase, limbL, limbR, coilL, coilR, poleL, poleR, fluxBeam, magKnob.group);
      ctx.registerDisposable(yokeBaseGeo, limbGeo, coilGeo, poleGeo, fluxGeo, fluxMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: magGroup,
        codePartName: 'electromagnetSupplyGroup',
        anchorOffset: [0, 0.92, 0]
      });

      // 3. Hall Effect Digital Control Unit (I_x Source & V_H Millivoltmeter) (app-3)
      const ctrlGroup = new THREE.Group();
      ctrlGroup.position.set(-0.98, 0, 0.65);
      const hallMeter = createDigitalMeter({
        title: 'Hall Unit V_H & I_x',
        initialText: 'VH = 23.75 mV',
        unit: 'Ix = 2.5 mA',
        accentColor: '#34d399',
        palette
      });
      const ixKnob = createRotaryKnob({
        radius: 0.08,
        min: 0.5,
        max: 6.0,
        step: 0.5,
        initialValue: EXP11_DEFAULTS.specimenCurrentMa,
        palette,
        onChange: (val) => opts.onParameterChange?.('specimenCurrentMa', val)
      });
      ixKnob.group.position.set(0.32, 0.16, 0.24);
      ixKnob.group.rotation.x = Math.PI / 2;
      ctrlGroup.add(hallMeter.group, ixKnob.group);
      ctx.registerDisposable(hallMeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: ctrlGroup,
        codePartName: 'hallControlUnitGroup',
        anchorOffset: [0, 0.72, 0]
      });

      // 4. Digital Gaussmeter (app-4)
      const gaussGroup = new THREE.Group();
      gaussGroup.position.set(0.98, 0, 0.65);
      const gaussMeter = createDigitalMeter({
        title: 'Gaussmeter (B_Z)',
        initialText: '1500 G',
        unit: 'Ge d = 0.05 cm',
        accentColor: '#f59e0b',
        palette
      });
      gaussGroup.add(gaussMeter.group);
      ctx.registerDisposable(gaussMeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: gaussGroup,
        codePartName: 'digitalGaussmeterGroup',
        anchorOffset: [0, 0.72, 0]
      });

      ctx.setUpdater((p) => {
        latestParams = p;
        const vhTrue = computeSimulatedHallVoltageMv(
          p.specimenCurrentMa,
          p.magneticFieldGauss,
          p.waferThicknessCm
        );
        const v1 = vhTrue + p.offsetVoltageMv;

        // Scale crystal thickness subtly & B-field glow
        wafer.scale.z = Math.max(0.5, p.waferThicknessCm / 0.05);
        fluxMat.opacity = 0.15 + (p.magneticFieldGauss / 3000) * 0.55;

        magKnob.setValue(p.magneticFieldGauss);
        ixKnob.setValue(p.specimenCurrentMa);
        hallMeter.setReading(
          `VH=${vhTrue.toFixed(2)} mV`,
          `V1=${v1.toFixed(2)} | Ix=${p.specimenCurrentMa.toFixed(1)}mA`
        );
        gaussMeter.setReading(
          `${Math.round(p.magneticFieldGauss)} G`,
          `d=${p.waferThicknessCm.toFixed(2)} cm`
        );
      });

      ctx.setReadingsProvider(() => {
        const vh = computeSimulatedHallVoltageMv(
          latestParams.specimenCurrentMa,
          latestParams.magneticFieldGauss,
          latestParams.waferThicknessCm
        );
        return [
          createReading({
            value: Number(vh.toFixed(2)),
            unit: 'mV',
            uncertainty: 0.1,
            source: 'simulated',
            label: 'Corrected Hall Voltage V_H'
          }),
          createReading({
            value: latestParams.magneticFieldGauss,
            unit: 'Gauss',
            uncertainty: 10,
            source: 'simulated',
            label: 'Magnetic Flux Density B_Z'
          })
        ];
      });
    }
  });
}
