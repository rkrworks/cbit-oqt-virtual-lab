/**
 * Shared PBR material palette and comprehensive Three.js resource disposal helpers.
 */
import * as THREE from 'three';

export interface LabMaterialPalette {
  readonly bench: THREE.MeshStandardMaterial;
  readonly castIron: THREE.MeshStandardMaterial;
  readonly darkMetal: THREE.MeshStandardMaterial;
  readonly brushedSteel: THREE.MeshStandardMaterial;
  readonly brass: THREE.MeshStandardMaterial;
  readonly copper: THREE.MeshStandardMaterial;
  readonly wood: THREE.MeshStandardMaterial;
  readonly plasticCream: THREE.MeshStandardMaterial;
  readonly plasticDark: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshPhysicalMaterial;
  readonly accentRed: THREE.MeshStandardMaterial;
  readonly accentBlue: THREE.MeshStandardMaterial;
  readonly accentGreen: THREE.MeshStandardMaterial;
  readonly accentAmber: THREE.MeshStandardMaterial;
  dispose(): void;
}

export function createLabMaterialPalette(): LabMaterialPalette {
  const bench = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.1
  });
  const castIron = new THREE.MeshStandardMaterial({
    color: 0x263042,
    roughness: 0.55,
    metalness: 0.65
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.72
  });
  const brushedSteel = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.86
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.8
  });
  const copper = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.3,
    metalness: 0.82
  });
  const wood = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    roughness: 0.65,
    metalness: 0.04
  });
  const plasticCream = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.45,
    metalness: 0.05
  });
  const plasticDark = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.5,
    metalness: 0.1
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.38,
    roughness: 0.08,
    metalness: 0.0,
    transmission: 0.45
  });
  const accentRed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.38,
    metalness: 0.15
  });
  const accentBlue = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.38,
    metalness: 0.15
  });
  const accentGreen = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.38,
    metalness: 0.15
  });
  const accentAmber = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.38,
    metalness: 0.15
  });

  const all: THREE.Material[] = [
    bench,
    castIron,
    darkMetal,
    brushedSteel,
    brass,
    copper,
    wood,
    plasticCream,
    plasticDark,
    glass,
    accentRed,
    accentBlue,
    accentGreen,
    accentAmber
  ];

  return {
    bench,
    castIron,
    darkMetal,
    brushedSteel,
    brass,
    copper,
    wood,
    plasticCream,
    plasticDark,
    glass,
    accentRed,
    accentBlue,
    accentGreen,
    accentAmber,
    dispose() {
      for (const m of all) {
        m.dispose();
      }
    }
  };
}

function disposeMaterialAndTextures(
  mat: THREE.Material,
  disposedTextures: Set<THREE.Texture>
): void {
  const rec = mat as unknown as Record<string, unknown>;
  const texKeys = [
    'map',
    'alphaMap',
    'aoMap',
    'bumpMap',
    'emissiveMap',
    'envMap',
    'lightMap',
    'metalnessMap',
    'normalMap',
    'roughnessMap'
  ];
  for (const key of texKeys) {
    const val = rec[key];
    if (val instanceof THREE.Texture && !disposedTextures.has(val)) {
      disposedTextures.add(val);
      val.dispose();
    }
  }
  mat.dispose();
}

/**
 * Recursively dispose every BufferGeometry, Material, and Texture inside an Object3D/Scene.
 */
export function disposeObject3DTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const withGeo = obj as { geometry?: unknown };
    if (withGeo.geometry instanceof THREE.BufferGeometry) {
      geometries.add(withGeo.geometry);
    }
    const withMat = obj as { material?: unknown };
    if (Array.isArray(withMat.material)) {
      for (const m of withMat.material) {
        if (m instanceof THREE.Material) materials.add(m);
      }
    } else if (withMat.material instanceof THREE.Material) {
      materials.add(withMat.material);
    }
    if (obj instanceof THREE.Sprite && obj.material instanceof THREE.SpriteMaterial) {
      materials.add(obj.material);
    }
  });

  for (const g of geometries) g.dispose();
  for (const m of materials) disposeMaterialAndTextures(m, textures);
}
