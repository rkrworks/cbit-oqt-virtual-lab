export function Card(title?: string, children: readonly Node[] = []): HTMLElement {
  const section = document.createElement('section');
  section.className = 'card';
  if (title) {
    const h = document.createElement('h2');
    h.className = 'card__title';
    h.textContent = title;
    section.append(h);
  }
  for (const child of children) {
    section.append(child);
  }
  return section;
}
