/**
 * Experiment 09: Solar Cell — Interactive 3D Apparatus Scene
 * Models all 4 handbook apparatus items: Silicon photovoltaic cell with metallic finger grid,
 * sliding illuminator lamp on rail, variable load potentiometer box, and mV / mA meters.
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
import { EXP09_DEFAULTS, simulateSolarOperatingPoint, type SolarCellParams } from './physics.js';

export interface Exp09SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp09Scene(opts: Exp09SceneOptions): LabSceneHandle<SolarCellParams> {
  return createLabScene<SolarCellParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: SolarCellParams = { ...EXP09_DEFAULTS };

      // 1. Silicon P-N Junction Solar Cell (app-1)
      const cellGroup = new THREE.Group();
      cellGroup.position.set(1.25, 0, 0);
      const cellBaseGeo = new THREE.BoxGeometry(0.45, 0.14, 0.72);
      const cellBase = new THREE.Mesh(cellBaseGeo, palette.darkMetal);
      cellBase.position.y = 0.07;
      const waferGeo = new THREE.BoxGeometry(0.06, 0.56, 0.56);
      const waferMat = new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        metalness: 0.45,
        roughness: 0.2
      });
      const wafer = new THREE.Mesh(waferGeo, waferMat);
      wafer.position.set(-0.02, 0.52, 0);
      const gridTickGeo = new THREE.BoxGeometry(0.068, 0.012, 0.54);
      const fingerGrid = new THREE.InstancedMesh(gridTickGeo, palette.brushedSteel, 8);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 8; i++) {
        dummy.position.set(-0.02, 0.28 + i * 0.068, 0);
        dummy.updateMatrix();
        fingerGrid.setMatrixAt(i, dummy.matrix);
      }
      cellGroup.add(cellBase, wafer, fingerGrid);
      ctx.registerDisposable(cellBaseGeo, waferGeo, waferMat, gridTickGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: cellGroup,
        codePartName: 'siliconSolarCellGroup',
        anchorOffset: [0, 0.95, 0]
      });

      // 2. Illuminator Lamp Source (S) on track (app-2)
      const lampGroup = new THREE.Group();
      lampGroup.position.set(-0.6, 0, 0);
      const trackGeo = new THREE.BoxGeometry(2.4, 0.05, 0.24);
      const track = new THREE.Mesh(trackGeo, palette.brushedSteel);
      track.position.set(0.5, 0.025, 0);
      const lampStand = new THREE.Group();
      const hoodGeo = new THREE.CylinderGeometry(0.18, 0.12, 0.36, 18);
      const hood = new THREE.Mesh(hoodGeo, palette.darkMetal);
      hood.rotation.z = Math.PI / 2;
      hood.position.set(0, 0.52, 0);
      const lPillarGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.46, 12);
      const lPillar = new THREE.Mesh(lPillarGeo, palette.castIron);
      lPillar.position.y = 0.25;
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const bulbGeo = new THREE.CircleGeometry(0.15, 16);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.rotation.y = Math.PI / 2;
      bulb.position.set(0.182, 0.52, 0);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide
      });
      const coneGeo = new THREE.ConeGeometry(0.32, 1, 18, 1, true);
      const lightBeam = new THREE.Mesh(coneGeo, coneMat);
      lightBeam.rotation.z = -Math.PI / 2;
      lightBeam.position.set(0.68, 0.52, 0);
      lampStand.add(hood, lPillar, bulb, lightBeam);
      lampGroup.add(track, lampStand);
      ctx.registerDisposable(trackGeo, hoodGeo, lPillarGeo, bulbGeo, bulbMat, coneGeo, coneMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: lampGroup,
        codePartName: 'illuminatorLampAndTrackGroup',
        anchorOffset: [-0.25, 0.92, 0]
      });

      // 3. Variable Load Potentiometer (R_L) (app-3)
      const loadGroup = new THREE.Group();
      loadGroup.position.set(-0.6, 0, 0.85);
      const rBoxGeo = new THREE.BoxGeometry(0.75, 0.28, 0.48);
      const rBox = new THREE.Mesh(rBoxGeo, palette.wood);
      rBox.position.y = 0.14;
      const rKnob = createRotaryKnob({
        min: 1,
        max: 500,
        step: 5,
        initialValue: EXP09_DEFAULTS.loadResistanceOhm,
        palette,
        onChange: (v) => opts.onParameterChange?.('loadResistanceOhm', v)
      });
      rKnob.group.position.set(0, 0.3, 0);
      loadGroup.add(rBox, rKnob.group);
      ctx.registerDisposable(rBoxGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: loadGroup,
        codePartName: 'variableLoadPotentiometerGroup',
        anchorOffset: [0, 0.6, 0]
      });

      // 4. DC Millivoltmeter (mV) & Milliammeter (mA) (app-4)
      const metersGroup = new THREE.Group();
      const mvMeter = createDigitalMeter({
        title: 'Solar Cell Output (mV)',
        initialText: '420 mV',
        unit: 'P = 9.9 mW',
        accentColor: '#38bdf8',
        palette
      });
      mvMeter.group.position.set(0.6, 0.3, -0.78);
      const maMeter = createAnalogMeter({
        title: 'Load Current (mA)',
        unit: 'mA',
        min: 0,
        max: 40,
        initialValue: 20,
        tickCount: 9,
        palette
      });
      maMeter.group.position.set(0.6, 0.34, 0.85);
      metersGroup.add(mvMeter.group, maMeter.group);
      ctx.registerDisposable(mvMeter, maMeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: metersGroup,
        codePartName: 'dcMillivoltAndAmmeterGroup',
        anchorOffset: [0.6, 0.85, 0.85]
      });

      ctx.setUpdater((p) => {
        latestParams = p;
        const op = simulateSolarOperatingPoint(p);
        rKnob.setValue(p.loadResistanceOhm);

        const distWorld = 0.45 + (p.lampDistanceCm / 35) * 1.4;
        const lampLocalX = 1.25 - distWorld - -0.6; // relative to lampGroup at -0.6
        lampStand.position.x = lampLocalX;
        lightBeam.scale.set(1, distWorld, 1);
        lightBeam.position.x = lampLocalX + 0.18 + distWorld / 2;

        const areaScale = Math.sqrt(p.cellAreaCm2 / 4.0);
        wafer.scale.set(1, areaScale, areaScale);

        maMeter.setValue(Math.min(40, op.currentMa));
        mvMeter.setReading(
          `${op.voltageMv.toFixed(1)} mV`,
          `I=${op.currentMa.toFixed(2)} mA · P=${op.powerMw.toFixed(2)} mW`
        );
      });

      ctx.setReadingsProvider(() => {
        const op = simulateSolarOperatingPoint(latestParams);
        return [
          createReading({
            value: Number(op.powerMw.toFixed(3)),
            unit: 'mW',
            uncertainty: 0.05,
            source: 'simulated',
            label: `Output Power (R_L=${latestParams.loadResistanceOhm} Ω)`
          })
        ];
      });
    }
  });
}
