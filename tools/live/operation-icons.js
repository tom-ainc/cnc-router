// Small CAD operation glyphs. Paths are local SVG artwork, not font characters.
const paths = {
  sketch: '<path d="M4 18V5h13M7 17l9-9 3 3-9 9H7zM15 9l3 3"/>',
  solid: '<path d="m12 3 8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10"/>',
  extrude: '<path d="m4 13 8-4 8 4-8 4zM4 13v5l8 4 8-4v-5M12 17v5M12 10V2m-3 3 3-3 3 3"/>',
  revolve: '<path d="M12 3v18M8 6H5v12h3M15 6c7 1 7 11 0 12m0-4v4h4"/>',
  loft: '<path d="m5 5 7-3 7 3-7 3zM3 19l9-4 9 4-9 3zM5 5 3 19M19 5l2 14M12 8v14"/>',
  sweep: '<path d="m3 17 5-3 5 3-5 3zM8 14V8c0-6 12-6 12 0M16 6l4 2 2-4"/>',
  hole: '<path d="m3 8 9-4 9 4v10l-9 4-9-4zM3 8l9 4 9-4M12 12v10"/><ellipse cx="12" cy="8" rx="3" ry="1.5"/>',
  fillet: '<path d="M4 20V4h16M4 15c0-7 4-11 11-11M9 20v-6a5 5 0 0 1 5-5h6"/>',
  chamfer: '<path d="M4 20V4h16M4 14 14 4M9 20v-6l5-5h6"/>',
  shell: '<path d="m3 8 9-5 9 5v10l-9 4-9-4zM7 9l5-3 5 3-5 3zM3 8l9 7 9-7M12 15v7"/>',
  boolean: '<rect x="3" y="4" width="12" height="12" rx="1"/><rect x="9" y="10" width="12" height="12" rx="1"/><path d="M10 12h4m-2-2v4"/>',
  cut: '<path d="M4 4h16v16H4zM9 4v11h11M7 8h7"/>',
  move: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="1"/><path d="M16 5V3H3v13h2"/>',
  mirror: '<path d="M12 2v20M8 6 3 18h5zM16 6l5 12h-5z"/>',
  split: '<path d="M3 4h7v16H3zM14 4h7v16h-7zM12 1v3m0 4v3m0 4v3m0 3v2"/>',
  feature: '<path d="m12 3 9 9-9 9-9-9zM8 12h8M12 8v8"/>',
};
export function operationKind(operation) {
  const name = operation.split('.').at(-1);
  if (name.includes('extrude')) return 'extrude';
  if (name.includes('revolve')) return 'revolve';
  if (name.includes('loft')) return 'loft';
  if (name.includes('sweep')) return 'sweep';
  if (name.includes('hole')) return 'hole';
  if (name.includes('fillet')) return 'fillet';
  if (name.includes('chamfer')) return 'chamfer';
  if (/shell|thicken|offset/.test(name)) return 'shell';
  if (/difference|cut|__sub__/.test(name)) return 'cut';
  if (/union|fuse|intersect|exclusive|__add__|__and__/.test(name)) return 'boolean';
  if (/mirror/.test(name)) return 'mirror';
  if (/fork/.test(name)) return 'copy';
  if (/split/.test(name)) return 'split';
  if (/placed|move|translated|rotated|align|scaled/.test(name)) return 'move';
  if (operation.startsWith('Sketch.')) return 'sketch';
  if (/cuboid|cylinder|cone|sphere|torus/.test(name)) return 'solid';
  return 'feature';
}
export function operationIcon(operation) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${paths[operationKind(operation)]}</svg>`;
}

export function operationLabel(feature) {
  if(feature.operation==='Sketch.profile')return 'Sketch';
  const mode=feature.parameters?.operation;
  if(feature.operation==='Sketch.extrude' && ['join','cut'].includes(mode))return `Extrude · ${mode==='cut'?'Cut':'Join'}`;
  return feature.operation;
}
