import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApparatusItem } from '../data/schemas.js';
import { createReading } from '../readings/reading.js';

function createMock2DContext(): CanvasRenderingContext2D {
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic'
  } as unknown as CanvasRenderingContext2D;
}
import {
  DEFAULT_CAMERA_PRESETS,
  LabelRegistry,
  angleFromScrewPitch,
  clampKnobValue,
  computeArcTickTransforms,
  computeTickPositions,
  createAnalogMeter,
  createDigitalMeter,
  createLabMaterialPalette,
  createLabScene,
  createMicrometerScrew,
  createOrbitCameraController,
  createRotaryKnob,
  createScaleRule,
  disposeObject3DTree,
  knobValueToAngle,
  valueToNeedleAngle,
  valueToNormalized,
  type InteractiveControlBehavior
} from './index.js';

describe('core/scene3d kitMath', () => {
  it('clamps and quantizes knob values cleanly', () => {
    expect(clampKnobValue(50, 40, 100, 5)).toBe(50);
    expect(clampKnobValue(120, 40, 100, 5)).toBe(100);
    expect(clampKnobValue(10, 40, 100, 5)).toBe(40);
    expect(clampKnobValue(47.2, 40, 100, 5)).toBe(45);
    expect(clampKnobValue(Number.NaN, 40, 100, 5)).toBe(40);
    expect(clampKnobValue(48.3, 40, 100)).toBe(48.3);
  });

  it('maps readings to needle angles and rotary knob angles across bounds', () => {
    expect(valueToNormalized(5, 0, 10)).toBeCloseTo(0.5, 6);
    expect(valueToNormalized(-5, 0, 10)).toBe(0);
    expect(valueToNormalized(20, 0, 10)).toBe(1);
    expect(valueToNormalized(5, 5, 5)).toBe(0);

    const minA = (2 * Math.PI) / 3;
    const maxA = -(2 * Math.PI) / 3;
    expect(valueToNeedleAngle(0, 0, 10)).toBeCloseTo(minA, 6);
    expect(valueToNeedleAngle(5, 0, 10)).toBeCloseTo(0, 6);
    expect(valueToNeedleAngle(10, 0, 10)).toBeCloseTo(maxA, 6);

    expect(knobValueToAngle(0, 0, 10)).toBeCloseTo((3 * Math.PI) / 4, 6);
    expect(knobValueToAngle(10, 0, 10)).toBeCloseTo((-3 * Math.PI) / 4, 6);
  });

  it('computes linear tick spacing, arc ticks, and screw pitch angles', () => {
    expect(computeTickPositions(5, 4, true)).toEqual([-2, -1, 0, 1, 2]);
    expect(computeTickPositions(3, 2, false)).toEqual([0, 1, 2]);
    expect(computeTickPositions(1, 2, true)).toEqual([0]);
    expect(computeTickPositions(0, 2)).toEqual([]);

    const arc = computeArcTickTransforms(3, 1, Math.PI, 0);
    expect(arc).toHaveLength(3);
    expect(arc[0]?.x).toBeCloseTo(-1, 6);
    expect(arc[1]?.y).toBeCloseTo(1, 6);
    expect(arc[2]?.x).toBeCloseTo(1, 6);
    expect(computeArcTickTransforms(1, 1)).toEqual([]);

    expect(angleFromScrewPitch(0.5, 0.5)).toBeCloseTo(Math.PI * 2, 6);
    expect(angleFromScrewPitch(0.25, 0.5)).toBeCloseTo(Math.PI, 6);
    expect(angleFromScrewPitch(1, 0)).toBe(0);
  });
});

