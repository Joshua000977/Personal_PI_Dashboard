const BARCODE_FORMATS = ["ean_13", "ean_8", "upc_a"];

async function createPackageDetector() {
  // Only loaded when needed. The .wasm file comes from the Pi itself.
  const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] =
    await Promise.all([
      import("barcode-detector/ponyfill"),
      import("zxing-wasm/reader/zxing_reader.wasm?url"),
    ]);

  prepareZXingModule({
    overrides: {
      locateFile: (path, prefix) =>
        path.endsWith(".wasm") ? wasmUrl : prefix + path,
    },
  });

  return new BarcodeDetector({ formats: BARCODE_FORMATS });
}

// Chrome on Android has a built-in detector. Other browsers use the package.
async function createBarcodeDetector() {
  try {
    const formats = await window.BarcodeDetector.getSupportedFormats();

    if (BARCODE_FORMATS.every((format) => formats.includes(format))) {
      const detector = new window.BarcodeDetector({ formats: BARCODE_FORMATS });

      // Some phones offer the detector, but it fails when it is used.
      await detector.detect(document.createElement("canvas"));

      return detector;
    }
  } catch {
    // No working built-in detector, so the package is used.
  }

  return createPackageDetector();
}

export default createBarcodeDetector;
