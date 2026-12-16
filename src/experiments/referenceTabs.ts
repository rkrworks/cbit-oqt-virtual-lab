/**
 * Shared Reference Tabs Component for all 15 Experiments:
 * Renders Theory, Formulas, Apparatus, Precautions, Viva, and Notebook tabs
 * directly from data/experiments.json without inventing any content.
 */
import { Button, Card, Table, Tabs } from '../ui/components/index.js';
import type { ExperimentDefinition } from './types.js';

export interface ReferenceTabsOptions {
  readonly def: ExperimentDefinition;
  readonly trialColumns: readonly string[];
  readonly onNotify: (msg: string) => void;
}

export function buildNotebookSkeleton(
  def: ExperimentDefinition,
  trialColumns: readonly string[]
): string {
  const lines: string[] = [
    `EXPERIMENT ${String(def.number).padStart(2, '0')}: ${def.title.toUpperCase()}`,
    `Course: 26PYC02 (R26) · CBIT Hyderabad · Handbook p.${def.manualPage}`,
    '',
    '1. AIM',
    def.aim,
    '',
    '2. APPARATUS REQUIRED',
    ...def.apparatus.map((a, idx) => `   ${idx + 1}. ${a.name} — ${a.purpose}`),
    '',
    '3. PRINCIPLE & WORKING FORMULAS',
    ...def.formulas.map(
      (f) => `   - ${f.label}: ${f.expression} (${f.unit}) [${f.handbookSection}]`
    ),
    '',
    '4. OBSERVATION TABLE (BLANK SKELETON)',
    `   | ${trialColumns.join(' | ')} |`,
    `   | ${trialColumns.map(() => '---').join(' | ')} |`,
    `   | ${trialColumns.map((_, i) => (i === 0 ? '1' : '   ')).join(' | ')} |`,
    `   | ${trialColumns.map((_, i) => (i === 0 ? '2' : '   ')).join(' | ')} |`,
    `   | ${trialColumns.map((_, i) => (i === 0 ? '3' : '   ')).join(' | ')} |`,
    '',
    '5. PRECAUTIONS',
    ...def.precautions.map((p, idx) => `   ${idx + 1}. ${p}`),
    '',
    '6. RESULT',
    '   Final measured value: _______________________ (with units and error)'
  ];
  return lines.join('\n');
}

export function createExperimentReferenceTabs(opts: ReferenceTabsOptions): HTMLElement {
  const { def, trialColumns, onNotify } = opts;

  // 1. Theory
  const theoryWrap = document.createElement('div');
  theoryWrap.className = 'stack';
  const aimEl = document.createElement('p');
  aimEl.textContent = def.aim;
  const metaEl = document.createElement('p');
  metaEl.className = 'muted-text';
  metaEl.textContent = `Category: ${def.category} · CBIT 26PYC02 Handbook p.${def.manualPage}`;
  const sampleBox = document.createElement('div');
  sampleBox.className = 'reading-display';
  const sampleLbl = document.createElement('span');
  sampleLbl.className = 'reading-display__label';
  sampleLbl.textContent = 'Handbook Illustrative Sample Result';
  const sampleVal = document.createElement('span');
  sampleVal.className = 'reading-display__value';
  sampleVal.textContent = def.sampleResult;
  sampleBox.append(sampleLbl, sampleVal);
  theoryWrap.append(Card('Principle & Objective', [aimEl, metaEl, sampleBox]));

  // 2. Formulas
  const formulasTab = Card(
    'Handbook Formula Sheet',
    def.formulas.map((f) => {
      const box = document.createElement('div');
      box.className = 'formula-item';
      const strong = document.createElement('strong');
      strong.textContent = f.label;
      const code = document.createElement('code');
      code.textContent = f.expression;
      const meta = document.createElement('span');
      meta.className = 'muted-text';
      meta.textContent = `${f.unit} · ${f.handbookSection}`;
      box.append(strong, code, meta);
      return box;
    })
  );

  // 3. Apparatus
  const apparatusTab = Card('Prescribed Apparatus (Handbook Section 2)', [
    Table({
      caption: `Prescribed apparatus for Experiment ${def.number}`,
      columns: ['Instrument', 'Purpose & Handling'],
      rows: def.apparatus.map((a) => [a.name, a.purpose])
    })
  ]);

  // 4. Precautions
  const precList = document.createElement('ul');
  precList.className = 'clean-list';
  for (const p of def.precautions) {
    const li = document.createElement('li');
    li.textContent = p;
    precList.append(li);
  }
  const precTab = Card('Precautions (Handbook Section 11)', [precList]);

  // 5. Viva
  const vivaWrap = document.createElement('div');
  vivaWrap.className = 'stack';
  for (const q of def.viva) {
    const det = document.createElement('details');
    det.className = 'viva-card';
    const sum = document.createElement('summary');
    sum.textContent = `[Part ${q.part} #${q.number}] ${q.question}`;
    const ans = document.createElement('p');
    ans.textContent = q.answer;
    det.append(sum, ans);
    vivaWrap.append(det);
  }
  const vivaTab = Card(`Viva-Voce Q&As (${def.viva.length} from Handbook Section 12)`, [vivaWrap]);

  // 6. Notebook (Exam first-15-minute write-up skeleton)
  const skeletonText = buildNotebookSkeleton(def, trialColumns);
  const pre = document.createElement('pre');
  pre.className = 'notebook-pre';
  pre.textContent = skeletonText;
  const copyBtn = Button({
    label: 'Copy Exam Notebook Skeleton',
    variant: 'primary',
    onClick: () => {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(skeletonText).then(
          () => onNotify('Copied exam notebook skeleton to clipboard.'),
          () => onNotify('Select and copy the notebook text above.')
        );
      } else {
        onNotify('Select and copy the notebook text above.');
      }
    }
  });
  const notebookTab = Card('Exam Record Notebook Skeleton', [copyBtn, pre]);

  return Tabs(
    [
      { id: 'theory', label: 'Theory', content: theoryWrap },
      { id: 'formulas', label: 'Formulas', content: formulasTab },
      { id: 'apparatus', label: 'Apparatus', content: apparatusTab },
      { id: 'precautions', label: 'Precautions', content: precTab },
      { id: 'viva', label: `Viva (${def.viva.length})`, content: vivaTab },
      { id: 'notebook', label: 'Notebook', content: notebookTab }
    ],
    `Experiment ${def.number} reference tabs`
  );
}
