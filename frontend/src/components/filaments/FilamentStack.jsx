import FilamentCard from "./FilamentCard";
import FilamentSpool from "./FilamentSpool";
import {
  formatKilograms,
  formatTotalPrice,
  getGramsLeft,
  getHighPrice,
  isLowFilament,
} from "../../utils/filamentHelpers";
import { useSettings } from "../../context/SettingsContext";
import "./FilamentStack.css";

const VISIBLE_SPOOLS = 3;

// Shows several spools of the same filament as one card. A tap splits it up.
function FilamentStack({ filaments, isOpen, onToggle, onEdit, onUpdate }) {
  const { settings } = useSettings();
  const [filament] = filaments;
  const title = `${filament.name}, ${filaments.length} spools`;

  if (isOpen) {
    return (
      <section
        className="filament-stack--open"
        style={{ "--spool-count": filaments.length }}
        aria-label={title}
      >
        <header>
          <h2>{title}</h2>
          <button type="button" onClick={onToggle}>
            Stack again
          </button>
        </header>

        <div className="filaments-grid">
          {filaments.map((item) => (
            <FilamentCard
              key={item.id}
              filament={item}
              onEdit={onEdit}
              onUpdate={onUpdate}
            />
          ))}
        </div>
      </section>
    );
  }

  const isAtHome = filament.status === "at_home";
  // One full spool is enough, so a stack is only low if every spool is.
  const isLow = filaments.every((item) =>
    isLowFilament(item, settings.lowFilamentLimit),
  );
  const gramsLeft = filaments.reduce(
    (sum, item) => sum + getGramsLeft(item),
    0
  );

  // The spool with the least filament is in front.
  const spools = [...filaments]
    .sort((a, b) => getGramsLeft(a) - getGramsLeft(b))
    .slice(0, VISIBLE_SPOOLS);

  const details = [
    filament.brand,
    filament.material,
    filament.color_name ?? (filament.color_hex ? "" : "colour open"),
  ].filter(Boolean);

  const hasPrice = filaments.some((item) => getHighPrice(item) > 0);

  return (
    <article className={`filament-card ${isLow ? "filament-card--low" : ""}`}>
      <button
        type="button"
        className="filament-card__shelf filament-stack__shelf"
        aria-label={`Show ${title}`}
        aria-expanded="false"
        onClick={onToggle}
      >
        {spools.map((item) => (
          <FilamentSpool
            key={item.id}
            color={item.color_hex}
            fillPercent={
              isAtHome || item.status === "empty"
                ? Math.min((getGramsLeft(item) / item.full_weight_g) * 100, 100)
                : 100
            }
          />
        ))}
        <span className="filament-stack__count">{filaments.length}×</span>
      </button>

      <h2>{filament.name}</h2>
      <p className="filament-card__details">{details.join(", ")}</p>

      <p className="filament-card__price">
        {filaments.length} × {formatKilograms(filament.full_weight_g)}
        {hasPrice && `, ${formatTotalPrice(filaments)} in total`}
      </p>

      {isAtHome && (
        <p className="filament-card__price filament-card__total">
          {isLow && "Low: "}
          {gramsLeft} g left in total
        </p>
      )}

      <div className="filament-card__actions">
        <button type="button" onClick={onToggle}>
          Show spools
        </button>
      </div>
    </article>
  );
}

export default FilamentStack;
