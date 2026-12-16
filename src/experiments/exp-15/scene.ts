/**
 * Experiment 15: Particle in a 1D Infinite Potential Box — Computational 3D Visualiser
 * Honest non-physical numerical simulation: solves H*psi = E*psi via Jacobi symmetric
 * tridiagonal diagonalization and renders 3D potential well walls, quantized energy rungs,
 * live 3D psi_n(x) and |psi_n(x)|^2 ribbons, interior node spheres, plus labelled
 * Python / numpy / scipy.linalg.eigh / matplotlib.pyplot compute modules.
 */
import * as THREE from 'three';
import type { ApparatusItem } from '../../core/data/schemas.js';
import { createReading } from '../../core/readings/reading.js';
import {
  BENCH_CAMERA_PRESETS,
  createDigitalMeter,
  createLabScene,
  type LabSceneHandle
} from '../../core/scene3d/index.js';
import { EXP15_DEFAULTS, solveFiniteDifference1DBox, type PotentialBoxParams } from './physics.js';

export interface Exp15SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly apparatus: readonly ApparatusItem[];
  readonly renderer?: THREE.WebGLRenderer;
  readonly onSelectPart?: (part: ApparatusItem) => void;
  readonly onParameterChange?: (key: string, value: number) => void;
  readonly onTriggerAction?: () => void;
  readonly onWebGLUnavailable?: () => void;
}

const MAX_GRID = 70;

