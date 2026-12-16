/**
 * Shared 3D Apparatus Factory (`createLabScene`):
 * Sets up Three.js Scene, Renderer (with graceful WebGL fallback), Camera Presets,
 * Bench + Grid, LabelRegistry, Raycast Picking & Interactive Controls, Animation Loop,
 * Render Stats, and Complete Resource Disposal.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../data/schemas.js';
import type { Reading } from '../readings/reading.js';
import {
  createOrbitCameraController,
  DEFAULT_CAMERA_PRESETS,
  type CameraPreset,
  type CameraPresetsMap
} from './camera.js';
import type { InteractiveControlBehavior } from './instruments.js';
import {
  LabelRegistry,
  type ApparatusLabelInfo,
  type ApparatusPartRegistration
} from './labels.js';
import {
  createLabMaterialPalette,
  disposeObject3DTree,
  type LabMaterialPalette
} from './materials.js';

export interface SceneRenderStats {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly webglAvailable: boolean;
}

export interface LabSceneHandle<TParams> {
  update(params: TParams): void;
  getReadings(): Reading[];
  setCamera(preset: CameraPreset): void;
  setLabelsVisible(visible: boolean): void;
  selectPart(partIdOrName: string): ApparatusItem | null;
  getLabels(): readonly ApparatusLabelInfo[];
  getStats(): SceneRenderStats;
  isDisposed(): boolean;
  dispose(): void;
}

export interface LabSceneBuilderContext<TParams> {
  readonly scene: THREE.Scene;
  readonly palette: LabMaterialPalette;
  readonly apparatus: readonly ApparatusItem[];
  registerPart(reg: ApparatusPartRegistration): void;
  registerDisposable(...disposables: readonly { dispose(): void }[]): void;
  getPartByIndex(idx: number): ApparatusItem;
  setReadingsProvider(fn: () => Reading[]): void;
  setUpdater(fn: (params: TParams) => void): void;
  setAnimator(fn: (dtSec: number, elapsedSec: number) => void): void;
}

export interface CreateLabSceneOptions<TParams> {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly cameraPresets?: CameraPresetsMap;
  readonly benchSize?: readonly [number, number];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onWebGLUnavailable?: () => void;
  readonly build: (ctx: LabSceneBuilderContext<TParams>) => void;
}

export function createLabScene<TParams>(
  opts: CreateLabSceneOptions<TParams>
): LabSceneHandle<TParams> {
  let disposed = false;
  let rafId: number | null = null;
  const ownsRenderer = !opts.renderer;
  let renderer: THREE.WebGLRenderer | null = opts.renderer ?? null;

  if (!renderer) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: opts.canvas, antialias: true });
    } catch {
      renderer = null;
      opts.onWebGLUnavailable?.();
    }
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  const palette = createLabMaterialPalette();
  const labels = new LabelRegistry(scene);
  const customDisposables: Array<{ dispose(): void }> = [];

  const width = opts.canvas.clientWidth || opts.canvas.width || 600;
  const height = opts.canvas.clientHeight || opts.canvas.height || 360;
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  const cameraCtrl = createOrbitCameraController(
    opts.canvas,
    camera,
    opts.cameraPresets ?? DEFAULT_CAMERA_PRESETS
  );

  if (renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
  }

  // Lighting & Standard Optical/Physics Lab Bench
  scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 1.0));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
  dirLight.position.set(6, 10, 7);
  scene.add(dirLight);
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.35);
  rimLight.position.set(-6, 5, -5);
  scene.add(rimLight);

  const [bw, bd] = opts.benchSize ?? [10.5, 5.5];
  const bench = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.24, bd), palette.bench);
  bench.position.set(0, -0.12, 0);
  scene.add(bench);

  const grid = new THREE.GridHelper(Math.max(bw, bd), 16, 0x334155, 0x1e293b);
  grid.position.y = 0.002;
  scene.add(grid);

  let readingsProvider: () => Reading[] = () => [];
  let updater: (params: TParams) => void = () => {
    /* noop */
  };
  let animator: ((dtSec: number, elapsedSec: number) => void) | null = null;

  const getPartByIndex = (idx: number): ApparatusItem =>
    opts.apparatus[idx] ?? {
      id: `part-${idx}`,
      name: `Apparatus ${idx + 1}`,
      purpose: 'Laboratory apparatus component.'
    };

  opts.build({
    scene,
    palette,
    apparatus: opts.apparatus,
    registerPart: (reg) => labels.registerPart(reg),
    registerDisposable: (...ds) => customDisposables.push(...ds),
    getPartByIndex,
    setReadingsProvider: (fn) => {
      readingsProvider = fn;
    },
    setUpdater: (fn) => {
      updater = fn;
    },
    setAnimator: (fn) => {
      animator = fn;
    }
  });

  // Pointer click / tap raycasting for part inspection and 3D knob/screw activation
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;

  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (disposed) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 6) return;
    const rect = opts.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...labels.getPickables()], false);
    const topHit = hits[0]?.object;
    if (!topHit) return;

    const interactive = topHit.userData.__interactive as InteractiveControlBehavior | undefined;
    if (interactive?.onActivate) {
      interactive.onActivate();
    }

    const part = topHit.userData.__part as ApparatusItem | undefined;
    if (part) {
      labels.highlight(part.id);
      opts.onSelectPart?.(part);
    }
  };

  const onResize = () => {
    if (disposed || !renderer) return;
    const cw = opts.canvas.clientWidth;
    const ch = opts.canvas.clientHeight;
    if (cw > 0 && ch > 0) {
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch, false);
    }
  };

  opts.canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  let elapsed = 0;
  const animate = () => {
    if (disposed || !renderer) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    elapsed += dt;
    animator?.(dt, elapsed);
    renderer.render(scene, camera);
  };
  const syncDatasetStats = () => {
    if (!renderer) {
      opts.canvas.dataset.webgl = 'false';
      opts.canvas.dataset.drawCalls = '0';
      return;
    }
    opts.canvas.dataset.webgl = 'true';
    opts.canvas.dataset.drawCalls = String(renderer.info.render.calls);
    opts.canvas.dataset.geometries = String(renderer.info.memory.geometries);
    opts.canvas.dataset.textures = String(renderer.info.memory.textures);
  };

  if (renderer) {
    renderer.render(scene, camera);
    syncDatasetStats();
    animate();
  } else {
    syncDatasetStats();
  }

  return {
    update(params: TParams) {
      if (disposed) return;
      updater(params);
      labels.updatePositions();
      if (renderer) {
        renderer.render(scene, camera);
        syncDatasetStats();
      }
    },
    getReadings() {
      return readingsProvider();
    },
    setCamera(preset: CameraPreset) {
      cameraCtrl.setCamera(preset);
    },
    setLabelsVisible(visible: boolean) {
      labels.setVisible(visible);
    },
    selectPart(partIdOrName: string) {
      const found = labels.highlight(partIdOrName);
      if (found) opts.onSelectPart?.(found);
      return found;
    },
    getLabels() {
      return labels.list();
    },
    getStats(): SceneRenderStats {
      if (!renderer) {
        return {
          drawCalls: 0,
          triangles: 0,
          geometries: 0,
          textures: 0,
          webglAvailable: false
        };
      }
      return {
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        webglAvailable: true
      };
    },
    isDisposed: () => disposed,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      opts.canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      cameraCtrl.dispose();
      labels.dispose();
      for (const d of customDisposables) {
        d.dispose();
      }
      customDisposables.length = 0;
      disposeObject3DTree(scene);
      palette.dispose();
      scene.clear();
      if (renderer) {
        opts.canvas.dataset.geometriesAfterDispose = String(renderer.info.memory.geometries);
        opts.canvas.dataset.texturesAfterDispose = String(renderer.info.memory.textures);
        if (ownsRenderer) {
          renderer.dispose();
          renderer.forceContextLoss();
        } else {
          renderer.renderLists.dispose();
        }
      }
      opts.canvas.dataset.disposed = 'true';
      renderer = null;
    }
  };
}
