import { ClassicSheet } from './ClassicSheet';
import { KneeboardSheet } from './KneeboardSheet';
import { A4_LANDSCAPE, type PrintLayout } from './layout';

/** The print layouts in the order of the switch. The first is the default. */
export const PRINT_LAYOUTS: readonly [PrintLayout, ...PrintLayout[]] = [
  {
    id: 'classic',
    label: 'Classic',
    title: 'The paper form with every planning value',
    hint: 'The full form, for planning and filing.',
    paper: A4_LANDSCAPE,
    Sheet: ClassicSheet,
  },
  {
    id: 'kneeboard',
    label: 'Kneeboard',
    title: 'Only what is needed in flight',
    hint: 'For the flight: fold in the middle to A5.',
    paper: A4_LANDSCAPE,
    Sheet: KneeboardSheet,
  },
];

/** The layout with the given id, or the default for an unknown or missing one. */
export const printLayout = (id: string | null): PrintLayout =>
  PRINT_LAYOUTS.find((l) => l.id === id) ?? PRINT_LAYOUTS[0];

/** The layout the print view opens with: the one chosen last, there or in the settings. */
export const PRINT_LAYOUT_KEY = 'navlog.printLayout';
export const readPrintLayout = () => printLayout(localStorage.getItem(PRINT_LAYOUT_KEY));
export const storePrintLayout = (id: string) => localStorage.setItem(PRINT_LAYOUT_KEY, id);
