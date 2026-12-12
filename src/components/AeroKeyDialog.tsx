import { useEffect, useRef, useState } from 'react';

interface Props {
  open: boolean;
  /** The key in use, empty when there is none. */
  current: string;
  /** Why the dialog opened by itself, for example a key that OpenAIP refused. */
  error?: string;
  /** Called with the trimmed key; an empty one removes it. */
  onSave: (key: string) => void;
  onClose: () => void;
}

/** Asks for the user's own OpenAIP API key, without which the aeronautical overlay cannot load. */
export function AeroKeyDialog({ open, current, error, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(current);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  // Show the stored key again each time the dialog opens.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setText(current);
  }

  return (
    <dialog
      ref={ref}
      className="dialog aero-key-dialog"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <form
        className="dialog-body"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(text.trim());
        }}
      >
        <header className="dialog-header">
          <h2>Airspaces and airports</h2>
          <button type="button" className="close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <p className="hint">
          The overlay with airspaces, airports, navaids and reporting points comes from{' '}
          <a href="https://www.openaip.net" target="_blank" rel="noreferrer">
            OpenAIP
          </a>
          , which only serves it with an API key. Create a free account there, generate a key in
          your account settings and paste it here.
        </p>
        <p className="hint">
          The key is stored in this browser only and is sent to OpenAIP with each map tile, nowhere
          else. It is not part of an export.
        </p>
        {error && <p className="error">{error}</p>}
        <label className="aero-key-field">
          OpenAIP API key
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
        </label>
        <div className="aero-key-actions">
          {current && (
            <button type="button" onClick={() => onSave('')}>
              Remove key
            </button>
          )}
          <button type="submit" className="primary" disabled={text.trim() === ''}>
            Save and show
          </button>
        </div>
      </form>
    </dialog>
  );
}
