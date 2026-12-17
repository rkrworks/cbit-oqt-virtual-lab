/**
 * Accessible 3D Scene Viewport Component:
 * Hosts the WebGL canvas inside .scene-stage with an overlaid camera-preset row
 * (Front, Top, Side, Close-up, Reset), 3D label visibility toggle, loading indicator,
 * keyboard-accessible apparatus part buttons, live part purpose inspector, WebGL
 * fallback notice, and text alternative.
 */
import type { ApparatusItem } from '../../core/data/schemas.js';
import type { CameraPreset, LabSceneHandle } from '../../core/scene3d/index.js';
import { ProvenanceBadge } from './Badge.js';
import { Button } from './Button.js';

export interface SceneViewportOptions {
  readonly title: string;
  readonly apparatus: readonly ApparatusItem[];
  readonly canvasAriaLabel: string;
  readonly badgeSource?: 'simulated' | 'sample' | 'real';
  readonly altId?: string;
  readonly extraNote?: string;
}

export interface SceneViewportHandle {
  readonly element: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  bindScene<T>(handle: LabSceneHandle<T>): void;
  showSelectedPart(part: ApparatusItem): void;
  setTextAlternative(text: string): void;
  showWebGLFallback(): void;
  dispose(): void;
}

const PRESETS: readonly { readonly id: CameraPreset; readonly label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'top', label: 'Top' },
  { id: 'side', label: 'Side' },
  { id: 'closeup', label: 'Close-up' },
  { id: 'reset', label: 'Reset View' }
];

export function SceneViewport(opts: SceneViewportOptions): SceneViewportHandle {
  const card = document.createElement('section');
  card.className = 'card';

  const titleRow = document.createElement('div');
  titleRow.className = 'row-between';
  const h2 = document.createElement('h2');
  h2.className = 'card__title';
  h2.textContent = opts.title;
  titleRow.append(h2, ProvenanceBadge(opts.badgeSource ?? 'simulated'));

  const stage = document.createElement('div');
  stage.className = 'scene-stage';
  stage.dataset.webgl = 'pending';

  const canvas = document.createElement('canvas');
  canvas.className = 'scene-canvas';
  canvas.width = 600;
  canvas.height = 380;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', opts.canvasAriaLabel);

  const loadingNote = document.createElement('div');
  loadingNote.className = 'scene-loading';
  loadingNote.setAttribute('role', 'status');
  loadingNote.textContent = 'Loading 3D apparatus scene…';

  const fallbackNote = document.createElement('div');
  fallbackNote.className = 'webgl-fallback-note';
  fallbackNote.hidden = true;
  fallbackNote.setAttribute('role', 'status');
  fallbackNote.textContent =
    '3D WebGL viewport unavailable in this browser context; full interactive readings, apparatus details, and text description remain active below.';

  const toolbar = document.createElement('div');
  toolbar.className = 'scene-overlay-bar';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', `${opts.title} camera and label controls`);

  let boundScene: LabSceneHandle<unknown> | null = null;
  let labelsVisible = true;

  for (const preset of PRESETS) {
    const btn = Button({
      label: preset.label,
      ariaLabel: `Set camera view to ${preset.label}`,
      onClick: () => {
        boundScene?.setCamera(preset.id);
      }
    });
    btn.classList.add('btn--compact');
    toolbar.append(btn);
  }

  const labelToggle = Button({
    label: 'Labels: On',
    ariaLabel: 'Toggle 3D apparatus labels on or off',
    onClick: () => {
      labelsVisible = !labelsVisible;
      labelToggle.textContent = labelsVisible ? 'Labels: On' : 'Labels: Off';
      labelToggle.setAttribute('aria-pressed', String(labelsVisible));
      boundScene?.setLabelsVisible(labelsVisible);
    }
  });
  labelToggle.setAttribute('aria-pressed', 'true');
  labelToggle.classList.add('btn--compact');
  toolbar.append(labelToggle);

  stage.append(canvas, loadingNote, fallbackNote, toolbar);

  // Keyboard-accessible apparatus part buttons (one per handbook apparatus item)
  const partsRow = document.createElement('div');
  partsRow.className = 'part-chips';
  partsRow.setAttribute('role', 'group');
  partsRow.setAttribute('aria-label', 'Inspect apparatus parts');

  const partButtons = new Map<string, HTMLButtonElement>();
  const inspector = document.createElement('p');
  inspector.className = 'part-inspector';
  inspector.setAttribute('aria-live', 'polite');
  inspector.textContent =
    'Click any 3D apparatus part or button below to inspect its handbook purpose.';

  const showSelectedPart = (part: ApparatusItem) => {
    inspector.textContent = `${part.name}: ${part.purpose}`;
    for (const [id, b] of partButtons) {
      b.classList.toggle('part-chip--active', id === part.id);
      b.setAttribute('aria-pressed', String(id === part.id));
    }
  };

  for (const item of opts.apparatus) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'part-chip';
    chip.textContent = item.name;
    chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => {
      boundScene?.selectPart(item.id);
      showSelectedPart(item);
    });
    partButtons.set(item.id, chip);
    partsRow.append(chip);
  }

  const altText = document.createElement('p');
  altText.className = 'muted-text scene-alt-text';
  if (opts.altId) altText.id = opts.altId;

  card.append(titleRow, stage, partsRow, inspector, altText);
  if (opts.extraNote) {
    const extra = document.createElement('p');
    extra.className = 'muted-text';
    extra.textContent = opts.extraNote;
    card.append(extra);
  }

  return {
    element: card,
    canvas,
    bindScene<T>(handle: LabSceneHandle<T>) {
      boundScene = handle as LabSceneHandle<unknown>;
      loadingNote.hidden = true;
      const webglOn = handle.getStats().webglAvailable;
      stage.dataset.webgl = webglOn ? 'true' : 'false';
      if (!webglOn) {
        fallbackNote.hidden = false;
      }
    },
    showSelectedPart,
    setTextAlternative(text: string) {
      altText.textContent = text;
    },
    showWebGLFallback() {
      loadingNote.hidden = true;
      stage.dataset.webgl = 'false';
      fallbackNote.hidden = false;
    },
    dispose() {
      boundScene = null;
    }
  };
}
