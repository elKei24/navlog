// Export and import of the stored data as JSON files.

import type { Aircraft, Database, Navlog } from './types';
import { upgradeAircraft, upgradeNavlog } from './upgrade';

export interface TransferFile {
  format: 'navlog';
  version: 1;
  exportedAt: string;
  aircraft: Aircraft[];
  navlogs: Navlog[];
}

export function serialize(data: { aircraft?: Aircraft[]; navlogs?: Navlog[] }): string {
  const file: TransferFile = {
    format: 'navlog',
    version: 1,
    exportedAt: new Date().toISOString(),
    aircraft: data.aircraft ?? [],
    navlogs: data.navlogs ?? [],
  };
  return JSON.stringify(file, null, 1);
}

/** A navlog together with the aircraft it uses, so the file stands on its own. */
export function navlogBundle(
  navlog: Navlog,
  aircraft: Aircraft[],
): { aircraft: Aircraft[]; navlogs: Navlog[] } {
  return { aircraft: aircraft.filter((a) => a.id === navlog.aircraftId), navlogs: [navlog] };
}

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

function checkAircraft(x: unknown): Aircraft {
  if (!isRecord(x) || typeof x.id !== 'string' || typeof x.registration !== 'string')
    throw new Error('Invalid aircraft entry');
  if (!Array.isArray(x.deviationCard))
    throw new Error(`Aircraft ${x.registration} has no deviation card`);
  return upgradeAircraft(x as unknown as Aircraft);
}

function checkNavlog(x: unknown): Navlog {
  if (!isRecord(x) || typeof x.id !== 'string' || !Array.isArray(x.waypoints))
    throw new Error('Invalid navlog entry');
  for (const w of x.waypoints) {
    if (
      !isRecord(w) ||
      typeof w.id !== 'string' ||
      typeof w.lat !== 'number' ||
      typeof w.lon !== 'number'
    )
      throw new Error(`Invalid waypoint in navlog ${String(x.title)}`);
    if (typeof w.altitude !== 'number') w.altitude = null;
  }
  return upgradeNavlog(x as unknown as Navlog);
}

/** Parses an exported file or a raw database. Throws with a readable message on bad input. */
export function parse(text: string): Pick<Database, 'aircraft' | 'navlogs'> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON');
  }
  if (!isRecord(raw)) throw new Error('The file does not contain navlog data');
  if (raw.format !== undefined && raw.format !== 'navlog')
    throw new Error('The file was not exported from this app');
  if (raw.version !== undefined && raw.version !== 1)
    throw new Error(`Unsupported file version ${JSON.stringify(raw.version)}`);
  const aircraft = Array.isArray(raw.aircraft) ? raw.aircraft.map(checkAircraft) : [];
  const navlogs = Array.isArray(raw.navlogs) ? raw.navlogs.map(checkNavlog) : [];
  if (aircraft.length === 0 && navlogs.length === 0)
    throw new Error('The file contains no aircraft and no navlogs');
  return { aircraft, navlogs };
}

// The File System Access API (Chromium browsers on the desktop) lets the user pick where a file
// goes. TypeScript does not type the picker yet, so the few bits used here are declared.
interface SavePicker {
  (options: {
    suggestedName: string;
    id?: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }): Promise<{ name: string; createWritable(): Promise<FileSystemWritableFileStream> }>;
}
const savePicker = (): SavePicker | undefined =>
  typeof window === 'undefined' || !window.isSecureContext
    ? undefined
    : (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker;

/** Whether the browser asks where to save an export, instead of downloading it. */
export const canPickSaveLocation = () => savePicker() !== undefined;

export type SaveResult =
  | { outcome: 'saved' | 'downloaded'; name: string }
  | { outcome: 'cancelled' };

/**
 * Saves a text file. Where the browser can, the user picks the destination and may rename the
 * file; elsewhere the file is downloaded under the suggested name.
 */
export async function saveFile(filename: string, text: string): Promise<SaveResult> {
  const pick = savePicker();
  if (pick) {
    try {
      const handle = await pick({
        suggestedName: filename,
        id: 'navlog-export', // the browser remembers the folder picked last under this id
        types: [{ description: 'Navlog JSON', accept: { 'application/json': ['.json'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(text);
      await writable.close();
      return { outcome: 'saved', name: handle.name };
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return { outcome: 'cancelled' };
      // The picker is refused in some contexts (an iframe, no user gesture); downloading still works.
    }
  }
  download(filename, text);
  return { outcome: 'downloaded', name: filename };
}

/** Triggers a download of a text file in the browser. */
export function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const safeFilename = (s: string) =>
  s.replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^_+|_+$/g, '') || 'export';
