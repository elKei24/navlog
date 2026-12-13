// The icons of the map's own buttons. MapLibre controls are plain DOM, so these are markup strings
// in the same style as the React icons in icons.tsx: 24-unit grid, stroked in the text colour.

const icon = (paths: string) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/** A globe, for the satellite imagery. */
export const SATELLITE_ICON = icon(
  '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
);

/** A folded map, for the street map. */
export const MAP_ICON = icon(
  '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
);

/** Mountains, for the topographic map. */
export const TOPO_ICON = icon(
  '<path d="M2 19 8.5 8l4 6.5L15 11l7 8z"/><path d="M11 12.5 8.5 16"/>',
);

/** A tag, for the place names and other labels. */
export const LABELS_ICON = icon(
  '<path d="M3.5 3.5h7.5l9.5 9.5-7.5 7.5L3.5 11z"/><circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none"/>',
);

/** An aeroplane, for the aeronautical overlay. */
export const AIR_ICON = icon(
  '<path d="M10.5 13.5 3 10.5V8.5l7.5 1.5 4-5.5A1.6 1.6 0 0 1 17 5.5l-2.5 5.5 6 2.5v2l-6.5-1.5-1.5 4 2 1.5v1.5l-3.5-1-3.5 1V19l2-1.5z"/>',
);
