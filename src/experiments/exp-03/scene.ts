/**
 * Experiment 03: Laser Wavelength — Interactive 3D Apparatus Scene
 * Models all 5 handbook apparatus items: semiconductor red laser, diffraction grating,
 * optical bench with uprights & InstancedMesh ticks, viewing screen with dynamic CanvasTexture spots,
 * and meter scale rule.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../../core/data/schemas.js';
import { createReading } from '../../core/readings/reading.js';
import {
  BENCH_CAMERA_PRESETS,
  createDigitalMeter,
  createLabScene,
  createRotaryKnob,
  createScaleRule,
  type LabSceneHandle
} from '../../core/scene3d/index.js';
import { EXP03_DEFAULTS, computeSpotHalfDistanceCm, type LaserParams } from './physics.js';

export interface Exp03SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

function beamColor(wavelengthA: number): string {
  if (wavelengthA < 4950) return '#38bdf8';
  if (wavelengthA < 5700) return '#4ade80';
  if (wavelengthA < 6000) return '#facc15';
  return '#ef4444';
}

export function createExp03Scene(opts: Exp03SceneOptions): LabSceneHandle<LaserParams> {
  return createLabScene<LaserParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: LaserParams = { ...EXP03_DEFAULTS };

      // Dynamic diffraction spots CanvasTexture
      const scrCanvas = document.createElement('canvas');
      scrCanvas.width = 512;
      scrCanvas.height = 256;
      const scrCtx = scrCanvas.getContext('2d');
      const scrTex = new THREE.CanvasTexture(scrCanvas);
      ctx.registerDisposable(scrTex);

      const drawSpots = (p: LaserParams) => {
        if (!scrCtx) return;
        const w = 512;
        const h = 256;
        scrCtx.fillStyle = '#f8fafc';
        scrCtx.fillRect(0, 0, w, h);
        // mm grid
        scrCtx.strokeStyle = 'rgba(34, 197, 94, 0.25)';
        scrCtx.lineWidth = 1;
        for (let gx = 0; gx <= w; gx += 16) {
          scrCtx.beginPath();
          scrCtx.moveTo(gx, 0);
          scrCtx.lineTo(gx, h);
          scrCtx.stroke();
        }
        for (let gy = 0; gy <= h; gy += 16) {
          scrCtx.beginPath();
          scrCtx.moveTo(0, gy);
          scrCtx.lineTo(w, gy);
          scrCtx.stroke();
        }
        const col = beamColor(p.wavelengthA);
        const cy = h / 2;
        const cx = w / 2;
        const pxPerCm = 11;

        for (let ord = -2; ord <= 2; ord++) {
          let xCm = 0;
          if (ord !== 0) {
            const spot = computeSpotHalfDistanceCm(
              Math.abs(ord),
              p.gratingLinesPerCm,
              p.wavelengthA,
              p.screenDistanceYCm
            );
            if (!Number.isFinite(spot.xCm)) continue;
            xCm = Math.sign(ord) * spot.xCm;
          }
          const px = cx + xCm * pxPerCm;
          if (px < 10 || px > w - 10) continue;
          const r = ord === 0 ? 11 : Math.abs(ord) === p.orderN ? 9 : 6;
          scrCtx.fillStyle = col;
          scrCtx.beginPath();
          scrCtx.arc(px, cy, r, 0, Math.PI * 2);
          scrCtx.fill();

          scrCtx.fillStyle = '#0f172a';
          scrCtx.font = '600 13px sans-serif';
          scrCtx.textAlign = 'center';
          scrCtx.fillText(`n=${ord}`, px, cy + 28);
        }
        scrTex.needsUpdate = true;
      };

      // 1. Semiconductor Red Laser Source (app-1)
      const laserGroup = new THREE.Group();
      laserGroup.position.set(-1.65, 0, 0);
      const lStandGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.72, 12);
      const lStand = new THREE.Mesh(lStandGeo, palette.brushedSteel);
      lStand.position.y = 0.42;
      const bodyGeo = new THREE.BoxGeometry(0.55, 0.16, 0.18);
      const body = new THREE.Mesh(bodyGeo, palette.darkMetal);
      body.position.y = 0.82;
      const lensCapGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.08, 16);
      const lensCap = new THREE.Mesh(lensCapGeo, palette.brass);
      lensCap.rotation.z = Math.PI / 2;
      lensCap.position.set(0.3, 0.82, 0);
      const knob = createRotaryKnob({
        min: 4000,
        max: 7000,
        step: 50,
        initialValue: EXP03_DEFAULTS.wavelengthA,
        palette,
        radius: 0.055,
        onChange: (val) => opts.onParameterChange?.('wavelengthA', val)
      });
      knob.group.position.set(0, 0.91, 0);

      // Rays
      const rayMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.85
      });
      const rayGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 10);
      const mainBeam = new THREE.Mesh(rayGeo, rayMat);
      mainBeam.rotation.z = Math.PI / 2;
      mainBeam.position.set(1.65, 0.82, 0);
      const rayPlus = new THREE.Mesh(rayGeo, rayMat);
      const rayMinus = new THREE.Mesh(rayGeo, rayMat);

      laserGroup.add(lStand, body, lensCap, knob.group, mainBeam, rayPlus, rayMinus);
      ctx.registerDisposable(lStandGeo, bodyGeo, lensCapGeo, rayGeo, rayMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: laserGroup,
        codePartName: 'laserSourceAndBeamGroup',
        anchorOffset: [0, 1.15, 0]
      });

      // 2. Plane Transmission Diffraction Grating (app-2)
      const gratingGroup = new THREE.Group();
      gratingGroup.position.set(-0.55, 0, 0);
      const gPostGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.65, 12);
      const gPost = new THREE.Mesh(gPostGeo, palette.brushedSteel);
      gPost.position.y = 0.4;
      const frameGeo = new THREE.BoxGeometry(0.04, 0.34, 0.34);
      const frame = new THREE.Mesh(frameGeo, palette.castIron);
      frame.position.y = 0.82;
      const gSlideGeo = new THREE.BoxGeometry(0.015, 0.24, 0.24);
      const gSlide = new THREE.Mesh(gSlideGeo, palette.glass);
      gSlide.position.y = 0.82;
      gratingGroup.add(gPost, frame, gSlide);
      ctx.registerDisposable(gPostGeo, frameGeo, gSlideGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: gratingGroup,
        codePartName: 'diffractionGratingMountGroup',
        anchorOffset: [0, 1.1, 0]
      });

      // 3. Optical Bench with Uprights (app-3)
      const benchGroup = new THREE.Group();
      const railGeo = new THREE.BoxGeometry(3.8, 0.06, 0.06);
      const railF = new THREE.Mesh(railGeo, palette.brushedSteel);
      railF.position.set(0, 0.08, 0.14);
      const railB = new THREE.Mesh(railGeo, palette.brushedSteel);
      railB.position.set(0, 0.08, -0.14);
      const footGeo = new THREE.BoxGeometry(0.22, 0.07, 0.45);
      const footL = new THREE.Mesh(footGeo, palette.castIron);
      footL.position.set(-1.75, 0.035, 0);
      const footR = new THREE.Mesh(footGeo, palette.castIron);
      footR.position.set(1.75, 0.035, 0);
      const tickGeo = new THREE.BoxGeometry(0.015, 0.01, 0.04);
      const tickInst = new THREE.InstancedMesh(tickGeo, palette.brass, 20);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 20; i++) {
        dummy.position.set(-1.7 + i * 0.18, 0.115, 0.14);
        dummy.updateMatrix();
        tickInst.setMatrixAt(i, dummy.matrix);
      }
      benchGroup.add(railF, railB, footL, footR, tickInst);
      ctx.registerDisposable(railGeo, footGeo, tickGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: benchGroup,
        codePartName: 'opticalBenchRailsGroup',
        anchorOffset: [0, 0.35, 0.25]
      });

      // 4. Viewing Screen with Graph Sheet (app-4)
      const screenGroup = new THREE.Group();
      screenGroup.position.set(1.3, 0, 0);
      const sPostGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.65, 12);
      const sPost = new THREE.Mesh(sPostGeo, palette.castIron);
      sPost.position.y = 0.4;
      const boardGeo = new THREE.BoxGeometry(0.05, 0.68, 1.32);
      const board = new THREE.Mesh(boardGeo, palette.plasticDark);
      board.position.y = 0.82;
      const sheetMat = new THREE.MeshBasicMaterial({ map: scrTex });
      const sheetGeo = new THREE.PlaneGeometry(1.24, 0.62);
      const sheet = new THREE.Mesh(sheetGeo, sheetMat);
      sheet.rotation.y = -Math.PI / 2;
      sheet.position.set(-0.028, 0.82, 0);
      screenGroup.add(sPost, board, sheet);
      ctx.registerDisposable(sPostGeo, boardGeo, sheetGeo, sheetMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: screenGroup,
        codePartName: 'viewingScreenGraphSheetGroup',
        anchorOffset: [0, 1.3, 0]
      });

      // 5. Meter Scale / Steel Ruler (app-5)
      const scaleWrapper = new THREE.Group();
      const rule = createScaleRule({ length: 3.5, tickCount: 36, palette });
      rule.group.position.set(0, 0.03, 0.42);
      const digital = createDigitalMeter({
        title: 'Spot Separation 2x',
        initialText: '7.86 cm',
        unit: 'sin θ = 0.0654',
        accentColor: '#ef4444',
        palette
      });
      digital.group.position.set(0.35, 0.45, 0.82);
      scaleWrapper.add(rule.group, digital.group);
      ctx.registerDisposable(digital);
      ctx.registerPart({
        item: ctx.getPartByIndex(4),
        object: scaleWrapper,
        codePartName: 'meterScaleRuleGroup',
        anchorOffset: [0.35, 0.9, 0.65]
      });

      drawSpots(latestParams);

      ctx.setUpdater((p) => {
        latestParams = p;
        drawSpots(p);
        knob.setValue(p.wavelengthA);
        const scrX = -0.55 + Math.max(0.45, Math.min(2.25, p.screenDistanceYCm * 0.028));
        screenGroup.position.x = scrX;
        const beamLen = scrX - -1.35;
        mainBeam.scale.y = beamLen;
        mainBeam.position.x = 0.3 + beamLen / 2;

        const cHex = new THREE.Color(beamColor(p.wavelengthA));
        rayMat.color.copy(cHex);

        const spot = computeSpotHalfDistanceCm(
          p.orderN,
          p.gratingLinesPerCm,
          p.wavelengthA,
          p.screenDistanceYCm
        );
        const startX = 1.1; // grating x relative to laserGroup (-0.55 - (-1.65))
        const endX = scrX - -1.65;
        const dx = Math.max(0.2, endX - startX);
        if (Number.isFinite(spot.xCm)) {
          const zOff = Math.min(0.58, spot.xCm * 0.08);
          const lenDiag = Math.hypot(dx, zOff);
          const ang = Math.atan2(zOff, dx);
          rayPlus.visible = true;
          rayMinus.visible = true;
          rayPlus.scale.set(1, lenDiag, 1);
          rayMinus.scale.set(1, lenDiag, 1);
          rayPlus.position.set(startX + dx / 2, 0.82, zOff / 2);
          rayMinus.position.set(startX + dx / 2, 0.82, -zOff / 2);
          rayPlus.rotation.set(0, -ang, Math.PI / 2);
          rayMinus.rotation.set(0, ang, Math.PI / 2);
          digital.setReading(`2x=${spot.twoXCm.toFixed(2)} cm`, `sinθ=${spot.sinTheta.toFixed(4)}`);
        } else {
          rayPlus.visible = false;
          rayMinus.visible = false;
          digital.setReading('Order > 90°', 'sin θ > 1');
        }
        rule.setMarkerFraction((p.screenDistanceYCm - 20) / 130);
      });

      ctx.setReadingsProvider(() => {
        const s = computeSpotHalfDistanceCm(
          latestParams.orderN,
          latestParams.gratingLinesPerCm,
          latestParams.wavelengthA,
          latestParams.screenDistanceYCm
        );
        return [
          createReading({
            value: Number.isFinite(s.twoXCm) ? Number(s.twoXCm.toFixed(3)) : 0,
            unit: 'cm',
            uncertainty: 0.1,
            source: 'simulated',
            label: `Spot Separation 2x (n=${latestParams.orderN})`
          })
        ];
      });
    }
  });
}
