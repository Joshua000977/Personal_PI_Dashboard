import { useEffect, useRef, useState } from "react";

function getStickerError(error) {
  if (error.name === "NotAllowedError") {
    return "NFC is blocked. Allow it for this page in your browser settings.";
  }

  if (error.name === "NotReadableError") {
    return "Turn on NFC in your phone settings and try again.";
  }

  if (error.name === "NotSupportedError") {
    return "This phone or sticker does not work with the page.";
  }

  return "Not written. Hold the phone still on the sticker and try again.";
}

// Writes the link of this spool onto an NFC sticker. Chrome on Android only.
function FilamentSticker({ filamentId }) {
  const abortRef = useRef(null);
  const [writing, setWriting] = useState(false);
  const [message, setMessage] = useState("");

  // Stop waiting for a sticker when the window closes.
  useEffect(() => () => abortRef.current?.abort(), []);

  async function handleClick() {
    if (writing) {
      abortRef.current.abort();
      return;
    }

    const controller = new AbortController();
    const url = `${window.location.origin}/applications/filaments?spool=${filamentId}`;

    abortRef.current = controller;
    setWriting(true);
    setMessage("Hold the back of your phone on the sticker.");

    try {
      await new window.NDEFReader().write(
        { records: [{ recordType: "url", data: url }] },
        { signal: controller.signal },
      );
      navigator.vibrate?.(100);
      setMessage("Sticker written. Tap it with your phone to open this spool.");
    } catch (error) {
      if (controller.signal.aborted) {
        setMessage("");
      } else {
        console.error("Could not write the sticker:", error);
        setMessage(getStickerError(error));
      }
    }

    setWriting(false);
  }

  if (!("NDEFReader" in window)) {
    return null;
  }

  return (
    <div className="filament-form__sticker">
      <button type="button" onClick={handleClick}>
        {writing ? "Stop writing" : "Write NFC sticker"}
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}

export default FilamentSticker;
