import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import FilamentCard from "../components/filaments/FilamentCard";
import FilamentForm from "../components/filaments/FilamentForm";
import FilamentScanner from "../components/filaments/FilamentScanner";
import FilamentStack from "../components/filaments/FilamentStack";
import useCameraAvailable from "../hooks/useCameraAvailable";
import useFilaments from "../hooks/useFilaments";
import {
  STATUS_LABELS,
  findKnownPrice,
  formatKilograms,
  formatTotalPrice,
  getGramsLeft,
  getHighPrice,
  getLowPrice,
  getStackKey,
  needsHardenedNozzle,
  splitProjects,
} from "../utils/filamentHelpers";
import "./FilamentsPage.css";

const STATUS_TABS = { all: "All", ...STATUS_LABELS };

const SORT_FUNCTIONS = {
  newest: (a, b) => b.id - a.id,
  name: (a, b) => a.name.localeCompare(b.name),
  cheapest: (a, b) => getLowPrice(a) - getLowPrice(b),
  material: (a, b) => a.material.localeCompare(b.material),
};

function getUniqueValues(values) {
  return [...new Set(values)].sort();
}

// A spool at home that reaches 0 g gets the status empty.
function markIfEmpty(values, currentStatus = values.status) {
  if (currentStatus === "at_home" && values.remaining_g === 0) {
    return { ...values, status: "empty" };
  }

  return values;
}

// Puts spools of the same filament and status together, in the same order.
function getStacks(filaments) {
  const stacks = new Map();

  filaments.forEach((item) => {
    const key = getStackKey(item);

    stacks.set(key, [...(stacks.get(key) ?? []), item]);
  });

  return [...stacks];
}

