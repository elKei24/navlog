import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react';

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>;

/**
 * Numeric input that keeps what the user types while the field has focus and
 * commits the parsed number on blur or Enter. An empty field commits `undefined`. Escape drops
 * what was typed. A field that goes away while it is being edited commits as well, since no
 * blur event is sent for it.
 */
export function NumField({
  value,
  onCommit,
  digits,
  ...rest
}: Base & {
  value: number | undefined | null;
  onCommit: (v: number | undefined) => void;
  digits?: number;
}) {
  const format = (v: number | undefined | null) =>
    v === undefined || v === null || Number.isNaN(v)
      ? ''
      : digits === undefined
        ? String(v)
        : String(Number(v.toFixed(digits)));
  const [text, setText] = useState(format(value));
  const [focused, setFocused] = useState(false);
  // Show the value from outside again when it changes or the field loses focus, but not while
  // the user types. Adjusting state during render, rather than in an effect, avoids a stale frame.
  const [seen, setSeen] = useState({ value, focused });
  if (!Object.is(seen.value, value) || seen.focused !== focused) {
    setSeen({ value, focused });
    if (!focused) setText(format(value));
  }
  const commit = () => {
    const t = text.trim().replace(',', '.');
    if (t === '') onCommit(undefined);
    else {
      const n = Number(t);
      if (!Number.isNaN(n)) onCommit(n);
      else setText(format(value));
    }
  };
  // Set by Escape: the blur that follows runs before the text is reset, and must not commit it.
  const cancelled = useRef(false);
  // The edit to commit if the field is removed now: only one that is under way and changed something.
  const pending = useRef<(() => void) | null>(null);
  useEffect(() => {
    pending.current = focused && text !== format(value) ? commit : null;
  });
  useEffect(() => () => pending.current?.(), []);
  return (
    <input
      type="text"
      inputMode="decimal"
      {...rest}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        setFocused(false);
        if (cancelled.current) cancelled.current = false;
        else commit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          cancelled.current = true;
          setText(format(value));
          e.currentTarget.blur();
        }
      }}
    />
  );
}

/** Text input that commits on every change. */
export function TextField({
  value,
  onCommit,
  ...rest
}: Base & { value: string; onCommit: (v: string) => void }) {
  return <input type="text" {...rest} value={value} onChange={(e) => onCommit(e.target.value)} />;
}
