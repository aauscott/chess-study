const icons = {
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  flip: 'M7 20V4L3 8m4-4 4 4m6-4v16l-4-4m4 4 4-4',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  graph: 'M3 18l6-7 4 3 8-10M15 4h6v6',
  first: 'M5 5v14M18 5l-7 7 7 7', prev: 'M15 5l-7 7 7 7',
  last: 'M19 5v14M6 5l7 7-7 7', next: 'M9 5l7 7-7 7',
  play: 'M6 4v16l13-8z', pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  close: 'M5 5l14 14M5 19 19 5',
};

export function icon(name) {
  const fill = ['play', 'pause'].includes(name) ? 'currentColor' : 'none';
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${fill}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}

// The same silhouettes are used at score-sheet and full board sizes.
const pieces = {
  p: 'M17 36Q22 31 22 24A9 9 0 1 1 34 24Q34 31 39 36L43 41V47H13V41Z M19 37H37',
  r: 'M11 8H19V15H24V8H32V15H37V8H45V21L39 26V39L44 42V48H12V42L17 39V26L11 21Z M17 26H39 M17 39H39',
  n: 'M10 48V42L15 38Q30 29 28 22L16 31L8 26L17 11L21 10L22 4L31 8Q45 11 43 37L47 42V48Z M15 38H43 M20 17L22 16',
  b: 'M11 48V42Q24 38 22 33Q8 25 23 11L28 6L32 11L26 20L35 14Q45 25 34 33Q32 38 45 42V48Z M21 33H35 M16 41H40',
  q: 'M10 48V42L15 37L8 15L20 24L28 9L36 24L48 15L41 37L46 42V48Z M15 37H41 M13 42H43 M6 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M26 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M46 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  k: 'M28 3V18M22 8H34 M10 48V42L16 37Q1 11 21 16L28 20L35 16Q55 11 40 37L46 42V48Z M16 37H40 M13 42H43 M28 20V32',
};

export function pieceIcon(type, color) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 56 56');
  svg.setAttribute('class', `man ${color}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', pieces[type]);
  svg.append(path);
  return svg;
}
