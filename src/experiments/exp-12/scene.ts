/**
 * Experiment 12: LED Characteristics — Interactive 3D Apparatus Scene
 * Models all 4 handbook apparatus items: Blue, Green & Red Light Emitting Diodes
 * on selector breadboard, Regulated DC Power Supply (0-5 V), Series Current-Limiting
 * Resistor (R), and DC Voltmeter & Milliammeter.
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
  EXP12_DEFAULTS,
  EXP12_LEDS,
  getLedSpec,
  solveLedOperatingPoint,
  type LedParams
} from './physics.js';

export interface Exp12SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

export function createExp12Scene(opts: Exp12SceneOptions): LabSceneHandle<LedParams> {
  return createLabScene<LedParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: LedParams = { ...EXP12_DEFAULTS };

      // Breadboard base
      const boardGeo = new THREE.BoxGeometry(1.5, 0.08, 0.85);
      const board = new THREE.Mesh(boardGeo, palette.plasticCream);
      board.position.set(0, 0.04, 0.12);
      ctx.scene.add(board);
      ctx.registerDisposable(boardGeo);

      // 1. Light Emitting Diodes (Blue, Green, Red LEDs) (app-1)
      const ledsGroup = new THREE.Group();
      ledsGroup.position.set(0, 0.08, 0);
      const bodyGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.16, 18);
      const domeGeo = new THREE.SphereGeometry(0.085, 16, 12);
      const leadGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8);
      const rimGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.02, 18);

      const ledMats: THREE.MeshStandardMaterial[] = [];
      const ledRings: THREE.Mesh[] = [];
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.35
      });
      const glowGeo = new THREE.SphereGeometry(0.18, 16, 16);
      const activeGlow = new THREE.Mesh(glowGeo, glowMat);
      activeGlow.position.set(-0.34, 0.28, 0);
      ledsGroup.add(activeGlow);

      EXP12_LEDS.forEach((spec, i) => {
        const x = -0.34 + i * 0.34;
        const mat = new THREE.MeshStandardMaterial({
          color: spec.hex,
          emissive: spec.hex,
          emissiveIntensity: 0.12,
          roughness: 0.25,
          transparent: true,
          opacity: 0.9
        });
        ledMats.push(mat);

        const body = new THREE.Mesh(bodyGeo, mat);
        body.position.set(x, 0.22, 0);
        const dome = new THREE.Mesh(domeGeo, mat);
        dome.position.set(x, 0.3, 0);
        const rim = new THREE.Mesh(rimGeo, palette.plasticDark);
        rim.position.set(x, 0.14, 0);
        const anodeLead = new THREE.Mesh(leadGeo, palette.brushedSteel);
        anodeLead.position.set(x - 0.03, 0.07, 0);
        const cathodeLead = new THREE.Mesh(leadGeo, palette.brass);
        cathodeLead.position.set(x + 0.03, 0.07, 0);
        const selRingGeo = new THREE.TorusGeometry(0.13, 0.015, 8, 20);
        const selRing = new THREE.Mesh(selRingGeo, palette.accentBlue);
        selRing.rotation.x = Math.PI / 2;
        selRing.position.set(x, 0.015, 0);
        ledRings.push(selRing);
        ctx.registerDisposable(selRingGeo);
        ledsGroup.add(body, dome, rim, anodeLead, cathodeLead, selRing);
      });

      ctx.registerDisposable(bodyGeo, domeGeo, leadGeo, rimGeo, glowGeo, glowMat, ...ledMats);
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: ledsGroup,
        codePartName: 'rgbLedBankGroup',
        anchorOffset: [0, 0.56, 0]
      });

      // 2. Regulated DC Power Supply (0-5 V) (app-2)
      const psuGroup = new THREE.Group();
      psuGroup.position.set(-1.12, 0, -0.35);
      const psuMeter = createDigitalMeter({
        title: 'DC Supply (0-5 V)',
        initialText: '2.40 V',
        unit: 'Red LED (GaAsP)',
        accentColor: '#fb7185',
        palette
      });
      const vKnob = createRotaryKnob({
        radius: 0.08,
        min: 0,
        max: 4.5,
        step: 0.1,
        initialValue: EXP12_DEFAULTS.supplyVoltageV,
        palette,
        onChange: (val) => opts.onParameterChange?.('supplyVoltageV', val)
      });
      vKnob.group.position.set(0.32, 0.16, 0.24);
      vKnob.group.rotation.x = Math.PI / 2;
      psuGroup.add(psuMeter.group, vKnob.group);
      ctx.registerDisposable(psuMeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: psuGroup,
        codePartName: 'regulatedDcSupplyGroup',
        anchorOffset: [0, 0.72, 0]
      });

      // 3. Series Current-Limiting Resistor (R) (app-3)
      const resGroup = new THREE.Group();
      resGroup.position.set(0, 0.16, 0.34);
      const resBodyGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.34, 16);
      const resBody = new THREE.Mesh(resBodyGeo, palette.plasticCream);
      resBody.rotation.z = Math.PI / 2;
      const bandGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.025, 16);
      const bandColors = [0x92400e, 0x111827, 0x92400e, 0xd97706];
      const bandMats = bandColors.map((hex) => new THREE.MeshStandardMaterial({ color: hex }));
      [-0.1, -0.03, 0.04, 0.11].forEach((bx, idx) => {
        const b = new THREE.Mesh(bandGeo, bandMats[idx]);
        b.rotation.z = Math.PI / 2;
        b.position.x = bx;
        resGroup.add(b);
      });
      const resLeadGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.64, 8);
      const resLead = new THREE.Mesh(resLeadGeo, palette.copper);
      resLead.rotation.z = Math.PI / 2;
      resGroup.add(resBody, resLead);
      ctx.registerDisposable(resBodyGeo, bandGeo, resLeadGeo, ...bandMats);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: resGroup,
        codePartName: 'seriesLimitingResistorGroup',
        anchorOffset: [0, 0.32, 0]
      });

      // 4. DC Voltmeter (V) & Milliammeter (mA) (app-4)
      const metersGroup = new THREE.Group();
      metersGroup.position.set(1.08, 0, -0.35);
      const mAMeter = createAnalogMeter({
        title: 'LED Current',
        unit: 'mA',
        min: 0,
        max: 30,
        initialValue: 5.0,
        palette
      });
      const voltReadout = createDigitalMeter({
        title: 'LED Forward V_F',
        initialText: '1.86 V',
        unit: 'I_F = 5.4 mA',
        accentColor: '#38bdf8',
        palette
      });
      voltReadout.group.position.set(0, 0, 0.68);
      metersGroup.add(mAMeter.group, voltReadout.group);
      ctx.registerDisposable(mAMeter, voltReadout);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: metersGroup,
        codePartName: 'voltmeterAndMilliammeterGroup',
        anchorOffset: [0, 0.85, 0.32]
      });

      ctx.setUpdater((p) => {
        latestParams = p;
        const spec = getLedSpec(p.ledColourIndex);
        const op = solveLedOperatingPoint(p.supplyVoltageV, spec.thresholdV, p.seriesResistanceOhm);

        EXP12_LEDS.forEach((led, idx) => {
          const isActive = led.index === spec.index;
          const lMat = ledMats[idx];
          const lRing = ledRings[idx];
          if (lMat) lMat.emissiveIntensity = isActive ? 0.15 + op.emissionFraction * 2.2 : 0.05;
          if (lRing) lRing.visible = isActive;
        });

        activeGlow.position.x = -0.34 + (spec.index - 1) * 0.34;
        glowMat.color.set(spec.hex);
        glowMat.opacity = op.emissionFraction * 0.45;
        activeGlow.visible = op.emissionFraction > 0.02;

        resBody.scale.y = Math.max(0.7, Math.min(1.5, p.seriesResistanceOhm / 100));
        vKnob.setValue(p.supplyVoltageV);
        psuMeter.setReading(
          `${p.supplyVoltageV.toFixed(2)} V`,
          `${spec.colorName} (${spec.material}) R=${p.seriesResistanceOhm}Ω`
        );
        mAMeter.setValue(op.forwardCurrentMa);
        voltReadout.setReading(
          `${op.forwardVoltageV.toFixed(2)} V`,
          `I_F=${op.forwardCurrentMa.toFixed(2)} mA | Vth≈${spec.thresholdV}V`
        );
      });

      ctx.setReadingsProvider(() => {
        const spec = getLedSpec(latestParams.ledColourIndex);
        const op = solveLedOperatingPoint(
          latestParams.supplyVoltageV,
          spec.thresholdV,
          latestParams.seriesResistanceOhm
        );
        return [
          createReading({
            value: Number(op.forwardVoltageV.toFixed(3)),
            unit: 'V',
            uncertainty: 0.02,
            source: 'simulated',
            label: `${spec.colorName} LED Forward Voltage V_F`
          }),
          createReading({
            value: Number(op.forwardCurrentMa.toFixed(2)),
            unit: 'mA',
            uncertainty: 0.1,
            source: 'simulated',
            label: `${spec.colorName} LED Current I_F`
          })
        ];
      });
    }
  });
}
