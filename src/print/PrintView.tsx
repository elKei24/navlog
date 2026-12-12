import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { SheetProps } from './layout';
import { PRINT_LAYOUTS, printLayout } from './layouts';
import './print.css';

const LAYOUT_KEY = 'navlog.printLayout';
/** Page margin in mm. On screen the sheet is the printable area plus a small padding. */
const MARGIN_MM = 8;
const SCREEN_INSET_MM = 2 * 10;
const PX_PER_MM = 96 / 25.4;

/** The print mode: the layout switch, and the sheet of the chosen layout as it will be printed. */
export function PrintView({ onClose, ...sheet }: SheetProps & { onClose: () => void }) {
  const [layoutId, setLayoutId] = useState(() => localStorage.getItem(LAYOUT_KEY));
  const layout = printLayout(layoutId);
  const { paper, Sheet } = layout;
  const sheetWidth = paper.width - SCREEN_INSET_MM;
  const zoom = useFitZoom(sheetWidth * PX_PER_MM);
  const choose = (id: string) => {
    setLayoutId(id);
    localStorage.setItem(LAYOUT_KEY, id);
  };

  return (
    <div className="print-view">
      <style>{`@page { size: ${paper.size}; margin: ${MARGIN_MM}mm; }`}</style>
      <div className="print-toolbar">
        <button type="button" onClick={onClose}>
          ← Back
        </button>
        <div className="layout-switch" role="radiogroup" aria-label="Print layout">
          {PRINT_LAYOUTS.map(({ id, label, title }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={layout.id === id}
              className={layout.id === id ? 'active' : ''}
              title={title}
              onClick={() => choose(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="hint">
          {layout.hint} Print and choose “Save as PDF” to get the PDF. Set the paper to {paper.size}{' '}
          if the browser does not pick it up.
        </span>
        <span className="spacer" />
        <button type="button" className="primary" onClick={() => window.print()}>
          Print / save as PDF
        </button>
      </div>
      <div
        ref={zoom.ref}
        className="sheet-scaler"
        style={
          {
            zoom: zoom.value,
            '--sheet-width': `${sheetWidth}mm`,
            '--sheet-height': `${paper.height - SCREEN_INSET_MM}mm`,
          } as CSSProperties
        }
      >
        <Sheet {...sheet} />
      </div>
    </div>
  );
}

/** Scales the fixed-size sheet down to the screen width; printing uses the real size. */
function useFitZoom(sheetWidthPx: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(1);
  useEffect(() => {
    // Measured on the parent: the scaled element's own size depends on the zoom, and
    // observing it fed the result back into itself, which made the sheet flicker.
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const fit = () => {
      const style = getComputedStyle(parent);
      const width =
        parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const next = Math.min(1, Math.floor((width / sheetWidthPx) * 1000) / 1000);
      setValue((z) => (Math.abs(z - next) < 0.002 ? z : next));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(parent);
    return () => ro.disconnect();
  }, [sheetWidthPx]);
  return { ref, value };
}
