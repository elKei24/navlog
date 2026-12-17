import { useEffect, useRef, useState } from 'react';
import { install, isInstalled, useCanInstall } from '../pwa';
import { ThemeField } from './ThemeField';
import { checkAeroKey, KEY_REJECTED, readAeroKey, storeAeroKey } from './aeroLayers';

interface Props {
  open: boolean;
  /** A message to show at the OpenAIP key when the map opened the dialog because it needs one. */
  error?: string;
  onClose: () => void;
  /** Called after the OpenAIP key was saved or removed, so that the map can rebuild the overlay. */
  onAeroKeyChange: () => void;
}

/** The settings that are not about one navlog: the appearance and the user's own OpenAIP API key. */
export function SettingsDialog({ open, error, onClose, onAeroKeyChange }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(readAeroKey);
  const [stored, setStored] = useState(readAeroKey);
  // A message from a check in this dialog; it replaces the one the map opened the dialog with.
  const [message, setMessage] = useState<string | null>(null);
  // While the key is being checked against OpenAIP.
  const [busy, setBusy] = useState(false);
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
    if (open) {
      const key = readAeroKey();
      setText(key);
      setStored(key);
      setMessage(null);
    }
  }

  const save = async (key: string) => {
    setBusy(true);
    try {
      if (key && (await checkAeroKey(key)) === 'rejected') {
        setMessage(KEY_REJECTED);
        return;
      }
      storeAeroKey(key);
      setStored(key);
      onAeroKeyChange();
      onClose();
    } finally {
      setBusy(false);
    }
  };
  const shown = message ?? error;
  const canInstall = useCanInstall();

  return (
    <dialog
      ref={ref}
      className="dialog settings-dialog"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <form
        className="dialog-body"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void save(text.trim());
        }}
      >
        <header className="dialog-header">
          <h2>Settings</h2>
          <button type="button" className="close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <ThemeField />
        <section className="settings-section">
          <h3>Offline and as an app</h3>
          <p className="hint">
            Once opened, Navlog stays on this device and works without a connection; only the map
            needs one for its tiles. Installed, it gets an icon on the home screen or in the start
            menu and a window of its own.
          </p>
          {canInstall ? (
            <div className="settings-actions">
              <button type="button" onClick={() => void install()}>
                Install Navlog
              </button>
            </div>
          ) : (
            <p className="hint">
              {isInstalled()
                ? 'Navlog is installed on this device.'
                : 'To install it, use the browser\u2019s own menu: Install app in Chrome and Edge, Add to Home Screen in Safari on an iPhone or iPad, Add to Home screen in Firefox on Android.'}
            </p>
          )}
        </section>
        <section className="settings-section">
          <h3>Aeronautical data</h3>
          <p className="hint">
            The aeroplane button on the map shows airspaces, airports, navaids and reporting points
            from{' '}
            <a href="https://www.openaip.net" target="_blank" rel="noreferrer">
              OpenAIP
            </a>
            , which only serves them with an API key. Create a free account there, request an API
            client on the <b>API Clients</b> page of your profile and paste its key here.
          </p>
          <p className="hint">
            The key is stored in this browser only and is sent to OpenAIP with each map tile,
            nowhere else. It is not part of an export. OpenAIP asks you to treat it like a password.
          </p>
          {shown && <p className="error">{shown}</p>}
          <label className="settings-field">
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
          <div className="settings-actions">
            {stored && (
              <button type="button" disabled={busy} onClick={() => void save('')}>
                Remove key
              </button>
            )}
            <button type="submit" className="primary" disabled={busy || text.trim() === ''}>
              {busy ? 'Checking…' : 'Save and show'}
            </button>
          </div>
        </section>
      </form>
    </dialog>
  );
}
