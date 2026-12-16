export interface FieldOptions {
  readonly id: string;
  readonly label: string;
  readonly unit?: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly onInput: (value: number) => void;
}

export interface FieldHandle {
  readonly element: HTMLDivElement;
  readonly input: HTMLInputElement;
  setValue(value: number): void;
}

export function Field(opts: FieldOptions): FieldHandle {
  const wrap = document.createElement('div');
  wrap.className = 'field';

  const header = document.createElement('div');
  header.className = 'field__header';

  const label = document.createElement('label');
  label.htmlFor = opts.id;
  label.textContent = opts.label;

  const valueOut = document.createElement('output');
  valueOut.setAttribute('for', opts.id);
  valueOut.className = 'field__output';
  valueOut.textContent = `${opts.value}${opts.unit ? ` ${opts.unit}` : ''}`;

  const input = document.createElement('input');
  input.id = opts.id;
  input.type = 'range';
  input.min = String(opts.min);
  input.max = String(opts.max);
  input.step = String(opts.step);
  input.value = String(opts.value);
  input.className = 'field__range';

  input.addEventListener('input', () => {
    const num = Number.parseFloat(input.value);
    valueOut.textContent = `${num}${opts.unit ? ` ${opts.unit}` : ''}`;
    opts.onInput(num);
  });

  header.append(label, valueOut);
  wrap.append(header, input);

  return {
    element: wrap,
    input,
    setValue(v: number) {
      input.value = String(v);
      valueOut.textContent = `${v}${opts.unit ? ` ${opts.unit}` : ''}`;
    }
  };
}
