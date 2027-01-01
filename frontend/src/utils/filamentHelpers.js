export const STATUS_LABELS = {
  at_home: "At home",
  maybe: "Maybe",
  wanted: "Wanted",
  ordered: "Ordered",
  empty: "Empty",
};

export const MATERIALS = [
  "PLA",
  "PLA-CF",
  "PETG",
  "PETG-CF",
  "ASA",
  "ASA-CF",
  "ABS",
  "TPU",
  "Nylon",
  "PA-CF",
  "PC",
  "PET-CF",
  "PVA",
  "HIPS",
  "Support",
  "Other",
];

// Filaments with hard particles wear out a stainless steel nozzle.
// https://wiki.bambulab.com/en/general/filament-guide-material-table
const ABRASIVE_PATTERNS = [
  /(^|[^a-z])(cf|gf)\d*([^a-z]|$)/i,
  /carbon|glass.?fib|kevlar|aramid/i,
  /glow|sparkle|marble/i,
  /steel|metal.?(filled|composite)|(bronze|copper|brass|iron).?fil/i,
];

export function needsHardenedNozzle(material, name) {
  const text = `${material ?? ""} ${name ?? ""}`;

  return ABRASIVE_PATTERNS.some((pattern) => pattern.test(text));
}

// Projects are saved as one text: "RC car, Drone"
export function splitProjects(projects) {
  return (projects ?? "")
    .split(",")
    .map((project) => project.trim())
    .filter(Boolean);
}

export function getGramsLeft(filament) {
  if (filament.status === "empty") {
    return 0;
  }

  return filament.remaining_g ?? filament.full_weight_g;
}

export function isLowFilament(filament, limit) {
  return filament.status === "at_home" && getGramsLeft(filament) < limit;
}

export function getLowPrice(filament) {
  return filament.price ?? filament.price_max ?? 0;
}

function getKey(values) {
  return values
    .map((value) => String(value ?? "").trim().toLowerCase())
    .join("|");
}

function getTypeKey({ brand, material, name, full_weight_g: weight }) {
  return getKey([brand, material, name, weight]);
}

function getColorKey(filament) {
  return getKey([filament.color_name || filament.color_hex]);
}

// Spools with the same key are shown as one stack.
export function getStackKey(filament) {
  return [
    getTypeKey(filament),
    getColorKey(filament),
    filament.status,
  ].join("|");
}

// Returns the price of the same filament on the shelf, or null. The same
// colour is preferred, and the newest spool comes first in the list.
export function findKnownPrice(filaments, filament) {
  const sameType = filaments.filter(
    (item) =>
      getHighPrice(item) > 0 && getTypeKey(item) === getTypeKey(filament),
  );
  const match =
    sameType.find((item) => getColorKey(item) === getColorKey(filament)) ??
    sameType[0];

  return match ? { price: match.price, price_max: match.price_max } : null;
}

export function getHighPrice(filament) {
  return filament.price_max ?? filament.price ?? 0;
}

function formatNumber(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function formatPriceRange(low, high) {
  if (high > low) {
    return `€${formatNumber(low)}–${formatNumber(high)}`;
  }

  return `€${formatNumber(low)}`;
}

export function formatTotalPrice(filaments) {
  const low = filaments.reduce((sum, item) => sum + getLowPrice(item), 0);
  const high = filaments.reduce((sum, item) => sum + getHighPrice(item), 0);

  return formatPriceRange(low, high);
}

export function formatKilograms(grams) {
  return `${Number((grams / 1000).toFixed(2))} kg`;
}