function createRibbonGeometry(depthZ: number): {
  readonly geo: THREE.BufferGeometry;
  updatePoints: (
    xs: readonly number[],
    ys: readonly number[],
    boxWidthNm: number,
    scaleX: number,
    baseY: number,
    scaleY: number
  ) => void;
} {
  const vertCount = MAX_GRID * 2;
  const positions = new Float32Array(vertCount * 3);
  const indices: number[] = [];
  for (let i = 0; i < MAX_GRID - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = (i + 1) * 2;
    const d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setIndex(indices);

  const updatePoints = (
    xs: readonly number[],
    ys: readonly number[],
    boxWidthNm: number,
    scaleX: number,
    baseY: number,
    scaleY: number
  ) => {
    const count = Math.min(MAX_GRID, xs.length, ys.length);
    for (let i = 0; i < count; i++) {
      const xWorld = ((xs[i] ?? 0) / Math.max(0.1, boxWidthNm) - 0.5) * scaleX;
      const yWorld = baseY + (ys[i] ?? 0) * scaleY;
      const idx0 = i * 6;
      positions[idx0] = xWorld;
      positions[idx0 + 1] = yWorld;
      positions[idx0 + 2] = -depthZ / 2;
      positions[idx0 + 3] = xWorld;
      positions[idx0 + 4] = yWorld;
      positions[idx0 + 5] = depthZ / 2;
    }
    posAttr.needsUpdate = true;
    geo.setDrawRange(0, Math.max(0, (count - 1) * 6));
    geo.computeVertexNormals();
  };

  return { geo, updatePoints };
}

export function createExp15Scene(opts: Exp15SceneOptions): LabSceneHandle<PotentialBoxParams> {
  return createLabScene<PotentialBoxParams>({
    canvas: opts.canvas,
    apparatus: opts.apparatus,
    renderer: opts.renderer,
    onSelectPart: opts.onSelectPart,
    onWebGLUnavailable: opts.onWebGLUnavailable,
    cameraPresets: BENCH_CAMERA_PRESETS,
    build: (ctx) => {
      const { palette } = ctx;
      let latestParams: PotentialBoxParams = { ...EXP15_DEFAULTS };

      // Dynamic matplotlib 2D projection CanvasTexture
      const plotCanvas = document.createElement('canvas');
      plotCanvas.width = 512;
      plotCanvas.height = 256;
      const plotCtx = plotCanvas.getContext('2d');
      const plotTex = new THREE.CanvasTexture(plotCanvas);
      ctx.registerDisposable(plotTex);

      // 3D Potential Box chamber + dynamic eigenstate ribbons (center showcase)
      const wellGroup = new THREE.Group();
      wellGroup.position.set(0, 0.14, 0);

      const wallGeo = new THREE.BoxGeometry(0.08, 1.38, 0.62);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        transparent: true,
        opacity: 0.55,
        roughness: 0.3
      });
      const wallL = new THREE.Mesh(wallGeo, wallMat);
      wallL.position.set(-0.75, 0.69, 0);
      const wallR = new THREE.Mesh(wallGeo, wallMat);
      wallR.position.set(0.75, 0.69, 0);

      const floorGeo = new THREE.BoxGeometry(1.58, 0.04, 0.62);
      const floorMesh = new THREE.Mesh(floorGeo, palette.darkMetal);
      floorMesh.position.y = 0.02;

      // 5 horizontal Energy level bars (Instanced-like tiny array of 5 meshes so active highlights cleanly)
      const rungGeo = new THREE.BoxGeometry(1.42, 0.018, 0.04);
      const rungMats = [1, 2, 3, 4, 5].map(
        () =>
          new THREE.MeshBasicMaterial({
            color: 0x64748b,
            transparent: true,
            opacity: 0.72
          })
      );
      const rungs = rungMats.map((m, idx) => {
        const bar = new THREE.Mesh(rungGeo, m);
        bar.position.set(0, 0.18 + (((idx + 1) * (idx + 1)) / 25) * 1.05, -0.26);
        return bar;
      });

      // Dynamic 3D wavefunction psi(x) and probability density |psi(x)|^2 ribbons
      const psiRibbon = createRibbonGeometry(0.18);
      const psiMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.4,
        side: THREE.DoubleSide,
        roughness: 0.35
      });
      const psiMesh = new THREE.Mesh(psiRibbon.geo, psiMat);

      const probRibbon = createRibbonGeometry(0.28);
      const probMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        roughness: 0.4
      });
      const probMesh = new THREE.Mesh(probRibbon.geo, probMat);

      // Node markers (max 4 interior nodes for n=1..5)
      const nodeGeo = new THREE.SphereGeometry(0.032, 12, 12);
      const nodeInst = new THREE.InstancedMesh(nodeGeo, palette.accentRed, 4);
      nodeInst.count = 0;

      // PC / Jupyter workstation console alongside the 1D box visualiser (app-1)
      const pcBaseGeo = new THREE.BoxGeometry(0.48, 0.05, 0.34);
      const pcBase = new THREE.Mesh(pcBaseGeo, palette.castIron);
      pcBase.position.set(-1.28, -0.1, 0.18);
      const screenFrameGeo = new THREE.BoxGeometry(0.56, 0.38, 0.04);
      const screenFrame = new THREE.Mesh(screenFrameGeo, palette.plasticDark);
      screenFrame.position.set(-1.28, 0.2, 0.08);
      screenFrame.rotation.y = 0.28;

      wellGroup.add(
        wallL,
        wallR,
        floorMesh,
        ...rungs,
        psiMesh,
        probMesh,
        nodeInst,
        pcBase,
        screenFrame
      );
      ctx.registerDisposable(
        wallGeo,
        wallMat,
        floorGeo,
        rungGeo,
        psiRibbon.geo,
        psiMat,
        probRibbon.geo,
        probMat,
        nodeGeo,
        pcBaseGeo,
        screenFrameGeo,
        ...rungMats
      );
      ctx.registerPart({
        item: ctx.getPartByIndex(0),
        object: wellGroup,
        codePartName: 'computeWorkstationGroup',
        anchorOffset: [0, 1.56, 0]
      });

      // 2. numpy Library (Discretization grid markers along well base) (app-2)
      const numpyGroup = new THREE.Group();
      numpyGroup.position.set(0, 0.17, 0.24);
      const npTickGeo = new THREE.BoxGeometry(0.012, 0.032, 0.04);
      const npTicks = new THREE.InstancedMesh(npTickGeo, palette.accentGreen, MAX_GRID);
      const npBadge = createDigitalMeter({
        title: 'numpy Discretization',
        initialText: 'N = 40 pts',
        unit: 'dx = 0.0244 nm',
        accentColor: '#4ade80',
        palette
      });
      npBadge.group.position.set(-0.82, -0.17, 0.56);
      numpyGroup.add(npTicks, npBadge.group);
      ctx.registerDisposable(npTickGeo, npBadge);
      ctx.registerPart({
        item: ctx.getPartByIndex(1),
        object: numpyGroup,
        codePartName: 'numpyDiscretizationGridGroup',
        anchorOffset: [-0.82, 0.55, 0.56]
      });

      // 3. scipy.linalg (eigh) Solver Module (app-3)
      const scipyGroup = new THREE.Group();
      scipyGroup.position.set(0.82, 0, 0.8);
      const eighMeter = createDigitalMeter({
        title: 'scipy.linalg.eigh (Comp.)',
        initialText: 'E1 = 0.3760 eV',
        unit: 'Nodes=0 | Err=0.04%',
        accentColor: '#38bdf8',
        palette
      });
      scipyGroup.add(eighMeter.group);
      ctx.registerDisposable(eighMeter);
      ctx.registerPart({
        item: ctx.getPartByIndex(2),
        object: scipyGroup,
        codePartName: 'scipyEighSolverGroup',
        anchorOffset: [0, 0.72, 0]
      });

      // 4. matplotlib.pyplot Library (CanvasTexture plot board) (app-4)
      const mplGroup = new THREE.Group();
      mplGroup.position.set(1.35, 0.58, -0.25);
      mplGroup.rotation.y = -0.35;
      const boardGeo = new THREE.BoxGeometry(1.16, 0.64, 0.04);
      const board = new THREE.Mesh(boardGeo, palette.plasticDark);
      const plotMat = new THREE.MeshBasicMaterial({ map: plotTex });
      const plotPlaneGeo = new THREE.PlaneGeometry(1.08, 0.54);
      const plotPlane = new THREE.Mesh(plotPlaneGeo, plotMat);
      plotPlane.position.z = 0.025;
      mplGroup.add(board, plotPlane);
      ctx.registerDisposable(boardGeo, plotPlaneGeo, plotMat);
      ctx.registerPart({
        item: ctx.getPartByIndex(3),
        object: mplGroup,
        codePartName: 'matplotlibPlotterGroup',
        anchorOffset: [0, 0.5, 0]
      });

      const dummy = new THREE.Object3D();

      const updateVisualiser = (p: PotentialBoxParams) => {
        latestParams = p;
        const states = solveFiniteDifference1DBox(p, 5);
        const nIdx = Math.max(0, Math.min(states.length - 1, Math.round(p.quantumNumberN) - 1));
        const active = states[nIdx];
        if (!active) return;

        // Scale visual width gently from 0.85 to 1.8 units for L=0.4..2.0 nm
        const worldWidth = 0.85 + ((p.boxWidthNm - 0.4) / 1.6) * 0.95;
        wallL.position.x = -worldWidth / 2 - 0.04;
        wallR.position.x = worldWidth / 2 + 0.04;
        floorMesh.scale.x = worldWidth / 1.5;

        // Energy rungs & highlight active eigenstate
        const maxE = states[states.length - 1]?.numericalEnergyEv ?? 1;
        let activeLevelY = 0.24;
        states.forEach((st, idx) => {
          const bar = rungs[idx];
          const mat = rungMats[idx];
          if (!bar || !mat) return;
          const yLevel = 0.16 + (st.numericalEnergyEv / Math.max(0.01, maxE)) * 1.05;
          bar.position.y = yLevel;
          bar.scale.x = worldWidth / 1.48;
          const isActive = st.n === active.n;
          mat.color.setHex(isActive ? 0x38bdf8 : 0x64748b);
          mat.opacity = isActive ? 1.0 : 0.45;
          if (isActive) activeLevelY = yLevel;
        });

        // Update 3D psi_n(x) and |psi_n(x)|^2 ribbons centered on active energy level
        const maxPsi = Math.max(0.01, ...active.psiNorm.map((v) => Math.abs(v)));
        const maxProb = Math.max(0.01, ...active.probDensityPerNm);
        psiRibbon.updatePoints(
          active.xNm,
          active.psiNorm.map((v) => v / maxPsi),
          p.boxWidthNm,
          worldWidth - 0.04,
          activeLevelY,
          0.18
        );
        probRibbon.updatePoints(
          active.xNm,
          active.probDensityPerNm.map((v) => v / maxProb),
          p.boxWidthNm,
          worldWidth - 0.04,
          0.06,
          0.2
        );

        // Update interior node spheres
        const nodeCount = Math.min(4, Math.max(0, active.interiorNodes));
        nodeInst.count = nodeCount;
        for (let k = 1; k <= nodeCount; k++) {
          const frac = k / active.n;
          const nx = (frac - 0.5) * (worldWidth - 0.04);
          dummy.position.set(nx, activeLevelY, 0);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          nodeInst.setMatrixAt(k - 1, dummy.matrix);
        }
        nodeInst.instanceMatrix.needsUpdate = true;

        // numpy grid ticks along floor
        const gridCount = Math.min(MAX_GRID, active.xNm.length);
        npTicks.count = gridCount;
        for (let i = 0; i < gridCount; i++) {
          const xNorm = (active.xNm[i] ?? 0) / p.boxWidthNm;
          dummy.position.set((xNorm - 0.5) * (worldWidth - 0.04), 0, 0);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          npTicks.setMatrixAt(i, dummy.matrix);
        }
        npTicks.instanceMatrix.needsUpdate = true;

        const dxNm = p.boxWidthNm / (Math.round(p.gridPointsN) + 1);
        npBadge.setReading(`N = ${Math.round(p.gridPointsN)}`, `dx = ${dxNm.toFixed(4)} nm`);
        eighMeter.setReading(
          `E${active.n} = ${active.numericalEnergyEv.toFixed(4)} eV`,
          `Ana=${active.analyticalEnergyEv.toFixed(4)} | Err=${active.percentError.toFixed(2)}%`
        );

        // Draw 2D matplotlib plot canvas
        if (plotCtx) {
          const w = 512;
          const h = 256;
          plotCtx.fillStyle = '#090d16';
          plotCtx.fillRect(0, 0, w, h);

          // Axes
          plotCtx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          plotCtx.lineWidth = 1;
          plotCtx.beginPath();
          plotCtx.moveTo(42, 132);
          plotCtx.lineTo(w - 24, 132);
          plotCtx.moveTo(42, 24);
          plotCtx.lineTo(42, 212);
          plotCtx.stroke();

          // Plot psi_n (cyan)
          plotCtx.strokeStyle = '#38bdf8';
          plotCtx.lineWidth = 2.5;
          plotCtx.beginPath();
          active.xNm.forEach((xv, i) => {
            const px = 42 + (xv / p.boxWidthNm) * (w - 66);
            const py = 132 - ((active.psiNorm[i] ?? 0) / maxPsi) * 68;
            if (i === 0) plotCtx.moveTo(px, py);
            else plotCtx.lineTo(px, py);
          });
          plotCtx.stroke();

          // Plot |psi_n|^2 (amber)
          plotCtx.strokeStyle = '#f59e0b';
          plotCtx.lineWidth = 2;
          plotCtx.beginPath();
          active.xNm.forEach((xv, i) => {
            const px = 42 + (xv / p.boxWidthNm) * (w - 66);
            const py = 205 - ((active.probDensityPerNm[i] ?? 0) / maxProb) * 64;
            if (i === 0) plotCtx.moveTo(px, py);
            else plotCtx.lineTo(px, py);
          });
          plotCtx.stroke();

          plotCtx.fillStyle = '#e2e8f0';
          plotCtx.font = 'bold 13px monospace';
          plotCtx.textAlign = 'center';
          plotCtx.fillText(
            `COMPUTATIONAL MODEL (NOT PHYSICAL) | ψ_${active.n}(x) & |ψ_${active.n}|²`,
            w / 2,
            238
          );
          plotTex.needsUpdate = true;
        }
      };

      updateVisualiser(latestParams);
      ctx.setUpdater(updateVisualiser);

      ctx.setReadingsProvider(() => {
        const states = solveFiniteDifference1DBox(latestParams, 5);
        const nIdx = Math.max(
          0,
          Math.min(states.length - 1, Math.round(latestParams.quantumNumberN) - 1)
        );
        const active = states[nIdx];
        if (!active) return [];
        return [
          createReading({
            value: Number(active.numericalEnergyEv.toFixed(4)),
            unit: 'eV',
            source: 'simulated',
            label: `Numerical Eigenvalue E_${active.n} (Matrix)`
          }),
          createReading({
            value: Number(active.analyticalEnergyEv.toFixed(4)),
            unit: 'eV',
            source: 'simulated',
            label: `Analytical Eigenvalue E_${active.n}`
          })
        ];
      });
    }
  });
}
