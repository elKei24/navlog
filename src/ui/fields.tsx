import { useEffect, useState, type InputHTMLAttributes } from 'react';

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>;

/**
 * Numeric input that keeps what the user types while the field has focus and
 * commits the parsed number on blur or Enter. An empty field commits `undefined`.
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
  useEffect(() => {
    if (!focused) setText(format(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused]);
  const commit = () => {
    const t = text.trim().replace(',', '.');
    if (t === '') onCommit(undefined);
    else {
      const n = Number(t);
      if (!Number.isNaN(n)) onCommit(n);
      else setText(format(value));
    }
  };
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
        commit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') {
          setText(format(value));
          (e.target as HTMLInputElement).blur();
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
