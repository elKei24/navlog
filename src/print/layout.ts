import type { ComponentType } from 'react';
import type { Computed } from '../model/compute';
import type { Aircraft, Navlog } from '../model/types';

/** What every sheet is drawn from. */
export interface SheetProps {
  navlog: Navlog;
  aircraft: Aircraft | undefined;
  computed: Computed;
}

/** The paper a layout is made for. */
export interface Paper {
  /** Value of the CSS `@page` size, e.g. "A4 landscape". */
  size: string;
  /** Width and height of the page in mm, in the orientation it is printed. */
  width: number;
  height: number;
}

export const A4_LANDSCAPE: Paper = { size: 'A4 landscape', width: 297, height: 210 };

/**
 * A way to print a navlog. To add one, write the sheet component with its own stylesheet and
 * list it in `layouts.ts`; the print view takes the switch, the scaling and the page from there.
 */
export interface PrintLayout {
  /** Stored as the pilot's choice; do not change it once released. */
  id: string;
  /** Name on the switch in the print toolbar. */
  label: string;
  /** Tooltip of the switch. */
  title: string;
  /** One sentence in the toolbar on what the layout is for. */
  hint: string;
  paper: Paper;
  /** Draws the sheet. Its root element carries the class `sheet` (see print.css). */
  Sheet: ComponentType<SheetProps>;
}
