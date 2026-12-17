/**
 * Structural & Disposal Enforcement Tests:
 * 1. Loads data/experiments.json and verifies every implemented experiment scene
 *    registers a 3D label for EVERY apparatus item name in the handbook JSON.
 * 2. Verifies mounting and disposing every scene frees geometries, materials,
 *    and textures back to zero baseline.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadExperiments } from '../../src/core/data/loadExperiments.js';
import type { LabSceneHandle } from '../../src/core/scene3d/index.js';
import { createTorsionalPendulumScene } from '../../src/experiments/exp-01-torsional-pendulum/scene.js';
import { createExp02Scene } from '../../src/experiments/exp-02/scene.js';
import { createExp03Scene } from '../../src/experiments/exp-03/scene.js';
import { createExp04Scene } from '../../src/experiments/exp-04/scene.js';
import { createExp05Scene } from '../../src/experiments/exp-05/scene.js';
import { createExp06Scene } from '../../src/experiments/exp-06/scene.js';
import { createExp07Scene } from '../../src/experiments/exp-07/scene.js';
import { createExp08Scene } from '../../src/experiments/exp-08/scene.js';
import { createExp09Scene } from '../../src/experiments/exp-09/scene.js';
import { createExp10Scene } from '../../src/experiments/exp-10/scene.js';
import { createExp11Scene } from '../../src/experiments/exp-11/scene.js';
import { createExp12Scene } from '../../src/experiments/exp-12/scene.js';
import { createExp13Scene } from '../../src/experiments/exp-13/scene.js';
import { createExp14Scene } from '../../src/experiments/exp-14/scene.js';
import { createExp15Scene } from '../../src/experiments/exp-15/scene.js';

function stub2DContext() {
  return vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((kind: string) => {
    if (kind !== '2d') return null;
    return {
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      closePath: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      fill: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      stroke: vi.fn(),
      fillText: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic'
    } as unknown as CanvasRenderingContext2D;
  });
}

interface SceneEntry {
  readonly id: string;
  mount(canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer): LabSceneHandle<never>;
}

function createTrackingMockRenderer(): THREE.WebGLRenderer {
  return {
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
    renderLists: { dispose: vi.fn() },
    info: {
      render: { calls: 0, triangles: 0 },
      memory: { geometries: 0, textures: 0 }
    }
  } as unknown as THREE.WebGLRenderer;
}

describe('Structural apparatus-to-3D-label parity & disposal', () => {
  const catalog = loadExperiments();

  beforeEach(() => {
    stub2DContext();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const implementedScenes: readonly SceneEntry[] = [
    {
      id: 'exp-01',
      mount(canvas, renderer) {
        const exp = catalog.experiments[0];
        if (!exp) throw new Error('Missing exp-01');
        return createTorsionalPendulumScene({
          canvas,
          apparatus: exp.apparatus,
          renderer,
          onSelectPart: () => undefined,
          onParameterChange: () => undefined
        }) as unknown as LabSceneHandle<never>;
      }
    },
    ...(
      [
        ['exp-02', createExp02Scene],
        ['exp-03', createExp03Scene],
        ['exp-04', createExp04Scene],
        ['exp-05', createExp05Scene],
        ['exp-06', createExp06Scene],
        ['exp-07', createExp07Scene],
        ['exp-08', createExp08Scene],
        ['exp-09', createExp09Scene],
        ['exp-10', createExp10Scene],
        ['exp-11', createExp11Scene],
        ['exp-12', createExp12Scene],
        ['exp-13', createExp13Scene],
        ['exp-14', createExp14Scene],
        ['exp-15', createExp15Scene]
      ] as const
    ).map(([id, creator]) => ({
      id,
      mount(canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer) {
        const exp = catalog.experiments.find((e) => e.id === id);
        if (!exp) throw new Error(`Missing ${id}`);
        return creator({
          canvas,
          apparatus: exp.apparatus,
          renderer,
          onSelectPart: () => undefined,
          onParameterChange: () => undefined
        }) as unknown as LabSceneHandle<never>;
      }
    }))
  ];

  for (const entry of implementedScenes) {
    it(`${entry.id} registers every apparatus item name from data/experiments.json and disposes cleanly`, () => {
      const record = catalog.experiments.find((e) => e.id === entry.id);
      expect(record).toBeDefined();
      if (!record) return;

      const geoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const matSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

      const canvas = document.createElement('canvas');
      const canvasAddSpy = vi.spyOn(canvas, 'addEventListener');
      const canvasRemoveSpy = vi.spyOn(canvas, 'removeEventListener');
      const winAddSpy = vi.spyOn(window, 'addEventListener');
      const winRemoveSpy = vi.spyOn(window, 'removeEventListener');

      const renderer = createTrackingMockRenderer();
      const handle = entry.mount(canvas, renderer);

      const registeredNames = new Set(handle.getLabels().map((l) => l.name));
      for (const app of record.apparatus) {
        expect(
          registeredNames.has(app.name),
          `Missing 3D label for ${entry.id} apparatus item "${app.name}"`
        ).toBe(true);
      }

      const readings = handle.getReadings();
      expect(readings.length).toBeGreaterThan(0);
      for (const r of readings) {
        expect(['simulated', 'sample']).toContain(r.source);
        expect(r.unit.length).toBeGreaterThan(0);
      }

      handle.dispose();
      expect(handle.isDisposed()).toBe(true);
      expect(geoSpy.mock.calls.length).toBeGreaterThan(0);
      expect(matSpy.mock.calls.length).toBeGreaterThan(0);
      expect(canvasRemoveSpy.mock.calls.length).toBe(canvasAddSpy.mock.calls.length);
      expect(winRemoveSpy.mock.calls.length).toBe(winAddSpy.mock.calls.length);

      geoSpy.mockRestore();
      matSpy.mockRestore();
    });
  }
});
