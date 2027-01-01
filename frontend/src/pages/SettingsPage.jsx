import { useSettings } from "../context/SettingsContext";

import "./SettingsPage.css";

const THEME_OPTIONS = [
  {
    description: "A focused dark interface with restrained blue accents.",
    label: "Graphite",
    value: "dark",
  },
  {
    description: "A clean bright interface for daylight and desk use.",
    label: "Light",
    value: "light",
  },
  {
    description: "Follows the light or dark preference of the device.",
    label: "System",
    value: "system",
  },
];

const SYSTEM_REFRESH_OPTIONS = [
  {
    label: "3 seconds",
    value: 3000,
  },
  {
    label: "5 seconds",
    value: 5000,
  },
  {
    label: "10 seconds",
    value: 10000,
  },
  {
    label: "30 seconds",
    value: 30000,
  },
];

const STORAGE_REFRESH_OPTIONS = [
  {
    label: "5 seconds",
    value: 5000,
  },
  {
    label: "10 seconds",
    value: 10000,
  },
  {
    label: "30 seconds",
    value: 30000,
  },
  {
    label: "1 minute",
    value: 60000,
  },
];
const SCREENSAVER_TIME_OPTIONS = [
  { label: "30 seconds", value: 30000 },
  { label: "1 minute", value: 60000 },
  { label: "2 minutes", value: 120000 },
  { label: "3 minutes", value: 180000 },
  { label: "5 minutes", value: 300000 },
  { label: "10 minutes", value: 600000 },
];

