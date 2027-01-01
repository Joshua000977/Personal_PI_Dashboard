import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import FilamentSpool from "./FilamentSpool";
import createBarcodeDetector from "../../utils/createBarcodeDetector";
import { STATUS_LABELS, formatKilograms } from "../../utils/filamentHelpers";
import "./FilamentScanner.css";

const SCAN_INTERVAL = 150;

function getCameraError(error) {
  if (error.name === "NotAllowedError") {
    return "The camera is blocked. Allow it for this page in your browser settings.";
  }

  if (error.name === "NotFoundError") {
    return "No camera found on this device.";
  }

  return `The camera could not start: ${error.message}`;
}

function getProductDetails(product) {
  return [
    product.brand,
    product.material,
    product.color_name ?? "colour open",
  ]
    .filter(Boolean)
    .join(", ");
}

// Shows the camera and reports a barcode after reading it twice.
function CameraView({ onBarcode }) {
  const videoRef = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let stream = null;
    let scanTimer = null;
    let lastCode = "";

    function stopCamera() {
      window.clearTimeout(scanTimer);
      stream?.getTracks().forEach((track) => track.stop());
    }

    async function scanFrame(detector) {
      const video = videoRef.current;

      if (cancelled || !video) {
        return;
      }

      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        const [barcode] = await detector.detect(video);

        if (cancelled) {
          return;
        }

        if (barcode && barcode.rawValue === lastCode) {
          navigator.vibrate?.(100);
          onBarcode(barcode.rawValue);
          return;
        }

        lastCode = barcode?.rawValue ?? lastCode;
      }

      scanTimer = window.setTimeout(() => {
        scanFrame(detector).catch(showError);
      }, SCAN_INTERVAL);
    }

    function showError(scanError) {
      if (!cancelled) {
        console.error("Could not scan:", scanError);
        setError(getCameraError(scanError));
        stopCamera();
      }
    }

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        // The window was closed while the browser asked for permission.
        if (cancelled) {
          stopCamera();
          return;
        }

        videoRef.current.srcObject = stream;

        await scanFrame(await createBarcodeDetector());
      } catch (cameraError) {
        showError(cameraError);
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
    // The camera starts once and stops when this view closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return <p role="alert">{error}</p>;
  }

  return (
    <>
      <video ref={videoRef} autoPlay muted playsInline />
      <p>Hold the barcode on the box in front of the camera.</p>
    </>
  );
}

function FilamentScanner({ onScan, onConfirm, onArrived, onEdit, onClose }) {
  const dialogRef = useRef(null);
  const [typedCode, setTypedCode] = useState("");
  const [result, setResult] = useState(null);
  const [arrivalDeclined, setArrivalDeclined] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog.showModal();
    // Otherwise the number field gets the focus and a phone opens its keyboard.
    dialog.focus();

    return () => dialog.close();
  }, []);

  async function runAction(action) {
    setBusy(true);
    setError("");

    try {
      await action();
    } catch (requestError) {
      setError(requestError.message);
    }

    setBusy(false);
  }

  function handleBarcode(barcode) {
    runAction(async () => {
      const scanResult = await onScan(barcode);

      if (scanResult.status === "unknown") {
        onEdit({}, scanResult.barcode);
        return;
      }

      setResult(scanResult);
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    handleBarcode(typedCode);
  }

  function scanAgain() {
    setResult(null);
    setArrivalDeclined(false);
    setTypedCode("");
    setError("");
  }

  const product = result?.product;
  const askArrival = result?.waiting.length > 0 && !arrivalDeclined;

  return createPortal(
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      className="filament-scanner"
      aria-labelledby="filament-scanner-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id="filament-scanner-title">
        {product ? "Filament found" : "Scan barcode"}
      </h2>

      {!product && (
        <>
          {/* A failed request shows "Scan again", which restarts the camera. */}
          {!busy && !error && <CameraView onBarcode={handleBarcode} />}
          {busy && <p>Looking up the barcode...</p>}

          {!busy && !error && (
            <form onSubmit={handleSubmit}>
              <input
                aria-label="Barcode number"
                placeholder="Or type the number"
                inputMode="numeric"
                autoComplete="off"
                value={typedCode}
                onChange={(event) => setTypedCode(event.target.value)}
              />
              <button type="submit" disabled={!typedCode.trim()}>
                Search
              </button>
            </form>
          )}
        </>
      )}

      {product && (
        <section className="filament-scanner__product">
          <FilamentSpool color={product.color_hex} fillPercent={100} />

          <div>
            <h3>{product.name}</h3>
            <p>{getProductDetails(product)}</p>
            <p>{formatKilograms(product.full_weight_g)}</p>
            <p>Barcode {result.barcode}</p>
          </div>
        </section>
      )}

      {askArrival && (
        <section className="filament-scanner__arrival">
          <h3>Did this arrive?</h3>
          <p>Tap the filament you were waiting for.</p>

          {result.waiting.map((spool) => (
            <button
              key={spool.id}
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(() => onArrived(spool.id, result.barcode))
              }
            >
              <strong>Yes, {spool.name}</strong>
              <span>
                {getProductDetails(spool)} · {STATUS_LABELS[spool.status]}
              </span>
            </button>
          ))}

          <button
            type="button"
            disabled={busy}
            onClick={() => setArrivalDeclined(true)}
          >
            No, this is another spool
          </button>
        </section>
      )}

      {error && <p role="alert">{error}</p>}

      <div className="filament-scanner__actions">
        {product && !askArrival && (
          <>
            <button
              type="button"
              className="filament-scanner__confirm"
              disabled={busy}
              onClick={() =>
                runAction(() => onConfirm(product, result.barcode))
              }
            >
              Confirm, add to at home
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit(product, result.barcode)}
            >
              Change details
            </button>
          </>
        )}

        {(product || error) && (
          <button type="button" disabled={busy} onClick={scanAgain}>
            Scan again
          </button>
        )}

        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

export default FilamentScanner;
