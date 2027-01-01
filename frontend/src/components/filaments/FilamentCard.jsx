import { useEffect, useState } from "react";

import FilamentSpool from "./FilamentSpool";
import {
  STATUS_LABELS,
  formatKilograms,
  formatPriceRange,
  getGramsLeft,
  getHighPrice,
  getLowPrice,
  splitProjects,
} from "../../utils/filamentHelpers";
import { useSettings } from "../../context/SettingsContext";
import "./FilamentCard.css";

const SAVE_DELAY = 400;

function FilamentCard({ filament, onEdit, onUpdate }) {
  // While the slider moves, the new value is kept here until it is saved.
  const [draftGrams, setDraftGrams] = useState(null);

  const { settings } = useSettings();
  const isAtHome = filament.status === "at_home";
  const gramsLeft = draftGrams ?? getGramsLeft(filament);
  const isLow = isAtHome && gramsLeft < settings.lowFilamentLimit;
  const percentLeft = Math.min(
    Math.round((gramsLeft / filament.full_weight_g) * 100),
    100,
  );

  const details = [
    filament.brand,
    filament.material,
    filament.color_name ?? (filament.color_hex ? "" : "colour open"),
  ].filter(Boolean);

  const hasPrice = filament.price !== null || filament.price_max !== null;

  useEffect(() => {
    if (draftGrams === null) {
      return undefined;
    }

    const saveTimer = window.setTimeout(async () => {
      await onUpdate(filament.id, { remaining_g: draftGrams });
      setDraftGrams((current) => (current === draftGrams ? null : current));
    }, SAVE_DELAY);

    return () => window.clearTimeout(saveTimer);
    // Only a new slider value may restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftGrams]);

  return (
    <article
      className={`filament-card ${isLow ? "filament-card--low" : ""}`}
    >
      <button
        type="button"
        className="filament-card__shelf"
        aria-label={`Edit ${filament.name}`}
        onClick={() => onEdit(filament)}
      >
        <FilamentSpool
          color={filament.color_hex}
          fillPercent={isAtHome || filament.status === "empty" ? percentLeft : 100}
        />
      </button>

      <h2>{filament.name}</h2>
      <p className="filament-card__details">{details.join(", ")}</p>

      <p className="filament-card__price">
        {formatKilograms(filament.full_weight_g)}
        {hasPrice &&
          `, ${formatPriceRange(getLowPrice(filament), getHighPrice(filament))}`}
      </p>

      <ul className="filament-card__tags">
        {Boolean(filament.hardened_nozzle) && (
          <li className="filament-card__tag--accent">Hardened nozzle</li>
        )}
        {filament.feed_from && <li>{filament.feed_from}</li>}
        {filament.location && <li>{filament.location}</li>}
        {splitProjects(filament.projects).map((project) => (
          <li key={project}>{project}</li>
        ))}
      </ul>

      {filament.note && <p className="filament-card__note">{filament.note}</p>}

      {isAtHome && (
        <label className="filament-card__left">
          {isLow && "Low: "}
          {percentLeft}% left, {gramsLeft} g
          <input
            type="range"
            min="0"
            max={filament.full_weight_g}
            step="10"
            value={gramsLeft}
            onChange={(event) => setDraftGrams(Number(event.target.value))}
          />
        </label>
      )}

      <div className="filament-card__actions">
        <select
          aria-label={`Status of ${filament.name}`}
          value={filament.status}
          onChange={(event) =>
            onUpdate(filament.id, { status: event.target.value })
          }
        >
          {Object.entries(STATUS_LABELS).map(([status, label]) => (
            <option key={status} value={status}>
              {label}
            </option>
          ))}
        </select>

        <button type="button" onClick={() => onEdit(filament)}>
          Edit
        </button>

        {filament.shop_url && (
          <a href={filament.shop_url} target="_blank" rel="noreferrer">
            Shop
          </a>
        )}
      </div>
    </article>
  );
}

export default FilamentCard;
