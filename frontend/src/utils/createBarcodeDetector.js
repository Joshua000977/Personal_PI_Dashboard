import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";

// Shop labels, for example from Amazon, use code_128.
const BARCODE_FORMATS = ["ean_13", "ean_8", "upc_a", "code_128"];

// The same reader runs in every browser. Its .wasm file comes from the Pi.
async function createBarcodeDetector() {
  // Only loaded when the camera opens, because the package is large.
  const { BarcodeDetector, prepareZXingModule } = await import(
    "barcode-detector/ponyfill"
  );

  prepareZXingModule({
    overrides: {
      locateFile: (path, prefix) =>
        path.endsWith(".wasm") ? wasmUrl : prefix + path,
    },
  });

  return new BarcodeDetector({ formats: BARCODE_FORMATS });
}

export default createBarcodeDetector;
