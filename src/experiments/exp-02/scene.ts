/**
 * Experiment 02: Newton's Rings — Interactive 3D Apparatus Scene
 * Models all 5 handbook apparatus items with live concentric fringe canvas texture,
 * travelling microscope micrometer screw + backlash indicator, sodium lamp,
 * collimating lens, and spherometer / reading loupe.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../../core/data/schemas.js';
import { createReading } from '../../core/readings/reading.js';
import {
  BENCH_CAMERA_PRESETS,
  createDigitalMeter,
  createLabScene,
  createMicrometerScrew,
  type LabSceneHandle
} from '../../core/scene3d/index.js';
import { EXP02_DEFAULTS, computeDarkRingDiameterCm, type NewtonParams } from './physics.js';

export interface Exp02SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

function wavelengthToCss(wavelengthA: number): string {
  if (wavelengthA < 4900) return '#60a5fa';
  if (wavelengthA < 5650) return '#4ade80';
  if (wavelengthA < 6050) return '#facc15';
  return '#f87171';
}

export function createExp02Scene(opts: Exp02SceneOptions): LabSceneHandle<NewtonParams> {
  return createLabScene<NewtonParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: NewtonParams = { ...EXP02_DEFAULTS };

      // Dynamic fringe CanvasTexture inside the Newton's rings lens assembly
      const ringCanvas = document.createElement('canvas');
      ringCanvas.width = 256;
      ringCanvas.height = 256;
      const ringCtx = ringCanvas.getContext('2d');
      const ringTex = new THREE.CanvasTexture(ringCanvas);
      ctx.registerDisposable(ringTex);

      const drawRings = (p: NewtonParams) => {
        if (!ringCtx) return;
        const size = 256;
        const cx = size / 2;
        ringCtx.fillStyle = '#0c1012';
        ringCtx.fillRect(0, 0, size, size);

        const hue = wavelengthToCss(p.wavelengthA);
        const lambdaCm = p.wavelengthA * 1e-8;
        const maxRcm = 0.85;
        const maxN = 18;
        for (let n = maxN; n >= 1; n--) {
          const rDark = Math.sqrt(n * lambdaCm * p.radiusOfCurvatureCm);
          const pxDark = (rDark / maxRcm) * (size * 0.46);
          const rBright = Math.sqrt((n - 0.5) * lambdaCm * p.radiusOfCurvatureCm);
          const pxBright = (rBright / maxRcm) * (size * 0.46);

          if (pxBright > 2 && pxBright < cx) {
            ringCtx.beginPath();
            ringCtx.arc(cx, cx, pxBright, 0, Math.PI * 2);
            ringCtx.strokeStyle = hue;
            ringCtx.lineWidth = Math.max(1.5, 4.5 - n * 0.14);
            ringCtx.stroke();
          }
          if (pxDark > 1 && pxDark < cx) {
            ringCtx.beginPath();
            ringCtx.arc(cx, cx, pxDark, 0, Math.PI * 2);
            ringCtx.strokeStyle = '#0c1012';
            ringCtx.lineWidth = 1.6;
            ringCtx.stroke();
          }
        }
        // Highlight selected ring crosshair
        const selD = computeDarkRingDiameterCm(p.ringOrder, p.radiusOfCurvatureCm, p.wavelengthA);
        const selRpx = (selD / 2 / maxRcm) * (size * 0.46);
        const cursorX = cx + (p.microscopeOffsetCm / maxRcm) * (size * 0.46);
        ringCtx.strokeStyle = 'rgba(255,255,255,0.45)';
        ringCtx.lineWidth = 1;
        ringCtx.beginPath();
        ringCtx.moveTo(cx, 8);
        ringCtx.lineTo(cx, size - 8);
        ringCtx.moveTo(8, cx);
        ringCtx.lineTo(size - 8, cx);
        ringCtx.stroke();

        ringCtx.strokeStyle = '#38bdf8';
        ringCtx.lineWidth = 1.8;
        ringCtx.beginPath();
        ringCtx.moveTo(cursorX, 16);
        ringCtx.lineTo(cursorX, size - 16);
        ringCtx.stroke();

        if (selRpx > 2 && selRpx < cx) {
          ringCtx.beginPath();
          ringCtx.arc(cx, cx, selRpx, 0, Math.PI * 2);
          ringCtx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
          ringCtx.lineWidth = 1.5;
          ringCtx.stroke();
        }
        ringTex.needsUpdate = true;
      };

      // 1. Newton's Rings Optical Arrangement (app-1)
      const boxGroup = new THREE.Group();
      const woodMat = palette.wood;
      const baseGeo = new THREE.BoxGeometry(0.95, 0.42, 0.85);
      const baseBox = new THREE.Mesh(baseGeo, woodMat);
      baseBox.position.y = 0.21;
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.85), woodMat);
      sideL.position.set(-0.445, 0.7, 0);
      const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.85), woodMat);
      sideR.position.set(0.445, 0.7, 0);

      const glassMat = palette.glass;
      const plateGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.03, 28);
      const flatPlate = new THREE.Mesh(plateGeo, glassMat);
      flatPlate.position.set(0, 0.435, 0);

      const ringDiscMat = new THREE.MeshBasicMaterial({ map: ringTex });
      const ringDiscGeo = new THREE.CircleGeometry(0.27, 32);
      const ringOverlay = new THREE.Mesh(ringDiscGeo, ringDiscMat);
      ringOverlay.rotation.x = -Math.PI / 2;
      ringOverlay.position.set(0, 0.453, 0);

      const lensGeo = new THREE.SphereGeometry(0.28, 24, 14, 0, Math.PI * 2, 0, Math.PI / 4);
      const planoLens = new THREE.Mesh(lensGeo, glassMat);
      planoLens.rotation.x = Math.PI;
      planoLens.position.set(0, 0.73, 0);

      const reflGeo = new THREE.BoxGeometry(0.55, 0.02, 0.52);
      const plate45 = new THREE.Mesh(reflGeo, glassMat);
      plate45.position.set(0, 0.76, 0);
      plate45.rotation.z = -Math.PI / 4;

      boxGroup.add(baseBox, sideL, sideR, flatPlate, ringOverlay, planoLens, plate45);
      ctx.registerDisposable(
        baseGeo,
        sideL.geometry,
        plateGeo,
        ringDiscGeo,
        ringDiscMat,
        lensGeo,
        reflGeo
      );
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: boxGroup,
        codePartName: 'newtonBoxArrangementGroup',
        anchorOffset: [0, 1.05, 0]
      });

      // 2. Travelling Microscope (app-2)
      const scopeGroup = new THREE.Group();
      scopeGroup.position.set(0, 0, -0.55);
      const castBaseGeo = new THREE.BoxGeometry(1.15, 0.1, 0.65);
      const castBase = new THREE.Mesh(castBaseGeo, palette.castIron);
      castBase.position.y = 0.05;
      const railGeo = new THREE.BoxGeometry(1.0, 0.14, 0.2);
      const rail = new THREE.Mesh(railGeo, palette.brushedSteel);
      rail.position.y = 0.17;
      const carriage = new THREE.Group();
      carriage.position.set(0, 0.24, 0);
      const colGeo = new THREE.CylinderGeometry(0.055, 0.06, 1.28, 16);
      const col = new THREE.Mesh(colGeo, palette.brushedSteel);
      col.position.y = 0.64;
      const armGeo = new THREE.BoxGeometry(0.14, 0.09, 0.62);
      const arm = new THREE.Mesh(armGeo, palette.castIron);
      arm.position.set(0, 1.24, 0.27);
      const tubeGeo = new THREE.CylinderGeometry(0.055, 0.045, 0.42, 16);
      const tube = new THREE.Mesh(tubeGeo, palette.brass);
      tube.position.set(0, 1.08, 0.54);
      const eyeGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.1, 14);
      const eye = new THREE.Mesh(eyeGeo, palette.darkMetal);
      eye.position.set(0, 1.32, 0.54);
      carriage.add(col, arm, tube, eye);

      const screw = createMicrometerScrew({
        minMm: -8,
        maxMm: 8,
        stepMm: 0.05,
        initialMm: 0,
        palette,
        onChange: (mm) => {
          opts.onParameterChange?.('microscopeOffsetCm', Number((mm / 10).toFixed(3)));
        }
      });
      screw.group.position.set(0.62, 0.17, 0);

      const meter = createDigitalMeter({
        title: 'Travelling Microscope d_n',
        initialText: '0.4858 cm',
        unit: 'LC = 0.001 cm',
        accentColor: '#facc15',
        palette
      });
      meter.group.position.set(-0.95, 0.52, 0);
      meter.group.rotation.y = 0.35;

      scopeGroup.add(castBase, rail, carriage, screw.group, meter.group);
      ctx.registerDisposable(castBaseGeo, railGeo, colGeo, armGeo, tubeGeo, eyeGeo, meter);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: scopeGroup,
        codePartName: 'travellingMicroscopeGroup',
        anchorOffset: [0, 1.45, 0.55]
      });

      // 3. Sodium Vapour Lamp (app-3)
      const lampGroup = new THREE.Group();
      lampGroup.position.set(1.85, 0, 0);
      const standGeo = new THREE.BoxGeometry(0.45, 0.08, 0.45);
      const stand = new THREE.Mesh(standGeo, palette.castIron);
      stand.position.y = 0.04;
      const hoodGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.72, 18);
      const hood = new THREE.Mesh(hoodGeo, palette.darkMetal);
      hood.position.y = 0.65;
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 1.4
      });
      const glowGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16);
      const glowWin = new THREE.Mesh(glowGeo, glowMat);
      glowWin.rotation.z = Math.PI / 2;
      glowWin.position.set(-0.18, 0.76, 0);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.25
      });
      const beamGeo = new THREE.CylinderGeometry(0.09, 0.11, 1.5, 14, 1, true);
      const lightBeam = new THREE.Mesh(beamGeo, beamMat);
      lightBeam.rotation.z = Math.PI / 2;
      lightBeam.position.set(-1.02, 0.76, 0);

      lampGroup.add(stand, hood, glowWin, lightBeam);
      ctx.registerDisposable(standGeo, hoodGeo, glowGeo, glowMat, beamGeo, beamMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: lampGroup,
        codePartName: 'sodiumLampHousingGroup',
        anchorOffset: [0, 1.15, 0]
      });

      // 4. Short-Focus Convex Lens (app-4)
      const colLensGroup = new THREE.Group();
      colLensGroup.position.set(0.92, 0, 0);
      const lBaseGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.05, 16);
      const lBase = new THREE.Mesh(lBaseGeo, palette.castIron);
      lBase.position.y = 0.025;
      const lPostGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.65, 12);
      const lPost = new THREE.Mesh(lPostGeo, palette.brushedSteel);
      lPost.position.y = 0.35;
      const rimGeo = new THREE.TorusGeometry(0.16, 0.02, 12, 24);
      const rim = new THREE.Mesh(rimGeo, palette.brass);
      rim.rotation.y = Math.PI / 2;
      rim.position.y = 0.76;
      const glassDiscGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20);
      const glassDisc = new THREE.Mesh(glassDiscGeo, palette.glass);
      glassDisc.rotation.z = Math.PI / 2;
      glassDisc.position.y = 0.76;

      colLensGroup.add(lBase, lPost, rim, glassDisc);
      ctx.registerDisposable(lBaseGeo, lPostGeo, rimGeo, glassDiscGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: colLensGroup,
        codePartName: 'shortFocusCollimatorLensGroup',
        anchorOffset: [0, 1.0, 0]
      });

      // 5. Reading Lens & Spherometer (app-5)
      const toolGroup = new THREE.Group();
      toolGroup.position.set(-1.35, 0, 0.72);
      const sphRingGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.03, 18);
      const sphRing = new THREE.Mesh(sphRingGeo, palette.brass);
      sphRing.position.y = 0.12;
      const sphScrewGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.24, 10);
      const sphScrew = new THREE.Mesh(sphScrewGeo, palette.brushedSteel);
      sphScrew.position.y = 0.18;
      const legGeo = new THREE.CylinderGeometry(0.01, 0.005, 0.11, 8);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const leg = new THREE.Mesh(legGeo, palette.brushedSteel);
        leg.position.set(Math.cos(a) * 0.11, 0.055, Math.sin(a) * 0.11);
        toolGroup.add(leg);
      }
      const loupeGroup = new THREE.Group();
      loupeGroup.position.set(0.32, 0.03, 0.08);
      const handleGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.18, 10);
      const handle = new THREE.Mesh(handleGeo, palette.darkMetal);
      handle.rotation.z = Math.PI / 2;
      const lRimGeo = new THREE.TorusGeometry(0.08, 0.012, 10, 20);
      const lRim = new THREE.Mesh(lRimGeo, palette.brass);
      lRim.rotation.x = Math.PI / 2;
      lRim.position.x = -0.15;
      loupeGroup.add(handle, lRim);
      toolGroup.add(sphRing, sphScrew, loupeGroup);
      ctx.registerDisposable(sphRingGeo, sphScrewGeo, legGeo, handleGeo, lRimGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(4),
        object: toolGroup,
        codePartName: 'readingLensAndSpherometerGroup',
        anchorOffset: [0.1, 0.35, 0]
      });

      drawRings(latestParams);

      ctx.setUpdater((p) => {
        latestParams = p;
        drawRings(p);
        carriage.position.x = p.microscopeOffsetCm * 0.35;
        screw.setDisplacementMm(p.microscopeOffsetCm * 10);
        const colHex = new THREE.Color(wavelengthToCss(p.wavelengthA));
        glowMat.color.copy(colHex);
        glowMat.emissive.copy(colHex);
        beamMat.color.copy(colHex);
        const dN = computeDarkRingDiameterCm(p.ringOrder, p.radiusOfCurvatureCm, p.wavelengthA);
        meter.setReading(`d_${p.ringOrder}=${dN.toFixed(4)}cm`, `R=${p.radiusOfCurvatureCm}cm`);
      });

      ctx.setReadingsProvider(() => {
        const dN = computeDarkRingDiameterCm(
          latestParams.ringOrder,
          latestParams.radiusOfCurvatureCm,
          latestParams.wavelengthA
        );
        return [
          createReading({
            value: Number(dN.toFixed(4)),
            unit: 'cm',
            uncertainty: 0.001,
            source: 'simulated',
            label: `Dark Ring Diameter d_${latestParams.ringOrder}`
          })
        ];
      });
    }
  });
}