function FilamentsPage() {
  const {
    filaments,
    loading,
    error,
    addFilament,
    scanBarcode,
    markAsArrived,
    scanTag,
    linkTag,
    updateFilament,
    deleteFilament,
  } = useFilaments();

  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [material, setMaterial] = useState("");
  const [project, setProject] = useState("");
  const [sorting, setSorting] = useState("newest");
  const [message, setMessage] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [openStack, setOpenStack] = useState(null);
  const [tagResult, setTagResult] = useState(null);
  const cameraAvailable = useCameraAvailable();
  const [searchParams, setSearchParams] = useSearchParams();
  const stickerId = Number(searchParams.get("spool"));
  const tagUid = searchParams.get("tag");

  // null = closed, {} = new filament, { id, ... } = edit this filament
  const [formFilament, setFormFilament] = useState(null);

  const materials = getUniqueValues(filaments.map((item) => item.material));
  const projects = getUniqueValues(
    filaments.flatMap((item) => splitProjects(item.projects)),
  );

  const wanted = filaments.filter((item) => item.status === "wanted");
  const ordered = filaments.filter((item) => item.status === "ordered");
  const atHome = filaments.filter((item) => item.status === "at_home");
  const gramsAtHome = atHome.reduce((sum, item) => sum + getGramsLeft(item), 0);

  const searchText = search.trim().toLowerCase();

  const matchingFilaments = filaments.filter((item) => {
    const text = [item.name, item.brand, item.color_name, item.note]
      .join(" ")
      .toLowerCase();

    return (
      text.includes(searchText) &&
      (!material || item.material === material) &&
      (!project || splitProjects(item.projects).includes(project))
    );
  });

  function getFilamentsByStatus(statusId) {
    // Empty spools are only shown in their own tab.
    return matchingFilaments.filter((item) =>
      statusId === "all" ? item.status !== "empty" : item.status === statusId,
    );
  }

  const visibleFilaments = getFilamentsByStatus(status).sort(
    SORT_FUNCTIONS[sorting],
  );

  // Hide the small message again after a few seconds.
  useEffect(() => {
    if (!message) {
      return undefined;
    }

    const messageTimer = window.setTimeout(() => setMessage(""), 4000);

    return () => window.clearTimeout(messageTimer);
  }, [message]);

  function openSpool(id) {
    const spool = filaments.find((item) => item.id === id);

    if (spool) {
      setFormFilament(spool);
    } else {
      setMessage("This spool is not in the list anymore");
    }
  }

  // A known Bambu tag opens its spool, a new one can be added.
  async function openTag(tag) {
    try {
      const result = await scanTag(tag);

      if (result.status === "linked") {
        openSpool(result.spool_id);
      } else {
        setTagResult({ ...result, tag });
      }
    } catch (requestError) {
      setMessage(`Tag not read: ${requestError.message}`);
    }
  }

  // An NFC sticker opens this page with ?spool=12, which opens that spool.
  // The Android app opens it with ?tag=... and the details of a Bambu tag.
  useEffect(() => {
    if ((!stickerId && !tagUid) || loading || error) {
      return;
    }

    if (tagUid) {
      openTag({
        tag_uid: tagUid,
        material: searchParams.get("material"),
        name: searchParams.get("name"),
        color_hex: searchParams.get("color")
          ? `#${searchParams.get("color")}`
          : null,
        full_weight_g: Number(searchParams.get("weight")) || 1000,
      });
    } else {
      openSpool(stickerId);
    }

    setSearchParams({}, { replace: true });
    // Only a new link should open a window, not every change of the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stickerId, tagUid, loading, error]);

  async function handleCardUpdate(id, changes) {
    const filament = filaments.find((item) => item.id === id);
    const newValues = markIfEmpty(changes, filament?.status);

    try {
      await updateFilament(id, newValues);
      setMessage(
        newValues.status === "empty"
          ? `${filament.name} moved to Empty`
          : "Saved",
      );
    } catch (requestError) {
      setMessage(`Not saved: ${requestError.message}`);
    }
  }

  async function handleFormSave(values) {
    if (formFilament.id) {
      await updateFilament(formFilament.id, markIfEmpty(values));
    } else {
      await addFilament(markIfEmpty(values));
    }

    setFormFilament(null);
    setMessage("Saved");
  }

  async function handleFormDelete() {
    await deleteFilament(formFilament.id);
    setFormFilament(null);
    setMessage("Deleted");
  }

  function closeScanner() {
    setScannerOpen(false);
    setTagResult(null);
  }

  async function handleScanConfirm(product, { barcode, tag_uid }) {
    const knownPrice = findKnownPrice(filaments, product);

    await addFilament({
      ...product,
      ...knownPrice,
      barcode,
      tag_uid,
      status: "at_home",
      remaining_g: product.full_weight_g,
      hardened_nozzle: needsHardenedNozzle(product.material, product.name),
    });
    closeScanner();
    setMessage(
      knownPrice
        ? `${product.name} added with the price you already had`
        : `${product.name} added`,
    );
  }

  async function handleScanArrived(spool, { barcode, tag, product }) {
    if (tag) {
      await linkTag(spool.id, tag);
    } else {
      await markAsArrived(spool.id, barcode);
    }

    if (spool.status !== "at_home") {
      const changes = {};
      const savedSpool = filaments.find((item) => item.id === spool.id);

      if (needsHardenedNozzle(product.material, product.name)) {
        changes.hardened_nozzle = true;
      }

      if (savedSpool && !getHighPrice(savedSpool)) {
        Object.assign(changes, findKnownPrice(filaments, product));
      }

      if (Object.keys(changes).length > 0) {
        await updateFilament(spool.id, changes);
      }
    }

    closeScanner();

    // The spool was at home already, so its grams left can be updated now.
    if (spool.status === "at_home") {
      openSpool(spool.id);
      setMessage("Tag connected");
    } else {
      setMessage("Moved to at home");
    }
  }

  // Opens the form, empty for an unknown barcode or filled with the product.
  function handleScanEdit(product, { barcode, tag_uid }) {
    closeScanner();
    setFormFilament({ ...product, barcode, tag_uid, status: "at_home" });
  }

  async function copyShoppingList() {
    const lines = wanted.map((item) => {
      const name = [item.brand, item.name].filter(Boolean).join(" ");
      const color = item.color_name ? ` (${item.color_name})` : "";
      const link = item.shop_url ? ` ${item.shop_url}` : "";

      return `- ${name}${color}, ${formatKilograms(item.full_weight_g)}${link}`;
    });

    try {
      await navigator.clipboard.writeText(
        `${lines.join("\n")}\nTotal: ${formatTotalPrice(wanted)}`,
      );
      setMessage("Shopping list copied");
    } catch {
      setMessage("Copying is not allowed here");
    }
  }

  function clearFilters() {
    setStatus("all");
    setSearch("");
    setMaterial("");
    setProject("");
  }

  return (
    <main className="filaments-page">
      <Link to="/applications">← Back to applications</Link>

      <header className="filaments-page__header">
        <div className="filaments-page__title">
          <h1>Filament shelf</h1>

          <div className="filaments-page__buttons">
            {cameraAvailable && (
              <button type="button" onClick={() => setScannerOpen(true)}>
                Scan barcode
              </button>
            )}
            <button type="button" onClick={() => setFormFilament({})}>
              Add filament
            </button>
          </div>
        </div>

        <div className="filaments-page__summary">
          <div>
            <strong>{formatTotalPrice(wanted)}</strong>
            <span>for {wanted.length} wanted</span>
          </div>

          <div>
            <strong>{formatTotalPrice(ordered)}</strong>
            <span>on order</span>
          </div>

          <div>
            <strong>{formatKilograms(gramsAtHome)}</strong>
            <span>at home</span>
          </div>
        </div>
      </header>

      {loading && <p>Loading filaments...</p>}

      {!loading && error && (
        <section className="filaments-message filaments-message--error">
          <h2>Filaments unavailable</h2>
          <p>{error}</p>
        </section>
      )}

      {!loading && !error && (
        <>
          <section className="filaments-tabs" aria-label="Status">
            {Object.entries(STATUS_TABS).map(([statusId, label]) => (
              <button
                key={statusId}
                type="button"
                aria-pressed={status === statusId}
                onClick={() => setStatus(statusId)}
              >
                {label} {getFilamentsByStatus(statusId).length}
              </button>
            ))}
          </section>

          <section className="filaments-filters">
            <input
              type="search"
              placeholder="Search name, brand, note"
              aria-label="Search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              aria-label="Material"
              value={material}
              onChange={(event) => setMaterial(event.target.value)}
            >
              <option value="">All materials</option>
              {materials.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>

            <select
              aria-label="Project"
              value={project}
              onChange={(event) => setProject(event.target.value)}
            >
              <option value="">All projects</option>
              {projects.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>

            <select
              aria-label="Sort"
              value={sorting}
              onChange={(event) => setSorting(event.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="name">Name</option>
              <option value="cheapest">Cheapest first</option>
              <option value="material">Material</option>
            </select>
          </section>

          <div className="filaments-count">
            <span>
              {visibleFilaments.length}{" "}
              {visibleFilaments.length === 1 ? "spool" : "spools"},{" "}
              {formatTotalPrice(visibleFilaments)} in total
            </span>

            {wanted.length > 0 && (
              <button type="button" onClick={copyShoppingList}>
                Copy shopping list
              </button>
            )}
          </div>

          {filaments.length === 0 && (
            <section className="filaments-message">
              <h2>The shelf is empty</h2>
              <p>Tap “Add filament” to add your first one.</p>
            </section>
          )}

          {filaments.length > 0 && visibleFilaments.length === 0 && (
            <section className="filaments-message">
              <h2>Nothing matches</h2>
              <p>Try another status, material or search word.</p>
              <button type="button" onClick={clearFilters}>
                Clear filters
              </button>
            </section>
          )}

          <section className="filaments-grid">
            {getStacks(visibleFilaments).map(([key, items]) =>
              items.length === 1 ? (
                <FilamentCard
                  key={items[0].id}
                  filament={items[0]}
                  onEdit={setFormFilament}
                  onUpdate={handleCardUpdate}
                />
              ) : (
                <FilamentStack
                  key={key}
                  filaments={items}
                  isOpen={openStack === key}
                  onToggle={() => setOpenStack(openStack === key ? null : key)}
                  onEdit={setFormFilament}
                  onUpdate={handleCardUpdate}
                />
              ),
            )}
          </section>
        </>
      )}

      <footer className="filaments-credit">
        Filament data from{" "}
        <a
          href="https://openfilamentdatabase.org"
          target="_blank"
          rel="noreferrer"
        >
          Open Filament Database
        </a>{" "}
        (MIT)
      </footer>

      {formFilament && (
        <FilamentForm
          key={formFilament.id ?? formFilament.barcode ?? "new"}
          filament={formFilament}
          knownFilaments={filaments}
          knownMaterials={materials}
          knownProjects={projects}
          onSave={handleFormSave}
          onDelete={handleFormDelete}
          onDuplicate={setFormFilament}
          onClose={() => setFormFilament(null)}
        />
      )}

      {(scannerOpen || tagResult) && (
        <FilamentScanner
          tagResult={tagResult}
          onScan={scanBarcode}
          onConfirm={handleScanConfirm}
          onArrived={handleScanArrived}
          onEdit={handleScanEdit}
          onClose={closeScanner}
        />
      )}

      {message && (
        <div className="filaments-toast" role="status">
          {message}
        </div>
      )}
    </main>
  );
}

export default FilamentsPage;
