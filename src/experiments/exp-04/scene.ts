/**
 * Experiment 04: Energy Gap of a Semiconductor — Interactive 3D Apparatus Scene
 * Models all 5 handbook apparatus items: Ge/Si P-N diode in probe holder,
 * regulated DC power supply, DC microammeter (needle driven by physics),
 * digital voltmeter, and oil-bath heater with rising thermometer mercury column.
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
import { EXP04_DEFAULTS, simulateReverseCurrentMicroA, type EnergyGapParams } from './physics.js';

export interface Exp04SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp04Scene(opts: Exp04SceneOptions): LabSceneHandle<EnergyGapParams> {
  return createLabScene<EnergyGapParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: EnergyGapParams = { ...EXP04_DEFAULTS };

      // 1. Semiconductor P-N Junction Diode (app-1)
      const diodeGroup = new THREE.Group();
      diodeGroup.position.set(0.85, 0.45, 0);
      const probeRodGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.82, 12);
      const probeRod = new THREE.Mesh(probeRodGeo, palette.brass);
      probeRod.position.y = 0.45;
      const bodyGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.16, 16);
      const diodeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 });
      const diodeBody = new THREE.Mesh(bodyGeo, diodeMat);
      diodeBody.position.y = 0.06;
      diodeGroup.add(probeRod, diodeBody);
      ctx.registerDisposable(probeRodGeo, bodyGeo, diodeMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: diodeGroup,
        codePartName: 'pnJunctionDiodeProbeGroup',
        anchorOffset: [0, 1.05, 0]
      });

      // 2. Regulated DC Power Supply (0-20V) (app-2)
      const psuGroup = new THREE.Group();
      psuGroup.position.set(-1.35, 0, -0.35);
      const boxGeo = new THREE.BoxGeometry(0.95, 0.62, 0.72);
      const box = new THREE.Mesh(boxGeo, palette.darkMetal);
      box.position.y = 0.31;
      const voltKnob = createRotaryKnob({
        min: 1,
        max: 15,
        step: 0.5,
        initialValue: EXP04_DEFAULTS.reverseVoltageV,
        palette,
        onChange: (v) => opts.onParameterChange?.('reverseVoltageV', v)
      });
      voltKnob.group.rotation.x = Math.PI / 2;
      voltKnob.group.position.set(0.2, 0.32, 0.38);
      psuGroup.add(box, voltKnob.group);
      ctx.registerDisposable(boxGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: psuGroup,
        codePartName: 'regulatedDcSupplyGroup',
        anchorOffset: [0, 0.85, 0]
      });

      // 3. DC Microammeter (uA) (app-3)
      const ammeter = createAnalogMeter({
        title: 'Reverse Current (μA)',
        unit: 'μA',
        min: 0,
        max: 800,
        initialValue: 180,
        tickCount: 9,
        palette
      });
      ammeter.group.position.set(-0.22, 0.34, -0.35);
      ctx.registerDisposable(ammeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: ammeter.group,
        codePartName: 'dcMicroammeterGroup',
        anchorOffset: [0, 0.85, 0]
      });

      // 4. DC Voltmeter (V) (app-4)
      const voltmeter = createDigitalMeter({
        title: 'Reverse Voltage V',
        initialText: '2.00 V',
        unit: 'Regulated Bias',
        accentColor: '#60a5fa',
        palette
      });
      voltmeter.group.position.set(-0.22, 0.32, 0.55);
      ctx.registerDisposable(voltmeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: voltmeter.group,
        codePartName: 'dcVoltmeterDigitalGroup',
        anchorOffset: [0, 0.72, 0]
      });

      // 5. Thermometer & Heating Oven / Oil Bath (app-5)
      const bathGroup = new THREE.Group();
      bathGroup.position.set(0.85, 0, 0);
      const ovenBaseGeo = new THREE.CylinderGeometry(0.46, 0.5, 0.25, 24);
      const ovenBase = new THREE.Mesh(ovenBaseGeo, palette.castIron);
      ovenBase.position.y = 0.125;
      const coilMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 0.7
      });
      const coilGeo = new THREE.TorusGeometry(0.24, 0.025, 10, 24);
      const coil = new THREE.Mesh(coilGeo, coilMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.28;
      const beakerGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.76, 24, 1, true);
      const beaker = new THREE.Mesh(beakerGeo, palette.glass);
      beaker.position.y = 0.64;

      // Thermometer beside diode inside bath
      const thermGroup = new THREE.Group();
      thermGroup.position.set(0.18, 0.32, 0.12);
      const stemGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.08, 12);
      const stem = new THREE.Mesh(stemGeo, palette.glass);
      stem.position.y = 0.54;
      const mercMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const mercGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 10);
      const mercury = new THREE.Mesh(mercGeo, mercMat);
      mercury.position.y = 0.35;
      const tTickGeo = new THREE.BoxGeometry(0.025, 0.008, 0.01);
      const tTicks = new THREE.InstancedMesh(tTickGeo, palette.brass, 11);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 11; i++) {
        dummy.position.set(-0.02, 0.08 + i * 0.09, 0.018);
        dummy.updateMatrix();
        tTicks.setMatrixAt(i, dummy.matrix);
      }
      thermGroup.add(stem, mercury, tTicks);
      bathGroup.add(ovenBase, coil, beaker, thermGroup);
      ctx.registerDisposable(
        ovenBaseGeo,
        coilGeo,
        coilMat,
        beakerGeo,
        stemGeo,
        mercGeo,
        mercMat,
        tTickGeo
      );
      ctx.registerPart({
        item: ctx.getPartByIndex(4),
        object: bathGroup,
        codePartName: 'thermometerAndHeatingOvenGroup',
        anchorOffset: [0.15, 1.55, 0]
      });

      ctx.setUpdater((p) => {
        latestParams = p;
        const iMicroA = simulateReverseCurrentMicroA(p.tempC, p.reverseVoltageV, p.trueEgEv);
        ammeter.setValue(Math.min(800, iMicroA));
        voltKnob.setValue(p.reverseVoltageV);
        voltmeter.setReading(`${p.reverseVoltageV.toFixed(2)} V`, `I=${iMicroA.toFixed(1)} μA`);
        const frac = Math.max(0.08, Math.min(1, p.tempC / 100));
        mercury.scale.y = frac * 0.96;
        mercury.position.y = (frac * 0.96) / 2;
        coilMat.emissiveIntensity = 0.25 + frac * 1.4;
      });

      ctx.setReadingsProvider(() => {
        const iMicroA = simulateReverseCurrentMicroA(
          latestParams.tempC,
          latestParams.reverseVoltageV,
          latestParams.trueEgEv
        );
        return [
          createReading({
            value: Number(iMicroA.toFixed(2)),
            unit: 'μA',
            uncertainty: 0.5,
            source: 'simulated',
            label: `Reverse Current at ${latestParams.tempC}°C`
          })
        ];
      });
    }
  });
}
