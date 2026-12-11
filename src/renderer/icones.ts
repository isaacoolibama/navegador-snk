/** Ícones de traço usados em mais de um lugar, no mesmo desenho de 16 px dos demais. */
const DESENHOS = {
  mais: '<path d="M8 3.5v9M3.5 8h9" />',
  lixeira: '<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M7 7v4M9 7v4" />',
} as const;

export function icone(nome: keyof typeof DESENHOS, classe = 'icone-traco'): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', classe);
  svg.innerHTML = DESENHOS[nome];
  return svg;
}
