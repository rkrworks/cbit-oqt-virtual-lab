/**
 * Experiment 13: Single Slit Diffraction — Interactive 3D Apparatus Scene
 * Models all 4 handbook apparatus items: Sodium Vapour Lamp (5893 A), Adjustable Single Slit
 * on prism table, Spectrometer with 72 instanced ticks, rotatable telescope & digital angle
 * readout, plus Spirit Level, Magnifying Lens & Micrometer.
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
  EXP13_DEFAULTS,
  computeSingleSlitIntensity,
  computeSingleSlitMinimumDeg,
  formatDegMinExp13,
  type SingleSlitParams
} from './physics.js';

export interface Exp13SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp13Scene(opts: Exp13SceneOptions): LabSceneHandle<SingleSlitParams> {
  return createLabScene<SingleSlitParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: SingleSlitParams = { ...EXP13_DEFAULTS };

      // Dynamic CanvasTexture showing Fraunhofer single-slit diffraction pattern I(theta)
      const diffCanvas = document.createElement('canvas');
      diffCanvas.width = 512;
      diffCanvas.height = 160;
      const diffCtx = diffCanvas.getContext('2d');
      const diffTex = new THREE.CanvasTexture(diffCanvas);
      ctx.registerDisposable(diffTex);

      const drawDiffraction = (p: SingleSlitParams) => {
        if (!diffCtx) return;
        const w = 512;
        const h = 160;
        diffCtx.fillStyle = '#090d16';
        diffCtx.fillRect(0, 0, w, h);

        const maxDeg = 1.25;
        for (let px = 0; px < w; px++) {
          const thetaDeg = ((px - w / 2) / (w / 2)) * maxDeg;
          const rel = computeSingleSlitIntensity(thetaDeg, p.slitWidthMm, p.wavelengthA);
          const bright = Math.pow(Math.min(1, rel * 3.5), 0.55);
          diffCtx.fillStyle = `rgba(250, 204, 21, ${(0.06 + bright * 0.94).toFixed(3)})`;
          diffCtx.fillRect(px, 28, 1, 76);
        }

        // Crosswire marker at selected n-th dark minimum
        const minDeg = computeSingleSlitMinimumDeg(
          p.slitWidthMm,
          p.wavelengthA,
          p.diffractionOrderN
        );
        if (Number.isFinite(minDeg)) {
          const crossX = w / 2 + (minDeg / maxDeg) * (w / 2);
          diffCtx.strokeStyle = '#38bdf8';
          diffCtx.lineWidth = 2;
          diffCtx.beginPath();
          diffCtx.moveTo(crossX, 18);
          diffCtx.lineTo(crossX, 114);
          diffCtx.stroke();
        }

        diffCtx.fillStyle = '#e2e8f0';
        diffCtx.font = '13px monospace';
        diffCtx.textAlign = 'center';
        diffCtx.fillText(
          `Single-Slit e=${p.slitWidthMm.toFixed(3)}mm | λ=${p.wavelengthA}Å | Dark Order n=${Math.round(p.diffractionOrderN)}`,
          w / 2,
          140
        );
        diffTex.needsUpdate = true;
      };

      // 1. Monochromatic Light Source (Sodium Vapour Lamp) (app-1)
      const lampGroup = new THREE.Group();
      lampGroup.position.set(-1.32, 0, 0);
      const lBaseGeo = new THREE.BoxGeometry(0.38, 0.1, 0.34);
      const lBase = new THREE.Mesh(lBaseGeo, palette.castIron);
      lBase.position.y = 0.05;
      const lHouseGeo = new THREE.CylinderGeometry(0.15, 0.16, 0.85, 20);
      const lHouse = new THREE.Mesh(lHouseGeo, palette.plasticDark);
      lHouse.rotation.z = Math.PI / 2;
      lHouse.position.y = 0.72;
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xeab308,
        emissiveIntensity: 1.5
      });
      const glowGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16);
      const sodiumGlow = new THREE.Mesh(glowGeo, glowMat);
      sodiumGlow.rotation.z = Math.PI / 2;
      sodiumGlow.position.set(0.42, 0.72, 0);
      lampGroup.add(lBase, lHouse, sodiumGlow);
      ctx.registerDisposable(lBaseGeo, lHouseGeo, glowGeo, glowMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: lampGroup,
        codePartName: 'sodiumVapourLampGroup',
        anchorOffset: [0, 1.05, 0]
      });

      // 2. Adjustable Single Slit (app-2)
      const slitGroup = new THREE.Group();
      slitGroup.position.set(0, 0.72, 0);
      const holderGeo = new THREE.BoxGeometry(0.04, 0.32, 0.38);
      const holderL = new THREE.Mesh(holderGeo, palette.castIron);
      holderL.position.z = -0.22;
      const holderR = new THREE.Mesh(holderGeo, palette.castIron);
      holderR.position.z = 0.22;
      const bladeGeo = new THREE.BoxGeometry(0.025, 0.26, 0.15);
      const bladeL = new THREE.Mesh(bladeGeo, palette.brushedSteel);
      bladeL.position.z = -0.11;
      const bladeR = new THREE.Mesh(bladeGeo, palette.brushedSteel);
      bladeR.position.z = 0.11;
      const slitScrew = createRotaryKnob({
        radius: 0.055,
        min: 0.08,
        max: 0.3,
        step: 0.005,
        initialValue: EXP13_DEFAULTS.slitWidthMm,
        palette,
        onChange: (val) => opts.onParameterChange?.('slitWidthMm', val)
      });
      slitScrew.group.position.set(0, 0.2, 0.22);
      slitScrew.group.rotation.x = Math.PI / 2;
      slitGroup.add(holderL, holderR, bladeL, bladeR, slitScrew.group);
      ctx.registerDisposable(holderGeo, bladeGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: slitGroup,
        codePartName: 'adjustableSingleSlitGroup',
        anchorOffset: [0, 0.48, 0]
      });

      // 3. Spectrometer (LC = 1') (app-3)
      const specGroup = new THREE.Group();
      const sBaseGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.14, 28);
      const sBase = new THREE.Mesh(sBaseGeo, palette.castIron);
      sBase.position.y = 0.07;
      const colPillarGeo = new THREE.CylinderGeometry(0.15, 0.18, 0.56, 20);
      const colPillar = new THREE.Mesh(colPillarGeo, palette.darkMetal);
      colPillar.position.y = 0.42;
      const circlePlateGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.04, 36);
      const circlePlate = new THREE.Mesh(circlePlateGeo, palette.brushedSteel);
      circlePlate.position.y = 0.6;
      const tickGeo = new THREE.BoxGeometry(0.01, 0.015, 0.05);
      const scaleTicks = new THREE.InstancedMesh(tickGeo, palette.darkMetal, 72);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 72; i++) {
        const ang = (i * Math.PI * 2) / 72;
        dummy.position.set(Math.cos(ang) * 0.48, 0.625, Math.sin(ang) * 0.48);
        dummy.rotation.y = -ang;
        dummy.updateMatrix();
        scaleTicks.setMatrixAt(i, dummy.matrix);
      }
      scaleTicks.instanceMatrix.needsUpdate = true;

      // Collimator
      const colTubeGeo = new THREE.CylinderGeometry(0.065, 0.08, 0.78, 16);
      const colTube = new THREE.Mesh(colTubeGeo, palette.darkMetal);
      colTube.rotation.z = Math.PI / 2;
      colTube.position.set(-0.56, 0.72, 0);

      // Rotatable Telescope Arm
      const telArm = new THREE.Group();
      telArm.position.y = 0.72;
      const telTubeGeo = new THREE.CylinderGeometry(0.07, 0.055, 0.88, 16);
      const telTube = new THREE.Mesh(telTubeGeo, palette.brass);
      telTube.rotation.z = Math.PI / 2;
      telTube.position.set(0.62, 0, 0);
      telArm.add(telTube);

      // Projected fringe viewer plaque beside spectrometer
      const diffMat = new THREE.MeshBasicMaterial({ map: diffTex });
      const diffPlaneGeo = new THREE.PlaneGeometry(1.45, 0.46);
      const diffPlane = new THREE.Mesh(diffPlaneGeo, diffMat);
      diffPlane.position.set(0.85, 0.25, -0.78);

      const degMeter = createDigitalMeter({
        title: "Spectrometer θ_n (LC 1')",
        initialText: "θ1 = 0° 14'",
        unit: 'e = 0.0150 cm',
        accentColor: '#facc15',
        palette
      });
      degMeter.group.position.set(0.95, 0, 0.75);

      specGroup.add(
        sBase,
        colPillar,
        circlePlate,
        scaleTicks,
        colTube,
        telArm,
        diffPlane,
        degMeter.group
      );
      ctx.registerDisposable(
        sBaseGeo,
        colPillarGeo,
        circlePlateGeo,
        tickGeo,
        colTubeGeo,
        telTubeGeo,
        diffPlaneGeo,
        diffMat,
        degMeter
      );
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: specGroup,
        codePartName: 'spectrometerGroup',
        anchorOffset: [0, 1.18, 0]
      });

      // 4. Spirit Level, Magnifying Lens & Micrometer (app-4)
      const accGroup = new THREE.Group();
      accGroup.position.set(-0.82, 0, 0.72);
      const spiritGeo = new THREE.BoxGeometry(0.28, 0.05, 0.08);
      const spiritTube = new THREE.Mesh(spiritGeo, palette.brass);
      spiritTube.position.set(-0.2, 0.03, 0);
      const loupeFrameGeo = new THREE.TorusGeometry(0.08, 0.014, 10, 20);
      const loupeFrame = new THREE.Mesh(loupeFrameGeo, palette.brass);
      loupeFrame.rotation.x = Math.PI / 2;
      loupeFrame.position.set(0.1, 0.06, 0);
      const loupeGlassGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.012, 18);
      const loupeGlass = new THREE.Mesh(loupeGlassGeo, palette.glass);
      loupeGlass.position.set(0.1, 0.06, 0);
      const microGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.24, 14);
      const microBody = new THREE.Mesh(microGeo, palette.brushedSteel);
      microBody.rotation.z = Math.PI / 2;
      microBody.position.set(0.32, 0.04, 0.14);
      accGroup.add(spiritTube, loupeFrame, loupeGlass, microBody);
      ctx.registerDisposable(spiritGeo, loupeFrameGeo, loupeGlassGeo, microGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: accGroup,
        codePartName: 'levellingAndMicrometerGroup',
        anchorOffset: [0.05, 0.35, 0]
      });

      drawDiffraction(latestParams);

      ctx.setUpdater((p) => {
        latestParams = p;
        drawDiffraction(p);

        const gapHalf = Math.min(0.06, p.slitWidthMm * 0.12);
        bladeL.position.z = -(0.075 + gapHalf);
        bladeR.position.z = 0.075 + gapHalf;
        slitScrew.setValue(p.slitWidthMm);

        const thetaDeg = computeSingleSlitMinimumDeg(
          p.slitWidthMm,
          p.wavelengthA,
          p.diffractionOrderN
        );
        // Magnify subtle telescope swing so angular displacement is clearly visible on bench
        const swingRad = Number.isFinite(thetaDeg)
          ? Math.min(0.45, ((thetaDeg * Math.PI) / 180) * 14)
          : 0;
        telArm.rotation.y = swingRad;

        degMeter.setReading(
          Number.isFinite(thetaDeg)
            ? `θ${Math.round(p.diffractionOrderN)} = ${formatDegMinExp13(thetaDeg)}`
            : 'Invalid',
          `e=${(p.slitWidthMm / 10).toFixed(4)}cm | λ=${p.wavelengthA}Å`
        );
      });

      ctx.setReadingsProvider(() => {
        const thetaDeg = computeSingleSlitMinimumDeg(
          latestParams.slitWidthMm,
          latestParams.wavelengthA,
          latestParams.diffractionOrderN
        );
        return [
          createReading({
            value: Number.isFinite(thetaDeg) ? Number(thetaDeg.toFixed(4)) : 0,
            unit: 'deg',
            uncertainty: 1 / 60,
            source: 'simulated',
            label: `Diffraction Minimum θ_${Math.round(latestParams.diffractionOrderN)}`
          }),
          createReading({
            value: Number((latestParams.slitWidthMm / 10).toFixed(5)),
            unit: 'cm',
            uncertainty: 0.0001,
            source: 'simulated',
            label: 'Single Slit Width e'
          })
        ];
      });
    }
  });
}
