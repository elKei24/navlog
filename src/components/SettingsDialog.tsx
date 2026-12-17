import { useEffect, useRef, useState } from 'react';
import { install, useCanInstall } from '../pwa';
import { ThemeField } from './ThemeField';
import type { Computed } from '../model/compute';
import type { Navlog } from '../model/types';
import { checkAeroKey, KEY_REJECTED, readAeroKey, storeAeroKey } from './aeroLayers';
import { ForecastLine } from './ForecastLine';
import type { ForecastStatus } from './useForecast';

interface Props {
  open: boolean;
  /** A message to show at the OpenAIP key when the map opened the dialog because it needs one. */
  error?: string;
  onClose: () => void;
  /** Called after the OpenAIP key was saved or removed, so that the map can rebuild the overlay. */
  onAeroKeyChange: () => void;
  /** Whether the forecast is fetched from Open-Meteo, and the switch for it. */
  forecastEnabled: boolean;
  onForecastEnabledChange: (on: boolean) => void;
  /** The forecast of the open navlog, for its status line and the button to fetch again. */
  forecast: ForecastStatus;
  navlog: Navlog | undefined;
  computed: Computed | null;
}

/** The settings that are not about one navlog: the appearance, the install button, the forecast and the user's own OpenAIP API key. */
export function SettingsDialog({
  open,
  error,
  onClose,
  onAeroKeyChange,
  forecastEnabled,
  onForecastEnabledChange,
  forecast,
  navlog,
  computed,
}: Props) {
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
        {canInstall && (
          // Only while the browser offers it to the page (Chrome, Edge); the others have the
          // installation in their own menus.
          <section className="settings-section">
            <h3>App</h3>
            <div className="settings-actions">
              <button type="button" onClick={() => void install()}>
                Install Navlog on this device
              </button>
            </div>
          </section>
        )}
        <section className="settings-section">
          <h3>Weather forecast</h3>
          <label className="settings-check">
            <input
              type="checkbox"
              checked={forecastEnabled}
              onChange={(e) => onForecastEnabledChange(e.target.checked)}
            />
            Fetch the forecast from Open-Meteo
          </label>
          <p className="hint">
            The wind, temperature and QNH at each waypoint for the planned time there, from{' '}
            <a href="https://open-meteo.com" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
            , a free forecast service. The positions and altitudes of the waypoints and the date of
            the flight are sent there, nothing else; the answer is stored with the navlog. Switch it
            off to keep the route on this device and enter the weather yourself.
          </p>
          <ForecastLine navlog={navlog} computed={computed} forecast={forecast} />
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
