/**
 * Experiment 14: Double Slit Diffraction — Interactive 3D Apparatus Scene
 * Models all 4 handbook apparatus items: Diode/He-Ne Laser Source, Double-Slit Slide
 * (finite width a, separation d), Optical Bench & Viewing Screen with live cos^2(gamma)*(sin(beta)/beta)^2
 * pattern, and Meter Scale & Travelling Microscope.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../../core/data/schemas.js';
import { createReading } from '../../core/readings/reading.js';
import {
  BENCH_CAMERA_PRESETS,
  createDigitalMeter,
  createLabScene,
  type LabSceneHandle
} from '../../core/scene3d/index.js';
import {
  EXP14_DEFAULTS,
  computeCentralEnvelopeWidthMm,
  computeDoubleSlitIntensity,
  computeFringeWidthMm,
  computeMissingOrderInfo,
  type DoubleSlitParams
} from './physics.js';

export interface Exp14SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

function laserHex(wavelengthNm: number): string {
  if (wavelengthNm < 560) return '#22c55e';
  if (wavelengthNm < 605) return '#f59e0b';
  return '#ef4444';
}

export function createExp14Scene(opts: Exp14SceneOptions): LabSceneHandle<DoubleSlitParams> {
  return createLabScene<DoubleSlitParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: DoubleSlitParams = { ...EXP14_DEFAULTS };

      // Dynamic CanvasTexture displaying combined interference + diffraction fringes
      const scrCanvas = document.createElement('canvas');
      scrCanvas.width = 512;
      scrCanvas.height = 192;
      const scrCtx = scrCanvas.getContext('2d');
      const scrTex = new THREE.CanvasTexture(scrCanvas);
      ctx.registerDisposable(scrTex);

      const drawFringes = (p: DoubleSlitParams) => {
        if (!scrCtx) return;
        const w = 512;
        const h = 192;
        scrCtx.fillStyle = '#070b14';
        scrCtx.fillRect(0, 0, w, h);

        const spanMm = 26;
        const col = laserHex(p.wavelengthNm);
        const rHex = Number.parseInt(col.slice(1, 3), 16);
        const gHex = Number.parseInt(col.slice(3, 5), 16);
        const bHex = Number.parseInt(col.slice(5, 7), 16);

        for (let px = 0; px < w; px++) {
          const yMm = ((px - w / 2) / (w / 2)) * (spanMm / 2);
          const rel = computeDoubleSlitIntensity(yMm, p);
          const lum = Math.pow(rel, 0.55);
          scrCtx.fillStyle = `rgba(${rHex}, ${gHex}, ${bHex}, ${(0.04 + lum * 0.96).toFixed(3)})`;
          scrCtx.fillRect(px, 24, 1, 96);
        }

        const beta = computeFringeWidthMm(p.wavelengthNm, p.screenDistanceMm, p.slitSeparationMm);
        const wc = computeCentralEnvelopeWidthMm(p.wavelengthNm, p.screenDistanceMm, p.slitWidthMm);
        const missing = computeMissingOrderInfo(p.slitSeparationMm, p.slitWidthMm);
        scrCtx.fillStyle = '#e2e8f0';
        scrCtx.font = '13px monospace';
        scrCtx.textAlign = 'center';
        scrCtx.fillText(
          `β=${beta.toFixed(3)}mm | Wc=${wc.toFixed(2)}mm | d/a=${missing.ratio.toFixed(2)} | Missing m=±${missing.firstMissingOrder ?? '—'}`,
          w / 2,
          156
        );
        scrTex.needsUpdate = true;
      };

      // 1. Monochromatic Laser Source (app-1)
      const laserGroup = new THREE.Group();
      laserGroup.position.set(-1.38, 0, 0);
      const lStandGeo = new THREE.BoxGeometry(0.28, 0.36, 0.24);
      const lStand = new THREE.Mesh(lStandGeo, palette.castIron);
      lStand.position.y = 0.18;
      const lBodyGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.56, 18);
      const lBody = new THREE.Mesh(lBodyGeo, palette.plasticDark);
      lBody.rotation.z = Math.PI / 2;
      lBody.position.y = 0.48;
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.72
      });
      const beamGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.9, 10);
      const beamCyl = new THREE.Mesh(beamGeo, beamMat);
      beamCyl.rotation.z = Math.PI / 2;
      beamCyl.position.set(0.68, 0.48, 0);
      laserGroup.add(lStand, lBody, beamCyl);
      ctx.registerDisposable(lStandGeo, lBodyGeo, beamGeo, beamMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: laserGroup,
        codePartName: 'diodeLaserSourceGroup',
        anchorOffset: [0, 0.82, 0]
      });

      // 2. Double-Slit Slide (Finite Slit Width a, Separation d) (app-2)
      const slideGroup = new THREE.Group();
      slideGroup.position.set(-0.48, 0.48, 0);
      const frameGeo = new THREE.BoxGeometry(0.04, 0.48, 0.52);
      const slitFrame = new THREE.Mesh(frameGeo, palette.castIron);
      slitFrame.position.y = 0;
      const postGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.3, 12);
      const slitPost = new THREE.Mesh(postGeo, palette.brushedSteel);
      slitPost.position.y = -0.32;
      const barGeo = new THREE.BoxGeometry(0.05, 0.3, 0.06);
      const slitBarL = new THREE.Mesh(barGeo, palette.brass);
      slitBarL.position.z = -0.09;
      const slitBarC = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.03), palette.brass);
      const slitBarR = new THREE.Mesh(barGeo, palette.brass);
      slitBarR.position.z = 0.09;
      slideGroup.add(slitFrame, slitPost, slitBarL, slitBarC, slitBarR);
      ctx.registerDisposable(frameGeo, postGeo, barGeo, slitBarC.geometry);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: slideGroup,
        codePartName: 'doubleSlitSlideGroup',
        anchorOffset: [0, 0.45, 0]
      });

      // 3. Optical Bench & Viewing Screen (app-3)
      const benchGroup = new THREE.Group();
      const railGeo = new THREE.BoxGeometry(3.0, 0.08, 0.24);
      const benchRail = new THREE.Mesh(railGeo, palette.brushedSteel);
      benchRail.position.set(0, 0.04, 0);
      const screenMount = new THREE.Group();
      screenMount.position.set(0.95, 0, 0);
      const sStandGeo = new THREE.BoxGeometry(0.14, 0.32, 0.34);
      const sStand = new THREE.Mesh(sStandGeo, palette.castIron);
      sStand.position.y = 0.16;
      const sBackGeo = new THREE.BoxGeometry(0.05, 0.6, 1.38);
      const sBack = new THREE.Mesh(sBackGeo, palette.plasticDark);
      sBack.position.y = 0.56;
      const scrMat = new THREE.MeshBasicMaterial({ map: scrTex });
      const scrGeo = new THREE.PlaneGeometry(1.32, 0.52);
      const scrPlane = new THREE.Mesh(scrGeo, scrMat);
      scrPlane.rotation.y = -Math.PI / 2;
      scrPlane.position.set(-0.028, 0.56, 0);
      screenMount.add(sStand, sBack, scrPlane);
      benchGroup.add(benchRail, screenMount);
      ctx.registerDisposable(railGeo, sStandGeo, sBackGeo, scrGeo, scrMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: benchGroup,
        codePartName: 'opticalBenchAndScreenGroup',
        anchorOffset: [0.95, 1.05, 0]
      });

      // 4. Meter Scale & Travelling Microscope / Fine Scale (app-4)
      const scaleGroup = new THREE.Group();
      scaleGroup.position.set(0, 0.02, 0.52);
      const rulerGeo = new THREE.BoxGeometry(2.8, 0.025, 0.12);
      const meterRuler = new THREE.Mesh(rulerGeo, palette.wood);
      const tickGeo = new THREE.BoxGeometry(0.008, 0.015, 0.06);
      const ticks = new THREE.InstancedMesh(tickGeo, palette.plasticDark, 29);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 29; i++) {
        dummy.position.set(-1.35 + i * 0.096, 0.015, -0.02);
        dummy.updateMatrix();
        ticks.setMatrixAt(i, dummy.matrix);
      }
      ticks.instanceMatrix.needsUpdate = true;

      const scopeMeter = createDigitalMeter({
        title: 'Fringe & Envelope',
        initialText: 'β = 1.625 mm',
        unit: 'Wc = 13.00 mm',
        accentColor: '#f87171',
        palette
      });
      scopeMeter.group.position.set(0.35, 0, 0.25);
      scaleGroup.add(meterRuler, ticks, scopeMeter.group);
      ctx.registerDisposable(rulerGeo, tickGeo, scopeMeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: scaleGroup,
        codePartName: 'fineScaleAndMicroscopeGroup',
        anchorOffset: [0.35, 0.72, 0.25]
      });

      drawFringes(latestParams);

      ctx.setUpdater((p) => {
        latestParams = p;
        drawFringes(p);
        beamMat.color.set(laserHex(p.wavelengthNm));

        const sepScale = Math.max(0.4, p.slitSeparationMm / 0.4);
        slitBarC.scale.z = sepScale;
        slitBarL.position.z = -0.06 - sepScale * 0.03;
        slitBarR.position.z = 0.06 + sepScale * 0.03;

        const scrX = 0.25 + ((p.screenDistanceMm - 500) / 1000) * 1.05;
        screenMount.position.x = scrX;

        const beta = computeFringeWidthMm(p.wavelengthNm, p.screenDistanceMm, p.slitSeparationMm);
        const wc = computeCentralEnvelopeWidthMm(p.wavelengthNm, p.screenDistanceMm, p.slitWidthMm);
        const missing = computeMissingOrderInfo(p.slitSeparationMm, p.slitWidthMm);
        scopeMeter.setReading(
          `β = ${beta.toFixed(3)} mm`,
          `Wc=${wc.toFixed(1)}mm | m=${missing.firstMissingOrder ?? 'none'}`
        );
      });

      ctx.setReadingsProvider(() => {
        const beta = computeFringeWidthMm(
          latestParams.wavelengthNm,
          latestParams.screenDistanceMm,
          latestParams.slitSeparationMm
        );
        const wc = computeCentralEnvelopeWidthMm(
          latestParams.wavelengthNm,
          latestParams.screenDistanceMm,
          latestParams.slitWidthMm
        );
        return [
          createReading({
            value: Number(beta.toFixed(3)),
            unit: 'mm',
            uncertainty: 0.01,
            source: 'simulated',
            label: 'Theoretical Fringe Width β_f'
          }),
          createReading({
            value: Number(wc.toFixed(2)),
            unit: 'mm',
            uncertainty: 0.05,
            source: 'simulated',
            label: 'Central Diffraction Width W_c'
          })
        ];
      });
    }
  });
}
