/**
 * Experiment 08: P-N Junction Diode — Interactive 3D Apparatus Scene
 * Models all 5 handbook apparatus items: P-N junction diode with live depletion-layer band,
 * dual-range DC supply with voltage knob, dual-range voltmeter, analog mA/μA ammeter,
 * and series current-limiting resistor + patch cords.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../../core/data/schemas.js';
import { createReading } from '../../core/readings/reading.js';
import {
  BENCH_CAMERA_PRESETS,
  createAnalogMeter,
  createDigitalMeter,
  createLabScene,
  createRotaryKnob,
  type LabSceneHandle
} from '../../core/scene3d/index.js';
import { EXP08_DEFAULTS, simulateDiodeCurrent, type PnDiodeParams } from './physics.js';

export interface Exp08SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp08Scene(opts: Exp08SceneOptions): LabSceneHandle<PnDiodeParams> {
  return createLabScene<PnDiodeParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: PnDiodeParams = { ...EXP08_DEFAULTS };

      // 1. P-N Junction Diode (app-1)
      const diodeGroup = new THREE.Group();
      diodeGroup.position.set(0.35, 0.14, 0.25);
      const boardGeo = new THREE.BoxGeometry(0.9, 0.08, 0.56);
      const board = new THREE.Mesh(boardGeo, palette.plasticDark);
      const pkgGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.36, 18);
      const pkg = new THREE.Mesh(pkgGeo, palette.castIron);
      pkg.rotation.z = Math.PI / 2;
      pkg.position.y = 0.16;
      const cathBandGeo = new THREE.CylinderGeometry(0.084, 0.084, 0.06, 18);
      const cathBand = new THREE.Mesh(cathBandGeo, palette.brushedSteel);
      cathBand.rotation.z = Math.PI / 2;
      cathBand.position.set(0.11, 0.16, 0);
      const deplMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.7
      });
      const deplGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.08, 16);
      const deplZone = new THREE.Mesh(deplGeo, deplMat);
      deplZone.rotation.z = Math.PI / 2;
      deplZone.position.y = 0.16;
      diodeGroup.add(board, pkg, cathBand, deplZone);
      ctx.registerDisposable(boardGeo, pkgGeo, cathBandGeo, deplGeo, deplMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: diodeGroup,
        codePartName: 'pnJunctionDiodeMountGroup',
        anchorOffset: [0, 0.45, 0]
      });

      // 2. Dual-Range Regulated DC Power Supply (app-2)
      const psuGroup = new THREE.Group();
      psuGroup.position.set(-1.35, 0, -0.35);
      const boxGeo = new THREE.BoxGeometry(0.95, 0.58, 0.68);
      const box = new THREE.Mesh(boxGeo, palette.darkMetal);
      box.position.y = 0.29;
      const vKnob = createRotaryKnob({
        min: 0,
        max: 15,
        step: 0.2,
        initialValue: EXP08_DEFAULTS.voltageV,
        palette,
        onChange: (v) => opts.onParameterChange?.('voltageV', v)
      });
      vKnob.group.rotation.x = Math.PI / 2;
      vKnob.group.position.set(0.18, 0.28, 0.36);
      const polPostGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.08, 12);
      const posPost = new THREE.Mesh(polPostGeo, palette.accentRed);
      posPost.rotation.x = Math.PI / 2;
      posPost.position.set(-0.24, 0.22, 0.36);
      const negPost = new THREE.Mesh(polPostGeo, palette.castIron);
      negPost.rotation.x = Math.PI / 2;
      negPost.position.set(-0.1, 0.22, 0.36);
      psuGroup.add(box, vKnob.group, posPost, negPost);
      ctx.registerDisposable(boxGeo, polPostGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: psuGroup,
        codePartName: 'dualRangeDcSupplyGroup',
        anchorOffset: [0, 0.85, 0]
      });

      // 3. Dual-Range DC Voltmeter (app-3)
      const voltmeter = createDigitalMeter({
        title: 'Diode Bias Voltage',
        initialText: '0.75 V',
        unit: 'Forward Bias (0–2 V)',
        accentColor: '#4ade80',
        palette
      });
      voltmeter.group.position.set(0.05, 0.32, -0.52);
      ctx.registerDisposable(voltmeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: voltmeter.group,
        codePartName: 'dualRangeVoltmeterGroup',
        anchorOffset: [0, 0.72, 0]
      });

      // 4. Dual-Range DC Ammeter (mA/uA) (app-4)
      const ammeter = createAnalogMeter({
        title: 'Diode Current I',
        unit: 'mA / μA',
        min: 0,
        max: 150,
        initialValue: 18,
        tickCount: 8,
        palette
      });
      ammeter.group.position.set(1.3, 0.35, -0.35);
      ctx.registerDisposable(ammeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: ammeter.group,
        codePartName: 'dualRangeAmmeterGroup',
        anchorOffset: [0, 0.85, 0]
      });

      // 5. Series Limiting Resistor & Patch Cords (app-5)
      const wireGroup = new THREE.Group();
      const resGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.36, 14);
      const resMesh = new THREE.Mesh(resGeo, palette.brass);
      resMesh.rotation.z = Math.PI / 2;
      resMesh.position.set(-0.45, 0.14, 0.52);
      const cordCurveA = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.35, 0.2, 0.02),
        new THREE.Vector3(-0.85, 0.08, 0.45),
        new THREE.Vector3(-0.45, 0.14, 0.52)
      ]);
      const cordCurveB = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.27, 0.14, 0.52),
        new THREE.Vector3(0.0, 0.08, 0.4),
        new THREE.Vector3(0.18, 0.25, 0.25)
      ]);
      const cordGeoA = new THREE.TubeGeometry(cordCurveA, 18, 0.014, 8, false);
      const cordGeoB = new THREE.TubeGeometry(cordCurveB, 18, 0.014, 8, false);
      wireGroup.add(
        resMesh,
        new THREE.Mesh(cordGeoA, palette.accentRed),
        new THREE.Mesh(cordGeoB, palette.accentBlue)
      );
      ctx.registerDisposable(resGeo, cordGeoA, cordGeoB);
      ctx.registerPart({
        item: ctx.getPartByIndex(4),
        object: wireGroup,
        codePartName: 'seriesResistorAndPatchCordsGroup',
        anchorOffset: [-0.45, 0.4, 0.48]
      });

      ctx.setUpdater((p) => {
        latestParams = p;
        vKnob.setValue(p.voltageV);
        const sim = simulateDiodeCurrent(p);
        if (sim.isReverse) {
          deplZone.scale.set(1, 2.2, 1);
          deplMat.color.setHex(0xf87171);
          deplMat.emissive.setHex(0xf87171);
          ammeter.setValue(Math.min(150, sim.currentMicroA * 3));
          voltmeter.setReading(
            `V_R=${p.voltageV.toFixed(2)} V`,
            `I_R=${sim.currentMicroA.toFixed(2)} μA`
          );
        } else {
          const vf = Math.min(2.0, p.voltageV);
          const narrow = Math.max(0.25, 1.4 - vf * 0.9);
          deplZone.scale.set(1, narrow, 1);
          deplMat.color.setHex(0x4ade80);
          deplMat.emissive.setHex(0x4ade80);
          ammeter.setValue(Math.min(150, sim.currentMa));
          voltmeter.setReading(`V_F=${vf.toFixed(2)} V`, `I_F=${sim.currentMa.toFixed(2)} mA`);
        }
      });

      ctx.setReadingsProvider(() => {
        const sim = simulateDiodeCurrent(latestParams);
        return [
          createReading({
            value: sim.isReverse
              ? Number(sim.currentMicroA.toFixed(2))
              : Number(sim.currentMa.toFixed(2)),
            unit: sim.isReverse ? 'μA' : 'mA',
            uncertainty: sim.isReverse ? 0.2 : 0.1,
            source: 'simulated',
            label: sim.isReverse ? 'Reverse Current I_R' : 'Forward Current I_F'
          })
        ];
      });
    }
  });
}
