/**
 * Reusable Orbit + Touch Pinch-Zoom + Camera Preset Controller.
 * Cleans up all DOM listeners in dispose().
 */
import * as THREE from 'three';

export type CameraPreset = 'front' | 'top' | 'side' | 'closeup' | 'reset';

export interface CameraPose {
  readonly target: readonly [number, number, number];
  readonly radius: number;
  readonly theta: number;
  readonly phi: number;
}

export type CameraPresetsMap = Readonly<Record<CameraPreset, CameraPose>>;

export const DEFAULT_CAMERA_PRESETS: CameraPresetsMap = {
  reset: { target: [0, 1.3, 0], radius: 7.4, theta: 0.45, phi: 1.15 },
  front: { target: [0, 1.3, 0], radius: 7.0, theta: 0.0, phi: 1.32 },
  top: { target: [0, 1.0, 0], radius: 7.8, theta: 0.01, phi: 0.25 },
  side: { target: [0, 1.3, 0], radius: 7.0, theta: Math.PI / 2, phi: 1.3 },
  closeup: { target: [0.4, 0.9, 0.2], radius: 3.6, theta: 0.35, phi: 1.12 }
};

export const BENCH_CAMERA_PRESETS: CameraPresetsMap = {
  reset: { target: [0, 0.65, 0], radius: 5.4, theta: 0.42, phi: 1.08 },
  front: { target: [0, 0.65, 0], radius: 5.0, theta: 0.0, phi: 1.2 },
  top: { target: [0, 0.55, 0], radius: 5.6, theta: 0.01, phi: 0.24 },
  side: { target: [0, 0.65, 0], radius: 5.0, theta: Math.PI / 2, phi: 1.2 },
  closeup: { target: [0, 0.65, 0], radius: 2.8, theta: 0.35, phi: 1.05 }
};

export interface OrbitCameraHandle {
  setCamera(preset: CameraPreset): void;
  getPose(): CameraPose;
  dispose(): void;
}

export function createOrbitCameraController(
  canvas: HTMLCanvasElement,
  camera: THREE.PerspectiveCamera,
  presets: CameraPresetsMap = DEFAULT_CAMERA_PRESETS
): OrbitCameraHandle {
  const target = new THREE.Vector3(...presets.reset.target);
  const spherical = {
    radius: presets.reset.radius,
    theta: presets.reset.theta,
    phi: presets.reset.phi
  };

  const applyPose = () => {
    const sinPhi = Math.sin(spherical.phi);
    camera.position.set(
      target.x + spherical.radius * sinPhi * Math.sin(spherical.theta),
      target.y + spherical.radius * Math.cos(spherical.phi),
      target.z + spherical.radius * sinPhi * Math.cos(spherical.theta)
    );
    camera.lookAt(target);
  };
  applyPose();

  const setCamera = (preset: CameraPreset) => {
    const pose = presets[preset] ?? presets.reset;
    target.set(...pose.target);
    spherical.radius = pose.radius;
    spherical.theta = pose.theta;
    spherical.phi = pose.phi;
    applyPose();
  };

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let pinchDist: number | null = null;

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    spherical.theta -= dx * 0.007;
    spherical.phi = Math.max(0.2, Math.min(Math.PI / 2 - 0.04, spherical.phi - dy * 0.007));
    applyPose();
  };

  const onPointerUp = () => {
    dragging = false;
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    spherical.radius = Math.max(
      1.8,
      Math.min(16.0, spherical.radius * (1 + Math.sign(e.deltaY) * 0.08))
    );
    applyPose();
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 1 && e.touches[0]) {
      dragging = true;
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
      pinchDist = null;
    } else if (e.touches.length === 2 && e.touches[0] && e.touches[1]) {
      dragging = false;
      pinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  };

  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length === 1 && dragging && e.touches[0]) {
      const dx = e.touches[0].clientX - lastX;
      const dy = e.touches[0].clientY - lastY;
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
      spherical.theta -= dx * 0.007;
      spherical.phi = Math.max(0.2, Math.min(Math.PI / 2 - 0.04, spherical.phi - dy * 0.007));
      applyPose();
    } else if (e.touches.length === 2 && e.touches[0] && e.touches[1] && pinchDist !== null) {
      e.preventDefault();
      const nextDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (nextDist > 0) {
        const ratio = pinchDist / nextDist;
        spherical.radius = Math.max(1.8, Math.min(16.0, spherical.radius * ratio));
        pinchDist = nextDist;
        applyPose();
      }
    }
  };

  const onTouchEnd = () => {
    dragging = false;
    pinchDist = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('touchstart', onTouchStart, { passive: true });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd);

  return {
    setCamera,
    getPose: () => ({
      target: [target.x, target.y, target.z],
      radius: spherical.radius,
      theta: spherical.theta,
      phi: spherical.phi
    }),
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
    }
  };
}
