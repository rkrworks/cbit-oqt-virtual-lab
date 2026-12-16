/**
 * 3D Apparatus Label Registry, leader-line + CanvasTexture sprite callouts,
 * and click/selection highlighting for every handbook apparatus item.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../data/schemas.js';

export interface ApparatusPartRegistration {
  readonly item: ApparatusItem;
  readonly object: THREE.Object3D;
  readonly codePartName: string;
  readonly anchorOffset?: readonly [number, number, number];
  readonly labelOffset?: readonly [number, number, number];
  readonly labelScale?: number;
}

export interface ApparatusLabelInfo {
  readonly id: string;
  readonly name: string;
  readonly purpose: string;
  readonly codePartName: string;
  readonly screenReaderName: string;
  readonly hasSprite: boolean;
  readonly hasLeaderLine: boolean;
}

interface InternalLabelEntry {
  readonly info: ApparatusLabelInfo;
  readonly item: ApparatusItem;
  readonly object: THREE.Object3D;
  readonly sprite: THREE.Sprite;
  readonly leaderLine: THREE.Line;
  readonly lineMat: THREE.LineBasicMaterial;
  readonly spriteMat: THREE.SpriteMaterial;
  readonly anchorOffset: THREE.Vector3;
  readonly labelOffset: THREE.Vector3;
  readonly baseScaleX: number;
  readonly baseScaleY: number;
}

function drawPillTexture(text: string, highlighted: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Pill background
  ctx.fillStyle = highlighted ? '#0369a1' : 'rgba(15, 23, 42, 0.90)';
  ctx.strokeStyle = highlighted ? '#fde047' : '#38bdf8';
  ctx.lineWidth = highlighted ? 5 : 3;

  const r = 20;
  const x = 6;
  const y = 8;
  const w = canvas.width - 12;
  const h = canvas.height - 16;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fit label text inside pill
  const display = text.length > 36 ? `${text.slice(0, 34)}…` : text;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(display, canvas.width / 2, canvas.height / 2 + 1, canvas.width - 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class LabelRegistry {
  private readonly group = new THREE.Group();
  private readonly entries: InternalLabelEntry[] = [];
  private readonly pickables: THREE.Object3D[] = [];
  private visible = true;
  private highlightedId: string | null = null;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.group.name = 'apparatus-labels-group';
    scene.add(this.group);
  }

  public registerPart(reg: ApparatusPartRegistration): void {
    if (this.disposed) return;

    reg.object.name = reg.codePartName;
    reg.object.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData.__part = reg.item;
        this.pickables.push(child);
      }
    });

    const box = new THREE.Box3().setFromObject(reg.object);
    const center = new THREE.Vector3();
    if (!box.isEmpty()) {
      box.getCenter(center);
    } else {
      reg.object.getWorldPosition(center);
    }

    const anchorOffset = new THREE.Vector3(
      reg.anchorOffset?.[0] ?? 0,
      reg.anchorOffset?.[1] ?? 0.25,
      reg.anchorOffset?.[2] ?? 0
    );
    const anchor = center.clone().add(anchorOffset);

    const offset = new THREE.Vector3(
      reg.labelOffset?.[0] ?? 0,
      reg.labelOffset?.[1] ?? 0.65,
      reg.labelOffset?.[2] ?? 0
    );
    const labelPos = anchor.clone().add(offset);

    const tex = drawPillTexture(reg.item.name, false);
    const spriteMat = new THREE.SpriteMaterial({
      ...(tex ? { map: tex, color: 0xffffff } : { color: 0x38bdf8 }),
      transparent: true,
      depthTest: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    const scale = reg.labelScale ?? 1.45;
    const baseScaleX = scale;
    const baseScaleY = scale * (96 / 512);
    sprite.scale.set(baseScaleX, baseScaleY, 1);
    sprite.position.copy(labelPos);
    sprite.userData.__part = reg.item;
    sprite.renderOrder = 10;

    const lineGeo = new THREE.BufferGeometry().setFromPoints([anchor, labelPos]);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78
    });
    const leaderLine = new THREE.Line(lineGeo, lineMat);

    this.group.add(leaderLine, sprite);
    this.pickables.push(sprite);

    this.entries.push({
      item: reg.item,
      object: reg.object,
      sprite,
      leaderLine,
      lineMat,
      spriteMat,
      anchorOffset,
      labelOffset: offset,
      baseScaleX,
      baseScaleY,
      info: {
        id: reg.item.id,
        name: reg.item.name,
        purpose: reg.item.purpose,
        codePartName: reg.codePartName,
        screenReaderName: `${reg.item.name}: ${reg.item.purpose}`,
        hasSprite: true,
        hasLeaderLine: true
      }
    });
  }

  public updatePositions(): void {
    for (const entry of this.entries) {
      const box = new THREE.Box3().setFromObject(entry.object);
      if (!box.isEmpty()) {
        const center = new THREE.Vector3();
        box.getCenter(center);
        const anchor = center.clone().add(entry.anchorOffset);
        const labelPos = anchor.clone().add(entry.labelOffset);
        entry.sprite.position.copy(labelPos);
        const attr = entry.leaderLine.geometry.getAttribute('position');
        if (attr instanceof THREE.BufferAttribute) {
          attr.setXYZ(0, anchor.x, anchor.y, anchor.z);
          attr.setXYZ(1, labelPos.x, labelPos.y, labelPos.z);
          attr.needsUpdate = true;
        }
      }
    }
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.group.visible = visible;
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public highlight(partIdOrName: string | null): ApparatusItem | null {
    this.highlightedId = partIdOrName;
    let found: ApparatusItem | null = null;
    for (const entry of this.entries) {
      const active =
        partIdOrName !== null &&
        (entry.item.id === partIdOrName || entry.item.name === partIdOrName);
      if (active) found = entry.item;

      entry.lineMat.color.setHex(active ? 0xfde047 : 0x38bdf8);
      entry.lineMat.opacity = active ? 1 : 0.78;
      const mult = active ? 1.14 : 1.0;
      entry.sprite.scale.set(entry.baseScaleX * mult, entry.baseScaleY * mult, 1);

      const oldMap = entry.spriteMat.map;
      const nextTex = drawPillTexture(entry.item.name, active);
      if (nextTex) {
        entry.spriteMat.map = nextTex;
        entry.spriteMat.needsUpdate = true;
        oldMap?.dispose();
      }
    }
    return found;
  }

  public getHighlightedId(): string | null {
    return this.highlightedId;
  }

  public getPickables(): readonly THREE.Object3D[] {
    return this.pickables;
  }

  public list(): readonly ApparatusLabelInfo[] {
    return this.entries.map((e) => e.info);
  }

  public hasName(name: string): boolean {
    return this.entries.some((e) => e.info.name === name);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const entry of this.entries) {
      entry.leaderLine.geometry.dispose();
      entry.lineMat.dispose();
      entry.spriteMat.map?.dispose();
      entry.spriteMat.dispose();
    }
    this.entries.length = 0;
    this.pickables.length = 0;
    this.group.clear();
  }
}
