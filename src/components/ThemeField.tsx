import { parseTheme, THEMES, useTheme } from '../ui/theme';

/** The appearance setting, a section of the settings dialog. */
export function ThemeField() {
  const [theme, setTheme] = useTheme();
  return (
    <section className="settings-section">
      <h3>Appearance</h3>
      <label className="settings-field">
        Theme
        <select value={theme} onChange={(e) => setTheme(parseTheme(e.target.value))}>
          {THEMES.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
