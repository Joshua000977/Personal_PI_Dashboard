import { useEffect, useState } from "react";

// Browsers only offer the camera on HTTPS or on the device itself.
function useCameraAvailable() {
  const [cameraAvailable, setCameraAvailable] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function checkCamera() {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();

        if (!cancelled) {
          setCameraAvailable(
            devices.some((device) => device.kind === "videoinput"),
          );
        }
      } catch {
        // No camera access here, so the button stays hidden.
      }
    }

    checkCamera();

    return () => {
      cancelled = true;
    };
  }, []);

  return cameraAvailable;
}

export default useCameraAvailable;
