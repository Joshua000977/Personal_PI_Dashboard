import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  MATERIALS,
  STATUS_LABELS,
  findKnownPrice,
  getHighPrice,
  needsHardenedNozzle,
  splitProjects,
} from "../../utils/filamentHelpers";
import FilamentSticker from "./FilamentSticker";
import "./FilamentForm.css";

const COLORS = [
  "#f4f4f2",
  "#9a9da1",
  "#1b1b1d",
  "#d3212c",
  "#ff6a1a",
  "#f7c500",
  "#2f9e44",
  "#0fa3b1",
  "#1f5fd0",
  "#6b3fa0",
  "#ec6fa4",
  "#7a4b2a",
];

const MATERIAL_TIPS = {
  PLA: "Dry at 50–60 °C for 8 h. Easy and good indoors, but it softens in a hot car or on the bike.",
  PETG: "Dry at 60–70 °C for 8 h. Tougher than PLA, good for brackets and boxes.",
  ASA: "Dry at 75–85 °C for 8 h. Handles sun and heat. Keep the P1S closed and air the room.",
  ABS: "Dry at 75–85 °C for 8 h. Keep the P1S closed and air the room.",
  TPU: "Dry at 65–75 °C for 8 h. Flexible; feed soft TPU from the external spool.",
  Nylon:
    "Dry at 80 °C for 8–12 h before every print. Needs glue stick on a PEI plate.",
};

// Form fields always hold text, so empty values become "".
function getInitialFields(filament) {
  return {
    name: filament?.name ?? "",
    brand: filament?.brand ?? "",
    material: filament?.material ?? "PLA",
    custom_material: "",
    color_hex: filament?.color_hex ?? "",
    color_name: filament?.color_name ?? "",
    status: filament?.status ?? "wanted",
    quantity: "1",
    kilograms: String((filament?.full_weight_g ?? 1000) / 1000),
    price: String(filament?.price ?? ""),
    price_max: String(filament?.price_max ?? ""),
    price_typed: getHighPrice(filament ?? {}) > 0,
    remaining_g: String(filament?.remaining_g ?? ""),
    location: filament?.location ?? "",
    projects: filament?.projects ?? "",
    feed_from: filament?.feed_from ?? "",
    hardened_nozzle: Boolean(
      filament?.hardened_nozzle ??
        needsHardenedNozzle(filament?.material, filament?.name),
    ),
    shop_url: filament?.shop_url ?? "",
    note: filament?.note ?? "",
  };
}

// Accepts "19,99" and "19.99". Empty text becomes null.
function parseNumber(text) {
  const cleanText = text.trim().replace(",", ".");

  return cleanText === "" ? null : Number(cleanText);
}

function isInvalidNumber(value) {
  return value !== null && (!Number.isFinite(value) || value < 0);
}

function getMaterial(fields) {
  return fields.material === "Other" && fields.custom_material.trim()
    ? fields.custom_material
    : fields.material;
}

function isAbrasive(fields) {
  return needsHardenedNozzle(getMaterial(fields), fields.name);
}

// Takes over the price of the same filament, unless you typed one yourself.
function fillKnownPrice(fields, knownFilaments) {
  if (fields.price_typed) {
    return fields;
  }

  const knownPrice = findKnownPrice(knownFilaments, {
    ...fields,
    material: getMaterial(fields),
    full_weight_g: Math.round(parseNumber(fields.kilograms) * 1000),
  });

  return {
    ...fields,
    price: String(knownPrice?.price ?? ""),
    price_max: String(knownPrice?.price_max ?? ""),
  };
}

