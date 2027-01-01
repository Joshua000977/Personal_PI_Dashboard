import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import "./FilamentScanner.css";

function getCameraError(error) {
  if (error.name === "NotAllowedError") {
    return "The camera is blocked. Allow it for this page in your browser settings.";
  }

  if (error.name === "NotFoundError") {
    return "No camera found on this device.";
  }

  return `The camera could not start: ${error.message}`;
}

function FilamentScanner({ onClose }) {
  const dialogRef = useRef(null);
  const videoRef = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog.showModal();

    return () => dialog.close();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let stream = null;

    function stopCamera() {
      stream?.getTracks().forEach((track) => track.stop());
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
      } catch (cameraError) {
        if (!cancelled) {
          setError(getCameraError(cameraError));
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="filament-scanner"
      aria-labelledby="filament-scanner-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id="filament-scanner-title">Camera</h2>

      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <video ref={videoRef} autoPlay muted playsInline />
      )}

      <button type="button" onClick={onClose}>
        Close
      </button>
    </dialog>,
    document.body,
  );
}

export default FilamentScanner;
