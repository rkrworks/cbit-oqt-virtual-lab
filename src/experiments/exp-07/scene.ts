/**
 * Experiment 07: Fibre Power Losses — Interactive 3D Apparatus Scene
 * Models all 5 handbook apparatus items: FOLED transmitter & optical receiver,
 * digital multimeter, 1 m and 3 m plastic optical fibres, cylindrical mandrel with 1/2/3 visible coils,
 * and in-line fibre splice adaptor.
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
import {
  EXP07_DEFAULTS,
  simulateBendingOutputUw,
  simulateCableOutputUw,
  type PowerLossParams
} from './physics.js';

export interface Exp07SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp07Scene(opts: Exp07SceneOptions): LabSceneHandle<PowerLossParams> {
  return createLabScene<PowerLossParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: PowerLossParams = { ...EXP07_DEFAULTS };

      // 1. FOLED Source & Optical Power Meter Module (app-1)
      const trainerGroup = new THREE.Group();
      trainerGroup.position.set(-1.35, 0, -0.2);
      const tBoxGeo = new THREE.BoxGeometry(1.1, 0.45, 0.78);
      const tBox = new THREE.Mesh(tBoxGeo, palette.darkMetal);
      tBox.position.y = 0.225;
      const launchPortGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.1, 14);
      const launchPort = new THREE.Mesh(launchPortGeo, palette.accentRed);
      launchPort.rotation.z = Math.PI / 2;
      launchPort.position.set(0.58, 0.3, -0.18);
      const rxPort = new THREE.Mesh(launchPortGeo, palette.brass);
      rxPort.rotation.z = Math.PI / 2;
      rxPort.position.set(0.58, 0.3, 0.18);
      const poKnob = createRotaryKnob({
        min: 10,
        max: 50,
        step: 1,
        initialValue: EXP07_DEFAULTS.launchPowerUw,
        palette,
        onChange: (v) => opts.onParameterChange?.('launchPowerUw', v)
      });
      poKnob.group.rotation.x = Math.PI / 2;
      poKnob.group.position.set(-0.2, 0.24, 0.41);
      trainerGroup.add(tBox, launchPort, rxPort, poKnob.group);
      ctx.registerDisposable(tBoxGeo, launchPortGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: trainerGroup,
        codePartName: 'foledTrainerModuleGroup',
        anchorOffset: [0, 0.72, 0]
      });

      // 2. Digital Multimeter (D.M.M.) (app-2)
      const dmm = createDigitalMeter({
        title: 'Optical Power P_out',
        initialText: '23.64 μW',
        unit: '2000 mV DC Range',
        accentColor: '#fbbf24',
        palette
      });
      dmm.group.position.set(-1.35, 0.45, 0.65);
      ctx.registerDisposable(dmm);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: dmm.group,
        codePartName: 'digitalMultimeterGroup',
        anchorOffset: [0, 0.62, 0]
      });

      // 3. Plastic Optical Fibre Cables 1 m and 3 m (app-3)
      const fibreGroup = new THREE.Group();
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.74, 0.3, -0.38),
        new THREE.Vector3(0.0, 0.24, -0.38),
        new THREE.Vector3(0.75, 0.36, -0.05),
        new THREE.Vector3(0.1, 0.15, 0.16),
        new THREE.Vector3(-0.74, 0.3, -0.02)
      ]);
      const cableGeo = new THREE.TubeGeometry(curve, 36, 0.02, 10, false);
      const cableMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
      const mainCable = new THREE.Mesh(cableGeo, cableMat);
      fibreGroup.add(mainCable);
      ctx.registerDisposable(cableGeo, cableMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: fibreGroup,
        codePartName: 'opticalFibreCablesGroup',
        anchorOffset: [0.05, 0.42, -0.35]
      });

      // 4. Cylindrical Mandrel with 1, 2, 3 turn coils (app-4)
      const mandrelGroup = new THREE.Group();
      mandrelGroup.position.set(0.85, 0, -0.05);
      const rodGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.72, 24);
      const rod = new THREE.Mesh(rodGeo, palette.brushedSteel);
      rod.position.y = 0.38;
      const mBaseGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.06, 20);
      const mBase = new THREE.Mesh(mBaseGeo, palette.castIron);
      mBase.position.y = 0.03;
      const coilGeo = new THREE.TorusGeometry(0.2, 0.02, 10, 28);
      const turnMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const tm = new THREE.Mesh(coilGeo, cableMat);
        tm.rotation.x = Math.PI / 2;
        tm.position.y = 0.28 + i * 0.085;
        turnMeshes.push(tm);
        mandrelGroup.add(tm);
      }
      mandrelGroup.add(mBase, rod);
      ctx.registerDisposable(rodGeo, mBaseGeo, coilGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: mandrelGroup,
        codePartName: 'cylindricalMandrelGroup',
        anchorOffset: [0, 0.95, 0]
      });

      // 5. In-Line Fibre Adaptor (app-5)
      const adaptorGroup = new THREE.Group();
      adaptorGroup.position.set(0.1, 0.16, 0.16);
      const sleeveGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.24, 14);
      const sleeve = new THREE.Mesh(sleeveGeo, palette.brass);
      sleeve.rotation.z = Math.PI / 2;
      const nutGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12);
      const nutL = new THREE.Mesh(nutGeo, palette.darkMetal);
      nutL.rotation.z = Math.PI / 2;
      nutL.position.x = -0.11;
      const nutR = nutL.clone();
      nutR.position.x = 0.11;
      adaptorGroup.add(sleeve, nutL, nutR);
      ctx.registerDisposable(sleeveGeo, nutGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(4),
        object: adaptorGroup,
        codePartName: 'inLineFibreAdaptorGroup',
        anchorOffset: [0, 0.35, 0]
      });

      ctx.setUpdater((p) => {
        latestParams = p;
        poKnob.setValue(p.launchPowerUw);
        const rScale = Math.max(0.6, Math.min(1.8, p.mandrelRadiusMm / 10));
        rod.scale.set(rScale, 1, rScale);
        for (let i = 0; i < 3; i++) {
          const tm = turnMeshes[i];
          if (tm) {
            tm.visible = i < p.bendTurns;
            tm.scale.set(rScale, rScale, 1);
          }
        }
        const adaptorUsed = p.cableLengthM >= 4;
        adaptorGroup.scale.setScalar(adaptorUsed ? 1.25 : 0.85);

        const bend = simulateBendingOutputUw(p.launchPowerUw, p.bendTurns, p.mandrelRadiusMm);
        const outUw = simulateCableOutputUw(bend.pOutUw, p.cableLengthM, adaptorUsed);
        dmm.setReading(
          `${outUw.toFixed(2)} μW`,
          `Bend:-${bend.lossUw.toFixed(2)} μW · ${p.cableLengthM}m`
        );
      });

      ctx.setReadingsProvider(() => {
        const bend = simulateBendingOutputUw(
          latestParams.launchPowerUw,
          latestParams.bendTurns,
          latestParams.mandrelRadiusMm
        );
        const outUw = simulateCableOutputUw(
          bend.pOutUw,
          latestParams.cableLengthM,
          latestParams.cableLengthM >= 4
        );
        return [
          createReading({
            value: Number(outUw.toFixed(2)),
            unit: 'μW',
            uncertainty: 0.05,
            source: 'simulated',
            label: `Output Power (${latestParams.bendTurns} turns, ${latestParams.cableLengthM} m)`
          })
        ];
      });
    }
  });
}
