/**
 * Experiment 10: Planck's Constant — Interactive 3D Apparatus Scene
 * Models all 5 handbook apparatus items: Vacuum photocell in light-tight housing,
 * focusable lamp house on optical rail, optical colour filter turret (Blue/Green/Orange),
 * reversible DC power supply & voltmeter, and high-sensitivity microammeter.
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
import {
  EXP10_DEFAULTS,
  EXP10_FILTERS,
  computePhotocurrentUa,
  computeStoppingPotentialV,
  getFilterSpec,
  type PlancksParams
} from './physics.js';

export interface Exp10SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp10Scene(opts: Exp10SceneOptions): LabSceneHandle<PlancksParams> {
  return createLabScene<PlancksParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: PlancksParams = { ...EXP10_DEFAULTS };

      // Optical bench rail on table
      const railGeo = new THREE.BoxGeometry(2.8, 0.08, 0.24);
      const rail = new THREE.Mesh(railGeo, palette.brushedSteel);
      rail.position.set(0, 0.04, 0);
      ctx.scene.add(rail);
      ctx.registerDisposable(railGeo);

      // 1. Vacuum Photocell in Light-Tight Housing (app-1)
      const cellGroup = new THREE.Group();
      cellGroup.position.set(-0.95, 0.08, 0);
      const cellBaseGeo = new THREE.BoxGeometry(0.46, 0.08, 0.46);
      const cellBase = new THREE.Mesh(cellBaseGeo, palette.castIron);
      cellBase.position.y = 0.04;
      const housingGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.56, 20);
      const housing = new THREE.Mesh(housingGeo, palette.plasticDark);
      housing.position.y = 0.42;
      const apertureGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 18);
      const aperture = new THREE.Mesh(apertureGeo, palette.brass);
      aperture.rotation.z = Math.PI / 2;
      aperture.position.set(0.22, 0.46, 0);
      const bulbGeo = new THREE.SphereGeometry(0.11, 16, 16);
      const bulb = new THREE.Mesh(bulbGeo, palette.glass);
      bulb.position.set(0.05, 0.46, 0);
      const cathodeGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.14, 12, 1, true, 0, Math.PI);
      const cathode = new THREE.Mesh(cathodeGeo, palette.copper);
      cathode.position.set(0.03, 0.46, 0);
      cellGroup.add(cellBase, housing, aperture, bulb, cathode);
      ctx.registerDisposable(cellBaseGeo, housingGeo, apertureGeo, bulbGeo, cathodeGeo);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: cellGroup,
        codePartName: 'vacuumPhotocellHousingGroup',
        anchorOffset: [0, 0.92, 0]
      });

      // 2. Focusable Lamp House (app-2)
      const lampGroup = new THREE.Group();
      lampGroup.position.set(0.65, 0.08, 0);
      const lampBaseGeo = new THREE.BoxGeometry(0.42, 0.1, 0.34);
      const lampBase = new THREE.Mesh(lampBaseGeo, palette.castIron);
      lampBase.position.y = 0.05;
      const lampBodyGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.52, 20);
      const lampBody = new THREE.Mesh(lampBodyGeo, palette.brushedSteel);
      lampBody.rotation.z = Math.PI / 2;
      lampBody.position.y = 0.46;
      const lensTubeGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.18, 16);
      const lensTube = new THREE.Mesh(lensTubeGeo, palette.brass);
      lensTube.rotation.z = Math.PI / 2;
      lensTube.position.set(-0.32, 0.46, 0);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide
      });
      const beamGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.0, 16, 1, true);
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.rotation.z = Math.PI / 2;
      beamMesh.position.set(-0.85, 0.46, 0);
      lampGroup.add(lampBase, lampBody, lensTube, beamMesh);
      ctx.registerDisposable(lampBaseGeo, lampBodyGeo, lensTubeGeo, beamGeo, beamMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: lampGroup,
        codePartName: 'focusableLampHouseGroup',
        anchorOffset: [0, 0.88, 0]
      });

      // 3. Optical Colour Filters Turret (Blue, Green, Orange) (app-3)
      const filterGroup = new THREE.Group();
      filterGroup.position.set(-0.35, 0.08, 0);
      const fPostGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.34, 12);
      const fPost = new THREE.Mesh(fPostGeo, palette.brass);
      fPost.position.y = 0.17;
      const turretPivot = new THREE.Group();
      turretPivot.position.y = 0.46;
      const discGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.025, 24);
      const disc = new THREE.Mesh(discGeo, palette.plasticDark);
      disc.rotation.z = Math.PI / 2;
      turretPivot.add(disc);

      const glassMatBlue = new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.78
      });
      const glassMatGreen = new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: 0x15803d,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.78
      });
      const glassMatOrange = new THREE.MeshStandardMaterial({
        color: 0xea580c,
        emissive: 0xc2410c,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.78
      });
      const filterMats = [glassMatBlue, glassMatGreen, glassMatOrange];
      const fWindowGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16);
      EXP10_FILTERS.forEach((_f, idx) => {
        const ang = (idx * Math.PI * 2) / 3;
        const win = new THREE.Mesh(fWindowGeo, filterMats[idx]);
        win.rotation.z = Math.PI / 2;
        win.position.set(0, Math.cos(ang) * 0.12, Math.sin(ang) * 0.12);
        turretPivot.add(win);
      });
      filterGroup.add(fPost, turretPivot);
      ctx.registerDisposable(fPostGeo, discGeo, fWindowGeo, ...filterMats);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: filterGroup,
        codePartName: 'opticalColourFilterTurretGroup',
        anchorOffset: [0, 0.85, 0]
      });

      // 4. Reversible Variable DC Power Supply & Voltmeter (app-4)
      const psuGroup = new THREE.Group();
      psuGroup.position.set(-0.55, 0, 0.78);
      const voltMeter = createDigitalMeter({
        title: 'Bias Voltmeter (V)',
        initialText: '+0.50 V',
        unit: 'Filter 4725 Å',
        accentColor: '#38bdf8',
        palette
      });
      const vKnob = createRotaryKnob({
        radius: 0.08,
        min: -1.5,
        max: 3.0,
        step: 0.05,
        initialValue: EXP10_DEFAULTS.biasVoltageV,
        palette,
        onChange: (val) => opts.onParameterChange?.('biasVoltageV', val)
      });
      vKnob.group.position.set(0.32, 0.16, 0.24);
      vKnob.group.rotation.x = Math.PI / 2;
      psuGroup.add(voltMeter.group, vKnob.group);
      ctx.registerDisposable(voltMeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: psuGroup,
        codePartName: 'reversibleDcSupplyVoltmeterGroup',
        anchorOffset: [0, 0.72, 0]
      });

      // 5. High-Sensitivity Microammeter (uA) (app-5)
      const uAMeter = createAnalogMeter({
        title: 'Photocurrent',
        unit: 'uA',
        min: 0,
        max: 20,
        initialValue: 12.0,
        palette
      });
      uAMeter.group.position.set(0.65, 0, 0.78);
      ctx.registerDisposable(uAMeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(4),
        object: uAMeter.group,
        codePartName: 'highSensitivityMicroammeterGroup',
        anchorOffset: [0, 0.82, 0]
      });

      ctx.setUpdater((p) => {
        latestParams = p;
        const spec = getFilterSpec(p.filterIndex);
        const vs = computeStoppingPotentialV(spec.wavelengthA, p.workFunctionEv);
        const iUa = computePhotocurrentUa(
          p.biasVoltageV,
          spec.wavelengthA,
          p.lampDistanceCm,
          p.workFunctionEv
        );

        // Slide lamp along optical rail (15 cm to 30 cm)
        const lampX = 0.25 + ((p.lampDistanceCm - 15) / 15) * 0.72;
        lampGroup.position.x = lampX;
        const beamLen = lampX - -0.35;
        beamMesh.scale.set(1, Math.max(0.2, beamLen + 0.55), 1);
        beamMesh.position.x = -0.32 - (beamLen + 0.55) / 2 + 0.1;
        beamMat.color.set(spec.colorHex);
        beamMat.opacity = Math.max(0.14, 0.42 * Math.pow(15 / p.lampDistanceCm, 1.4));

        // Rotate colour turret so active filter sits inline at top (y = +0.12 -> negative X? wait: aperture at y=0.46)
        // Each filter is at offset (0, cos(ang)*0.12, sin(ang)*0.12), pivot at 0.46, shift pivot down 0.12:
        turretPivot.position.y = 0.34;
        turretPivot.rotation.x = -((spec.index - 1) * Math.PI * 2) / 3;

        vKnob.setValue(p.biasVoltageV);
        const sign = p.biasVoltageV >= 0 ? '+' : '';
        voltMeter.setReading(
          `${sign}${p.biasVoltageV.toFixed(2)} V`,
          `${spec.name} (${spec.wavelengthA} Å) | Vs=${vs.toFixed(3)}V`
        );
        uAMeter.setValue(iUa);
      });

      ctx.setReadingsProvider(() => {
        const spec = getFilterSpec(latestParams.filterIndex);
        const vs = computeStoppingPotentialV(spec.wavelengthA, latestParams.workFunctionEv);
        const iUa = computePhotocurrentUa(
          latestParams.biasVoltageV,
          spec.wavelengthA,
          latestParams.lampDistanceCm,
          latestParams.workFunctionEv
        );
        return [
          createReading({
            value: Number(iUa.toFixed(2)),
            unit: 'uA',
            uncertainty: 0.1,
            source: 'simulated',
            label: `Photocurrent (${spec.name} ${spec.wavelengthA} Å)`
          }),
          createReading({
            value: Number(vs.toFixed(3)),
            unit: 'V',
            uncertainty: 0.01,
            source: 'simulated',
            label: 'Stopping Potential Magnitude (Vs)'
          })
        ];
      });
    }
  });
}