function SettingsPage() {
  const { settings, updateSetting, resetSettings } = useSettings();

  function handleSystemRefreshChange(event) {
    updateSetting("systemRefreshInterval", Number(event.target.value));
  }

  function handleThemeChange(event) {
    updateSetting("theme", event.target.value);
  }

  function handleStorageRefreshChange(event) {
    updateSetting("storageRefreshInterval", Number(event.target.value));
  }

  function handleTemperatureLimitChange(event) {
    const newLimit = Number(event.target.value);

    updateSetting("temperatureWarningLimit", newLimit);
  }

  function handleLowFilamentLimitChange(event) {
    const newLimit = Number(event.target.value);

    updateSetting("lowFilamentLimit", newLimit);
  }

  function handleScreensaverTimeChange(event) {
    const newLimit = Number(event.target.value);

    updateSetting("screensaver", newLimit);
  }

  function handleWeatherLocationModeChange(event) {
    updateSetting("weatherLocationMode", event.target.value);
  }
  function handleWeatherLocationNameChange(event) {
    updateSetting("weatherLocationName", event.target.value);
  }

  return (
    <main className="settings-page">
      <header className="settings-page__header">
        <p className="settings-page__eyebrow">Dashboard configuration</p>

        <h1>Settings</h1>

        <p>
          Configure how the Personal Pi Dashboard behaves. Changes are saved
          automatically.
        </p>
      </header>

      <section className="settings-section">
        <div className="settings-section__heading">
          <div>
            <h2>Appearance</h2>

            <p>
              Choose the dashboard theme. The selection applies immediately and
              is remembered on this device.
            </p>
          </div>

          <span className="settings-section__icon">UI</span>
        </div>

        <fieldset className="theme-picker">
          <legend className="visually-hidden">Dashboard theme</legend>

          {THEME_OPTIONS.map((option) => (
            <label
              className={`theme-option${
                settings.theme === option.value ? " theme-option--selected" : ""
              }`}
              key={option.value}
            >
              <input
                checked={settings.theme === option.value}
                name="dashboard-theme"
                onChange={handleThemeChange}
                type="radio"
                value={option.value}
              />

              <span
                aria-hidden="true"
                className={`theme-option__preview theme-option__preview--${option.value}`}
              >
                <span />
                <span />
                <span />
              </span>

              <span className="theme-option__copy">
                <strong>{option.label}</strong>
                <small>{option.description}</small>
              </span>

              <span aria-hidden="true" className="theme-option__check">
                ✓
              </span>
            </label>
          ))}
        </fieldset>
      </section>

      <section className="settings-section">
        <div className="settings-section__heading">
          <div>
            <h2>Data refresh</h2>

            <p>
              Choose how frequently the dashboard requests new information from
              the backend.
            </p>
          </div>

          <span className="settings-section__icon">↻</span>
        </div>

        <div className="settings-list">
          <label className="setting-row" htmlFor="system-refresh-interval">
            <span className="setting-row__text">
              <strong>System refresh interval</strong>

              <small>CPU, memory, temperature and uptime data.</small>
            </span>

            <select
              id="system-refresh-interval"
              value={settings.systemRefreshInterval}
              onChange={handleSystemRefreshChange}
            >
              {SYSTEM_REFRESH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="setting-row" htmlFor="storage-refresh-interval">
            <span className="setting-row__text">
              <strong>Storage refresh interval</strong>

              <small>Disk usage, available space and storage health.</small>
            </span>

            <select
              id="storage-refresh-interval"
              value={settings.storageRefreshInterval}
              onChange={handleStorageRefreshChange}
            >
              {STORAGE_REFRESH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section__heading">
          <div>
            <h2>Temperature</h2>

            <p>
              Set the CPU temperature at which the dashboard should display a
              warning.
            </p>
          </div>

          <span className="settings-section__icon">°C</span>
        </div>

        <div className="settings-list">
          <label className="setting-row" htmlFor="temperature-warning-limit">
            <span className="setting-row__text">
              <strong>Warning limit</strong>

              <small>Recommended starting value: 70 °C.</small>
            </span>

            <div className="setting-number-control">
              <input
                id="temperature-warning-limit"
                type="number"
                min="0"
                max="85"
                step="1"
                value={settings.temperatureWarningLimit}
                onChange={handleTemperatureLimitChange}
              />

              <span>°C</span>
            </div>
          </label>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section__heading">
          <div>
            <h2>Filament</h2>

            <p>
              Set the amount of filament left at which a spool is shown in red.
            </p>
          </div>

          <span className="settings-section__icon">g</span>
        </div>

        <div className="settings-list">
          <label className="setting-row" htmlFor="low-filament-limit">
            <span className="setting-row__text">
              <strong>Low filament limit</strong>

              <small>Recommended starting value: 150 g.</small>
            </span>

            <div className="setting-number-control">
              <input
                id="low-filament-limit"
                type="number"
                min="0"
                max="1000"
                step="10"
                value={settings.lowFilamentLimit}
                onChange={handleLowFilamentLimitChange}
              />

              <span>g</span>
            </div>
          </label>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section__heading">
          <div>
            <h2>Weather location</h2>

            <p>
              Use a connected GPS automatically or select a fixed fallback
              location.
            </p>
          </div>

          <span className="settings-section__icon">LOC</span>
        </div>

        <div className="settings-list">
          <label className="setting-row" htmlFor="weather-location-mode">
            <span className="setting-row__text">
              <strong>Location mode</strong>

              <small>
                Automatic uses GPS when available and falls back to the
                configured location.
              </small>
            </span>

            <select
              id="weather-location-mode"
              value={settings.weatherLocationMode}
              onChange={handleWeatherLocationModeChange}
            >
              <option value="automatic">Automatic GPS</option>

              <option value="manual">Manual location</option>
            </select>
          </label>

          <label className="setting-row" htmlFor="weather-location-name">
            <span className="setting-row__text">
              <strong>
                {settings.weatherLocationMode === "automatic"
                  ? "Fallback location"
                  : "Weather location"}
              </strong>

              <small>
                {settings.weatherLocationMode === "automatic"
                  ? "Used when no valid GPS position is available."
                  : "GPS is ignored while manual mode is selected."}
              </small>
            </span>

            <input
              id="weather-location-name"
              className="setting-text-input"
              type="text"
              value={settings.weatherLocationName}
              onChange={handleWeatherLocationNameChange}
              placeholder="Straßburg, Kärnten, AT"
            />
          </label>
        </div>
      </section>
      <section className="settings-section">
        <div className="settings-section__heading">
          <div>
            <h2>Screensaver</h2>
            <p>Choose when the screensaver appears after inactivity.</p>
          </div>
        </div>

        <div className="settings-list">
          <label className="setting-row" htmlFor="screensaver-timeout">
            <span className="setting-row__text">
              <strong>Inactivity timeout</strong>
              <small>Touch the screen to return to the dashboard.</small>
            </span>

            <select
              id="screensaver-timeout"
              value={settings.screensaver}
              onChange={handleScreensaverTimeChange}
            >
              {SCREENSAVER_TIME_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <section className="settings-section settings-section--reset">
        <div className="settings-section__heading">
          <div>
            <h2>Reset settings</h2>

            <p>Restore all dashboard preferences to their original values.</p>
          </div>
        </div>

        <button
          className="settings-reset-button"
          type="button"
          onClick={resetSettings}
        >
          Reset to defaults
        </button>
      </section>
    </main>
  );
}

export default SettingsPage;
