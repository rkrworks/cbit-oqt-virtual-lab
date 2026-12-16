/**
 * Experiment 06: Numerical Aperture — Interactive 3D Apparatus Scene
 * Models all 5 handbook apparatus items: FOLED transmitter module, step-index PMMA fibre cable,
 * NA sliding measurement jig, concentric scaled screen (BD) with dynamic CanvasTexture cone,
 * and digital multimeter / bulkhead adaptor.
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
  EXP06_DEFAULTS,
  computeAcceptanceAngleDeg,
  computeConeWidthWMm,
  computeTheoreticalNA,
  type NaParams
} from './physics.js';

export interface Exp06SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp06Scene(opts: Exp06SceneOptions): LabSceneHandle<NaParams> {
  return createLabScene<NaParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: NaParams = { ...EXP06_DEFAULTS };

      // Concentric scaled screen CanvasTexture
      const scrCanvas = document.createElement('canvas');
      scrCanvas.width = 256;
      scrCanvas.height = 256;
      const scrCtx = scrCanvas.getContext('2d');
      const scrTex = new THREE.CanvasTexture(scrCanvas);
      ctx.registerDisposable(scrTex);

      const drawCone = (p: NaParams) => {
        if (!scrCtx) return;
        const size = 256;
        const cx = size / 2;
        scrCtx.fillStyle = '#0f172a';
        scrCtx.fillRect(0, 0, size, size);

        const na = computeTheoreticalNA(p.nCore, p.nClad);
        const wMm = Number.isFinite(na) ? computeConeWidthWMm(na, p.distanceLMm) : 0;
        const maxMm = 60;
        const pxR = Math.min(118, (wMm / 2 / maxMm) * 118);

        if (pxR > 2) {
          const grad = scrCtx.createRadialGradient(cx, cx, 2, cx, cx, pxR);
          grad.addColorStop(0, 'rgba(239, 68, 68, 0.95)');
          grad.addColorStop(0.85, 'rgba(239, 68, 68, 0.72)');
          grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          scrCtx.fillStyle = grad;
          scrCtx.beginPath();
          scrCtx.arc(cx, cx, pxR, 0, Math.PI * 2);
          scrCtx.fill();
        }

        // Concentric scale rings every 5 mm radius (10, 20, 30, 40, 50 mm diameter)
        scrCtx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
        scrCtx.lineWidth = 1;
        for (const dMm of [10, 20, 30, 40, 50]) {
          const rPx = (dMm / 2 / maxMm) * 118;
          scrCtx.beginPath();
          scrCtx.arc(cx, cx, rPx, 0, Math.PI * 2);
          scrCtx.stroke();
        }
        scrCtx.beginPath();
        scrCtx.moveTo(cx, 12);
        scrCtx.lineTo(cx, size - 12);
        scrCtx.moveTo(12, cx);
        scrCtx.lineTo(size - 12, cx);
        scrCtx.stroke();
        scrTex.needsUpdate = true;
      };

      // 1. FOLED Transmitter Module (app-1)
      const foGroup = new THREE.Group();
      foGroup.position.set(-1.35, 0, -0.35);
      const boxGeo = new THREE.BoxGeometry(0.92, 0.44, 0.68);
      const box = new THREE.Mesh(boxGeo, palette.darkMetal);
      box.position.y = 0.22;
      const chuckGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.14, 14);
      const chuck = new THREE.Mesh(chuckGeo, palette.brass);
      chuck.rotation.z = Math.PI / 2;
      chuck.position.set(0.5, 0.25, 0);
      const ledKnob = createRotaryKnob({
        min: 5,
        max: 40,
        step: 1,
        initialValue: EXP06_DEFAULTS.distanceLMm,
        palette,
        onChange: (v) => opts.onParameterChange?.('distanceLMm', v)
      });
      ledKnob.group.rotation.x = Math.PI / 2;
      ledKnob.group.position.set(0, 0.22, 0.36);
      foGroup.add(box, chuck, ledKnob.group);
      ctx.registerDisposable(boxGeo, chuckGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: foGroup,
        codePartName: 'foLedTransmitterGroup',
        anchorOffset: [0, 0.72, 0]
      });

      // 2. Step-Index Plastic Optical Fibre (app-2)
      const fibreCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.82, 0.25, -0.35),
        new THREE.Vector3(-0.45, 0.16, 0.18),
        new THREE.Vector3(-0.15, 0.45, 0.22),
        new THREE.Vector3(0.05, 0.65, 0)
      ]);
      const fibreGeo = new THREE.TubeGeometry(fibreCurve, 32, 0.02, 10, false);
      const fibreMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
      const fibreMesh = new THREE.Mesh(fibreGeo, fibreMat);
      ctx.registerDisposable(fibreGeo, fibreMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: fibreMesh,
        codePartName: 'stepIndexOpticalFibreTube',
        anchorOffset: [-0.3, 0.45, 0.22]
      });

      // 3. Numerical Aperture (NA) Measurement Jig (app-3)
      const jigGroup = new THREE.Group();
      jigGroup.position.set(0.55, 0, 0);
      const railGeo = new THREE.BoxGeometry(1.4, 0.09, 0.38);
      const rail = new THREE.Mesh(railGeo, palette.castIron);
      rail.position.y = 0.045;
      const tipPostGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.62, 12);
      const tipPost = new THREE.Mesh(tipPostGeo, palette.brushedSteel);
      tipPost.position.set(-0.5, 0.36, 0);
      const clampGeo = new THREE.BoxGeometry(0.12, 0.1, 0.12);
      const clamp = new THREE.Mesh(clampGeo, palette.brass);
      clamp.position.set(-0.5, 0.65, 0);

      // Luminous acceptance cone mesh
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide
      });
      const coneGeo = new THREE.ConeGeometry(0.28, 1, 24, 1, true);
      const lightCone = new THREE.Mesh(coneGeo, coneMat);
      lightCone.rotation.z = Math.PI / 2;
      lightCone.position.set(-0.2, 0.65, 0);

      jigGroup.add(rail, tipPost, clamp, lightCone);
      ctx.registerDisposable(railGeo, tipPostGeo, clampGeo, coneGeo, coneMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: jigGroup,
        codePartName: 'naMeasurementJigGroup',
        anchorOffset: [-0.4, 0.95, 0]
      });

      // 4. Concentric Scaled Screen (BD) (app-4)
      const scrGroup = new THREE.Group();
      scrGroup.position.set(0.65, 0, 0);
      const sStandGeo = new THREE.BoxGeometry(0.14, 0.56, 0.24);
      const sStand = new THREE.Mesh(sStandGeo, palette.castIron);
      sStand.position.y = 0.3;
      const sPlateGeo = new THREE.BoxGeometry(0.04, 0.66, 0.66);
      const sPlate = new THREE.Mesh(sPlateGeo, palette.plasticDark);
      sPlate.position.y = 0.65;
      const sTargetMat = new THREE.MeshBasicMaterial({ map: scrTex });
      const sTargetGeo = new THREE.PlaneGeometry(0.62, 0.62);
      const sTarget = new THREE.Mesh(sTargetGeo, sTargetMat);
      sTarget.rotation.y = -Math.PI / 2;
      sTarget.position.set(-0.022, 0.65, 0);
      scrGroup.add(sStand, sPlate, sTarget);
      ctx.registerDisposable(sStandGeo, sPlateGeo, sTargetGeo, sTargetMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: scrGroup,
        codePartName: 'concentricScaledScreenGroup',
        anchorOffset: [0, 1.12, 0]
      });

      // 5. Digital Multimeter & Adaptor (app-5)
      const dmmGroup = new THREE.Group();
      const dmm = createDigitalMeter({
        title: 'N.A. & Acceptance Angle',
        initialText: 'NA = 0.4988',
        unit: 'i_max = 29.92°',
        accentColor: '#f87171',
        palette
      });
      dmm.group.position.set(-0.9, 0.3, 0.65);
      const adpGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.18, 14);
      const adaptor = new THREE.Mesh(adpGeo, palette.brass);
      adaptor.rotation.z = Math.PI / 2;
      adaptor.position.set(-0.35, 0.06, 0.65);
      dmmGroup.add(dmm.group, adaptor);
      ctx.registerDisposable(dmm, adpGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(4),
        object: dmmGroup,
        codePartName: 'digitalMultimeterAndAdaptorGroup',
        anchorOffset: [-0.75, 0.72, 0.65]
      });

      drawCone(latestParams);

      ctx.setUpdater((p) => {
        latestParams = p;
        drawCone(p);
        ledKnob.setValue(p.distanceLMm);
        const na = computeTheoreticalNA(p.nCore, p.nClad);
        const iMax = computeAcceptanceAngleDeg(na);
        const wMm = Number.isFinite(na) ? computeConeWidthWMm(na, p.distanceLMm) : 0;

        const lenWorld = 0.25 + (p.distanceLMm / 40) * 0.85;
        scrGroup.position.x = 0.05 + lenWorld;
        const coneRadius = Math.max(0.05, Math.min(0.32, (wMm / 2) * 0.01));
        lightCone.scale.set(coneRadius / 0.28, lenWorld, coneRadius / 0.28);
        lightCone.position.x = -0.5 + lenWorld / 2;

        dmm.setReading(
          Number.isFinite(na) ? `NA = ${na.toFixed(4)}` : 'Invalid n',
          Number.isFinite(iMax)
            ? `i_max=${iMax.toFixed(2)}° W=${wMm.toFixed(1)}mm`
            : 'n_core ≤ n_clad'
        );
      });

      ctx.setReadingsProvider(() => {
        const na = computeTheoreticalNA(latestParams.nCore, latestParams.nClad);
        return [
          createReading({
            value: Number.isFinite(na) ? Number(na.toFixed(4)) : 0,
            unit: 'dimensionless',
            uncertainty: 0.005,
            source: 'simulated',
            label: 'Numerical Aperture (NA)'
          })
        ];
      });
    }
  });
}
