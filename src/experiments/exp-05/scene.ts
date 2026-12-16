/**
 * Experiment 05: Diffraction Grating (Normal Incidence) — Interactive 3D Apparatus Scene
 * Models all 4 handbook apparatus items: Spectrometer with fixed collimator, rotatable
 * telescope & vernier scale ticks; diffraction grating on prism table; mercury lamp;
 * spirit level & magnifying reading lens.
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
  EXP05_DEFAULTS,
  computeDiffractionAngleDeg,
  formatDegMin,
  lpiToLinesPerCmExp05,
  type GratingParams
} from './physics.js';

export interface Exp05SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

function nmToHex(wavelengthNm: number): number {
  if (wavelengthNm < 425) return 0x9b6bff;
  if (wavelengthNm < 495) return 0x4e8dff;
  if (wavelengthNm < 560) return 0x4ade80;
  return 0xfacc15;
}

export function createExp05Scene(opts: Exp05SceneOptions): LabSceneHandle<GratingParams> {
  return createLabScene<GratingParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: GratingParams = { ...EXP05_DEFAULTS };

      // 1. Spectrometer (app-1)
      const specGroup = new THREE.Group();
      const baseCircleGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.14, 28);
      const baseCircle = new THREE.Mesh(baseCircleGeo, palette.castIron);
      baseCircle.position.y = 0.07;

      // 3 levelling screws
      const screwGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const ls = new THREE.Mesh(screwGeo, palette.brass);
        ls.position.set(Math.cos(a) * 0.56, 0.06, Math.sin(a) * 0.56);
        specGroup.add(ls);
      }

      const colPillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.56, 20);
      const colPillar = new THREE.Mesh(colPillarGeo, palette.darkMetal);
      colPillar.position.y = 0.42;

      const scalePlateGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.04, 36);
      const scalePlate = new THREE.Mesh(scalePlateGeo, palette.brushedSteel);
      scalePlate.position.y = 0.62;

      const tickGeo = new THREE.BoxGeometry(0.01, 0.015, 0.05);
      const scaleTicks = new THREE.InstancedMesh(tickGeo, palette.darkMetal, 72);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 72; i++) {
        const ang = (i * Math.PI * 2) / 72;
        dummy.position.set(Math.cos(ang) * 0.5, 0.648, Math.sin(ang) * 0.5);
        dummy.rotation.y = -ang;
        dummy.updateMatrix();
        scaleTicks.setMatrixAt(i, dummy.matrix);
      }

      // Fixed Collimator pointing along +X toward center
      const colTubeGeo = new THREE.CylinderGeometry(0.07, 0.085, 0.92, 16);
      const colTube = new THREE.Mesh(colTubeGeo, palette.darkMetal);
      colTube.rotation.z = Math.PI / 2;
      colTube.position.set(-0.72, 0.92, 0);

      // Pivoting Telescope arm around central axis (rotates by theta)
      const telescopeArm = new THREE.Group();
      telescopeArm.position.y = 0.66;
      const armBarGeo = new THREE.BoxGeometry(1.15, 0.05, 0.14);
      const armBar = new THREE.Mesh(armBarGeo, palette.brass);
      armBar.position.set(0.52, 0, 0);
      const teleTubeGeo = new THREE.CylinderGeometry(0.085, 0.06, 0.96, 16);
      const teleTube = new THREE.Mesh(teleTubeGeo, palette.darkMetal);
      teleTube.rotation.z = Math.PI / 2;
      teleTube.position.set(0.75, 0.26, 0);
      const rayMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.6
      });
      const rayGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.72, 10);
      const diffractedRay = new THREE.Mesh(rayGeo, rayMat);
      diffractedRay.rotation.z = Math.PI / 2;
      diffractedRay.position.set(0.36, 0.26, 0);
      telescopeArm.add(armBar, teleTube, diffractedRay);

      const digitalReadout = createDigitalMeter({
        title: 'Spectrometer Angle θ',
        initialText: "19° 55'",
        unit: 'Normal Incidence',
        accentColor: '#fde047',
        palette
      });
      digitalReadout.group.position.set(0.15, 0.38, 1.05);

      const lineKnob = createRotaryKnob({
        min: 404.7,
        max: 579.2,
        step: 1,
        initialValue: EXP05_DEFAULTS.wavelengthNm,
        palette,
        onChange: (v) => opts.onParameterChange?.('wavelengthNm', v)
      });
      lineKnob.group.position.set(-0.55, 0.35, 0.95);

      specGroup.add(
        baseCircle,
        colPillar,
        scalePlate,
        scaleTicks,
        colTube,
        telescopeArm,
        digitalReadout.group,
        lineKnob.group
      );
      ctx.registerDisposable(
        baseCircleGeo,
        screwGeo,
        colPillarGeo,
        scalePlateGeo,
        tickGeo,
        colTubeGeo,
        armBarGeo,
        teleTubeGeo,
        rayGeo,
        rayMat,
        digitalReadout
      );
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: specGroup,
        codePartName: 'spectrometerGoniometerGroup',
        anchorOffset: [0.4, 1.3, 0]
      });

      // 2. Plane Transmission Diffraction Grating (app-2)
      const gratingGroup = new THREE.Group();
      gratingGroup.position.set(0, 0.72, 0);
      const tableGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.04, 24);
      const prismTable = new THREE.Mesh(tableGeo, palette.brass);
      const holderGeo = new THREE.BoxGeometry(0.05, 0.28, 0.32);
      const holder = new THREE.Mesh(holderGeo, palette.castIron);
      holder.position.y = 0.16;
      const gSlideGeo = new THREE.BoxGeometry(0.015, 0.24, 0.26);
      const gSlide = new THREE.Mesh(gSlideGeo, palette.glass);
      gSlide.position.y = 0.18;
      gratingGroup.add(prismTable, holder, gSlide);
      ctx.registerDisposable(tableGeo, holderGeo, gSlideGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: gratingGroup,
        codePartName: 'gratingAndPrismTableGroup',
        anchorOffset: [0, 0.55, 0]
      });

      // 3. Mercury Vapour Lamp (app-3)
      const lampGroup = new THREE.Group();
      lampGroup.position.set(-1.72, 0, 0);
      const lBaseGeo = new THREE.BoxGeometry(0.46, 0.08, 0.46);
      const lBase = new THREE.Mesh(lBaseGeo, palette.castIron);
      lBase.position.y = 0.04;
      const chimneyGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.96, 18);
      const chimney = new THREE.Mesh(chimneyGeo, palette.darkMetal);
      chimney.position.y = 0.58;
      const arcMat = new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x60a5fa,
        emissiveIntensity: 1.4
      });
      const arcGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14);
      const arcWin = new THREE.Mesh(arcGeo, arcMat);
      arcWin.rotation.z = Math.PI / 2;
      arcWin.position.set(0.18, 0.92, 0);
      lampGroup.add(lBase, chimney, arcWin);
      ctx.registerDisposable(lBaseGeo, chimneyGeo, arcGeo, arcMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: lampGroup,
        codePartName: 'mercuryVapourLampGroup',
        anchorOffset: [0, 1.25, 0]
      });

      // 4. Spirit Level & Magnifying Lens (app-4)
      const auxGroup = new THREE.Group();
      auxGroup.position.set(1.25, 0, 0.72);
      const levelTubeGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.34, 14);
      const levelTube = new THREE.Mesh(levelTubeGeo, palette.brass);
      levelTube.rotation.z = Math.PI / 2;
      levelTube.position.y = 0.03;
      const magRimGeo = new THREE.TorusGeometry(0.08, 0.012, 10, 20);
      const magRim = new THREE.Mesh(magRimGeo, palette.brass);
      magRim.rotation.x = Math.PI / 2;
      magRim.position.set(0.18, 0.05, 0.25);
      const magHandleGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.16, 10);
      const magHandle = new THREE.Mesh(magHandleGeo, palette.darkMetal);
      magHandle.rotation.z = Math.PI / 2;
      magHandle.position.set(0.32, 0.05, 0.25);
      auxGroup.add(levelTube, magRim, magHandle);
      ctx.registerDisposable(levelTubeGeo, magRimGeo, magHandleGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: auxGroup,
        codePartName: 'spiritLevelAndMagnifierGroup',
        anchorOffset: [0.1, 0.32, 0.1]
      });

      ctx.setUpdater((p) => {
        latestParams = p;
        const N = lpiToLinesPerCmExp05(p.linesPerInch);
        const thetaDeg = computeDiffractionAngleDeg(p.wavelengthNm * 10, N, p.orderN);
        lineKnob.setValue(p.wavelengthNm);
        rayMat.color.setHex(nmToHex(p.wavelengthNm));
        if (Number.isFinite(thetaDeg)) {
          telescopeArm.rotation.y = (thetaDeg * Math.PI) / 180;
          diffractedRay.visible = true;
          digitalReadout.setReading(formatDegMin(thetaDeg), `2θ=${(2 * thetaDeg).toFixed(2)}°`);
        } else {
          diffractedRay.visible = false;
          digitalReadout.setReading('Beyond 90°', 'sin θ > 1');
        }
      });

      ctx.setReadingsProvider(() => {
        const N = lpiToLinesPerCmExp05(latestParams.linesPerInch);
        const thetaDeg = computeDiffractionAngleDeg(
          latestParams.wavelengthNm * 10,
          N,
          latestParams.orderN
        );
        return [
          createReading({
            value: Number.isFinite(thetaDeg) ? Number(thetaDeg.toFixed(3)) : 0,
            unit: 'deg',
            uncertainty: 1 / 60,
            source: 'simulated',
            label: `Diffraction Angle θ (${latestParams.wavelengthNm} nm)`
          })
        ];
      });
    }
  });
}
