/**
 * Experiment 01: Torsional Pendulum — Three.js 3D Scene Factory
 * Builds disc on suspension wire, upper/lower chuck nuts, wall clamp, stand, base,
 * stopwatch, meter scale, and screw gauge, all labelled from the handbook apparatus list.
 * Supports orbit camera, oscillation animation driven by computed period T, and complete dispose().
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../../core/data/schemas.js';

export interface TorsionalSceneHandle {
  updatePhysics(lengthCm: number, discRadiusCm: number, periodSec: number): void;
  isDisposed(): boolean;
  dispose(): void;
}

export function createTorsionalPendulumScene(
  canvas: HTMLCanvasElement,
  apparatus: readonly ApparatusItem[],
  onSelectPart: (part: ApparatusItem) => void
): TorsionalSceneHandle {
  let disposed = false;
  let rafId: number | null = null;
  let currentPeriodSec = 2.45;
  let phase = 0;

  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    // Graceful fallback if WebGL context is unavailable (e.g., headless software environment without GL)
    return {
      updatePhysics() {
        /* noop */
      },
      isDisposed: () => disposed,
      dispose() {
        disposed = true;
      }
    };
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);

  const width = canvas.clientWidth || 560;
  const height = canvas.clientHeight || 340;
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);

  const target = new THREE.Vector3(0, 1.8, 0);
  const spherical = { radius: 7.4, theta: 0.48, phi: 1.16 };

  const updateCamera = () => {
    const sinPhi = Math.sin(spherical.phi);
    camera.position.set(
      target.x + spherical.radius * sinPhi * Math.sin(spherical.theta),
      target.y + spherical.radius * Math.cos(spherical.phi),
      target.z + spherical.radius * sinPhi * Math.cos(spherical.theta)
    );
    camera.lookAt(target);
  };
  updateCamera();

  // Lights & Lab bench
  scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.95));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
  dirLight.position.set(6, 10, 7);
  scene.add(dirLight);

  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.24, 5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 })
  );
  bench.position.set(0, -0.12, 0);
  scene.add(bench);

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.7,
    roughness: 0.35
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.75,
    roughness: 0.28
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.22
  });
  const accentRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });

  const pickables: THREE.Mesh[] = [];
  const register = (obj: THREE.Object3D, idx: number) => {
    const item = apparatus[idx] ?? {
      id: `part-${idx}`,
      name: `Part ${idx + 1}`,
      purpose: 'Handbook apparatus.'
    };
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData.__part = item;
        pickables.push(child);
      }
    });
  };

  // Wall Clamp & Stand (apparatus[2])
  const standGroup = new THREE.Group();
  const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 1.1), darkMetal);
  baseMesh.position.set(-1.3, 0.07, 0);
  const pillarMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.9, 20), darkMetal);
  pillarMesh.position.set(-1.3, 2.02, 0);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.2), darkMetal);
  armMesh.position.set(-0.55, 3.9, 0);
  const upperChuck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.24, 6), brass);
  upperChuck.position.set(0, 3.76, 0);
  standGroup.add(baseMesh, pillarMesh, armMesh, upperChuck);
  scene.add(standGroup);
  register(standGroup, 2);

  // Steel Suspension Wire (apparatus[1])
  const wireMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 12), steel);
  scene.add(wireMesh);
  register(wireMesh, 1);

  // Circular Metallic Disc with Central Chuck Nut (apparatus[0])
  const discGroup = new THREE.Group();
  const discMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 36), steel);
  const lowerChuck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 6), brass);
  lowerChuck.position.y = 0.15;
  const chalkMark = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.16), accentRed);
  chalkMark.position.set(0, 0, 0.82);
  discGroup.add(discMesh, lowerChuck, chalkMark);
  scene.add(discGroup);
  register(discGroup, 0);

  // Stop Clock (apparatus[3])
  const clockGroup = new THREE.Group();
  const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.14, 24), darkMetal);
  clockBody.rotation.x = Math.PI / 2.4;
  clockGroup.add(clockBody);
  clockGroup.position.set(1.9, 0.22, 0.7);
  scene.add(clockGroup);
  register(clockGroup, 3);

  // Meter Scale (apparatus[4])
  const meterScale = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.04), wood);
  meterScale.position.set(-0.82, 1.32, -0.52);
  scene.add(meterScale);
  register(meterScale, 4);

  // Screw Gauge (apparatus[5])
  const sgGroup = new THREE.Group();
  const uFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.04, 10, 20, Math.PI * 1.25),
    darkMetal
  );
  const thimble = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 14), brass);
  thimble.rotation.z = Math.PI / 2;
  thimble.position.set(0.45, 0, 0);
  sgGroup.add(uFrame, thimble);
  sgGroup.position.set(2.0, 0.24, -0.6);
  scene.add(sgGroup);
  register(sgGroup, 5);

  const updatePhysics = (lengthCm: number, discRadiusCm: number, periodSec: number) => {
    currentPeriodSec = Number.isFinite(periodSec) && periodSec > 0.2 ? periodSec : 2.45;
    const wireH = 1.0 + (lengthCm / 100) * 1.9;
    const topY = 3.66;
    const discY = Math.max(0.45, topY - wireH);
    wireMesh.scale.set(1, topY - discY, 1);
    wireMesh.position.set(0, (topY + discY) / 2, 0);
    discGroup.position.set(0, discY, 0);
    const rScale = discRadiusCm / 7.5;
    discMesh.scale.set(rScale, 1, rScale);
    chalkMark.position.set(0, 0, 0.82 * rScale);
  };
  updatePhysics(80, 7.5, 2.451);

  // Orbit & Raycast interaction
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;

  const onPointerDown = (e: PointerEvent) => {
    dragging = true;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    spherical.theta -= dx * 0.007;
    spherical.phi = Math.max(0.25, Math.min(Math.PI / 2 - 0.05, spherical.phi - dy * 0.007));
    updateCamera();
  };

  const onPointerUp = (e: PointerEvent) => {
    if (dragging && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      const hitPart = hits[0]?.object.userData.__part as ApparatusItem | undefined;
      if (hitPart) onSelectPart(hitPart);
    }
    dragging = false;
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    spherical.radius = Math.max(
      3.0,
      Math.min(14.0, spherical.radius * (1 + Math.sign(e.deltaY) * 0.08))
    );
    updateCamera();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  const clock = new THREE.Clock();
  const animate = () => {
    if (disposed || !renderer) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    phase += (2 * Math.PI * dt) / currentPeriodSec;
    discGroup.rotation.y = 0.45 * Math.cos(phase);
    renderer.render(scene, camera);
  };
  animate();

  return {
    updatePhysics,
    isDisposed: () => disposed,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer?.dispose();
    }
  };
}
