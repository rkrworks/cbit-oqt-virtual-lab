/**
 * Shared factory for "planned" experiment stubs (Experiments 02–15).
 * Displays full handbook metadata (Aim, Apparatus, Manual Discrepancy box if present,
 * Formulas, Precautions, and Viva Q&As) while marking status as "planned".
 */
import { loadExperiments } from '../core/data/loadExperiments.js';
import { Card, StatusBadge, Table, Tabs } from '../ui/components/index.js';
import type { ExperimentContext, ExperimentDefinition, ExperimentInstance } from './types.js';

export function createPlannedExperimentDefinition(expId: string): ExperimentDefinition {
  const catalog = loadExperiments();
  const record = catalog.experiments.find((e) => e.id === expId);
  if (!record) {
    throw new Error(`Missing metadata for ${expId} in data/experiments.json`);
  }

  return {
    ...record,
    mount(ctx: ExperimentContext): ExperimentInstance {
      const root = document.createElement('div');
      root.className = 'exp-page';

      const header = document.createElement('header');
      header.className = 'exp-header';
      const badges = document.createElement('div');
      badges.className = 'btn-row';
      badges.append(
        StatusBadge(`EXPERIMENT ${record.number}`),
        StatusBadge(record.category),
        StatusBadge(`Handbook p.${record.manualPage}`),
        StatusBadge('PLANNED', 'warning')
      );
      const h1 = document.createElement('h1');
      h1.textContent = record.title;
      const aimP = document.createElement('p');
      aimP.className = 'aim-box';
      aimP.innerHTML = '<strong>Aim:</strong> ';
      aimP.append(document.createTextNode(record.aim));
      header.append(badges, h1, aimP);
      root.append(header);

      if (record.manualDiscrepancy) {
        const disc = document.createElement('aside');
        disc.className = 'discrepancy-box';
        const dh = document.createElement('h2');
        dh.textContent = `⚠ ${record.manualDiscrepancy.title}`;
        const dp = document.createElement('p');
        dp.textContent = record.manualDiscrepancy.body;
        disc.append(dh, dp);
        root.append(disc);
      }

      const notice = Card('Interactive 3D Workbench — Status: Planned', [
        (() => {
          const p = document.createElement('p');
          p.textContent =
            'This experiment is registered with complete handbook metadata, apparatus, formulas, precautions, and viva Q&As. Its interactive 3D apparatus and physics simulator will be added on top of this foundation (see docs/CONTRIBUTING.md).';
          return p;
        })()
      ]);

      const apparatusTab = Card('Prescribed Apparatus (Handbook Section 2)', [
        Table({
          caption: `Prescribed apparatus for ${record.title}`,
          columns: ['Instrument', 'Purpose & Handling'],
          rows: record.apparatus.map((a) => [a.name, a.purpose])
        })
      ]);

      const formulasTab = Card(
        'Handbook Formula Sheet',
        record.formulas.map((f) => {
          const box = document.createElement('div');
          box.className = 'formula-item';
          box.innerHTML = `<strong>${f.label}</strong><code>${f.expression}</code><span class="muted-text">${f.unit} · ${f.handbookSection}</span>`;
          return box;
        })
      );

      const precList = document.createElement('ul');
      precList.className = 'clean-list';
      for (const pr of record.precautions) {
        const li = document.createElement('li');
        li.textContent = pr;
        precList.append(li);
      }
      const precTab = Card('Precautions (Handbook Section 11)', [precList]);

      const vivaWrap = document.createElement('div');
      vivaWrap.className = 'stack';
      for (const q of record.viva) {
        const det = document.createElement('details');
        det.className = 'viva-card';
        const sum = document.createElement('summary');
        sum.textContent = `[Part ${q.part} #${q.number}] ${q.question}`;
        const ans = document.createElement('p');
        ans.textContent = q.answer;
        det.append(sum, ans);
        vivaWrap.append(det);
      }
      const vivaTab = Card(`Viva-Voce Q&As (${record.viva.length})`, [vivaWrap]);

      root.append(
        notice,
        Tabs(
          [
            { id: 'apparatus', label: 'Apparatus', content: apparatusTab },
            { id: 'formulas', label: 'Formulas', content: formulasTab },
            { id: 'precautions', label: 'Precautions', content: precTab },
            { id: 'viva', label: `Viva (${record.viva.length})`, content: vivaTab }
          ],
          `${record.title} sections`
        )
      );

      ctx.container.append(root);

      return {
        setParameter() {
          /* planned stub */
        },
        takeReading() {
          return [];
        },
        getDiagram() {
          return null;
        },
        dispose() {
          root.remove();
        }
      };
    }
  };
}
