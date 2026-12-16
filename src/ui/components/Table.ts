export interface TableOptions {
  readonly caption: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly (string | Node)[])[];
}

export function Table(opts: TableOptions): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'table-wrap';

  const table = document.createElement('table');
  table.className = 'data-table';

  const caption = document.createElement('caption');
  caption.className = 'sr-only';
  caption.textContent = opts.caption;

  const thead = document.createElement('thead');
  const headTr = document.createElement('tr');
  for (const col of opts.columns) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = col;
    headTr.append(th);
  }
  thead.append(headTr);

  const tbody = document.createElement('tbody');
  for (const row of opts.rows) {
    const tr = document.createElement('tr');
    for (const cell of row) {
      const td = document.createElement('td');
      if (typeof cell === 'string') {
        td.textContent = cell;
      } else {
        td.append(cell);
      }
      tr.append(td);
    }
    tbody.append(tr);
  }

  table.append(caption, thead, tbody);
  wrap.append(table);
  return wrap;
}