describe('core/scene3d instruments, labels, camera, and factory', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((kind: string) => {
      if (kind === '2d') return createMock2DContext();
      return null;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const sampleApparatus: ApparatusItem[] = [
    {
      id: 'app-1',
      name: 'Test Meter With Very Long Apparatus Name Exceeding Thirty Six Chars',
      purpose: 'Measures current'
    },
    { id: 'app-2', name: 'Test Knob', purpose: 'Sets resistance' }
  ];

  it('creates instruments, handles knob & micrometer steps, and disposes resources cleanly', () => {
    const palette = createLabMaterialPalette();
    const analog = createAnalogMeter({
      title: 'AMP',
      unit: 'mA',
      min: 0,
      max: 10,
      initialValue: 5,
      palette
    });
    analog.setValue(8);
    expect(analog.group.children.length).toBeGreaterThanOrEqual(4);

    const digital = createDigitalMeter({
      title: 'VOLTS',
      initialText: '1.25',
      unit: 'V',
      palette
    });
    digital.setReading('2.50', 'V');

    const knobSpy = vi.fn();
    const knob = createRotaryKnob({
      min: 0,
      max: 10,
      step: 2,
      initialValue: 4,
      palette,
      onChange: knobSpy
    });
    const knobCtrl = knob.group.children[0]?.userData.__interactive as InteractiveControlBehavior;
    knobCtrl.onStep(1);
    expect(knobSpy).toHaveBeenLastCalledWith(6);
    knobCtrl.onActivate?.();
    expect(knobSpy).toHaveBeenLastCalledWith(8);
    knob.setValue(10);
    knobCtrl.onActivate?.();
    expect(knobSpy).toHaveBeenLastCalledWith(0);

    const microSpy = vi.fn();
    const micro = createMicrometerScrew({
      minMm: 0,
      maxMm: 2,
      stepMm: 0.5,
      initialMm: 1,
      palette,
      onChange: microSpy
    });
    const microTarget = micro.group.children.find((c) => c.userData.__interactive);
    const microCtrl = microTarget?.userData.__interactive as InteractiveControlBehavior | undefined;
    microCtrl?.onStep(-1);
    expect(microSpy).toHaveBeenLastCalledWith(0.5);
    microCtrl?.onActivate?.();
    expect(microSpy).toHaveBeenLastCalledWith(1);

    const scale = createScaleRule({ length: 2, tickCount: 11, vertical: false, palette });
    scale.setMarkerFraction(0.25);
    const vScale = createScaleRule({ length: 2, tickCount: 11, vertical: true, palette });
    vScale.setMarkerFraction(0.75);

    const root = new THREE.Group();
    root.add(analog.group, digital.group, knob.group, micro.group, scale.group, vScale.group);
    disposeObject3DTree(root);
    analog.dispose();
    digital.dispose();
    palette.dispose();
  });

  it('registers apparatus labels, toggles visibility, highlights, and disposes cleanly', () => {
    const scene = new THREE.Scene();
    const registry = new LabelRegistry(scene);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    scene.add(box);

    registry.registerPart({
      item: sampleApparatus[0] as ApparatusItem,
      object: box,
      codePartName: 'testMeterMesh'
    });

    expect(
      registry.hasName('Test Meter With Very Long Apparatus Name Exceeding Thirty Six Chars')
    ).toBe(true);
    expect(registry.hasName('Missing')).toBe(false);
    expect(registry.list()).toHaveLength(1);
    expect(registry.highlight('app-1')?.id).toBe('app-1');
    expect(registry.getHighlightedId()).toBe('app-1');
    expect(registry.highlight(null)).toBeNull();

    registry.setVisible(false);
    expect(registry.isVisible()).toBe(false);
    registry.updatePositions();
    registry.dispose();
    disposeObject3DTree(scene);
  });

  it('controls camera presets, pointer orbit, wheel zoom, and touch pinch', () => {
    const canvas = document.createElement('canvas');
    const cam = new THREE.PerspectiveCamera(45, 1.5, 0.1, 100);
    const ctrl = createOrbitCameraController(canvas, cam, DEFAULT_CAMERA_PRESETS);

    ctrl.setCamera('top');
    expect(ctrl.getPose().phi).toBeCloseTo(DEFAULT_CAMERA_PRESETS.top.phi, 4);
    ctrl.setCamera('front');
    expect(ctrl.getPose().theta).toBeCloseTo(DEFAULT_CAMERA_PRESETS.front.theta, 4);

    canvas.dispatchEvent(new MouseEvent('pointerdown', { clientX: 10, clientY: 10 }));
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 30, clientY: 20 }));
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 30, clientY: 20 }));
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));

    // Single-finger touch drag & two-finger pinch zoom
    const t1 = { clientX: 20, clientY: 20 } as Touch;
    const t2 = { clientX: 60, clientY: 20 } as Touch;
    const t3 = { clientX: 90, clientY: 20 } as Touch;
    const singleStart = new Event('touchstart');
    Object.defineProperty(singleStart, 'touches', { value: [t1] });
    canvas.dispatchEvent(singleStart);
    const singleMove = new Event('touchmove');
    Object.defineProperty(singleMove, 'touches', { value: [{ clientX: 40, clientY: 30 }] });
    canvas.dispatchEvent(singleMove);
    canvas.dispatchEvent(new Event('touchend'));

    const pinchStart = new Event('touchstart');
    Object.defineProperty(pinchStart, 'touches', { value: [t1, t2] });
    canvas.dispatchEvent(pinchStart);
    const pinchMove = new Event('touchmove');
    Object.defineProperty(pinchMove, 'touches', { value: [t1, t3] });
    canvas.dispatchEvent(pinchMove);
    canvas.dispatchEvent(new Event('touchend'));

    ctrl.dispose();
  });

  it('builds lab scene with WebGL fallback and with mocked renderer stats + disposal', () => {
    const canvas = document.createElement('canvas');
    const fallbackSpy = vi.fn();
    const handleFallback = createLabScene<{ x: number }>({
      canvas,
      apparatus: sampleApparatus,
      onWebGLUnavailable: fallbackSpy,
      build(ctx) {
        const m1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ctx.palette.darkMetal);
        const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), ctx.palette.brass);
        ctx.scene.add(m1, m2);
        ctx.registerPart({ item: ctx.getPartByIndex(0), object: m1, codePartName: 'm1' });
        ctx.registerPart({ item: ctx.getPartByIndex(1), object: m2, codePartName: 'm2' });
        ctx.setReadingsProvider(() => [
          createReading({ value: 4.2, unit: 'mA', source: 'simulated', label: 'Current' })
        ]);
      }
    });

    expect(fallbackSpy).toHaveBeenCalledTimes(1);
    expect(handleFallback.getStats().webglAvailable).toBe(false);
    expect(handleFallback.getLabels().map((l) => l.id)).toEqual(['app-1', 'app-2']);
    expect(handleFallback.selectPart('app-1')?.id).toBe('app-1');
    expect(handleFallback.getReadings()[0]?.value).toBe(4.2);
    handleFallback.update({ x: 1 });
    handleFallback.setCamera('closeup');
    handleFallback.setLabelsVisible(false);
    handleFallback.dispose();
    handleFallback.dispose(); // idempotent second dispose
    expect(handleFallback.isDisposed()).toBe(true);

    const fakeRenderer = {
      setPixelRatio: vi.fn(),
      setSize: vi.fn(),
      render: vi.fn(),
      dispose: vi.fn(),
      renderLists: { dispose: vi.fn() },
      info: {
        render: { calls: 12, triangles: 240 },
        memory: { geometries: 4, textures: 1 }
      }
    } as unknown as THREE.WebGLRenderer;

    const handleWithRenderer = createLabScene<{ x: number }>({
      canvas,
      apparatus: sampleApparatus,
      renderer: fakeRenderer,
      build(ctx) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ctx.palette.brass);
        ctx.scene.add(m);
        ctx.registerPart({ item: ctx.getPartByIndex(0), object: m, codePartName: 'm' });
        ctx.registerDisposable({ dispose: vi.fn() });
        ctx.setAnimator((_dt, _elapsed) => {
          m.rotation.y += 0.01;
        });
      }
    });

    expect(handleWithRenderer.selectPart('missing-id')).toBeNull();

    const stats = handleWithRenderer.getStats();
    expect(stats.webglAvailable).toBe(true);
    expect(stats.drawCalls).toBe(12);
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 600,
      height: 360,
      right: 600,
      bottom: 360,
      x: 0,
      y: 0,
      toJSON: () => ({})
    });
    canvas.dispatchEvent(new MouseEvent('pointerdown', { clientX: 300, clientY: 180 }));
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 300, clientY: 180 }));
    window.dispatchEvent(new Event('resize'));
    handleWithRenderer.dispose();
    expect(fakeRenderer.renderLists.dispose).toHaveBeenCalled();
  });
});
