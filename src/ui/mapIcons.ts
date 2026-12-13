// The icons of the map's own buttons. MapLibre controls are plain DOM, so these are markup strings
// in the same style as the React icons in icons.tsx: 24-unit grid, stroked in the text colour.

const icon = (paths: string) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/** A satellite with its solar panels, for the satellite imagery. */
export const SATELLITE_ICON = icon(
  '<path d="M8 11.5 12 7.5l4 4-4 4z"/><path d="M4.5 8 8.5 4l3.5 3.5-4 4zM12.5 16l4-4 3.5 3.5-4 4z"/><path d="M10 14 6 18"/><path d="M15 5.5a4 4 0 0 1 3.5 3.5M15.5 2.5a7 7 0 0 1 6 6"/>',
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

/** An aeroplane seen from above, for the aeronautical overlay. */
export const AIR_ICON = icon(
  '<path d="M12 2.5c1 0 1.6 1 1.6 2.2V9l7.4 4.6v2l-7.4-2.3V18l2.2 1.6V21L12 20l-3.8 1v-1.4l2.2-1.6v-4.7L3 15.6v-2L10.4 9V4.7c0-1.2.6-2.2 1.6-2.2z"/>',
);