function FilamentForm({
  filament,
  knownFilaments,
  knownMaterials,
  knownProjects,
  onSave,
  onDelete,
  onDuplicate,
  onClose,
}) {
  const dialogRef = useRef(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // A duplicate has values but no id, so it is saved as a new spool.
  const isEditing = Boolean(filament?.id);

  const [fields, setFields] = useState(() => {
    const initialFields = getInitialFields(filament);

    return isEditing
      ? initialFields
      : fillKnownPrice(initialFields, knownFilaments);
  });
  const hasKnownPrice =
    !isEditing && !fields.price_typed && Boolean(fields.price || fields.price_max);

  // Your own materials come right before "Other".
  const ownMaterials = knownMaterials.filter(
    (material) => !MATERIALS.includes(material),
  );
  const materials = [...MATERIALS.slice(0, -1), ...ownMaterials, "Other"];

  const selectedProjects = splitProjects(fields.projects);

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog.showModal();

    return () => dialog.close();
  }, []);

  function setField(name, value) {
    setFields((current) => {
      const next = { ...current, [name]: value };

      // Only changes the checkbox when the filament itself changes, so you
      // can still switch it on or off yourself.
      if (isAbrasive(next) !== isAbrasive(current)) {
        next.hardened_nozzle = isAbrasive(next);
      }

      if (name === "price" || name === "price_max") {
        // Your own price replaces both values that were filled in.
        if (!current.price_typed) {
          next.price = name === "price" ? value : "";
          next.price_max = name === "price_max" ? value : "";
        }

        next.price_typed = true;
      }

      return isEditing ? next : fillKnownPrice(next, knownFilaments);
    });
  }

  function handleChange(event) {
    const { name, type, checked, value } = event.target;

    setField(name, type === "checkbox" ? checked : value);
  }

  function toggleProject(project) {
    const projects = selectedProjects.includes(project)
      ? selectedProjects.filter((item) => item !== project)
      : [...selectedProjects, project];

    setField("projects", projects.join(", "));
  }

  async function runAction(action) {
    setSaving(true);
    setError("");

    try {
      await action();
    } catch (requestError) {
      setError(`Not saved: ${requestError.message}`);
      setSaving(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();

    const kilograms = parseNumber(fields.kilograms);
    const price = parseNumber(fields.price);
    const priceMax = parseNumber(fields.price_max);
    const remainingGrams = parseNumber(fields.remaining_g);
    const quantity = parseNumber(fields.quantity);

    if (!fields.name.trim()) {
      setError("Give the filament a name.");
      return;
    }

    if (!kilograms || isInvalidNumber(kilograms)) {
      setError("Enter the weight per spool, such as 1 or 0.75.");
      return;
    }

    if ([price, priceMax, remainingGrams].some(isInvalidNumber)) {
      setError("Enter prices and grams as numbers.");
      return;
    }

    if (price !== null && priceMax !== null && priceMax < price) {
      setError("The upper price is below the lower one.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      setError("Spools must be a whole number from 1 to 20.");
      return;
    }

    // "Other" is replaced by the typed name. An existing name is reused,
    // so "pla" does not become a second material next to "PLA".
    const customMaterial = fields.custom_material.trim();
    const material =
      fields.material === "Other" && customMaterial
        ? (materials.find(
            (item) => item.toLowerCase() === customMaterial.toLowerCase(),
          ) ?? customMaterial)
        : fields.material;

    let shopUrl = fields.shop_url.trim();

    if (shopUrl && !/^https?:\/\//.test(shopUrl)) {
      shopUrl = `https://${shopUrl}`;
    }

    const values = {
      name: fields.name.trim(),
      brand: fields.brand.trim(),
      material,
      color_hex: fields.color_hex || null,
      color_name: fields.color_name.trim() || null,
      status: fields.status,
      full_weight_g: Math.round(kilograms * 1000),
      price,
      price_max: priceMax,
      remaining_g: remainingGrams === null ? null : Math.round(remainingGrams),
      location: fields.location.trim() || null,
      projects: selectedProjects.join(", ") || null,
      feed_from: fields.feed_from || null,
      hardened_nozzle: fields.hardened_nozzle,
      shop_url: shopUrl || null,
      note: fields.note.trim() || null,
    };

    runAction(() =>
      onSave(
        isEditing
          ? values
          : {
              ...values,
              quantity,
              barcode: filament?.barcode ?? null,
              tag_uid: filament?.tag_uid ?? null,
            },
      ),
    );
  }

  function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    runAction(onDelete);
  }

  function handleDuplicate() {
    onDuplicate({ ...filament, id: undefined, name: `${filament.name} copy` });
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="filament-form"
      aria-labelledby="filament-form-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <h2 id="filament-form-title">
          {isEditing ? "Edit filament" : "Add filament"}
        </h2>

        {filament?.barcode && (
          <p className="filament-form__tip">
            Barcode {filament.barcode} is remembered for next time.
          </p>
        )}

        {isEditing && <FilamentSticker filamentId={filament.id} />}

        <label>
          Name
          <input
            name="name"
            value={fields.name}
            onChange={handleChange}
            placeholder="PLA Basic"
            autoComplete="off"
          />
        </label>

        <div className="filament-form__row">
          <label>
            Brand
            <input
              name="brand"
              value={fields.brand}
              onChange={handleChange}
              placeholder="Any brand"
              autoComplete="off"
            />
          </label>

          <label>
            Material
            <select
              name="material"
              value={fields.material}
              onChange={handleChange}
            >
              {materials.map((material) => (
                <option key={material}>{material}</option>
              ))}
            </select>
          </label>
        </div>

        {fields.material === "Other" && (
          <label>
            Own material
            <input
              name="custom_material"
              value={fields.custom_material}
              onChange={handleChange}
              placeholder="Type a name, such as PCTG"
              autoComplete="off"
            />
          </label>
        )}

        {MATERIAL_TIPS[fields.material] && (
          <p className="filament-form__tip">{MATERIAL_TIPS[fields.material]}</p>
        )}

        <fieldset>
          <legend>Colour</legend>

          <div className="filament-form__colors">
            <button
              type="button"
              className="filament-form__no-color"
              aria-label="Colour not chosen"
              aria-pressed={fields.color_hex === ""}
              onClick={() => setField("color_hex", "")}
            />

            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                style={{ background: color }}
                aria-label={`Colour ${color}`}
                aria-pressed={fields.color_hex === color}
                onClick={() => setField("color_hex", color)}
              />
            ))}

            <input
              type="color"
              name="color_hex"
              aria-label="Custom colour"
              value={fields.color_hex || "#5b9cff"}
              onChange={handleChange}
            />
          </div>
        </fieldset>

        <div className="filament-form__row">
          <label>
            Colour name
            <input
              name="color_name"
              value={fields.color_name}
              onChange={handleChange}
              placeholder="Not chosen yet"
              autoComplete="off"
            />
          </label>

          <label>
            Status
            <select name="status" value={fields.status} onChange={handleChange}>
              {Object.entries(STATUS_LABELS).map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="filament-form__row filament-form__row--small">
          {!isEditing && (
            <label>
              Spools
              <input
                name="quantity"
                value={fields.quantity}
                onChange={handleChange}
                inputMode="numeric"
              />
            </label>
          )}

          <label>
            Kg per spool
            <input
              name="kilograms"
              value={fields.kilograms}
              onChange={handleChange}
              inputMode="decimal"
            />
          </label>

          <label>
            € per spool
            <input
              name="price"
              value={fields.price}
              onChange={handleChange}
              inputMode="decimal"
            />
          </label>

          <label>
            Up to €
            <input
              name="price_max"
              value={fields.price_max}
              onChange={handleChange}
              inputMode="decimal"
              placeholder="Optional"
            />
          </label>
        </div>

        {hasKnownPrice && (
          <p className="filament-form__tip">
            Price taken from the {fields.name.trim()} you already have.
          </p>
        )}

        <div className="filament-form__row">
          <label>
            Grams left
            <input
              name="remaining_g"
              value={fields.remaining_g}
              onChange={handleChange}
              inputMode="numeric"
              placeholder="Full spool"
            />
          </label>

          <label>
            Location
            <input
              name="location"
              value={fields.location}
              onChange={handleChange}
              placeholder="Shelf, drawer, AMS"
              autoComplete="off"
            />
          </label>
        </div>

        <label>
          Projects, separated by commas
          <input
            name="projects"
            value={fields.projects}
            onChange={handleChange}
            autoComplete="off"
          />
        </label>

        {knownProjects.length > 0 && (
          <div className="filament-form__projects">
            {knownProjects.map((project) => (
              <button
                key={project}
                type="button"
                aria-pressed={selectedProjects.includes(project)}
                onClick={() => toggleProject(project)}
              >
                {project}
              </button>
            ))}
          </div>
        )}

        <div className="filament-form__row">
          <label>
            Feed from
            <select
              name="feed_from"
              value={fields.feed_from}
              onChange={handleChange}
            >
              <option value="">Not sure</option>
              <option>AMS</option>
              <option>External spool</option>
            </select>
          </label>

          <label className="filament-form__checkbox">
            <input
              type="checkbox"
              name="hardened_nozzle"
              checked={fields.hardened_nozzle}
              onChange={handleChange}
            />
            Needs hardened nozzle
          </label>
        </div>

        <label>
          Shop link
          <input
            name="shop_url"
            value={fields.shop_url}
            onChange={handleChange}
            inputMode="url"
            placeholder="https://"
            autoComplete="off"
          />
        </label>

        <label>
          Notes
          <textarea
            name="note"
            rows="3"
            value={fields.note}
            onChange={handleChange}
          />
        </label>

        <div className="filament-form__footer">
          {error && <p role="alert">{error}</p>}

          {isEditing && (
            <>
              <button
                type="button"
                className="filament-form__delete"
                disabled={saving}
                onClick={handleDelete}
              >
                {confirmDelete ? "Really delete?" : "Delete"}
              </button>
              <button type="button" disabled={saving} onClick={handleDuplicate}>
                Duplicate
              </button>
            </>
          )}

          <span className="filament-form__space" />

          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="filament-form__save"
            disabled={saving}
          >
            Save
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}

export default FilamentForm;
